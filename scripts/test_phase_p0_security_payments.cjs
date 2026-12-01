/**
 * stemOS Phase P0 Verification Suite — Payments Hardening, Server-Side Vouchers & Hygiene
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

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
  console.log('🔒 stemOS Phase P0 — Payments, Vouchers & Production Hygiene Suite');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  const worker = await loadWorker();
  const paymentsSrc = fs.readFileSync(path.join(ROOT, 'content/stemos_payments.js'), 'utf8');
  const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');
  const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');

  await test('stemos_payments.js has ZERO native alert()/prompt() calls and ZERO $49 leftovers', () => {
    const stripped = paymentsSrc
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    assert(!/\balert\s*\(/.test(stripped), 'Found native alert() in stemos_payments.js');
    assert(!/\bprompt\s*\(/.test(stripped), 'Found native prompt() in stemos_payments.js');
    assert(!paymentsSrc.includes('validInstitutionalPattern'), 'Found insecure client-side regex voucher bypass');
    assert(!paymentsSrc.includes('- 49'), 'Found obsolete $49 pricing calculation');
    assert(paymentsSrc.includes('/api/vouchers/redeem'), 'Missing server-side /api/vouchers/redeem call');
    assert(paymentsSrc.includes('/api/stripe/verify-session'), 'Missing server-side /api/stripe/verify-session call');
  });

  await test('worker.js /api/vouchers/redeem fails CLOSED (503) when unconfigured', async () => {
    const req = new Request('https://stemos.org/api/vouchers/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.1' },
      body: JSON.stringify({ code: 'BECA-1234-ABCD' })
    });
    const res = await worker.fetch(req, {});
    assert.strictEqual(res.status, 503);
    const data = await res.json();
    assert.strictEqual(data.valid, false);
    assert.strictEqual(data.code, 'VOUCHER_SERVICE_UNCONFIGURED');
  });

  await test('worker.js /api/vouchers/redeem rejects forged regex codes like BECA-1234 (403)', async () => {
    const req = new Request('https://stemos.org/api/vouchers/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.2' },
      body: JSON.stringify({ code: 'BECA-1234' })
    });
    const res = await worker.fetch(req, { VOUCHER_HMAC_SECRET: 'test-secret-key-2026' });
    assert.strictEqual(res.status, 403);
    const data = await res.json();
    assert.strictEqual(data.valid, false);
  });

  await test('worker.js /api/vouchers/redeem accepts valid HMAC-signed institutional voucher (200)', async () => {
    const secret = 'test-secret-key-2026';
    const base = 'UPBC-2026-0042';
    const sig8 = crypto.createHmac('sha256', secret).update(`STEMOS_VOUCHER|${base}`).digest('hex').slice(0, 8).toUpperCase();
    const validCode = `${base}-${sig8}`;
    const req = new Request('https://stemos.org/api/vouchers/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.3' },
      body: JSON.stringify({ code: validCode, userId: 'uid_test_123' })
    });
    const res = await worker.fetch(req, { VOUCHER_HMAC_SECRET: secret });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.valid, true);
    assert.strictEqual(data.status, 'ACTIVE');
    assert.strictEqual(data.durationDays, 180);
    assert(data.institutionName.includes('Baja California'));
    assert(data.receiptSig && data.receiptSig.length === 64);
  });

  await test('worker.js /api/vouchers/redeem validates allowlist JSON and rejects expired codes', async () => {
    const allowlist = JSON.stringify({
      'TECNM-ACTIVE-2026': { institution: 'TecNM Saltillo', days: 120, expiresAt: '2099-01-01T00:00:00Z' },
      'TECNM-EXPIRED-2020': { institution: 'TecNM Saltillo', days: 120, expiresAt: '2020-01-01T00:00:00Z' }
    });
    const okRes = await worker.fetch(new Request('https://stemos.org/api/vouchers/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.4' },
      body: JSON.stringify({ code: 'TECNM-ACTIVE-2026' })
    }), { INSTITUTIONAL_VOUCHERS_JSON: allowlist });
    assert.strictEqual(okRes.status, 200);
    const okData = await okRes.json();
    assert.strictEqual(okData.valid, true);
    assert.strictEqual(okData.durationDays, 120);

    const expRes = await worker.fetch(new Request('https://stemos.org/api/vouchers/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.5' },
      body: JSON.stringify({ code: 'TECNM-EXPIRED-2020' })
    }), { INSTITUTIONAL_VOUCHERS_JSON: allowlist });
    assert.strictEqual(expRes.status, 403);
    const expData = await expRes.json();
    assert.strictEqual(expData.code, 'VOUCHER_EXPIRED');
  });

  await test('worker.js /api/stripe/checkout enforces $69 MXN floor & reports quarterly/annual plans', async () => {
    const res = await worker.fetch(new Request('https://stemos.org/api/stripe/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.6' },
      body: JSON.stringify({ customAmount: 20 })
    }), {});
    assert.strictEqual(res.status, 503);
    const data = await res.json();
    assert.strictEqual(data.amountMxn, 69);
    assert.strictEqual(data.plan, 'individual_quarterly');
  });

  await test('Legacy dev/ directory, dev.html and backdoor UI clutter are completely removed', () => {
    assert(!fs.existsSync(path.join(ROOT, 'dev')), 'Legacy dev/ directory still exists');
    assert(!fs.existsSync(path.join(ROOT, 'dev.html')), 'Legacy dev.html still exists');
    assert(!appHtml.includes('id="btn-lock-backdoor"'), 'app.html still has #btn-lock-backdoor');
    assert(!appHtml.includes('backdoor-trigger'), 'app.html still has legacy backdoor-trigger script');
    assert(appHtml.includes('id="btn-student-logout"'), 'app.html missing #btn-student-logout');
    assert(appJs.includes('btn-student-logout'), 'app.js missing btn-student-logout handler');
  });

  console.log(`\n🏁 RESULT: ${passed}/${total} P0 SECURITY & HYGIENE TESTS PASSED\n`);
})();
