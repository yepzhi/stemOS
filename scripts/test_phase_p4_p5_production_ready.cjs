#!/usr/bin/env node
/**
 * stemOS Phase P4 + P5 Verification Suite — 3-Step Onboarding, Transparent AI Loaders,
 * Explicit Guest Mode, E2E W3C Open Badge 3.0 Cryptographic Sign/Verify & v7.0.0 Release
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

async function loadWorker() {
  const code = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  const uri = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  return (await import(uri)).default;
}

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

(async () => {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('🚀 stemOS Phase P4 + P5 — Student Journey, E2E Crypto & v7.0.0 Suite');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  const registerHtml = fs.readFileSync(path.join(ROOT, 'register.html'), 'utf8');
  const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const worker = await loadWorker();

  await test('P4.1: register.html uses 3-step onboarding, password reset, email verification, inline feedback & dual Step 3 CTAs', () => {
    assert(registerHtml.includes('totalSteps: 3'), 'register.html must set totalSteps: 3');
    assert(registerHtml.includes('id="reg-inline-feedback"'), 'Missing accessible #reg-inline-feedback banner');
    assert(registerHtml.includes('sendPasswordResetEmail'), 'Missing Firebase sendPasswordResetEmail flow');
    assert(registerHtml.includes('sendEmailVerification'), 'Missing non-blocking sendEmailVerification flow');
    assert(registerHtml.includes('id="btn-start-placement-step3"'), 'Missing Step 3 primary Placement CTA');
    assert(registerHtml.includes('id="btn-start-a1-step3"'), 'Missing Step 3 ghost Start A1 CTA');
    assert(registerHtml.includes('id="btn-independent-student"'), 'Missing 1-click Independent Student button');

    const nextStepMatch = registerHtml.match(/async function nextStep\(\)[\s\S]*?function previousStep\(\)/);
    assert(nextStepMatch, 'Missing async nextStep() in register.html');
    assert(!/\balert\s*\(/.test(nextStepMatch[0]), 'nextStep() must not use native alert()');
  });

  await test('P4.3: app.html & app.js implement explicit Guest Mode banner, AI spinner + timer + 8s timeout fallback', () => {
    assert(appHtml.includes('id="stemos-guest-mode-banner"'), 'Missing #stemos-guest-mode-banner in app.html');
    assert(appJs.includes('function updateGuestModeBanner('), 'Missing updateGuestModeBanner in app.js');
    assert(appJs.includes('Modo Invitado:'), 'Missing explicit Modo Invitado copy');
    assert(appJs.includes('Crear cuenta gratis'), 'Missing 1-click account creation CTA in Guest Mode banner');
    assert(appJs.includes('id="tutor-typing-timer"'), 'Missing elapsed-seconds timer in Feynman Tutor loader');
    assert(appJs.includes('AI_TUTOR_TIMEOUT_8S'), 'Missing 8s deterministic timeout fallback for AI Tutor');
    assert(appJs.includes('window.runStemOSAiWithProgress'), 'Missing reusable runStemOSAiWithProgress helper');
  });

  await test('P5.1: E2E W3C Open Badge 3.0 cryptographic /api/credentials/sign (401 guard) & /api/credentials/verify', async () => {
    const crypto = require('crypto');
    const secret = 'stemos-e2e-test-signing-secret-2026';
    const env = { CREDENTIAL_SIGNING_SECRET: secret };

    // 1. Unauthenticated /api/credentials/sign must fail closed with 401
    const unauthReq = new Request('https://stemos.org/api/credentials/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.1.1' },
      body: JSON.stringify({ folio: 'STEMOS-E2E-7001', recipientName: 'Ana Ingeniería' })
    });
    const unauthRes = await worker.fetch(unauthReq, env);
    assert.strictEqual(unauthRes.status, 401, `Expected 401 on unauthenticated sign, got ${unauthRes.status}`);

    // 2. Verify authentic HMAC-SHA256 signed credential URL
    const folio = 'STEMOS-E2E-7001';
    const name = 'Ana Ingeniería';
    const matricula = '20260001';
    const level = 'B1';
    const hours = '60';
    const career = 'Semiconductores';
    const issuedOn = '2026-12-01T00:00:00.000Z';
    const canonical = `${folio}|${name}|${matricula}|${level}|${hours}|${career}|${issuedOn}`;
    const sig = crypto.createHmac('sha256', secret).update(canonical).digest('hex');

    const verifyUrl = `https://stemos.org/api/credentials/verify?folio=${encodeURIComponent(folio)}&name=${encodeURIComponent(name)}&matricula=${encodeURIComponent(matricula)}&level=${encodeURIComponent(level)}&hours=${encodeURIComponent(hours)}&career=${encodeURIComponent(career)}&issuedOn=${encodeURIComponent(issuedOn)}&sig=${encodeURIComponent(sig)}`;
    const verifyRes = await worker.fetch(new Request(verifyUrl, { method: 'GET' }), env);
    assert.strictEqual(verifyRes.status, 200, `Verify returned HTTP ${verifyRes.status}`);
    const verifyData = await verifyRes.json();
    assert.strictEqual(verifyData.valid, true, 'Authentic signed credential failed verification');

    // 3. Tampered signature must fail verification
    const tamperedUrl = verifyUrl.replace(/sig=[^&]+/, 'sig=00000000000000000000000000000000');
    const badRes = await worker.fetch(new Request(tamperedUrl, { method: 'GET' }), env);
    const badData = await badRes.json();
    assert.strictEqual(badData.valid, false, 'Tampered signature must be rejected');
  });

  await test('P5.2 & P5.3: worker.js /api/health & sw.js report v7.x-production', async () => {
    const healthRes = await worker.fetch(new Request('https://stemos.org/api/health'), {});
    assert.strictEqual(healthRes.status, 200);
    const health = await healthRes.json();
    assert(/^7\.\d+\.\d+-production$/.test(health.version), 'health.version must be 7.x.x-production');
    assert(Array.isArray(health.phases) && health.phases.includes('P5'), 'Missing P5 in /api/health phases');
    assert(/const SW_VERSION = '7\.\d+\.\d+';/.test(swJs), 'sw.js must be on SW_VERSION 7.x.x');
    assert(/const CACHE_NAME = 'stemos-lxp-v7\.\d+\.\d+-production';/.test(swJs), 'sw.js must use stemos-lxp-v7.x.x-production');
  });

  console.log(`\n🏁 RESULT: ${passed}/${total} P4 + P5 PRODUCTION READINESS TESTS PASSED`);
  if (passed !== total) process.exit(1);
})();
