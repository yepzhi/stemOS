#!/usr/bin/env node
/**
 * stemOS Phase 8 Verification Suite —
 * 1) Post-Registration-Only PWA Install Guard (content/stemos_pwa.js + app.html)
 * 2) B2B Pilot Kit: CSV/TSV bulk roster parser, institutional voucher batch generator (.xls/.csv + formula protection), Executive Impact PDF HTML
 * 3) admin.html & teacher.html Pilot Kit integration + sw.js / worker.js 7.3.0
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const pwaJs = fs.readFileSync(path.join(ROOT, 'content/stemos_pwa.js'), 'utf8');
const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');
const pilotKit = require(path.join(ROOT, 'content/stemos_b2b_pilot_kit.js'));
const adminHtml = fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8');
const teacherHtml = fs.readFileSync(path.join(ROOT, 'teacher.html'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const workerSrc = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');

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
  console.log('🚀 stemOS Phase 8 — Post-Registration PWA Guard & B2B Pilot Kit Suite');
  console.log('══════════════════════════════════════════════════════════════════════\n');

  await test('8.1 stemos_pwa.js + app.html: PWA install prompts gated strictly to registered sessions on /app', () => {
    assert(pwaJs.includes('function isRegisteredAppSession()'), 'Missing isRegisteredAppSession');
    assert(pwaJs.includes('isStandaloneApp() || !isRegisteredAppSession()'), 'Install banner/iOS prompt must check isRegisteredAppSession()');
    assert(pwaJs.includes("cur.role !== 'guest'"), 'Guest accounts must NOT trigger install sheet');
    assert(appHtml.includes('isIos && hasRegisteredEmail'), 'app.html habit card iOS install hint must wait for registered user');
  });

  await test('8.2 stemos_b2b_pilot_kit.js: CSV bulk roster parser deduplicates and handles Excel semicolons/headers', () => {
    const sample = [
      'Nombre;Matricula;Correo;Track',
      'Sofía Martínez,24301001,sofia@unison.mx,Semiconductors',
      'Sofía Martínez,24301001,sofia@unison.mx,Semiconductors',
      'Diego Ruiz;24301002;diego@unison.mx;Electromobility',
      'SinId,,,Robotics'
    ].join('\n');
    const parsed = pilotKit.parseStudentRosterCSV(sample);
    assert.strictEqual(parsed.ok, true);
    assert.strictEqual(parsed.students.length, 2, 'Expected 2 unique valid students');
    assert.strictEqual(parsed.skipped, 2, 'Expected 1 duplicate + 1 invalid row skipped');
    assert.strictEqual(parsed.students[1].matricula, '24301002');
  });

  await test('8.3 stemos_b2b_pilot_kit.js: Voucher batch generator produces unique codes & safe .xls/.csv exports', () => {
    const batch = pilotKit.generateVoucherBatch({
      prefix: '=BAD-INST',
      count: 35,
      plan: 'Annual Institutional',
      institutionName: '+Unison'
    });
    assert.strictEqual(batch.count, 35);
    assert.strictEqual(batch.vouchers.length, 35);
    const uniqueCodes = new Set(batch.vouchers.map(v => v.code));
    assert.strictEqual(uniqueCodes.size, 35, 'Every generated voucher code must be unique');

    const xls = pilotKit.buildVoucherBatchExcelXml(batch);
    assert(xls.includes("'+Unison"), 'Excel export must neutralize formula injection in cells');
    const csv = pilotKit.buildVoucherBatchCSV(batch);
    assert(csv.startsWith('\uFEFF') && csv.includes(batch.vouchers[0].code));
  });

  await test('8.4 stemos_b2b_pilot_kit.js: Executive Impact PDF HTML includes Pre/Post SVG, KPIs & 5 skills', () => {
    const html = pilotKit.buildExecutiveImpactPdfHtml({ institutionName: 'ITH Hermosillo' });
    assert(html.includes('Reporte Ejecutivo de Impacto Institucional'));
    assert(html.includes('ITH Hermosillo'));
    assert(html.includes('<svg') && html.includes('Cuello de botella detectado'));
  });

  await test('8.5 admin.html, teacher.html, sw.js & worker.js wire Phase 8 B2B Pilot Kit & 7.3.0', async () => {
    for (const id of [
      'admin-b2b-pilot-kit', 'b2b-csv-file', 'b2b-csv-paste', 'btn-b2b-import-csv',
      'b2b-voucher-prefix', 'b2b-voucher-count', 'btn-b2b-gen-vouchers',
      'btn-b2b-export-vouchers-xls', 'btn-b2b-exec-pdf', 'content/stemos_b2b_pilot_kit.js'
    ]) {
      assert(adminHtml.includes(id), `Missing ${id} in admin.html`);
    }
    assert(teacherHtml.includes('id="btn-p7-exec-pdf"') && teacherHtml.includes('content/stemos_b2b_pilot_kit.js'));
    assert(/const SW_VERSION = '7\.[3-9]\.0';/.test(swJs), 'sw.js must be bumped to >= 7.3.0');
    assert(swJs.includes("'/content/stemos_b2b_pilot_kit.js'"));

    const worker = await loadWorker();
    const res = await worker.fetch(new Request('https://stemos.org/api/health'), {});
    const health = await res.json();
    assert(/^7\.[3-9]\.0-production$/.test(health.version), `Unexpected worker version: ${health.version}`);
    assert(health.phases.includes('Fase8-B2B-PilotKit-PWA-Guard'));
  });

  console.log(`\n🏁 RESULTADO FASE 8: ${passed}/${total} PRUEBAS DE FASE 8 PASADAS`);
  if (passed !== total) process.exit(1);
})();
