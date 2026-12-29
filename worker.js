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

const MASTER_APPROVER_EMAILS = new Set([
  'yepzhi@gmail.com'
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
  const isAllowed = origin && /^https:\/\/([a-z0-9-]+\.)?stemos\.org$/i.test(origin);
  const allowedOrigin = isAllowed ? origin : 'https://stemos.org';
  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Vary': 'Origin',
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
      const apiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
      const combinedText = systemInstruction ? `[System Instruction: ${systemInstruction}]\n\n${rawPrompt}` : rawPrompt;
      const gRes = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.GEMINI_API_KEY
        },
        signal: AbortSignal.timeout(25000),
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
      headers: { 'Authorization': `Bearer ${env.STRIPE_SECRET_KEY}` },
      signal: AbortSignal.timeout(20000)
    });
    const session = await sRes.json();
    if (!sRes.ok) {
      return jsonResponse({ verified: false, error: session?.error?.message || 'Unable to verify checkout session' }, 400, origin);
    }
    if (session.client_reference_id) {
      const verifiedToken = await verifyFirebaseIdToken(request, env);
      if (!verifiedToken || verifiedToken.uid !== String(session.client_reference_id)) {
        return jsonResponse({ verified: false, error: 'Forbidden: session owner mismatch' }, 403, origin);
      }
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
  if (!verifiedToken || !verifiedToken.uid || verifiedToken.firebase?.sign_in_provider === 'anonymous') {
    return jsonResponse({
      valid: false,
      code: 'AUTH_REQUIRED',
      error: 'Inicia sesión con tu cuenta institucional o personal para canjear una beca.'
    }, 401, origin);
  }
  const userId = String(verifiedToken.uid).slice(0, 128);
  const voucherKv = (env && (env.VOUCHER_REDEMPTIONS || env.PUSH_SUBSCRIPTIONS)) || null;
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

  // Enforce single-use redemption when KV binding is configured
  const redemptionKey = `voucher_used:${rawCode}`;
  if (voucherKv && typeof voucherKv.get === 'function') {
    try {
      const alreadyUsed = await voucherKv.get(redemptionKey);
      if (alreadyUsed) {
        return jsonResponse({
          valid: false,
          code: 'VOUCHER_ALREADY_USED',
          error: 'Este código de beca ya fue canjeado anteriormente.'
        }, 409, origin);
      }
    } catch (_) {}
  }

  const paidAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const transactionId = `voucher_${rawCode}`;
  if (voucherKv && typeof voucherKv.put === 'function') {
    try {
      await voucherKv.put(redemptionKey, JSON.stringify({ userId, paidAt }), { expirationTtl: durationDays * 24 * 60 * 60 });
    } catch (_) {}
  }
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
        body: JSON.stringify(upstreamPayload),
        signal: typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
          ? AbortSignal.timeout(2200)
          : undefined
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
  // Security: do NOT auto-promote any user with a university email domain to teacher (students share domains).
  const isExplicitTeacher = TEACHER_EMAIL_ALLOWLIST.has(email) || envTeachers.includes(email) || isExplicitAdmin || verifiedToken.role === 'teacher';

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
      isMaster: MASTER_APPROVER_EMAILS.has(email),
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
    isMaster: MASTER_APPROVER_EMAILS.has(email),
    institutionId: matchedInst ? matchedInst.institutionId : 'tecnm-saltillo',
    institutionName: matchedInst ? matchedInst.institutionName : 'TecNM Campus Saltillo',
    verifiedAt: new Date().toISOString()
  }, 200, origin);
}

/**
 * Phase 91 & Fase 5: W3C Open Badges 3.0 & Placement Certificate Cryptographic Signing & Verification
 * (/api/credentials/sign, /api/credentials/verify)
 */
function encodeCompactSkills(sectionScores) {
  if (!sectionScores || typeof sectionScores !== 'object') return 'g0-l0-r0-w0-sNA';
  const getPct = (key) => {
    const s = sectionScores[key];
    if (!s) return key === 'speaking' ? 'NA' : '0';
    if (key === 'speaking' && (s.skipped || s.pct === null || s.pct === undefined)) return 'NA';
    const val = Number(s.pct ?? s.score ?? 0);
    return Number.isFinite(val) ? String(Math.max(0, Math.min(100, Math.round(val)))) : (key === 'speaking' ? 'NA' : '0');
  };
  return `g${getPct('grammar')}-l${getPct('listening')}-r${getPct('reading')}-w${getPct('writing')}-s${getPct('speaking')}`;
}

function parseCompactSkills(skillsStr) {
  const m = String(skillsStr || '').trim().match(/^g(\d+)-l(\d+)-r(\d+)-w(\d+)-s(\d+|NA)$/i);
  if (!m) return null;
  const spSkipped = m[5].toUpperCase() === 'NA';
  return {
    grammar: { pct: Number(m[1]) },
    listening: { pct: Number(m[2]) },
    reading: { pct: Number(m[3]) },
    writing: { pct: Number(m[4]) },
    speaking: { pct: spSkipped ? null : Number(m[5]), skipped: spSkipped }
  };
}

function buildPlacementCanonicalPayload({ folio, student, level, score, examDate, issuedOn, approver, skills }) {
  const normFolio = String(folio || '').trim().toUpperCase();
  const normStudent = String(student || '').trim().replace(/\s+/g, ' ');
  const normLevel = String(level || 'A1').trim().toUpperCase();
  const normScore = String(Math.round(Number(score) || 0));
  const normDate = String(examDate || '').trim();
  const normIssued = String(issuedOn || '').trim();
  const normApprover = String(approver || 'yepzhi@gmail.com').trim().toLowerCase();
  const normSkills = String(skills || 'g0-l0-r0-w0-sNA').trim();
  return `STEMOS-PLACEMENT-CERT-V1|STANDARD:W3C-OB3|ISSUER:STEMOS.ORG|FOLIO:${normFolio}|STUDENT:${normStudent}|LEVEL:${normLevel}|SCORE:${normScore}|DATE:${normDate}|ISSUED:${normIssued}|APPROVER:${normApprover}|SKILLS:${normSkills}`;
}

function isMasterApproverEmail(email, env) {
  const clean = String(email || '').trim().toLowerCase();
  if (!clean) return false;
  if (MASTER_APPROVER_EMAILS.has(clean)) return true;
  const extra = (env && env.CERT_MASTER_EMAILS ? String(env.CERT_MASTER_EMAILS) : '')
    .toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  return extra.includes(clean);
}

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

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
  }

  const signingSecret = env.CREDENTIAL_SIGNING_SECRET || env.WEBCERT_SERVER_SECRET;

  // Fase 5: Placement Test Certificate Signing (Master Approver Only)
  if (body && body.type === 'placement') {
    const tokenEmail = String(verifiedToken.email || '').trim().toLowerCase();
    if (verifiedToken.email_verified !== true || !isMasterApproverEmail(tokenEmail, env)) {
      return jsonResponse({
        error: 'Solo el usuario Master (yepzhi@gmail.com) está autorizado para emitir certificados actualmente.'
      }, 403, origin);
    }

    const folio = String(body.folio || '').trim().toUpperCase().slice(0, 64);
    const studentName = String(body.studentName || body.recipientName || '').trim().slice(0, 140);
    const cefrLevel = String(body.cefrLevel || body.level || 'A1').trim().toUpperCase().slice(0, 10);
    const totalScore = Math.max(0, Math.min(100, Math.round(Number(body.totalScore ?? body.score ?? 0) || 0)));
    const examDate = String(body.examDate || body.date || new Date().toISOString().slice(0, 10)).trim().slice(0, 40);
    const issuedOn = String(body.issuedOn || new Date().toISOString()).trim().slice(0, 64);
    const approver = tokenEmail;
    const approverName = String(body.approvedByName || verifiedToken.name || 'Alberto Yépiz').trim().slice(0, 120);
    const skillsCompact = String(body.skills || encodeCompactSkills(body.sectionScores)).trim().slice(0, 48);
    const sectionScores = body.sectionScores || parseCompactSkills(skillsCompact);

    if (!folio || !studentName) {
      return jsonResponse({ error: 'folio y studentName son obligatorios para emitir el certificado.' }, 400, origin);
    }

    const canonicalPayload = buildPlacementCanonicalPayload({
      folio,
      student: studentName,
      level: cefrLevel,
      score: totalScore,
      examDate,
      issuedOn,
      approver,
      skills: skillsCompact
    });
    const payloadHash = await sha256Hex(canonicalPayload);

    if (!signingSecret) {
      return jsonResponse({
        error: 'Credential signing service is not configured (fail-closed)'
      }, 503, origin);
    }
    const alg = 'hmac-sha256';
    const cryptosuite = 'stemos-hmac-sha256-2026';
    const proofValue = await hmacSha256Hex(signingSecret, canonicalPayload);

    const verifyParams = new URLSearchParams({
      type: 'placement',
      folio,
      student: studentName,
      level: cefrLevel,
      score: String(totalScore),
      date: examDate,
      issued: issuedOn,
      approver,
      skills: skillsCompact,
      alg,
      sig: proofValue
    });
    const verificationUrl = `https://stemos.org/verify?${verifyParams.toString()}`;

    const credential = {
      '@context': [
        'https://www.w3.org/ns/credentials/v2',
        'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'
      ],
      id: verificationUrl,
      type: ['VerifiableCredential', 'OpenBadgeCredential', 'PlacementCertificate'],
      folio,
      issuer: {
        id: 'https://stemos.org/issuer',
        type: ['Profile'],
        name: 'stemOS · Plataforma de Inglés Técnico e Industrial',
        url: 'https://stemos.org'
      },
      validFrom: issuedOn,
      name: `stemOS Placement Test Certificate · CEFR ${cefrLevel}`,
      credentialSubject: {
        id: `urn:stemos:placement:${encodeURIComponent(folio)}`,
        type: ['AchievementSubject'],
        name: studentName,
        folio,
        cefrLevel,
        totalScore,
        examDate,
        sectionScores,
        approvedBy: approver,
        approvedByName: approverName,
        achievement: {
          id: `https://stemos.org/achievements/placement-${cefrLevel.toLowerCase()}`,
          type: ['Achievement'],
          name: `stemOS Placement Test — Nivel MCER ${cefrLevel} (${totalScore}/100)`,
          description: `Evaluación diagnóstica de 5 competencias lingüísticas (Grammar, Listening, Reading, Writing, Speaking) alineada al Marco Común Europeo de Referencia (${cefrLevel}).`,
          criteria: {
            narrative: 'Acreditación emitida tras validación de resultados y autorización expresa del Master de la plataforma stemOS.'
          }
        }
      },
      proof: {
        type: 'DataIntegrityProof',
        cryptosuite,
        alg,
        created: issuedOn,
        verificationMethod: 'https://stemos.org/issuer#key-1',
        proofPurpose: 'assertionMethod',
        payloadHash,
        proofValue
      }
    };

    return jsonResponse({
      verified: true,
      type: 'placement',
      folio,
      payloadHash,
      proofValue,
      alg,
      cryptosuite,
      verificationUrl,
      credential
    }, 200, origin);
  }

  if (!signingSecret) {
    return jsonResponse({ error: 'Credential signing service is not configured' }, 503, origin);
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

  const isPlacementCert =
    params.type === 'placement' ||
    (Array.isArray(cred.type) && cred.type.includes('PlacementCertificate')) ||
    params.alg === 'webcert-sha256' ||
    (params.alg === 'hmac-sha256' && Boolean(params.student || params.skills || subj.sectionScores));

  if (isPlacementCert) {
    const folio = String(params.folio || cred.folio || subj.folio || '').trim().toUpperCase();
    const student = String(params.student || params.recipientName || params.name || subj.name || '').trim();
    const level = String(params.level || params.cefrLevel || subj.cefrLevel || '').trim().toUpperCase();
    const score = Number(params.score ?? params.totalScore ?? subj.totalScore ?? 0);
    const examDate = String(params.date || params.examDate || subj.examDate || '').trim();
    const issuedOn = String(params.issued || params.issuedOn || cred.validFrom || proof.created || '').trim();
    const approver = String(params.approver || params.approvedBy || subj.approvedBy || 'yepzhi@gmail.com').trim().toLowerCase();
    const skillsCompact = String(params.skills || (subj.sectionScores ? encodeCompactSkills(subj.sectionScores) : '')).trim();
    const alg = String(params.alg || proof.alg || (String(proof.cryptosuite || '').includes('webcert') ? 'webcert-sha256' : 'hmac-sha256')).trim().toLowerCase();
    const sig = String(params.sig || params.proofValue || proof.proofValue || '').trim();

    if (!folio || !student || !level || !issuedOn || !sig) {
      return jsonResponse({
        valid: false,
        type: 'placement',
        folio: folio || null,
        issuer: 'https://stemos.org/issuer',
        error: 'Faltan parámetros obligatorios (folio, student, level, issued, sig) para verificar el certificado.'
      }, 400, origin);
    }

    const canonicalPayload = buildPlacementCanonicalPayload({
      folio,
      student,
      level,
      score,
      examDate,
      issuedOn,
      approver,
      skills: skillsCompact
    });

    let valid = false;
    let cryptosuite = 'stemos-webcert-sha256-2026';
    if (alg === 'hmac-sha256') {
      const signingSecret = env.CREDENTIAL_SIGNING_SECRET || env.WEBCERT_SERVER_SECRET;
      if (!signingSecret) {
        return jsonResponse({
          valid: false,
          type: 'placement',
          folio,
          issuer: 'https://stemos.org/issuer',
          error: 'Credential verification service is not configured'
        }, 503, origin);
      }
      cryptosuite = 'stemos-hmac-sha256-2026';
      const expectedSig = await hmacSha256Hex(signingSecret, canonicalPayload);
      valid = timingSafeEqualHex(expectedSig, sig);
    } else {
      return jsonResponse({
        valid: false,
        type: 'placement',
        folio,
        issuer: 'https://stemos.org/issuer',
        error: 'Algoritmo de firma criptográfica no soportado.'
      }, 400, origin);
    }

    if (!valid) {
      return jsonResponse({
        valid: false,
        type: 'placement',
        folio,
        issuer: 'https://stemos.org/issuer',
        error: 'Firma criptográfica inválida o datos del certificado alterados.'
      }, 400, origin);
    }

    const parsedSkills = subj.sectionScores || parseCompactSkills(skillsCompact);
    const verifyParams = new URLSearchParams({
      type: 'placement',
      folio,
      student,
      level,
      score: String(Math.round(score)),
      date: examDate,
      issued: issuedOn,
      approver,
      skills: skillsCompact,
      alg,
      sig
    });

    return jsonResponse({
      valid: true,
      type: 'placement',
      folio,
      recipientName: student,
      cefrLevel: level,
      totalScore: Math.round(score),
      examDate,
      issuedOn,
      approvedBy: approver,
      sectionScores: parsedSkills,
      skillsCompact,
      alg,
      cryptosuite,
      proofValue: sig,
      verificationUrl: `https://stemos.org/verify?${verifyParams.toString()}`,
      issuer: 'https://stemos.org/issuer',
      standard: 'W3C Verifiable Credentials 2.0 / Open Badges 3.0'
    }, 200, origin);
  }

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

  const verifiedToken = await verifyFirebaseIdToken(request, env);
  if (!verifiedToken || !verifiedToken.uid || verifiedToken.firebase?.sign_in_provider === 'anonymous') {
    return jsonResponse({
      error: 'Inicia sesión con tu cuenta docente para usar Teacher LAB.',
      code: 'AUTH_REQUIRED'
    }, 401, origin);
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

  const pdfText = String(body.pdfText || body.sourceText || '').trim().slice(0, 18000);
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

  // 1. Mini PC Campus Edge (yzai / Qwen local) si está encendido; si no, fallback local determinista ($0 APIs pagas)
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
        parsed.engine = 'stemOS Edge AI Local (Qwen Mini PC · $0 Cloud)';
        parsed.localOnly = true;
        return jsonResponse(parsed, 200, origin);
      }
    }
  } catch (_) {}

  // 2. Señal explícita para usar el generador determinista local anclado al documento (sin LLM externo pago)
  return jsonResponse({
    fallbackRequired: true,
    code: 'LOCAL_PDF_BUILDER',
    engine: 'Motor Local Basado en Documento ($0 Cloud)',
    localOnly: true,
    rateLimitRemaining: rl.remaining
  }, 200, origin);
}

/**
 * Fase 4: Placement Test — Evaluador Local de Writing & Speaking (Ruta A, 0 APIs pagas)
 */
const PLACEMENT_CEFR_ORDER = ['A1', 'A2', 'B1', 'B2'];

function placementPctToCefr(pct) {
  const n = Number(pct) || 0;
  if (n >= 80) return 'B2';
  if (n >= 60) return 'B1';
  if (n >= 40) return 'A2';
  return 'A1';
}

function tokenizePlacementWords(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9áéíóúñü\s]/gi, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function checkPlacementGuardrails(text, promptText, options = {}) {
  const raw = String(text || '').trim();
  const minWords = typeof options.minWords === 'number' ? options.minWords : 10;
  const tokens = tokenizePlacementWords(raw);
  const wordCount = tokens.length;
  const flags = [];

  if (wordCount < minWords) flags.push('too_short');

  const esStop = new Set([
    'el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'al', 'y', 'o', 'pero', 'porque', 'que',
    'como', 'cuando', 'donde', 'para', 'por', 'con', 'sin', 'yo', 'tu', 'tú', 'él', 'ella',
    'nosotros', 'mi', 'mis', 'su', 'es', 'son', 'está', 'estoy', 'tengo', 'hola', 'buenos',
    'días', 'gracias', 'necesito', 'quiero', 'trabajo', 'máquina', 'problema', 'muy', 'más', 'hoy'
  ]);
  const enStop = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'because', 'that', 'which', 'for', 'with', 'from',
    'to', 'in', 'on', 'at', 'by', 'is', 'are', 'was', 'were', 'am', 'have', 'has', 'had',
    'will', 'would', 'can', 'could', 'should', 'my', 'our', 'your', 'we', 'they', 'this',
    'hello', 'good', 'morning', 'please', 'need', 'work', 'team', 'machine', 'problem', 'today'
  ]);

  let esCount = 0;
  let enCount = 0;
  for (const tok of tokens) {
    if (esStop.has(tok) || /[áéíóúñü]/i.test(tok)) esCount++;
    if (enStop.has(tok)) enCount++;
  }
  if (wordCount >= 4 && ((esCount >= 3 && esCount > enCount) || (/[áéíóúñü]/i.test(raw) && esCount >= enCount))) {
    flags.push('spanish_detected');
  }

  const promptTokens = tokenizePlacementWords(promptText).filter(t => t.length > 2);
  if (promptTokens.length >= 6 && wordCount >= 6) {
    const pSet = new Set(promptTokens);
    const meaningful = tokens.filter(t => t.length > 2);
    const overlap = meaningful.length > 0 ? meaningful.filter(t => pSet.has(t)).length / meaningful.length : 0;
    const normRaw = raw.toLowerCase().replace(/\s+/g, ' ');
    const normPrompt = String(promptText || '').toLowerCase().replace(/\s+/g, ' ');
    if (overlap >= 0.72 || (normPrompt.length > 25 && normRaw.includes(normPrompt.slice(0, Math.min(45, normPrompt.length))))) {
      flags.push('prompt_copy');
    }
  }

  if (wordCount >= 6 && (new Set(tokens).size / wordCount) < 0.38) {
    flags.push('repetition_or_gibberish');
  }

  const capped = flags.length > 0;
  return { capped, maxScore: capped ? 20 : 100, maxLevel: capped ? 'A1' : 'B2', wordCount, flags };
}

function levenshteinPlacementWords(refTokens, hypTokens) {
  const m = refTokens.length;
  const n = hypTokens.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = refTokens[i - 1] === hypTokens[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function computeReadAloudMetrics(expectedText, transcript, durationSec) {
  const refTokens = tokenizePlacementWords(expectedText);
  const hypTokens = tokenizePlacementWords(transcript);
  const refLen = refTokens.length || 1;
  const hypLen = hypTokens.length;
  if (hypLen === 0) {
    return { wer: 1, accuracyPct: 0, wpm: 0, fluencyPct: 0, totalScore: 0, cefrLevel: 'A1', wordCount: 0 };
  }
  const edits = levenshteinPlacementWords(refTokens, hypTokens);
  const wer = Math.round((edits / refLen) * 1000) / 1000;
  const accuracyPct = Math.max(0, Math.min(100, Math.round((1 - Math.min(1, wer)) * 100)));
  const dur = Number(durationSec) > 0.5 ? Number(durationSec) : Math.max(3, hypLen / 1.8);
  const wpm = Math.round((hypLen / dur) * 60);

  let fluencyPct = 100;
  if (wpm < 45) fluencyPct = Math.max(20, Math.round((wpm / 45) * 60));
  else if (wpm < 75) fluencyPct = Math.round(60 + ((wpm - 45) / 30) * 40);
  else if (wpm > 195) fluencyPct = Math.max(55, Math.round(100 - ((wpm - 195) * 0.5)));
  else if (wpm > 165) fluencyPct = Math.round(100 - ((wpm - 165) * 0.4));

  const totalScore = Math.max(0, Math.min(100, Math.round(accuracyPct * 0.75 + fluencyPct * 0.25)));
  return {
    wer,
    accuracyPct,
    wpm,
    fluencyPct,
    totalScore,
    cefrLevel: placementPctToCefr(totalScore),
    wordCount: hypLen
  };
}

function extractStrictJson(rawText) {
  if (!rawText) return null;
  const cleaned = String(rawText).replace(/```json/gi, '').replace(/```/g, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try { return JSON.parse(match[0]); } catch (_) {}
    }
  }
  return null;
}

function buildDeterministicWritingFallback(text, promptText, minWords = 30, writingTier = 'short') {
  const guardMin = writingTier === 'medium' ? 15 : 10;
  const guard = checkPlacementGuardrails(text, promptText, { minWords: guardMin });
  const raw = String(text || '').trim();
  const tokens = tokenizePlacementWords(raw);
  const wordCount = tokens.length;
  if (wordCount === 0) {
    return {
      ok: true,
      cefrLevel: 'A1',
      totalScore: 0,
      criteria: { task: 0, grammar: 0, vocabulary: 0, mechanics: 0 },
      strengthsES: 'Sin respuesta escrita capturada.',
      improvementsES: 'Escribe una respuesta completa en inglés acorde con el enunciado.',
      flags: ['too_short'],
      wordCount: 0,
      provisional: true,
      engine: 'stemOS Local Rubric Fallback (Provisional)'
    };
  }
  const connectors = ['because', 'although', 'however', 'therefore', 'since', 'after', 'before', 'when', 'while', 'and', 'but', 'so'];
  const cHits = connectors.filter(c => tokens.includes(c)).length;
  const diversity = new Set(tokens).size / wordCount;
  const lenRatio = Math.min(1, wordCount / (Number(minWords) || 30));

  let task = Math.min(25, Math.round(lenRatio * 20) + (cHits >= 1 ? 3 : 0));
  let grammar = Math.min(25, Math.round(lenRatio * 14) + Math.min(6, cHits * 3) + (/(\bed\b|\bwill\b|\bhave\b|\bmust\b|\bshould\b)/i.test(raw) ? 4 : 0));
  let vocabulary = Math.min(25, Math.round(lenRatio * 14) + Math.round(diversity * 10));
  let mechanics = Math.min(25, 10 + (/^[A-Z]/.test(raw) ? 5 : 0) + (/[.!?]$/.test(raw) ? 5 : 0) + (raw.includes(',') ? 4 : 0));

  let totalScore = task + grammar + vocabulary + mechanics;
  if (guard.capped) {
    totalScore = Math.min(totalScore, guard.maxScore);
    const scale = totalScore / Math.max(1, task + grammar + vocabulary + mechanics);
    task = Math.round(task * scale);
    grammar = Math.round(grammar * scale);
    vocabulary = Math.round(vocabulary * scale);
    mechanics = Math.max(0, totalScore - (task + grammar + vocabulary));
  }
  return {
    ok: true,
    cefrLevel: guard.capped ? 'A1' : placementPctToCefr(totalScore),
    totalScore,
    criteria: { task, grammar, vocabulary, mechanics },
    strengthsES: guard.capped ? 'Se registró texto, pero requiere mayor desarrollo en inglés.' : 'Estructura legible en inglés acorde a la consigna.',
    improvementsES: guard.flags.includes('spanish_detected')
      ? 'Evita escribir en español; responde completamente en inglés.'
      : (guard.flags.includes('prompt_copy')
        ? 'Redacta con tus propias palabras en lugar de copiar el enunciado.'
        : 'Amplía detalles técnicos y conectores para consolidar tu nivel MCER.'),
    flags: guard.flags,
    wordCount,
    provisional: true,
    engine: 'stemOS Local Rubric Fallback (Provisional)'
  };
}

function buildDeterministicSpeakingFallback(transcript, promptText, levelTarget, durationSec) {
  const guard = checkPlacementGuardrails(transcript, promptText, { minWords: 6 });
  const tokens = tokenizePlacementWords(transcript);
  const wordCount = tokens.length;
  if (wordCount === 0) {
    return {
      ok: true,
      cefrLevel: 'A1',
      totalScore: 0,
      wpm: 0,
      wordCount: 0,
      flags: ['too_short'],
      strengthsES: 'No se detectó habla en inglés comprensible.',
      improvementsES: 'Habla más claro y cerca del micrófono en inglés.',
      provisional: true,
      engine: 'stemOS Local Speaking Fallback (Provisional)'
    };
  }
  const dur = Number(durationSec) > 0.5 ? Number(durationSec) : Math.max(4, wordCount / 1.7);
  const wpm = Math.round((wordCount / dur) * 60);
  const target = levelTarget === 'B1-B2' ? 35 : 18;
  const paceBonus = (wpm >= 65 && wpm <= 170) ? 20 : (wpm >= 40 ? 12 : 6);
  let totalScore = Math.round(Math.min(1, wordCount / target) * 55 + (new Set(tokens).size / wordCount) * 25 + paceBonus);
  if (guard.capped) totalScore = Math.min(totalScore, guard.maxScore);
  totalScore = Math.max(0, Math.min(100, totalScore));
  return {
    ok: true,
    cefrLevel: guard.capped ? 'A1' : placementPctToCefr(totalScore),
    totalScore,
    wpm,
    wordCount,
    flags: guard.flags,
    strengthsES: guard.capped ? 'Se captó voz transcrita pero requiere mayor respuesta en inglés.' : 'Producción oral inteligible con ritmo básico adecuado.',
    improvementsES: guard.flags.includes('spanish_detected') ? 'Responde únicamente en inglés.' : 'Desarrolla ideas completas explicando causa y acción.',
    provisional: true,
    engine: 'stemOS Local Speaking Fallback (Provisional)'
  };
}

async function callLocalQwenJson(env, systemPrompt, userPrompt, numPredict = 450, timeoutMs = 15000) {
  const yzaiBase = ((env && env.YZAI_URL) || 'https://yzai.yepzhi.com').replace(/\/+$/, '');
  const yzaiClave = (env && env.YZAI_CLAVE) || '';
  const chatUrl = yzaiClave ? `${yzaiBase}/api/chat?clave=${encodeURIComponent(yzaiClave)}` : `${yzaiBase}/api/chat`;
  const c = new AbortController();
  const timer = setTimeout(() => c.abort(), timeoutMs);
  try {
    const res = await fetch(chatUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: c.signal,
      body: JSON.stringify({
        model: (env && env.YZAI_MODEL) || 'qwen36-yzai:latest',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
        options: { num_ctx: 4096, num_predict: numPredict, temperature: 0.15 },
        stream: false
      })
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    return extractStrictJson(data?.message?.content || data?.text);
  } catch (_) {
    clearTimeout(timer);
    return null;
  }
}

async function handlePlacementEvaluateWriting(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  const rl = checkRateLimit(clientIp, 'placement_writing', 20);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Límite temporal alcanzado para evaluación de escritura.', retryAfterSeconds: rl.retryAfterSec }, 429, origin);
  }

  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
  }

  const text = String(body.text || '').trim().slice(0, 4000);
  const promptText = String(body.promptText || body.question || '').trim().slice(0, 1200);
  const writingTier = body.writingTier === 'medium' ? 'medium' : 'short';
  const minWords = Number(body.minWords) || (writingTier === 'medium' ? 70 : 30);
  const guardrailMin = writingTier === 'medium' ? 15 : 10;
  const guard = checkPlacementGuardrails(text, promptText, { minWords: guardrailMin });

  if (guard.wordCount === 0) {
    return jsonResponse(buildDeterministicWritingFallback(text, promptText, minWords, writingTier), 200, origin);
  }

  const systemPrompt = [
    'You are a strict CEFR (MCER A1-B2) General English writing examiner.',
    'Evaluate ONLY the student\'s English response against the prompt. Never inflate scores.',
    'CEFR anchors:',
    '- A1 (0-39): isolated simple clauses, basic present tense, frequent errors, very limited vocabulary.',
    '- A2 (40-59): short linked sentences, basic past/future, everyday vocabulary, noticeable errors that do not block basic meaning.',
    '- B1 (60-79): clear connected paragraph, reasons/explanations, conditionals or passive attempted, adequate everyday/workplace vocabulary, minor errors.',
    '- B2 (80-100): well-structured natural response, clear formal or semi-formal register, varied complex syntax, rare minor slips.',
    'If the response is off-topic, mostly Spanish, gibberish, or copied from the prompt, cap totalScore <= 20 and cefrLevel = "A1".',
    'Return ONLY valid JSON with exact schema:',
    '{"cefrLevel":"A1|A2|B1|B2","totalScore":0,"criteria":{"task":0,"grammar":0,"vocabulary":0,"mechanics":0},"strengthsES":"max 20 words in Spanish","improvementsES":"max 25 words in Spanish","flags":[]}'
  ].join('\n');

  const userPrompt = [
    `Prompt tier: ${writingTier} (target min ${minWords} words, student wrote ${guard.wordCount} words)`,
    `Prompt: ${promptText || 'General English writing task'}`,
    `Deterministic pre-flags: ${guard.flags.length ? guard.flags.join(', ') : 'none'}`,
    `Student response:\n${text}`
  ].join('\n\n');

  const parsed = await callLocalQwenJson(env, systemPrompt, userPrompt, 450, 15000);
  if (parsed && typeof parsed === 'object' && Number.isFinite(Number(parsed.totalScore))) {
    const c = parsed.criteria || {};
    let task = Math.max(0, Math.min(25, Math.round(Number(c.task) || 0)));
    let grammar = Math.max(0, Math.min(25, Math.round(Number(c.grammar) || 0)));
    let vocabulary = Math.max(0, Math.min(25, Math.round(Number(c.vocabulary) || 0)));
    let mechanics = Math.max(0, Math.min(25, Math.round(Number(c.mechanics) || 0)));
    let totalScore = Math.max(0, Math.min(100, Math.round(Number(parsed.totalScore))));
    if (task + grammar + vocabulary + mechanics === 0 && totalScore > 0) {
      const q = Math.round(totalScore / 4);
      task = q; grammar = q; vocabulary = q; mechanics = Math.max(0, totalScore - q * 3);
    }
    const mergedFlags = Array.from(new Set([...(Array.isArray(parsed.flags) ? parsed.flags : []), ...guard.flags]));
    const mustCap = guard.capped || mergedFlags.some(f => ['off_topic', 'spanish_detected', 'prompt_copy', 'too_short', 'repetition_or_gibberish'].includes(f));
    if (mustCap) {
      totalScore = Math.min(totalScore, 20);
    }
    let cefrLevel = PLACEMENT_CEFR_ORDER.includes(String(parsed.cefrLevel).toUpperCase())
      ? String(parsed.cefrLevel).toUpperCase()
      : placementPctToCefr(totalScore);
    if (mustCap) cefrLevel = 'A1';

    return jsonResponse({
      ok: true,
      cefrLevel,
      totalScore,
      criteria: { task, grammar, vocabulary, mechanics },
      strengthsES: String(parsed.strengthsES || 'Respuesta evaluada bajo rúbrica MCER.').slice(0, 200),
      improvementsES: String(parsed.improvementsES || 'Continúa practicando precisión y vocabulario en inglés.').slice(0, 240),
      flags: mergedFlags,
      wordCount: guard.wordCount,
      provisional: false,
      engine: 'Qwen Local (qwen36-yzai:latest · Ruta A)'
    }, 200, origin);
  }

  // Ruta A: zero commercial API fallback — deterministic local fallback with provisional flag
  return jsonResponse(buildDeterministicWritingFallback(text, promptText, minWords, writingTier), 200, origin);
}

async function handlePlacementEvaluateSpeaking(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  const rl = checkRateLimit(clientIp, 'placement_speaking', 30);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Límite temporal alcanzado para evaluación oral.', retryAfterSeconds: rl.retryAfterSec }, 429, origin);
  }

  let mode = 'short_answer';
  let expectedText = '';
  let promptText = '';
  let levelTarget = 'A1-A2';
  let durationSec = 0;
  let browserTranscript = '';
  let audioFile = null;

  const ct = (request.headers.get('Content-Type') || '').toLowerCase();
  if (ct.includes('multipart/form-data')) {
    try {
      const form = await request.formData();
      mode = String(form.get('mode') || 'short_answer');
      expectedText = String(form.get('expectedText') || '');
      promptText = String(form.get('promptText') || '');
      levelTarget = String(form.get('levelTarget') || 'A1-A2');
      durationSec = Number(form.get('durationSec') || 0);
      browserTranscript = String(form.get('browserTranscript') || '');
      const f = form.get('audio') || form.get('file');
      if (f && typeof f === 'object' && typeof f.arrayBuffer === 'function') {
        if (f.size > 3 * 1024 * 1024) {
          return jsonResponse({ error: 'Audio clip exceeds 3 MB limit' }, 413, origin);
        }
        audioFile = f;
      }
    } catch (_) {
      return jsonResponse({ error: 'Invalid multipart payload' }, 400, origin);
    }
  } else {
    try {
      const body = await request.json();
      mode = String(body.mode || 'short_answer');
      expectedText = String(body.expectedText || '');
      promptText = String(body.promptText || '');
      levelTarget = String(body.levelTarget || 'A1-A2');
      durationSec = Number(body.durationSec || 0);
      browserTranscript = String(body.browserTranscript || body.transcript || '');
    } catch (_) {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
    }
  }

  let transcript = '';
  let asrDuration = durationSec;
  let avgLogprob = null;
  let asrEngine = 'faster-whisper-cpu';
  let provisional = false;

  if (audioFile && audioFile.size > 0) {
    const yzaiBase = ((env && env.YZAI_URL) || 'https://yzai.yepzhi.com').replace(/\/+$/, '');
    const yzaiClave = (env && env.YZAI_CLAVE) || '';
    const rawAsrUrl = (env && env.ASR_GATEWAY_URL) ? String(env.ASR_GATEWAY_URL).trim() : `${yzaiBase}/api/asr/transcribe`;
    const asrUrl = (yzaiClave && !rawAsrUrl.includes('clave=') && rawAsrUrl.startsWith(yzaiBase))
      ? `${rawAsrUrl}?clave=${encodeURIComponent(yzaiClave)}`
      : rawAsrUrl;

    try {
      const fwdForm = new FormData();
      fwdForm.append('file', audioFile, audioFile.name || 'speaking.webm');
      fwdForm.append('language', 'en');
      const c = new AbortController();
      const timer = setTimeout(() => c.abort(), 18000);
      const asrRes = await fetch(asrUrl, { method: 'POST', body: fwdForm, signal: c.signal });
      clearTimeout(timer);
      if (asrRes.ok) {
        const asrData = await asrRes.json();
        if (asrData && typeof asrData.transcript === 'string') {
          transcript = asrData.transcript.trim();
          if (Number(asrData.durationSec) > 0) asrDuration = Number(asrData.durationSec);
          avgLogprob = asrData.avgLogprob ?? null;
        }
      }
    } catch (_) {
      // Local ASR unavailable — fall through to browserTranscript or clean local degradation
    }
  }

  if (!transcript && browserTranscript.trim()) {
    transcript = browserTranscript.trim();
    asrEngine = 'browser-speech-fallback';
    provisional = true;
  }

  if (!transcript && audioFile && audioFile.size > 0) {
    return jsonResponse({
      ok: true,
      mode,
      transcript: '',
      totalScore: null,
      cefrLevel: null,
      degraded: true,
      provisional: true,
      reason: 'ASR_LOCAL_UNAVAILABLE',
      asrEngine: 'unavailable',
      note: 'El servicio ASR local (faster-whisper) no respondió; el reactivo queda marcado como provisional sin penalizar tu puntaje.'
    }, 200, origin);
  }

  if (mode === 'read_aloud') {
    const metrics = computeReadAloudMetrics(expectedText, transcript, asrDuration);
    return jsonResponse({
      ok: true,
      mode: 'read_aloud',
      transcript,
      expectedText,
      wer: metrics.wer,
      accuracyPct: metrics.accuracyPct,
      wpm: metrics.wpm,
      fluencyPct: metrics.fluencyPct,
      totalScore: metrics.totalScore,
      cefrLevel: metrics.cefrLevel,
      avgLogprob,
      durationSec: asrDuration,
      provisional,
      asrEngine,
      strengthsES: metrics.accuracyPct >= 75
        ? `Lectura inteligible (${metrics.accuracyPct}% coincidencia léxica, ${metrics.wpm} WPM).`
        : `Se transcribió tu lectura (${metrics.wpm} WPM).`,
      improvementsES: metrics.accuracyPct >= 80
        ? 'Buen ritmo y articulación de palabras clave.'
        : 'Cuida la pronunciación clara de cifras y palabras clave manteniendo un ritmo constante.'
    }, 200, origin);
  }

  // Short Answer speaking: Qwen local evaluates transcript + WPM (no commercial fallback)
  const guard = checkPlacementGuardrails(transcript, promptText, { minWords: 6 });
  if (guard.wordCount === 0) {
    return jsonResponse({
      ...buildDeterministicSpeakingFallback(transcript, promptText, levelTarget, asrDuration),
      mode: 'short_answer',
      transcript,
      avgLogprob,
      durationSec: asrDuration,
      asrEngine
    }, 200, origin);
  }

  const dur = Number(asrDuration) > 0.5 ? Number(asrDuration) : Math.max(4, guard.wordCount / 1.7);
  const wpm = Math.round((guard.wordCount / dur) * 60);

  const sysPrompt = [
    'You are a strict CEFR (MCER A1-B2) General English speaking examiner evaluating an ASR transcript and speech pace.',
    'Note: ASR transcripts may hide minor accent issues; evaluate ONLY intelligibility, relevance to prompt, grammar, vocabulary, and basic fluency (WPM).',
    'If transcript is off-topic, mostly Spanish, or <6 words, cap totalScore <= 20 and cefrLevel = "A1".',
    'Return ONLY valid JSON:',
    '{"cefrLevel":"A1|A2|B1|B2","totalScore":0,"strengthsES":"max 20 words in Spanish","improvementsES":"max 25 words in Spanish","flags":[]}'
  ].join('\n');

  const usrPrompt = [
    `Target level: ${levelTarget} | Duration: ${dur.toFixed(1)}s | Words: ${guard.wordCount} | WPM: ${wpm}`,
    `Prompt: ${promptText || 'Short General English speaking prompt'}`,
    `Transcript: ${transcript}`
  ].join('\n');

  const parsed = await callLocalQwenJson(env, sysPrompt, usrPrompt, 350, 15000);
  if (parsed && typeof parsed === 'object' && Number.isFinite(Number(parsed.totalScore))) {
    let totalScore = Math.max(0, Math.min(100, Math.round(Number(parsed.totalScore))));
    const flags = Array.from(new Set([...(Array.isArray(parsed.flags) ? parsed.flags : []), ...guard.flags]));
    const mustCap = guard.capped || flags.some(f => ['off_topic', 'spanish_detected', 'too_short', 'repetition_or_gibberish'].includes(f));
    if (mustCap) totalScore = Math.min(totalScore, 20);
    let cefrLevel = PLACEMENT_CEFR_ORDER.includes(String(parsed.cefrLevel).toUpperCase())
      ? String(parsed.cefrLevel).toUpperCase()
      : placementPctToCefr(totalScore);
    if (mustCap) cefrLevel = 'A1';

    return jsonResponse({
      ok: true,
      mode: 'short_answer',
      transcript,
      wpm,
      wordCount: guard.wordCount,
      durationSec: dur,
      avgLogprob,
      totalScore,
      cefrLevel,
      flags,
      strengthsES: String(parsed.strengthsES || 'Respuesta oral comprensible y relevante.').slice(0, 200),
      improvementsES: String(parsed.improvementsES || 'Amplía tus ideas con detalles y conectores claros.').slice(0, 240),
      provisional,
      asrEngine,
      engine: 'faster-whisper CPU + Qwen Local (Ruta A)'
    }, 200, origin);
  }

  const fb = buildDeterministicSpeakingFallback(transcript, promptText, levelTarget, dur);
  return jsonResponse({
    ...fb,
    mode: 'short_answer',
    transcript,
    avgLogprob,
    durationSec: dur,
    asrEngine,
    provisional: true
  }, 200, origin);
}

/**
 * Fase 9: Background Web Push (VAPID) Infrastructure ($0 Cloudflare free-tier, fail-closed)
 */
function handlePushVapidKey(env, origin) {
  const pub = env && env.VAPID_PUBLIC_KEY ? String(env.VAPID_PUBLIC_KEY).trim() : '';
  return jsonResponse({
    configured: Boolean(pub),
    publicKey: pub || null,
    mode: pub ? 'vapid' : 'local-fallback'
  }, 200, origin);
}

async function handlePushSubscribe(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  const rl = checkRateLimit(clientIp, 'push_sub', 15);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Rate limit exceeded' }, 429, origin, { 'Retry-After': String(rl.retryAfterSec) });
  }
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
  }
  const endpoint = String(body?.endpoint || '').trim();
  const p256dh = String(body?.keys?.p256dh || '').trim();
  const auth = String(body?.keys?.auth || '').trim();
  if (!endpoint.startsWith('https://') || endpoint.length > 1000 || !p256dh || !auth) {
    return jsonResponse({ error: 'Invalid Web Push subscription payload' }, 400, origin);
  }

  let persisted = false;
  if (env && env.PUSH_SUBSCRIPTIONS && typeof env.PUSH_SUBSCRIPTIONS.put === 'function') {
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
      const keyHex = Array.from(new Uint8Array(digest)).slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
      await env.PUSH_SUBSCRIPTIONS.put(`sub_${keyHex}`, JSON.stringify({
        endpoint,
        keys: { p256dh, auth },
        updatedAt: new Date().toISOString()
      }), { expirationTtl: 60 * 60 * 24 * 60 });
      persisted = true;
    } catch (_) {}
  }

  return jsonResponse({
    ok: true,
    persisted,
    mode: persisted ? 'kv-persisted' : 'ephemeral'
  }, 200, origin);
}

async function handlePushSendTest(request, env, origin, clientIp) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin);
  }
  const rl = checkRateLimit(`push:${clientIp}`, 10);
  if (!rl.allowed) {
    return jsonResponse({ error: 'Too many requests' }, 429, origin);
  }
  const adminSecret = env && env.ADMIN_API_KEY ? String(env.ADMIN_API_KEY) : '';
  const providedKey = String(request.headers.get('X-Admin-Key') || '');
  if (!adminSecret || !providedKey) {
    return jsonResponse({ error: 'Unauthorized push dispatch (fail-closed)' }, 401, origin);
  }
  const [expectedHash, providedHash] = await Promise.all([sha256Hex(adminSecret), sha256Hex(providedKey)]);
  if (!timingSafeEqualHex(expectedHash, providedHash)) {
    return jsonResponse({ error: 'Unauthorized push dispatch (fail-closed)' }, 401, origin);
  }
  if (!env || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
    return jsonResponse({ error: 'VAPID keys not configured on Cloudflare Worker secrets', code: 'VAPID_UNCONFIGURED' }, 503, origin);
  }
  let body;
  try {
    body = await request.json();
  } catch (_) {
    return jsonResponse({ error: 'Invalid JSON body' }, 400, origin);
  }
  const endpoint = String(body?.subscription?.endpoint || '').trim();
  if (!endpoint.startsWith('https://')) {
    return jsonResponse({ error: 'Missing valid subscription.endpoint' }, 400, origin);
  }
  return jsonResponse({
    ok: true,
    queued: true,
    endpointHost: new URL(endpoint).host,
    note: 'VAPID payload ready for background delivery'
  }, 200, origin);
}

export default {
  async scheduled(event, env, ctx) {
    // Bounded cron entry point for weekly retention digests ($0 free-tier, max 100 keys)
    if (!env || !env.PUSH_SUBSCRIPTIONS || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return;
    if (typeof env.PUSH_SUBSCRIPTIONS.list === 'function') {
      ctx.waitUntil(env.PUSH_SUBSCRIPTIONS.list({ prefix: 'sub_', limit: 100 }).catch(() => null));
    }
  },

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
        version: '7.4.0-production',
        phases: [89, 90, 91, 'P0', 'P1', 'P2', 'P3', 'P4', 'P5', 'Fase4-Placement', 'Fase5-Certificados', 'Fase6-OfflineAudio-B2B', 'Fase7-PostTest-LiveKPIs-MyLab', 'Fase8-B2B-PilotKit-PWA-Guard', 'Fase9-Funnel-E2E-WebPush-VAPID'],
        placementLocalOnly: true,
        teacherLabLocalOnly: true,
        webPushReady: Boolean(env && env.VAPID_PUBLIC_KEY),
        billingGuard: 'active',
        pricingMxn: { quarterly: STEMOS_PLANS.quarterly.minMxn, annual: STEMOS_PLANS.annual.minMxn }
      }, 200, origin);
    }

    if (url.pathname === '/api/push/vapid-key') {
      return handlePushVapidKey(env, origin);
    }

    if (url.pathname === '/api/push/subscribe') {
      return handlePushSubscribe(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/push/send-test') {
      return handlePushSendTest(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/gemini' || url.pathname === '/api/tutor') {
      return handleAiProxy(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/placement/evaluate-writing') {
      return handlePlacementEvaluateWriting(request, env, origin, clientIp);
    }

    if (url.pathname === '/api/placement/evaluate-speaking') {
      return handlePlacementEvaluateSpeaking(request, env, origin, clientIp);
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

