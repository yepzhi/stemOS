#!/usr/bin/env node
/**
 * stemOS Phase 6 Verification Suite —
 * 1) Modo Audio v2 Offline + Circuit Breaker Mini PC + SW 7.1.0
 * 2) Teacher LAB / Admin B2B: Markbook Excel (.xls) & CSV, ESP Assignments, Master Coordinator Delegation + Firestore Rules
 * 3) index.html 60s Interactive Demo (0 login) + B2B Cohort/Voucher Simulator
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ttsJs = fs.readFileSync(path.join(ROOT, 'content/stemos_tts.js'), 'utf8');
const audioJs = fs.readFileSync(path.join(ROOT, 'content/stemos_audio_mode.js'), 'utf8');
const certsJs = fs.readFileSync(path.join(ROOT, 'content/stemos_certificates.js'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const workerJs = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
const teacherHtml = fs.readFileSync(path.join(ROOT, 'teacher.html'), 'utf8');
const adminHtml = fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8');
const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');
const appShellCss = fs.readFileSync(path.join(ROOT, 'app-shell.css'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const rulesSrc = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');

let passed = 0;
let total = 0;

function test(name, fn) {
  total++;
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ FAIL: ${name}\n    ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('══════════════════════════════════════════════════════════════════════');
console.log('🧪 stemOS Phase 6 — Audio Offline v2, Teacher B2B & Demo 60s Suite');
console.log('══════════════════════════════════════════════════════════════════════\n');

test('6.1 stemos_tts.js: Circuit breaker (2500ms timeout, 60s cooldown) & stemos-audio-offline-v1 store', () => {
  assert(ttsJs.includes('MINI_PC_TTS_CIRCUIT'), 'Missing MINI_PC_TTS_CIRCUIT');
  assert(ttsJs.includes('stemos-audio-offline-v1'), 'Missing OFFLINE_AUDIO_CACHE_NAME');
  assert(ttsJs.includes('fetchAudioForOffline'), 'Missing fetchAudioForOffline');
  assert(ttsJs.includes('getEngineStatus'), 'Missing getEngineStatus');
  assert(ttsJs.includes('!isCircuitOpen()'), 'speak/stream must skip /api/tts when circuit open');
  assert(workerJs.includes('AbortSignal.timeout(2200)'), 'worker.js /api/tts upstream fetch must timeout fast');
});

test('6.2 stemos_audio_mode.js + app.html + sw.js: Offline Track Downloader, Voice Source UI & SW 7.1.0', () => {
  assert(audioJs.includes('downloadTrackOffline'), 'Missing downloadTrackOffline');
  assert(audioJs.includes('removeTrackOffline'), 'Missing removeTrackOffline');
  assert(audioJs.includes('getTrackOfflineStats'), 'Missing getTrackOfflineStats');
  assert(audioJs.includes('btn-offline-track-audio-'), 'Missing Offline Download button in track panel');
  assert(appHtml.includes('id="stemos-audio-engine-source"'), 'Missing voice engine source indicator in app.html');
  assert(appShellCss.includes('.stemos-audio-offline-btn'), 'Missing offline download button CSS in app-shell.css');
  assert(/const SW_VERSION = '7\.[1-9]\.0';/.test(swJs), 'sw.js must be at SW_VERSION >= 7.1.0');
  assert(swJs.includes("AUDIO_OFFLINE_CACHE = 'stemos-audio-offline-v1'"), 'sw.js must isolate offline audio cache');
  assert(swJs.includes('cache !== CACHE_NAME && cache !== AUDIO_OFFLINE_CACHE'), 'sw.js activate must preserve offline audio cache');
});

test('6.3 teacher.html: Live Roster Helper, Responsive Markbook (@container), Excel (.xls) & CSV Export, ESP Task Assignment, Accessible Broadcast Dialog', () => {
  assert(teacherHtml.includes('function getActiveClassRoster('), 'Missing getActiveClassRoster helper');
  assert(teacherHtml.includes('function exportClassMarkbookExcel('), 'Missing Excel Markbook export');
  assert(teacherHtml.includes('function renderClassMarkbookTable('), 'Missing renderClassMarkbookTable');
  assert(teacherHtml.includes('@container (max-width: 620px)'), 'Missing Modern Web Guidance @container responsive table rule');
  assert(teacherHtml.includes('id="assign-program-type"') && teacherHtml.includes('id="assign-esp-track"'), 'Missing ESP track assignment controls');
  assert(teacherHtml.includes('id="dialog-teacher-broadcast"'), 'Missing accessible <dialog> broadcast modal');
  assert(!teacherHtml.includes('prompt("Enter directive'), 'Legacy blocking prompt() in promptClassBroadcast must be removed');
});

test('6.4 B2B Certificate Delegation: stemos_certificates.js + admin.html + teacher.html + firestore.rules', () => {
  assert(certsJs.includes('grantCoordinatorApproval'), 'Missing grantCoordinatorApproval');
  assert(certsJs.includes('revokeCoordinatorApproval'), 'Missing revokeCoordinatorApproval');
  assert(certsJs.includes('canApproveCertificates'), 'Missing canApproveCertificates');
  assert(adminHtml.includes('id="admin-cert-delegation-panel"'), 'Missing delegation panel in admin.html');
  assert(adminHtml.includes('handleGrantCoordinator'), 'Missing handleGrantCoordinator in admin.html');
  assert(teacherHtml.includes('canApprove ? \'\' : \'disabled\''), 'teacher.html certificate list must reference canApprove consistently');
  assert(rulesSrc.includes('match /cert_delegations/{delegateEmail}'), 'firestore.rules must enforce cert_delegations security');
  assert(rulesSrc.includes('function isDelegatedApprover('), 'firestore.rules must include isDelegatedApprover');
});

test('6.5 index.html: 60s Zero-Login Interactive Demo + Enriched B2B Cohort & Voucher Simulator', () => {
  assert(indexHtml.includes('id="interactive-60s-demo-section"'), 'Missing 60s interactive demo section');
  assert(indexHtml.includes('renderInteractive60sDemo'), 'Missing renderInteractive60sDemo function');
  assert(indexHtml.includes('/content/audio/pt-l02.mp3'), '60s demo must use static pre-rendered audio clip');
  assert(indexHtml.includes('id="cohort-inst-type"') && indexHtml.includes('id="cohort-bundle-mode"'), 'Missing B2B simulator selectors');
  assert(indexHtml.includes('id="cohort-voucher-preview"'), 'Missing voucher batch preview box');
  assert(indexHtml.includes('copyInstitutionalQuoteSummary'), 'Missing B2B quote copy helper');
});

console.log(`\n🏁 RESULTADO FASE 6: ${passed}/${total} PRUEBAS DE FASE 6 PASADAS`);
if (passed !== total) process.exit(1);
