#!/usr/bin/env node
/**
 * stemOS Phase 9 Verification Suite —
 * 1) Conversion Funnel Module (5 stages, deduplicated session tracking, SVG/bar rendering, base64url decoder)
 * 2) Worker Web Push VAPID Endpoints (/api/push/vapid-key, /api/push/subscribe, fail-closed /api/push/send-test, scheduled())
 * 3) Service Worker v7.4.0 push listener & caching
 * 4) E2E Funnel & Admin Panel integration across index, register, placement, stemos_payments, app, admin
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const funnelPush = require(path.join(ROOT, 'content/stemos_funnel_push.js'));
const workerSrc = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const registerHtml = fs.readFileSync(path.join(ROOT, 'register.html'), 'utf8');
const placementHtml = fs.readFileSync(path.join(ROOT, 'placement.html'), 'utf8');
const paymentsJs = fs.readFileSync(path.join(ROOT, 'content/stemos_payments.js'), 'utf8');
const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');
const adminHtml = fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8');

let passed = 0;
let total = 0;

async function test(name, fn) {
  total++;
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}\n    ${err.message}`);
    process.exitCode = 1;
  }
}

async function loadWorker() {
  const transformed = workerSrc.replace(/export default\s*\{/, 'module.exports = {');
  const mod = { exports: {} };
  const sandbox = {
    module: mod, exports: mod.exports, Request, Response, Headers, URL,
    AbortController, AbortSignal, fetch: async () => new Response('offline', { status: 503 }),
    setTimeout, clearTimeout, TextEncoder, TextDecoder, Uint8Array, crypto: globalThis.crypto, console
  };
  vm.runInNewContext(transformed, sandbox, { filename: 'worker.js' });
  return mod.exports;
}

(async () => {
  console.log('══════════════════════════════════════════════════════════════════════');
  console.log('📈 stemOS Phase 9 — Conversion Funnel, E2E Audit & Web Push VAPID Suite');
  console.log('══════════════════════════════════════════════════════════════════════\n');

  await test('9.1 stemos_funnel_push.js: 5 funnel stages, demo snapshot, HTML bars & VAPID base64url conversion', () => {
    assert.strictEqual(funnelPush.FUNNEL_STAGES.length, 5);
    const snap = funnelPush.getDemoFunnelSnapshot();
    assert.strictEqual(snap.counts.demo_60s_completed, 120);
    assert(snap.conversionPct > 0);
    const html = funnelPush.renderFunnelBarsHtml(snap);
    assert(html.includes('Demo 60s') && html.includes('Campus /app'));
    const bytes = funnelPush.urlBase64ToUint8Array('SGVsbG8');
    assert.strictEqual(bytes.length, 5);
  });

  await test('9.2 worker.js: /api/push/vapid-key, /subscribe validation, /send-test fail-closed (401), scheduled(), health 7.4.0', async () => {
    const worker = await loadWorker();
    assert.strictEqual(typeof worker.scheduled, 'function', 'worker.js must export scheduled() handler');

    const healthRes = await worker.fetch(new Request('https://stemos.org/api/health'), {});
    const health = await healthRes.json();
    assert.strictEqual(health.version, '7.4.0-production');
    assert(health.phases.includes('Fase9-Funnel-E2E-WebPush-VAPID'));

    const vkRes = await worker.fetch(new Request('https://stemos.org/api/push/vapid-key'), {});
    const vk = await vkRes.json();
    assert.strictEqual(vk.configured, false);
    assert.strictEqual(vk.mode, 'local-fallback');

    const badSub = await worker.fetch(new Request('https://stemos.org/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.9.0.1' },
      body: JSON.stringify({ endpoint: 'http://insecure.local', keys: {} })
    }), {});
    assert.strictEqual(badSub.status, 400);

    const okSub = await worker.fetch(new Request('https://stemos.org/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.9.0.2' },
      body: JSON.stringify({
        endpoint: 'https://fcm.googleapis.com/fcm/send/demo-token',
        keys: { p256dh: 'BTestKey123', auth: 'Auth123' }
      })
    }), {});
    assert.strictEqual(okSub.status, 200);
    const subJson = await okSub.json();
    assert.strictEqual(subJson.ok, true);

    const sendUnauth = await worker.fetch(new Request('https://stemos.org/api/push/send-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/demo' } })
    }), {});
    assert.strictEqual(sendUnauth.status, 401, 'send-test must fail closed without ADMIN_API_KEY');
  });

  await test('9.3 sw.js (7.4.0): push listener & stemos_funnel_push.js cached', () => {
    assert(/const SW_VERSION = '7\.4\.0';/.test(swSrc), 'sw.js must be at SW_VERSION 7.4.0');
    assert(swSrc.includes("'/content/stemos_funnel_push.js'"));
    assert(swSrc.includes("self.addEventListener('push'"));
  });

  await test('9.4 Funnel stages & admin conversion panel wired across all 6 portals', () => {
    assert(indexHtml.includes('stemos_funnel_push.js') && indexHtml.includes("trackFunnelStep('demo_60s_completed'"));
    assert(registerHtml.includes('stemos_funnel_push.js') && registerHtml.includes("trackFunnelStep('registered'"));
    assert(placementHtml.includes('stemos_funnel_push.js') && placementHtml.includes("trackFunnelStep('placement_completed'"));
    assert(paymentsJs.includes("trackFunnelStep('payment_or_voucher'"));
    assert(appHtml.includes('stemos_funnel_push.js') && appHtml.includes("trackFunnelStep('app_unlocked')") && appHtml.includes('subscribeToWebPush'));
    assert(adminHtml.includes('id="admin-conversion-funnel-card"') && adminHtml.includes('id="btn-p9-audit-payments"') && adminHtml.includes('stemos_funnel_push.js'));
  });

  console.log(`\n🏁 RESULTADO FASE 9: ${passed}/${total} PRUEBAS DE FASE 9 PASADAS`);
  if (passed !== total) process.exit(1);
})();
