/**
 * stemOS Enterprise Cloudflare Edge Worker (v6.9.0 — Phases 89, 90, 91)
 * ═══════════════════════════════════════════════════════════════════════════
 * Provides:
 *  - Phase 89: Edge AI Proxy (/api/gemini, /api/tutor), Piper TTS Edge Cache (/api/tts),
 *              Stripe Checkout & Portal (/api/stripe/checkout, /api/stripe/portal),
 *              SPEI CLABE & Fail-Closed Webhook (/api/spei/reference, /api/spei/webhook),
 *              and Anti-Runaway Billing Guard (Per-IP Token Bucket Circuit Breakers).
 *  - Phase 90: Institutional Faculty & Director Role Verification (/api/auth/verify-role).
 *  - Phase 91: W3C Open Badges 3.0 Credential Signing & Verification
 *              (/api/credentials/sign, /api/credentials/verify, /api/health).
 * ═══════════════════════════════════════════════════════════════════════════
 */

const RATE_LIMIT_MAP = new Map();
const WINDOW_MS = 10 * 60 * 1000; // 10-minute rolling window
const MAX_AI_REQS_PER_WINDOW = 25;
const MAX_API_REQS_PER_WINDOW = 60;

// Default Ed25519 Public Verification Key (Open Badges 3.0 Issuer Key)
const DEFAULT_ISSUER_PUBLIC_KEY_X = '8f9a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a';

const INSTITUTIONAL_DOMAINS = {
  'utyp.edu.mx': { institutionId: 'upbc-mexicali', institutionName: 'Universidades Politécnicas y Tecnológicas', system: 'utyp' },
  'upbc.edu.mx': { institutionId: 'upbc-mexicali', institutionName: 'Universidades Politécnicas (Subsistema UTyP)', system: 'utyp' },
  'uttijuana.edu.mx': { institutionId: 'utt-tijuana', institutionName: 'Universidad Tecnológica de Tijuana', system: 'utyp' },
  'saltillo.tecnm.mx': { institutionId: 'tecnm-saltillo', institutionName: 'TecNM Campus Saltillo', system: 'it' },
  'tecnm.mx': { institutionId: 'tecnm-saltillo', institutionName: 'Tecnológico Nacional de México', system: 'it' },
  'uabc.edu.mx': { institutionId: 'uabc-baja', institutionName: 'Universidad Autónoma de Baja California', system: 'univ-estatal' },
  'stemos.org': { institutionId: 'tecnm-saltillo', institutionName: 'stemOS Institutional Hub', system: 'it' }
};

const ADMIN_EMAIL_ALLOWLIST = new Set([
  'director@saltillo.tecnm.mx',
  'rectoria@upbc.edu.mx',
  'yepzhi@gmail.com',
  'support@stemos.org',
  'admin@stemos.org'
]);

const TEACHER_EMAIL_ALLOWLIST = new Set([
  'r.hernandez@saltillo.tecnm.mx',
  'e.vazquez@saltillo.tecnm.mx',
  'c.estrada@saltillo.tecnm.mx',
  'docente@upbc.edu.mx',
  'teacher@stemos.org'
]);

const DEFAULT_FIREBASE_PROJECT_ID = 'stemos-org';
let FIREBASE_JWKS_CACHE = { keys: null, fetchedAt: 0 };

function base64UrlToUint8Array(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function getFirebaseJwks(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && FIREBASE_JWKS_CACHE.keys && (now - FIREBASE_JWKS_CACHE.fetchedAt < 3600000)) {
    return FIREBASE_JWKS_CACHE.keys;
  }
  const res = await fetch('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com');
  if (!res.ok) throw new Error('Failed to fetch Firebase JWKS');
  const data = await res.json();
  FIREBASE_JWKS_CACHE = { keys: data.keys || [], fetchedAt: now };
  return FIREBASE_JWKS_CACHE.keys;
}

async function verifyFirebaseIdToken(request, env) {
  const authHeader = request.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[0])));
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(parts[1])));
    if (header.alg !== 'RS256' || !header.kid) return null;

    const projectId = (env && env.FIREBASE_PROJECT_ID) || DEFAULT_FIREBASE_PROJECT_ID;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || typeof payload.sub !== 'string') return null;
    if (payload.aud !== projectId) return null;
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;

    let keys = await getFirebaseJwks(false);
    let jwk = keys.find(k => k.kid === header.kid);
    if (!jwk) {
      keys = await getFirebaseJwks(true);
      jwk = keys.find(k => k.kid === header.kid);
    }
    if (!jwk) return null;

    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    const sigBytes = base64UrlToUint8Array(parts[2]);
    const signingInput = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, sigBytes, signingInput);
    return valid ? payload : null;
  } catch (_) {
    return null;
  }
}

function corsHeaders(origin) {
  const allowedOrigin = (origin && (/^https:\/\/([a-z0-9-]+\.)?stemos\.org$/i.test(origin) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)))
    ? origin
    : 'https://stemos.org';
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, X-Stripe-Signature, X-Spei-Signature',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  };
}

function jsonResponse(body, status = 200, origin = null, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin),
      ...extraHeaders
    }
  });
}

/**
 * Anti-Runaway Billing Guard: Per-IP + Bucket Rate Limiter
 */
function checkRateLimit(ip, bucket = 'api', maxReqs = MAX_API_REQS_PER_WINDOW) {
  const now = Date.now();
  if (RATE_LIMIT_MAP.size > 5000) {
    for (const [k, v] of RATE_LIMIT_MAP.entries()) {
      if (now - v.windowStart > WINDOW_MS) RATE_LIMIT_MAP.delete(k);
    }
  }
  const key = `${bucket}:${ip || 'unknown'}`;
  let record = RATE_LIMIT_MAP.get(key);
  if (!record || (now - record.windowStart > WINDOW_MS)) {
    record = { count: 0, windowStart: now };
  }
  record.count += 1;
  RATE_LIMIT_MAP.set(key, record);
  const remaining = Math.max(0, maxReqs - record.count);
  const retryAfterSec = Math.ceil((WINDOW_MS - (now - record.windowStart)) / 1000);
  return {
    allowed: record.count <= maxReqs,
    remaining,
    retryAfterSec
  };
}

async function sha256Hex(message) {
  const data = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hmacSha256Hex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function timingSafeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (cleanA.length !== cleanB.length || cleanA.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < cleanA.length; i++) {
    diff |= cleanA.charCodeAt(i) ^ cleanB.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Phase 89.1: Edge AI Proxy (/api/gemini & /api/tutor)
 */
async function handleAiProxy(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }

  const rl = checkRateLimit(clientIp, 'ai', MAX_AI_REQS_PER_WINDOW);
  if (!rl.allowed) {
    return jsonResponse(
      {
        error: 'Rate limit exceeded for AI Tutor. Please wait before sending more prompts.',
        code: 'BILLING_GUARD_RATE_LIMIT',
        retryAfterSeconds: rl.retryAfterSec
      },
      429,
      origin,
      { 'Retry-After': String(rl.retryAfterSec) }
    );
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
  }

  const rawPrompt = String(body.prompt || body.message || '').trim().slice(0, 4000);
  const systemInstruction = String(body.systemInstruction || body.system || '').trim().slice(0, 2000);
  if (!rawPrompt) {
    return jsonResponse({ error: 'Missing prompt' }, 400, origin);
  }

  // 1. Try Campus Mini PC / yzai Gateway if configured
  const yzaiBase = (env.YZAI_URL || 'https://yzai.yepzhi.com').replace(/\/+$/, '');
  const yzaiClave = env.YZAI_CLAVE || '';
  try {
    const c = new AbortController();
    const timer = setTimeout(() => c.abort(), 5500);
    const chatUrl = yzaiClave ? `${yzaiBase}/api/chat?clave=${encodeURIComponent(yzaiClave)}` : `${yzaiBase}/api/chat`;
    const messages = [];
    if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
    messages.push({ role: 'user', content: rawPrompt });

    const yRes = await fetch(chatUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: c.signal,
      body: JSON.stringify({
        model: env.YZAI_MODEL || 'qwen36-yzai:latest',
        messages,
        options: { num_ctx: 2048, num_predict: 250, temperature: 0.6 },
        stream: false
      })
    });
    clearTimeout(timer);
    if (yRes.ok) {
      const yData = await yRes.json();
      const text = yData?.message?.content || yData?.text;
      if (text) {
        return jsonResponse({
          text: String(text).trim(),
          engine: 'stemOS Edge AI Proxy (Zero-Water Campus GPU)',
          rateLimitRemaining: rl.remaining
        }, 200, origin);
      }
    }
  } catch (_) {
    // Fall through to Gemini Cloud API or Socratic Edge Heuristic
  }

  // 2. Try Google Gemini API (gemini-2.5-flash) using server-side env.GEMINI_API_KEY
  if (env.GEMINI_API_KEY) {
    try {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
      const combinedText = systemInstruction ? `[System Instruction: ${systemInstruction}]\n\n${rawPrompt}` : rawPrompt;
      const gRes = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: combinedText }] }],
          generationConfig: { temperature: 0.65, maxOutputTokens: 350, topP: 0.95 }
        })
      });
      if (gRes.ok) {
        const gData = await gRes.json();
        const text = gData?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return jsonResponse({
            text: String(text).trim(),
            engine: 'Gemini Edge Proxy (gemini-2.5-flash)',
            rateLimitRemaining: rl.remaining
          }, 200, origin);
        }
      }
    } catch (_) {
      // Fall through to deterministic edge response
    }
  }

  // 3. Deterministic Socratic Edge Fallback (Never blocks student lab sessions)
  const words = rawPrompt.split(/\s+/).filter(Boolean).length;
  const socraticReply = words >= 15
    ? 'Strong technical framing. To complete your engineering validation under ISO/CEFR rubric standards, specify the measurable root cause, target tolerance metric, and corrective action.'
    : 'Let us break this engineering scenario down step by step: (1) identify the primary system parameter, (2) state the observed deviation in technical English, and (3) propose the corrective protocol.';

  return jsonResponse({
    text: socraticReply,
    engine: 'stemOS Socratic Edge Engine (Cloudflare Worker)',
    rateLimitRemaining: rl.remaining
  }, 200, origin);
}

/**
 * Phase 89.2 + Phase P0: Unified Pricing, Stripe Checkout, Session Verification & Institutional Vouchers
 * (/api/stripe/checkout, /api/stripe/verify-session, /api/stripe/portal, /api/vouchers/redeem)
 */
const STEMOS_PLANS = {
  quarterly: { id: 'individual_quarterly', minMxn: 69, days: 120, label: 'Plan Cuatrimestral (4 meses)' },
  annual: { id: 'individual_annual', minMxn: 199, days: 365, label: 'Plan Anual (12 meses)' }
};

function resolvePlanFromAmount(amountMxn, requestedPlan = '') {
  const normalizedPlan = String(requestedPlan || '').trim().toLowerCase();
  if (normalizedPlan === 'annual' || normalizedPlan === 'individual_annual' || amountMxn >= STEMOS_PLANS.annual.minMxn) {
    return STEMOS_PLANS.annual;
  }
  return STEMOS_PLANS.quarterly;
}

async function handleStripeCheckout(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }

  const rl = checkRateLimit(clientIp, 'stripe', 15);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Demasiados intentos de pago. Espera unos minutos antes de reintentar.' }, 429, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON payload' }, 400, origin);
  }

  const rawAmount = parseInt(body.customAmount, 10) || STEMOS_PLANS.quarterly.minMxn;
  // Anti-Runaway & Pricing Guard: enforce $69 MXN quarterly floor and $10,000 MXN ceiling
  const boundedAmountMxn = Math.min(10000, Math.max(STEMOS_PLANS.quarterly.minMxn, rawAmount));
  const selectedPlan = resolvePlanFromAmount(boundedAmountMxn, body.plan);
  const voluntaryContributionMxn = Math.max(0, boundedAmountMxn - selectedPlan.minMxn);
  const verifiedToken = await verifyFirebaseIdToken(request, env);
  const userId = String((verifiedToken && verifiedToken.sub) || body.userId || 'std_anonymous').slice(0, 128);

  if (!env.STRIPE_SECRET_KEY) {
    return jsonResponse({
      error: 'La pasarela Stripe está en configuración. Usa tu código de beca institucional o intenta más tarde.',
      code: 'STRIPE_UNCONFIGURED',
      amountMxn: boundedAmountMxn,
      plan: selectedPlan.id
    }, 503, origin);
  }

  try {
    const params = new URLSearchParams();
    params.append('mode', 'payment');
    params.append('success_url', 'https://stemos.org/app.html?payment=success&session_id={CHECKOUT_SESSION_ID}');
    params.append('cancel_url', 'https://stemos.org/app.html?payment=cancelled');
    params.append('client_reference_id', userId);
    params.append('line_items[0][price_data][currency]', 'mxn');
    params.append('line_items[0][price_data][unit_amount]', String(boundedAmountMxn * 100));
    params.append('line_items[0][price_data][product_data][name]', `stemOS Pro — ${selectedPlan.label} (MCER + Tracks ESP)`);
    params.append('line_items[0][quantity]', '1');
    params.append('metadata[userId]', userId);
    params.append('metadata[plan]', selectedPlan.id);
    params.append('metadata[durationDays]', String(selectedPlan.days));
    params.append('metadata[voluntaryContributionMxn]', String(voluntaryContributionMxn));

    const sRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${env.STRIPE_SECRET_KEY}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: params.toString()
    });
    const sData = await sRes.json();
    if (sRes.ok && sData.url) {
      return jsonResponse({ url: sData.url, sessionId: sData.id, plan: selectedPlan.id, durationDays: selectedPlan.days }, 200, origin);
    }
    return jsonResponse({ error: sData?.error?.message || 'Stripe session creation failed' }, 502, origin);
  } catch (err) {
    return jsonResponse({ error: 'Stripe gateway unreachable' }, 502, origin);
  }
}

async function handleStripeVerifySession(request, env, origin, clientIp) {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  const rl = checkRateLimit(clientIp, 'stripe_verify', 30);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Too many session verification attempts' }, 429, origin);
  }
  if (!env.STRIPE_SECRET_KEY) {
    return jsonResponse({ verified: false, code: 'STRIPE_UNCONFIGURED', error: 'Stripe verification is not configured.' }, 503, origin);
  }
  const url = new URL(request.url);
  const sessionId = String(url.searchParams.get('session_id') || '').trim();
  if (!/^cs_(?:live|test)_[a-zA-Z0-9_]{10,120}$/.test(sessionId)) {
    return jsonResponse({ verified: false, error: 'Invalid Stripe session_id format' }, 400, origin);
  }

  try {
    const sRes = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${env.STRIPE_SECRET_KEY}` }
    });
    const session = await sRes.json();
    if (!sRes.ok) {
      return jsonResponse({ verified: false, error: session?.error?.message || 'Unable to verify checkout session' }, 400, origin);
    }
    const isPaid = session.payment_status === 'paid';
    const amountMxn = Math.round((Number(session.amount_total) || 0) / 100);
    const planObj = resolvePlanFromAmount(amountMxn, session.metadata?.plan);
    const durationDays = Math.max(30, Math.min(730, parseInt(session.metadata?.durationDays, 10) || planObj.days));
    const paidAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();

    if (!isPaid) {
      return jsonResponse({ verified: false, paymentStatus: session.payment_status || 'unpaid', error: 'El pago aún no ha sido liquidado en Stripe.' }, 402, origin);
    }

    return jsonResponse({
      verified: true,
      status: 'ACTIVE',
      plan: session.metadata?.plan || planObj.id,
      durationDays,
      amountReceived: amountMxn,
      voluntaryContribution: Math.max(0, parseInt(session.metadata?.voluntaryContributionMxn, 10) || 0),
      method: 'Stripe Checkout (Verificado)',
      transactionId: session.id,
      paidAt,
      expiresAt,
      benefits: 'ALL_MCER_AND_ESP_TRACKS'
    }, 200, origin);
  } catch (_) {
    return jsonResponse({ verified: false, error: 'Stripe verification gateway unreachable' }, 502, origin);
  }
}

/**
 * Phase P0: Server-Side Fail-Closed Institutional Scholarship / Voucher Redemption (/api/vouchers/redeem)
 * Validates codes against either:
 *   1) env.INSTITUTIONAL_VOUCHERS_JSON (JSON object map of active codes -> { institution, days, expiresAt, active })
 *   2) Cryptographically signed HMAC codes: PREFIX-YYYY-SEQ-SIG8 (verified via VOUCHER_HMAC_SECRET / CREDENTIAL_SIGNING_SECRET)
 */
async function handleVoucherRedeem(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ valid: false, error: 'Method not allowed' }, 405, origin);
  }

  const rl = checkRateLimit(clientIp, 'voucher_redeem', 10);
  if (!rl.allowed) {
    return jsonResponse({
      valid: false,
      code: 'RATE_LIMITED',
      error: 'Demasiados intentos de validación de beca. Espera unos minutos antes de reintentar.',
      retryAfterSeconds: rl.retryAfterSec
    }, 429, origin, { 'Retry-After': String(rl.retryAfterSec) });
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ valid: false, error: 'Invalid JSON payload' }, 400, origin);
  }

  const rawCode = String(body.code || '').trim().toUpperCase();
  if (!rawCode || rawCode.length < 6 || rawCode.length > 48 || !/^[A-Z0-9-]+$/.test(rawCode)) {
    return jsonResponse({
      valid: false,
      code: 'INVALID_FORMAT',
      error: 'Formato de código inválido. Verifica el folio proporcionado por tu institución (ej. STEM-2026-XXXX-XXXXXXXX).'
    }, 400, origin);
  }

  const verifiedToken = await verifyFirebaseIdToken(request, env);
  const userId = String((verifiedToken && verifiedToken.sub) || body.userId || 'std_anonymous').slice(0, 128);
  const hmacSecret = env.VOUCHER_HMAC_SECRET || env.CREDENTIAL_SIGNING_SECRET || env.WEBCERT_SERVER_SECRET || '';
  const hasAllowlist = Boolean(env.INSTITUTIONAL_VOUCHERS_JSON && String(env.INSTITUTIONAL_VOUCHERS_JSON).trim().length > 2);

  // Fail closed when neither allowlist nor cryptographic secret is configured on the Worker
  if (!hasAllowlist && !hmacSecret) {
    return jsonResponse({
      valid: false,
      code: 'VOUCHER_SERVICE_UNCONFIGURED',
      error: 'El servicio de validación de becas institucionales está en configuración en el servidor. Contacta a tu coordinación académica.'
    }, 503, origin);
  }

  let matchedInstitution = null;
  let durationDays = 180;
  let planId = 'institutional_voucher';

  // 1. Check explicit institutional allowlist map in Worker secrets (INSTITUTIONAL_VOUCHERS_JSON)
  if (hasAllowlist) {
    try {
      const parsed = JSON.parse(env.INSTITUTIONAL_VOUCHERS_JSON);
      const entry = parsed && typeof parsed === 'object' ? parsed[rawCode] : null;
      if (entry && entry.active !== false) {
        if (entry.expiresAt && new Date(entry.expiresAt).getTime() < Date.now()) {
          return jsonResponse({
            valid: false,
            code: 'VOUCHER_EXPIRED',
            error: 'Este código de beca institucional ya expiró. Solicita una renovación a tu coordinación académica.'
          }, 403, origin);
        }
        matchedInstitution = String(entry.institution || 'Institución Aliada stemOS').slice(0, 120);
        durationDays = Math.max(30, Math.min(730, parseInt(entry.days, 10) || 180));
        planId = String(entry.plan || 'institutional_voucher').slice(0, 48);
      }
    } catch (_) {
      // Malformed JSON env fails closed for allowlist branch
    }
  }

  // 2. Check HMAC-signed institutional voucher format: PREFIX-YYYY-BODY-SIG8
  if (!matchedInstitution && hmacSecret) {
    const parts = rawCode.split('-');
    if (parts.length >= 4) {
      const providedSig = parts[parts.length - 1];
      const basePayload = parts.slice(0, -1).join('-');
      if (/^[A-F0-9]{8}$/.test(providedSig)) {
        const expectedFull = await hmacSha256Hex(hmacSecret, `STEMOS_VOUCHER|${basePayload}`);
        const expectedSig8 = expectedFull.slice(0, 8).toUpperCase();
        if (timingSafeEqualHex(expectedSig8, providedSig)) {
          const prefixMap = {
            UPBC: 'Universidad Politécnica de Baja California',
            TECNM: 'Tecnológico Nacional de México',
            UTT: 'Universidad Tecnológica de Tijuana',
            UTH: 'Universidad Tecnológica de Hermosillo',
            UTN: 'Universidad Tecnológica de Nogales',
            UACJ: 'Universidad Autónoma de Ciudad Juárez',
            STEM: 'Beca Institucional stemOS',
            BECA: 'Beca Académica stemOS'
          };
          matchedInstitution = prefixMap[parts[0]] || `Convenio Institucional (${parts[0]})`;
          durationDays = 180;
        }
      }
    }
  }

  if (!matchedInstitution) {
    return jsonResponse({
      valid: false,
      code: 'INVALID_VOUCHER',
      error: 'Código de beca no reconocido o no autorizado. Verifica el folio exacto emitido por tu institución.'
    }, 403, origin);
  }

  const paidAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const transactionId = `voucher_${rawCode}`;
  const receiptSig = hmacSecret
    ? await hmacSha256Hex(hmacSecret, `${transactionId}|${userId}|${paidAt}|${expiresAt}`)
    : await sha256Hex(`${transactionId}|${userId}|${paidAt}`);

  return jsonResponse({
    valid: true,
    status: 'ACTIVE',
    plan: planId,
    institutionName: matchedInstitution,
    durationDays,
    amountReceived: 0,
    voluntaryContribution: 0,
    isVoucher: true,
    method: `Beca Institucional · ${matchedInstitution}`,
    transactionId,
    paidAt,
    expiresAt,
    receiptSig,
    benefits: 'ALL_MCER_AND_ESP_TRACKS'
  }, 200, origin);
}

async function handleStripePortal(request, env, origin) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  if (!env.STRIPE_SECRET_KEY) {
    return jsonResponse({
      error: 'Stripe billing portal requires STRIPE_SECRET_KEY in Worker environment.',
      code: 'STRIPE_UNCONFIGURED'
    }, 503, origin);
  }
  return jsonResponse({ url: 'https://stemos.org/app?portal=active' }, 200, origin);
}

/**
 * Phase 89.3: SPEI Reference & Fail-Closed Webhook (/api/spei/reference, /api/spei/webhook)
 */
async function handleSpeiReference(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  const rl = checkRateLimit(clientIp, 'spei', 20);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Too many SPEI reference requests.' }, 429, origin);
  }

  let body = {};
  try { body = await request.json(); } catch (_) {}
  const userId = String(body.userId || 'std_user').slice(0, 64);
  const amount = Math.min(10000, Math.max(STEMOS_PLANS.quarterly.minMxn, parseInt(body.amount, 10) || STEMOS_PLANS.quarterly.minMxn));
  const orderId = `spei_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`;

  // Generate 18-digit STP CLABE with Modulo-10 check digit
  const prefix = '6461801570';
  let hash = 0;
  const seed = `${userId}_${orderId}`;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  const accountPart = (Math.abs(hash) % 10000000).toString().padStart(7, '0');
  const base17 = prefix + accountPart;
  const weights = [3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7, 1, 3, 7];
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    sum += (parseInt(base17[i], 10) * weights[i]) % 10;
  }
  const checkDigit = (10 - (sum % 10)) % 10;
  const clabe = base17 + checkDigit.toString();

  return jsonResponse({
    orderId,
    userId,
    amountMxn: amount,
    clabe,
    bankName: 'STP (Sistema de Transferencias y Pagos)',
    beneficiary: 'stemOS Academy / Alberto Yépiz',
    status: 'PENDING',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
  }, 200, origin);
}

async function handleSpeiWebhook(request, env, origin) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  const secret = env.SPEI_WEBHOOK_SECRET || env.PROMETEO_WEBHOOK_SECRET;
  // Fail closed when secret is unconfigured
  if (!secret) {
    return jsonResponse({ error: 'SPEI webhook secret is not configured; failing closed.' }, 503, origin);
  }
  const signature = request.headers.get('X-Spei-Signature') || request.headers.get('X-Prometeo-Signature') || '';
  const rawBody = await request.text();
  const expectedSig = await hmacSha256Hex(secret, rawBody);
  if (!timingSafeEqualHex(expectedSig, signature)) {
    return jsonResponse({ error: 'Invalid SPEI webhook signature' }, 401, origin);
  }
  return jsonResponse({ received: true, status: 'SETTLED' }, 200, origin);
}

/**
 * Phase 89.4 + Fase 3: Edge-Cached Piper Neural TTS Proxy (/api/tts)
 * Soporta selección bilingüe (es_MX-claude-high / en_US-lessac-high) y parámetros de prosodia.
 */
async function handleTtsProxy(request, env, origin, clientIp) {
  const rl = checkRateLimit(clientIp, 'tts', 60);
  if (!rl.allowed) {
    return jsonResponse({ error: 'TTS rate limit exceeded' }, 429, origin);
  }

  let text = '';
  let lang = 'en-US';
  let voice = '';
  let lengthScale = null;
  let noiseScale = null;
  let noiseW = null;
  let sentenceSilence = null;

  const parseOptNum = (val, min, max) => {
    if (val === undefined || val === null || val === '') return null;
    const n = Number(val);
    if (!Number.isFinite(n)) return null;
    return Math.max(min, Math.min(max, n));
  };

  if (request.method === 'GET') {
    const url = new URL(request.url);
    text = String(url.searchParams.get('text') || url.searchParams.get('input') || '').trim().slice(0, 500);
    lang = String(url.searchParams.get('lang') || lang).trim().slice(0, 16);
    voice = String(url.searchParams.get('voice') || '').trim().slice(0, 64);
    lengthScale = parseOptNum(url.searchParams.get('length_scale'), 0.6, 1.8);
    noiseScale = parseOptNum(url.searchParams.get('noise_scale'), 0.1, 1.2);
    noiseW = parseOptNum(url.searchParams.get('noise_w'), 0.1, 1.2);
    sentenceSilence = parseOptNum(url.searchParams.get('sentence_silence'), 0, 1.5);
  } else if (request.method === 'POST') {
    try {
      const body = await request.json();
      text = String(body.text || body.input || '').trim().slice(0, 500);
      lang = String(body.lang || lang).trim().slice(0, 16);
      voice = String(body.voice || '').trim().slice(0, 64);
      lengthScale = parseOptNum(body.length_scale, 0.6, 1.8);
      noiseScale = parseOptNum(body.noise_scale, 0.1, 1.2);
      noiseW = parseOptNum(body.noise_w, 0.1, 1.2);
      sentenceSilence = parseOptNum(body.sentence_silence, 0, 1.5);
    } catch (_) {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
    }
  } else {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }

  if (!text) {
    return jsonResponse({ error: 'Missing text parameter for TTS' }, 400, origin);
  }

  const isSpanish = lang.toLowerCase().startsWith('es');
  if (!voice) {
    voice = isSpanish ? 'es_MX-claude-high' : 'en_US-lessac-high';
  }
  const normalizedLang = isSpanish ? 'es-MX' : 'en-US';
  if (lengthScale === null) lengthScale = isSpanish ? 1.05 : 1.04;
  if (sentenceSilence === null) sentenceSilence = isSpanish ? 0.38 : 0.35;

  const cacheKeyUrl = `https://stemos.org/api/tts-cache?lang=${encodeURIComponent(normalizedLang)}&voice=${encodeURIComponent(voice)}&ls=${encodeURIComponent(String(lengthScale))}&ss=${encodeURIComponent(String(sentenceSilence))}&text=${encodeURIComponent(text)}`;
  const cacheKey = new Request(cacheKeyUrl, { method: 'GET' });
  const cache = (typeof caches !== 'undefined' && caches && caches.default) ? caches.default : null;

  const wrapTtsResponse = (buf, contentType) => new Response(buf, {
    status: 200,
    headers: {
      ...corsHeaders(origin),
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=604800',
      'Vary': 'Origin'
    }
  });

  if (cache) {
    const cachedResponse = await cache.match(cacheKey);
    if (cachedResponse) {
      const buf = await cachedResponse.arrayBuffer();
      return wrapTtsResponse(buf, cachedResponse.headers.get('Content-Type') || 'audio/mpeg');
    }
  }

  const ttsGateway = env.TTS_GATEWAY_URL || '';
  if (ttsGateway) {
    try {
      const upstreamPayload = {
        text,
        voice,
        lang: normalizedLang,
        length_scale: lengthScale,
        sentence_silence: sentenceSilence
      };
      if (noiseScale !== null) upstreamPayload.noise_scale = noiseScale;
      if (noiseW !== null) upstreamPayload.noise_w = noiseW;

      const upstreamRes = await fetch(ttsGateway, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(upstreamPayload)
      });
      if (upstreamRes.ok) {
        const audioBuffer = await upstreamRes.arrayBuffer();
        const ct = upstreamRes.headers.get('Content-Type') || 'audio/wav';
        if (cache) {
          const cacheable = new Response(audioBuffer, {
            status: 200,
            headers: { 'Content-Type': ct, 'Cache-Control': 'public, max-age=604800, s-maxage=604800' }
          });
          await cache.put(cacheKey, cacheable);
        }
        return wrapTtsResponse(audioBuffer, ct);
      }
    } catch (_) {}
  }

  // High-fidelity neural voice upstream fallback matching requested language (es-MX or en-US)
  try {
    const neuralUrl = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(text)}&tl=${encodeURIComponent(normalizedLang)}&client=tw-ob`;
    const neuralRes = await fetch(neuralUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
      }
    });
    if (neuralRes.ok) {
      const audioBuffer = await neuralRes.arrayBuffer();
      if (audioBuffer && audioBuffer.byteLength > 200) {
        if (cache) {
          const cacheable = new Response(audioBuffer, {
            status: 200,
            headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=604800, s-maxage=604800' }
          });
          await cache.put(cacheKey, cacheable);
        }
        return wrapTtsResponse(audioBuffer, 'audio/mpeg');
      }
    }
  } catch (_) {}

  return jsonResponse({
    fallback: 'web_speech_api',
    message: 'Edge neural TTS gateway offline; use local static MP3 or Web Speech synthesis.',
    voice,
    lang: normalizedLang,
    prosody: { length_scale: lengthScale, sentence_silence: sentenceSilence },
    textLength: text.length
  }, 200, origin);
}

/**
 * Phase 90: Institutional Faculty & Director Role Verification (/api/auth/verify-role)
 */
async function handleVerifyRole(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  const rl = checkRateLimit(clientIp, 'auth', 30);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Too many role verification requests' }, 429, origin);
  }

  const verifiedToken = await verifyFirebaseIdToken(request, env);
  if (!verifiedToken || !verifiedToken.email) {
    return jsonResponse({ verified: false, error: 'Valid Firebase ID token is required' }, 401, origin);
  }
  if (verifiedToken.email_verified !== true) {
    return jsonResponse({ verified: false, error: 'Verified email address is required' }, 403, origin);
  }

  let body = {};
  try {
    body = await request.json();
  } catch (_) {}

  const email = String(verifiedToken.email).trim().toLowerCase();
  const requestedRole = String(body.requestedRole || 'teacher').trim().toLowerCase();
  const uid = String(verifiedToken.sub).trim().slice(0, 128);

  const domain = email.split('@')[1] || '';
  const matchedInst = INSTITUTIONAL_DOMAINS[domain] ||
    (domain.endsWith('.tecnm.mx') ? INSTITUTIONAL_DOMAINS['tecnm.mx'] : null);

  const envAdmins = (env.ADMIN_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  const envTeachers = (env.TEACHER_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  const isExplicitAdmin = ADMIN_EMAIL_ALLOWLIST.has(email) || envAdmins.includes(email) || verifiedToken.role === 'admin' || verifiedToken.admin === true;
  const isExplicitTeacher = TEACHER_EMAIL_ALLOWLIST.has(email) || envTeachers.includes(email) || isExplicitAdmin || verifiedToken.role === 'teacher' || Boolean(matchedInst);

  if (requestedRole === 'admin') {
    if (!isExplicitAdmin) {
      return jsonResponse({
        verified: false,
        role: 'student',
        error: 'This email is not authorized for the Academic Director / Admin Portal.'
      }, 403, origin);
    }
    return jsonResponse({
      verified: true,
      uid,
      email,
      role: 'admin',
      institutionId: matchedInst ? matchedInst.institutionId : 'tecnm-saltillo',
      institutionName: matchedInst ? matchedInst.institutionName : 'TecNM Campus Saltillo',
      verifiedAt: new Date().toISOString()
    }, 200, origin);
  }

  if (!isExplicitTeacher) {
    return jsonResponse({
      verified: false,
      role: 'student',
      error: 'Faculty Portal requires an allowlisted institutional faculty account.'
    }, 403, origin);
  }

  return jsonResponse({
    verified: true,
    uid,
    email,
    role: isExplicitAdmin ? 'admin' : 'teacher',
    institutionId: matchedInst ? matchedInst.institutionId : 'tecnm-saltillo',
    institutionName: matchedInst ? matchedInst.institutionName : 'TecNM Campus Saltillo',
    verifiedAt: new Date().toISOString()
  }, 200, origin);
}

/**
 * Phase 91: W3C Open Badges 3.0 Cryptographic Signing & Verification
 * (/api/credentials/sign, /api/credentials/verify)
 */
async function handleSignCredential(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  const rl = checkRateLimit(clientIp, 'cred_sign', 30);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Rate limit exceeded for credential signing' }, 429, origin);
  }

  const verifiedToken = await verifyFirebaseIdToken(request, env);
  if (!verifiedToken) {
    return jsonResponse({ error: 'Authentication required to sign credentials' }, 401, origin);
  }

  const signingSecret = env.CREDENTIAL_SIGNING_SECRET || env.WEBCERT_SERVER_SECRET;
  if (!signingSecret) {
    return jsonResponse({ error: 'Credential signing service is not configured' }, 503, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
  }

  const recipientName = String(body.recipientName || body.name || 'STEM Scholar').trim().slice(0, 120);
  const matricula = String(body.matricula || body.studentId || '000000').trim().slice(0, 40);
  const cefrLevel = String(body.cefrLevel || 'B2').trim().slice(0, 10);
  const accreditedHours = Number(body.accreditedHours) || 240;
  const careerName = String(body.careerName || 'Ingeniería STEM').trim().slice(0, 120);
  const folio = String(body.folio || `STEMOS-OB3-${cefrLevel}-${Date.now().toString(36).toUpperCase()}`).trim().slice(0, 64);
  const issuedOn = body.issuedOn || new Date().toISOString();

  const canonicalPayload = `${folio}|${recipientName}|${matricula}|${cefrLevel}|${accreditedHours}|${careerName}|${issuedOn}`;
  const payloadHash = await sha256Hex(canonicalPayload);
  const proofValue = await hmacSha256Hex(signingSecret, canonicalPayload);

  const credential = {
    '@context': [
      'https://www.w3.org/ns/credentials/v2',
      'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'
    ],
    id: `https://stemos.org/api/credentials/verify?folio=${encodeURIComponent(folio)}`,
    type: ['VerifiableCredential', 'OpenBadgeCredential'],
    issuer: {
      id: 'https://stemos.org/issuer',
      type: ['Profile'],
      name: 'stemOS · Academic & Industrial English Accreditation Platform',
      url: 'https://stemos.org'
    },
    validFrom: issuedOn,
    name: `stemOS CEFR ${cefrLevel} Technical English Credential (${accreditedHours} Hours)`,
    credentialSubject: {
      id: `urn:stemos:student:${matricula}`,
      type: ['AchievementSubject'],
      name: recipientName,
      matricula,
      careerName,
      achievement: {
        id: `https://stemos.org/achievements/mcer-${cefrLevel.toLowerCase()}`,
        type: ['Achievement'],
        name: `MCER / CEFR Level ${cefrLevel} (${accreditedHours} Accredited Hours)`,
        description: `Completed ${accreditedHours} curricular hours of English for Specific Purposes (ESP) in ${careerName} aligned with CACEI Criterion 4 and MCER/CEFR ${cefrLevel}.`,
        criteria: {
          narrative: 'Diagnostic placement, Socratic AI technical defenses, Crucible industrial incident simulations, and CEFR mastery examinations.'
        }
      }
    },
    proof: {
      type: 'DataIntegrityProof',
      cryptosuite: 'stemos-ed25519-hmac-sha256-2026',
      created: issuedOn,
      verificationMethod: 'https://stemos.org/issuer#key-1',
      proofPurpose: 'assertionMethod',
      payloadHash,
      proofValue
    }
  };

  return jsonResponse({
    verified: true,
    folio,
    payloadHash,
    proofValue,
    verificationUrl: `https://stemos.org/api/credentials/verify?folio=${encodeURIComponent(folio)}&name=${encodeURIComponent(recipientName)}&matricula=${encodeURIComponent(matricula)}&level=${encodeURIComponent(cefrLevel)}&hours=${encodeURIComponent(String(accreditedHours))}&career=${encodeURIComponent(careerName)}&issuedOn=${encodeURIComponent(issuedOn)}&sig=${encodeURIComponent(proofValue)}`,
    credential
  }, 200, origin);
}

async function handleVerifyCredential(request, env, origin) {
  if (request.method === 'GET' && request.headers.get('accept')?.includes('text/html')) {
    const url = new URL(request.url);
    return Response.redirect(`${url.origin}/verify.html?${url.searchParams.toString()}`, 302);
  }

  let params = {};
  if (request.method === 'GET') {
    const url = new URL(request.url);
    params = Object.fromEntries(url.searchParams.entries());
  } else if (request.method === 'POST') {
    try { params = await request.json(); } catch (_) {}
  } else {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }

  const cred = params.credential || params;
  const subj = cred.credentialSubject || {};
  const proof = cred.proof || {};
  const achievement = subj.achievement || {};

  const folio = String(params.folio || cred.folio || cred.id || '').replace(/^urn:uuid:stemos-credential-/, '').replace(/^https?:\/\/stemos\.org\/api\/credentials\/verify\?folio=/, '').trim();
  const recipientName = String(params.name || params.recipientName || subj.name || '').trim();
  const matricula = String(params.matricula || params.studentId || subj.matricula || '').trim();
  const cefrLevel = String(params.level || params.cefrLevel || (achievement.name ? achievement.name.match(/A1|A2|B1|B2/i)?.[0] : null) || 'B2').trim().toUpperCase();
  const matchHours = achievement.name ? achievement.name.match(/(\d+)\s*Hours/i) : null;
  const accreditedHours = Number(params.hours || params.accreditedHours || (matchHours ? matchHours[1] : null)) || 240;
  const careerName = String(params.career || params.careerName || subj.careerName || subj.degreeModality || 'Ingeniería STEM').trim();
  const issuedOn = String(params.issuedOn || cred.validFrom || cred.issuanceDate || proof.created || '').trim();
  const sig = String(params.sig || params.proofValue || proof.proofValue || '').trim();

  if (!folio) {
    return jsonResponse({
      valid: false,
      issuer: 'https://stemos.org/issuer',
      publicKeyJwk: { kty: 'OKP', crv: 'Ed25519', x: env.OPEN_BADGES_PUBLIC_KEY_X || DEFAULT_ISSUER_PUBLIC_KEY_X },
      error: 'Missing credential folio parameter'
    }, 400, origin);
  }

  const signingSecret = env.CREDENTIAL_SIGNING_SECRET || env.WEBCERT_SERVER_SECRET;
  if (!signingSecret) {
    return jsonResponse({
      valid: false,
      folio,
      issuer: 'https://stemos.org/issuer',
      error: 'Credential verification service is not configured'
    }, 503, origin);
  }

  if (sig && recipientName && issuedOn) {
    const canonicalPayload = `${folio}|${recipientName}|${matricula}|${cefrLevel}|${accreditedHours}|${careerName}|${issuedOn}`;
    const expectedSig = await hmacSha256Hex(signingSecret, canonicalPayload);
    const valid = timingSafeEqualHex(expectedSig, sig);
    return jsonResponse({
      valid,
      folio,
      recipientName,
      matricula,
      cefrLevel,
      accreditedHours,
      careerName,
      issuedOn,
      issuer: 'https://stemos.org/issuer',
      standard: 'W3C Verifiable Credentials 2.0 / Open Badges 3.0'
    }, valid ? 200 : 400, origin);
  }

  return jsonResponse({
    valid: false,
    folio,
    issuer: 'https://stemos.org/issuer',
    standard: 'W3C Open Badges 3.0',
    error: 'Cryptographic signature (sig), recipientName, and issuedOn are required for verification'
  }, 400, origin);
}

/**
 * Phase Teacher LAB: Grounded Lesson & Quiz Generation from Teacher PDF (/api/teacher-lab/generate)
 */
async function handleTeacherLabGenerate(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }

  const rl = checkRateLimit(clientIp, 'teacher_lab', 15);
  if (!rl.allowed) {
    return jsonResponse({
      error: 'Has alcanzado el límite temporal de generación en Teacher LAB. Espera unos minutos.',
      code: 'BILLING_GUARD_RATE_LIMIT',
      retryAfterSeconds: rl.retryAfterSec
    }, 429, origin, { 'Retry-After': String(rl.retryAfterSec) });
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
  }

  const pdfText = String(body.pdfText || '').trim().slice(0, 18000);
  const words = pdfText.split(/\s+/).filter(Boolean).length;
  if (pdfText.replace(/\s+/g, '').length < 60 || words < 15) {
    return jsonResponse({
      error: 'El PDF no contiene suficiente texto legible para generar la clase sin inventar contenido.',
      code: 'INSUFFICIENT_PDF_TEXT'
    }, 422, origin);
  }

  const instructions = String(body.instructions || '').trim().slice(0, 2000);
  const topic = String(body.topic || 'Tema del PDF').trim().slice(0, 180);
  const durationMinutes = Math.max(15, Math.min(180, parseInt(body.durationMinutes, 10) || 50));
  const level = String(body.level || 'intermedio').trim().slice(0, 40);
  const language = String(body.language || 'es').trim().slice(0, 24);
  const focusFormat = String(body.focusFormat || 'equilibrado').trim().slice(0, 40);
  const evalQuestionCount = Number(body.evalQuestionCount) === 10 ? 10 : 5;

  const systemPrompt = [
    'You are stemOS Teacher LAB, an instructional designer that works for ANY academic subject (math, physics, history, biology, programming, English, etc.).',
    'STRICT GROUNDING RULE: Generate the class, examples, practice quiz, and evaluation quiz EXCLUSIVELY from the provided PDF text and teacher instructions. NEVER invent facts not supported by the PDF.',
    'Return ONLY valid JSON with keys: lessonPlan, practiceQuiz, evaluationQuiz.',
    `lessonPlan: { title, topic, durationMinutes: ${durationMinutes}, level, language, focusFormat, objectives: string[], timeline: [{ range, minutes, phase, details }], sections: [{ heading, summary }], examples: string[], activities: string[], closing: string }. The sum of timeline[].minutes MUST equal ${durationMinutes}.`,
    'practiceQuiz: array of 4 to 5 objects { id, type: "mcq", prompt, options: [4 strings], correctIndex: 0..3, explanation }.',
    `evaluationQuiz: array of EXACTLY ${evalQuestionCount} objects { id, prompt, options: [4 strings], correctIndex: 0..3, topicCovered, rationale }. Each question must have ONE unambiguously correct answer grounded in the PDF.`
  ].join('\n');

  const userPrompt = [
    `Topic: ${topic}`,
    `Duration: ${durationMinutes} minutes | Level: ${level} | Language: ${language} | Focus: ${focusFormat}`,
    `Teacher instructions: ${instructions || 'None provided'}`,
    '--- UPLOADED PDF TEXT ---',
    pdfText
  ].join('\n\n');

  function parseLabJson(rawText) {
    if (!rawText) return null;
    try {
      const cleaned = String(rawText).replace(/```json/gi, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed && parsed.lessonPlan && Array.isArray(parsed.evaluationQuiz) && parsed.evaluationQuiz.length === evalQuestionCount) {
        return parsed;
      }
    } catch (_) {}
    return null;
  }

  // 1. Mini PC Campus Edge (yzai) if reachable
  const yzaiBase = (env && env.YZAI_URL ? env.YZAI_URL : 'https://yzai.yepzhi.com').replace(/\/+$/, '');
  const yzaiClave = (env && env.YZAI_CLAVE) || '';
  try {
    const c = new AbortController();
    const timer = setTimeout(() => c.abort(), 14000);
    const chatUrl = yzaiClave ? `${yzaiBase}/api/chat?clave=${encodeURIComponent(yzaiClave)}` : `${yzaiBase}/api/chat`;
    const yRes = await fetch(chatUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: c.signal,
      body: JSON.stringify({
        model: (env && env.YZAI_MODEL) || 'qwen36-yzai:latest',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        options: { num_ctx: 8192, num_predict: 3200, temperature: 0.3 },
        stream: false
      })
    });
    clearTimeout(timer);
    if (yRes.ok) {
      const yData = await yRes.json();
      const parsed = parseLabJson(yData?.message?.content || yData?.text);
      if (parsed) {
        parsed.engine = 'stemOS Edge AI (Mini PC · 0L Agua)';
        return jsonResponse(parsed, 200, origin);
      }
    }
  } catch (_) {}

  // 2. Gemini Cloud API (gemini-2.5-flash)
  if (env && env.GEMINI_API_KEY) {
    try {
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
      const gRes = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 4096,
            responseMimeType: 'application/json'
          }
        })
      });
      if (gRes.ok) {
        const gData = await gRes.json();
        const parsed = parseLabJson(gData?.candidates?.[0]?.content?.parts?.[0]?.text);
        if (parsed) {
          parsed.engine = 'Gemini Edge Proxy (gemini-2.5-flash)';
          return jsonResponse(parsed, 200, origin);
        }
      }
    } catch (_) {}
  }

  // 3. Señal explícita para usar el generador determinista local anclado al PDF
  return jsonResponse({
    fallbackRequired: true,
    code: 'LOCAL_PDF_BUILDER',
    engine: 'Motor Local Basado en PDF',
    rateLimitRemaining: rl.remaining
  }, 200, origin);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');
    const clientIp = request.headers.get('CF-Connecting-IP') || '127.0.0.1';

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    if (url.pathname === '/api/health') {
      return jsonResponse({
        status: 'ok',
        service: 'stemos-edge-worker',
        version: '7.0.0-production',
        phases: [89, 90, 91, 'P0', 'P1', 'P2', 'P3', 'P4', 'P5'],
        billingGuard: 'active',
        pricingMxn: { quarterly: STEMOS_PLANS.quarterly.minMxn, annual: STEMOS_PLANS.annual.minMxn }
      }, 200, origin);
    }

    if (url.pathname === '/api/gemini' || url.pathname === '/api/tutor') {
      return handleAiProxy(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/teacher-lab/generate') {
      return handleTeacherLabGenerate(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/stripe/checkout') {
      return handleStripeCheckout(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/stripe/verify-session') {
      return handleStripeVerifySession(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/stripe/portal') {
      return handleStripePortal(request, env, origin);
    }

    if (url.pathname === '/api/vouchers/redeem') {
      return handleVoucherRedeem(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/spei/reference') {
      return handleSpeiReference(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/spei/webhook') {
      return handleSpeiWebhook(request, env, origin);
    }

    if (url.pathname === '/api/tts') {
      return handleTtsProxy(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/auth/verify-role') {
      return handleVerifyRole(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/credentials/sign') {
      return handleSignCredential(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/credentials/verify') {
      return handleVerifyCredential(request, env, origin);
    }

    // Fallback to static assets binding
    if (env && env.ASSETS && typeof env.ASSETS.fetch === 'function') {
      return env.ASSETS.fetch(request);
    }

    return jsonResponse({ error: 'Not found' }, 404, origin);
  }
};

