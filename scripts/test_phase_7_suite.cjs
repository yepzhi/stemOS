#!/usr/bin/env node
/**
 * stemOS Phase 7 Verification Suite —
 * 1) Analytics Engine: 30-student fictional demo cohort, Pre vs Post KPIs, 5 AI-blended metrics, SafePoller >= 60s
 * 2) Pre vs Post-Test Diagnostic Persistence (firebase_adapter.js + placement.html?mode=post)
 * 3) Worker Local-Only Teacher LAB (/api/teacher-lab/generate without Gemini fallback) & /api/health 7.2.0
 * 4) Teacher Command Center & MyLab Libre (#nav-live-analytics, #view-live-analytics, #tlab-paste-text)
 * 5) Student Weekly Habit & PWA System Notifications (sw.js 7.2.0 notificationclick + app.html)
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const analytics = require(path.join(ROOT, 'content/stemos_phase7_analytics.js'));
const adapterSrc = fs.readFileSync(path.join(ROOT, 'content/firebase_adapter.js'), 'utf8');
const placementHtml = fs.readFileSync(path.join(ROOT, 'placement.html'), 'utf8');
const workerSrc = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
const teacherHtml = fs.readFileSync(path.join(ROOT, 'teacher.html'), 'utf8');
const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');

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

async function loadWorkerModule() {
  const transformed = workerSrc.replace(/export default\s*\{/, 'module.exports = {');
  const mod = { exports: {} };
  const sandbox = {
    module: mod,
    exports: mod.exports,
    Request,
    Response,
    Headers,
    URL,
    AbortController,
    AbortSignal,
    fetch: async () => new Response('offline', { status: 503 }),
    setTimeout,
    clearTimeout,
    TextEncoder,
    TextDecoder,
    Uint8Array,
    crypto: globalThis.crypto,
    console
  };
  vm.runInNewContext(transformed, sandbox, { filename: 'worker.js' });
  return mod.exports;
}

(async () => {
  console.log('══════════════════════════════════════════════════════════════════════');
  console.log('🧪 stemOS Phase 7 — Pre/Post Evidence, Live KPIs 30-Demo & MyLab Suite');
  console.log('══════════════════════════════════════════════════════════════════════\n');

  await test('7.1 Analytics Engine: 30 demo students, Pre/Post deltas & 5 innovative AI-blended KPIs', () => {
    const demo30 = analytics.generateDemoCohort30();
    assert.strictEqual(demo30.length, 30, 'Demo cohort must contain exactly 30 fictional students');
    const kpis = analytics.computeCohortKPIs(demo30);
    assert.strictEqual(kpis.totalStudents, 30);
    assert(kpis.postAvg > kpis.preAvg && kpis.avgDeltaPoints > 0, 'Post-Test avg must exceed Pre-Test avg in demo cohort');
    assert(kpis.improvedLevelCount >= 15 && kpis.improvedLevelPct >= 50, 'At least half of demo cohort should gain >=1 CEFR band');
    assert(kpis.cefrVelocityIndex > 0, 'Missing CEFR Velocity Index');
    assert(kpis.aiAutonomyRatio > 0 && kpis.aiAutonomyRatio <= 100, 'Missing AI Autonomy Ratio');
    assert(kpis.dropoutRiskCount >= 5, 'Demo cohort must highlight >7d inactive dropout risk students');
    assert(kpis.espReadinessPct > 0, 'Missing ESP Readiness %');
    assert(kpis.bottleneckSkill && kpis.bottleneckSkill.label && kpis.bottleneckSkill.recommendedMyLabPrompt, 'Missing bottleneck skill + MyLab prompt');

    const svg = analytics.renderPrePostSvgChart(kpis);
    assert(svg.includes('<svg') && svg.includes('Pre-Test') && svg.includes('Post-Test'), 'SVG chart must render Pre vs Post bars');

    const sim = analytics.simulateLiveEvent(demo30, 5);
    assert(sim.event && sim.event.studentName && sim.event.actionText, 'simulateLiveEvent must return live ticker payload');

    const digest = analytics.buildWeeklyDigestSummary(demo30, 'Cohorte Demo');
    assert(digest.includes('Resumen Semanal') && digest.includes('>7 días sin actividad'), 'Weekly digest must highlight >7d inactive students');

    const xmlStudents = [{ ...demo30[0], name: '=HYPERLINK("http://bad")', matricula: '+1234' }, ...demo30.slice(1)];
    const xls = analytics.buildPhase7ImpactWorkbookXml(xmlStudents, 'Cohorte Demo');
    assert(xls.includes("'=HYPERLINK") && xls.includes("'+1234"), 'Excel export must neutralize formula injection');

    const poller = new analytics.SafePoller(() => {}, 1000, 5);
    assert.strictEqual(poller.intervalMs, 60000, 'SafePoller must enforce >= 60s Anti-Runaway Billing Guard floor');
    poller.stop();
  });

  await test('7.2 Pre vs Post-Test Persistence: firebase_adapter.js & placement.html?mode=post', () => {
    assert(adapterSrc.includes('savePostTestDiagnostic: function'), 'Missing savePostTestDiagnostic in firebase_adapter.js');
    assert(adapterSrc.includes("stemos_post_test"), 'Post-Test must store separately from stemos_placement_test');
    assert(placementHtml.includes('id="placement-mode-switcher"'), 'Missing Pre/Post switcher in placement.html');
    assert(placementHtml.includes('id="placement-pre-post-card"'), 'Missing Pre vs Post comparison card in placement.html');
    assert(placementHtml.includes("if (qp.get('mode') === 'post') setPlacementTestMode('post')"), 'placement.html must support ?mode=post query param');
    assert(placementHtml.includes('savePostTestDiagnostic(payload)'), 'placement.html must call savePostTestDiagnostic in post mode');
  });

  await test('7.3 worker.js: Teacher LAB local-only (zero Gemini fallback) + /api/health 7.2.0', async () => {
    const fnStart = workerSrc.indexOf('async function handleTeacherLabGenerate');
    const fnEnd = workerSrc.indexOf('function placementPctToCefr');
    const fnSlice = workerSrc.slice(fnStart, fnEnd);
    assert(!fnSlice.includes('GEMINI_API_KEY') && !fnSlice.includes('generativelanguage.googleapis.com'),
      'handleTeacherLabGenerate must NOT call Gemini cloud API; must stay 100% local AI');
    assert(fnSlice.includes('body.pdfText || body.sourceText'), 'handleTeacherLabGenerate must accept sourceText alias for MyLab notes');

    const worker = await loadWorkerModule();
    const healthRes = await worker.fetch(new Request('https://stemos.org/api/health'), {});
    assert.strictEqual(healthRes.status, 200);
    const health = await healthRes.json();
    assert(/^7\.[2-9]\.0-production$/.test(health.version), `Unexpected worker version: ${health.version}`);
    assert.strictEqual(health.teacherLabLocalOnly, true);
    assert(Array.isArray(health.phases) && health.phases.includes('Fase7-PostTest-LiveKPIs-MyLab'));
  });

  await test('7.4 teacher.html: Live KPIs Command Center (30 demo) & MyLab Free Prompt Workspace', () => {
    for (const marker of [
      'content/stemos_phase7_analytics.js',
      'id="nav-live-analytics"',
      'id="view-live-analytics"',
      'id="p7-kpi-grid"',
      'id="p7-svg-chart-wrap"',
      'id="p7-bottleneck-wrap"',
      'id="p7-retention-wrap"',
      'id="p7-students-tbody"',
      'id="tlab-paste-text"',
      'id="tlab-prompt-inspector"',
      'id="btn-tlab-save-cohort"',
      "if (hash === 'live-analytics')"
    ]) {
      assert(teacherHtml.includes(marker), `Missing ${marker} in teacher.html`);
    }
  });

  await test('7.5 sw.js (7.2.0) & app.html: Student Weekly Habit + Native OS Notification Opt-In', () => {
    assert(/const SW_VERSION = '7\.[2-9]\.0';/.test(swSrc), 'sw.js must be bumped to SW_VERSION >= 7.2.0');
    assert(swSrc.includes("'/content/stemos_phase7_analytics.js'"), 'sw.js must cache stemos_phase7_analytics.js');
    assert(swSrc.includes("self.addEventListener('notificationclick'"), 'sw.js must handle notificationclick');
    assert(appHtml.includes('id="stemos-weekly-habit-card"'), 'app.html missing weekly habit card');
    assert(appHtml.includes('id="btn-enable-study-reminders"'), 'app.html missing study reminder opt-in button');
    assert(appHtml.includes('placement.html?mode=post'), 'app.html must link to Post-Test evaluation');
  });

  console.log(`\n🏁 RESULTADO FASE 7: ${passed}/${total} PRUEBAS DE FASE 7 PASADAS`);
  if (passed !== total) process.exit(1);
})();
