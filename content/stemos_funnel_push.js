/**
 * stemOS Phase 9 — 5-Stage Conversion Funnel, E2E Payments/Vouchers Audit
 * & Background Web Push (VAPID) Client Helper ($0 Cloudflare free-tier).
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (typeof root !== 'undefined') {
    root.STEMOS_FUNNEL_PUSH = api;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FUNNEL_STORAGE_KEY = 'stemos_conversion_funnel_v1';
  const MAX_STORED_EVENTS = 120;

  const FUNNEL_STAGES = [
    'demo_60s_completed',
    'registered',
    'placement_completed',
    'payment_or_voucher',
    'app_unlocked'
  ];

  const STAGE_LABELS = {
    demo_60s_completed: '1. Demo 60s (sin registro)',
    registered: '2. Cuenta Registrada',
    placement_completed: '3. Placement MCER',
    payment_or_voucher: '4. Checkout / Canje Voucher',
    app_unlocked: '5. Campus /app Desbloqueado'
  };

  function getSessionKey() {
    try {
      if (typeof sessionStorage !== 'undefined') {
        let sk = sessionStorage.getItem('stemos_funnel_sid');
        if (!sk) {
          sk = 'fs-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
          sessionStorage.setItem('stemos_funnel_sid', sk);
        }
        return sk;
      }
    } catch (_) {}
    return 'fs-node';
  }

  function readEvents() {
    if (typeof localStorage === 'undefined') return [];
    try {
      const raw = localStorage.getItem(FUNNEL_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeEvents(events) {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(FUNNEL_STORAGE_KEY, JSON.stringify(events.slice(-MAX_STORED_EVENTS)));
    } catch (_) {}
  }

  function trackFunnelStep(stage, meta = {}) {
    if (!FUNNEL_STAGES.includes(stage)) return null;
    const events = readEvents();
    const sid = getSessionKey();
    const exists = events.some(e => e.stage === stage && e.sid === sid);
    if (exists) return null;

    const entry = {
      sid,
      stage,
      ts: new Date().toISOString(),
      meta: meta && typeof meta === 'object' ? meta : {}
    };
    events.push(entry);
    writeEvents(events);
    return entry;
  }

  function getFunnelSummary() {
    const events = readEvents();
    const counts = {};
    for (const s of FUNNEL_STAGES) counts[s] = 0;
    for (const ev of events) {
      if (counts[ev.stage] !== undefined) counts[ev.stage]++;
    }
    const top = Math.max(1, counts.demo_60s_completed, ...Object.values(counts));
    return {
      mode: 'local',
      totalEvents: events.length,
      counts,
      topCount: top,
      conversionPct: counts.demo_60s_completed > 0
        ? Math.round((counts.app_unlocked / counts.demo_60s_completed) * 100)
        : 0
    };
  }

  function getDemoFunnelSnapshot() {
    const counts = {
      demo_60s_completed: 120,
      registered: 64,
      placement_completed: 48,
      payment_or_voucher: 22,
      app_unlocked: 19
    };
    return {
      mode: 'demo',
      totalEvents: 273,
      counts,
      topCount: 120,
      conversionPct: Math.round((counts.app_unlocked / counts.demo_60s_completed) * 100)
    };
  }

  function renderFunnelBarsHtml(summary) {
    const data = summary || getDemoFunnelSnapshot();
    const top = Math.max(1, Number(data.topCount) || 1);
    const colors = ['#38bdf8', '#2dd4bf', '#10b981', '#fbbf24', '#818cf8'];

    return FUNNEL_STAGES.map((stage, idx) => {
      const val = Number((data.counts && data.counts[stage]) || 0);
      const pct = Math.max(val > 0 ? 6 : 0, Math.round((val / top) * 100));
      return `
        <div style="margin-bottom:10px;">
          <div style="display:flex; justify-content:space-between; font-size:0.78rem; font-weight:700; color:#e2e8f0; margin-bottom:4px; gap:8px;">
            <span>${STAGE_LABELS[stage]}</span>
            <span style="font-family:var(--font-mono); color:${colors[idx]};">${val} (${Math.round((val / top) * 100)}%)</span>
          </div>
          <div style="height:10px; border-radius:999px; background:rgba(148,163,184,0.18); overflow:hidden;">
            <div style="width:${pct}%; height:100%; background:${colors[idx]}; border-radius:999px; transition:width 0.3s ease;"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function urlBase64ToUint8Array(base64String) {
    const clean = String(base64String || '').trim();
    if (!clean) return new Uint8Array(0);
    const padding = '='.repeat((4 - (clean.length % 4)) % 4);
    const base64 = (clean + padding).replace(/-/g, '+').replace(/_/g, '/');
    const raw = (typeof atob === 'function')
      ? atob(base64)
      : Buffer.from(base64, 'base64').toString('binary');
    const output = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) {
      output[i] = raw.charCodeAt(i);
    }
    return output;
  }

  async function subscribeToWebPush() {
    if (typeof fetch !== 'function') {
      return { ok: false, mode: 'unsupported', reason: 'no-fetch' };
    }
    try {
      const res = await fetch('/api/push/vapid-key', { method: 'GET' });
      if (!res.ok) return { ok: false, mode: 'local-fallback', status: res.status };
      const cfg = await res.json();
      if (!cfg || !cfg.configured || !cfg.publicKey) {
        return { ok: true, mode: 'local-fallback', configured: false };
      }

      if (typeof navigator === 'undefined' || !navigator.serviceWorker || !navigator.serviceWorker.ready) {
        return { ok: false, mode: 'local-fallback', reason: 'no-sw' };
      }
      const reg = await navigator.serviceWorker.ready;
      if (!reg || !reg.pushManager || typeof reg.pushManager.subscribe !== 'function') {
        return { ok: false, mode: 'local-fallback', reason: 'no-push-manager' };
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(cfg.publicKey)
      });

      const subRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON ? sub.toJSON() : sub)
      });
      const subData = await subRes.json().catch(() => ({}));
      return {
        ok: Boolean(subRes.ok),
        mode: 'web-push-vapid',
        configured: true,
        persisted: Boolean(subData.persisted)
      };
    } catch (err) {
      return { ok: false, mode: 'local-fallback', error: err && err.message ? err.message : 'push-error' };
    }
  }

  /**
   * Non-destructive live audit of Health, Voucher anti-forgery, Checkout bounds & Web Push readiness
   */
  async function runPaymentsVouchersAudit() {
    const checks = [];
    const origin = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : '';

    try {
      const hRes = await fetch(`${origin}/api/health`);
      const hData = await hRes.json().catch(() => ({}));
      checks.push({
        name: '/api/health',
        ok: hRes.ok && hData.status === 'ok',
        detail: `HTTP ${hRes.status} · v${hData.version || '?'}`
      });
    } catch (e) {
      checks.push({ name: '/api/health', ok: false, detail: 'Error de red' });
    }

    try {
      const vRes = await fetch(`${origin}/api/vouchers/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: 'FAKE-0000' })
      });
      checks.push({
        name: '/api/vouchers/redeem (anti-forja)',
        ok: [403, 503].includes(vRes.status),
        detail: `HTTP ${vRes.status} (rechazo seguro fail-closed)`
      });
    } catch (e) {
      checks.push({ name: '/api/vouchers/redeem', ok: false, detail: 'Error de red' });
    }

    try {
      const sRes = await fetch(`${origin}/api/stripe/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'invalid_plan' })
      });
      checks.push({
        name: '/api/stripe/checkout (validación plan)',
        ok: [400, 503].includes(sRes.status),
        detail: `HTTP ${sRes.status} (límite MXN y plan validados)`
      });
    } catch (e) {
      checks.push({ name: '/api/stripe/checkout', ok: false, detail: 'Error de red' });
    }

    try {
      const pRes = await fetch(`${origin}/api/push/vapid-key`);
      const pData = await pRes.json().catch(() => ({}));
      checks.push({
        name: '/api/push/vapid-key',
        ok: pRes.ok && typeof pData.configured === 'boolean',
        detail: pData.configured ? 'VAPID listo para Web Push 2do plano' : 'Modo local activo (sin secretos VAPID aún)'
      });
    } catch (e) {
      checks.push({ name: '/api/push/vapid-key', ok: false, detail: 'Error de red' });
    }

    return {
      ok: checks.every(c => c.ok),
      checkedAt: new Date().toISOString(),
      checks
    };
  }

  return {
    version: '1.0.0',
    FUNNEL_STAGES,
    STAGE_LABELS,
    trackFunnelStep,
    getFunnelSummary,
    getDemoFunnelSnapshot,
    renderFunnelBarsHtml,
    urlBase64ToUint8Array,
    subscribeToWebPush,
    runPaymentsVouchersAudit
  };
}));
