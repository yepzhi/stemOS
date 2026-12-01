#!/usr/bin/env node
/**
 * stemOS Phase P3 Verification Suite — Curriculum Coherence (84 Modular 50m Classes,
 * C1–C2 Mastery, 34 ESP Tracks & Placement Test Audio Integrity)
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const placementHtml = fs.readFileSync(path.join(ROOT, 'placement.html'), 'utf8');
const placementJs = fs.readFileSync(path.join(ROOT, 'content/placement_test.js'), 'utf8');
const mcerClasses = require(path.join(ROOT, 'content/mcer_classes_50m.js'));
const { LXP_COURSES } = require(path.join(ROOT, 'content/courses_index.js'));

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

console.log('═══════════════════════════════════════════════════════════════════');
console.log('📚 stemOS Phase P3 — Curriculum Coherence & Placement Verification');
console.log('═══════════════════════════════════════════════════════════════════\n');

test('P3.1a: mcer_classes_50m exports 84 classes (A1:20, A2:20, B1:16, B2:16, C1-C2:12) and app.html filter chips match', () => {
  const all = mcerClasses.getAllClasses();
  assert.strictEqual(all.length, 84, `Expected 84 modular classes, found ${all.length}`);
  const counts = {};
  for (const c of all) counts[c.level] = (counts[c.level] || 0) + 1;
  assert.deepStrictEqual(counts, { A1: 20, A2: 20, B1: 16, B2: 16, 'C1-C2': 12 });

  assert(appHtml.includes('Tronco A1–B2 (72 clases)'), 'Missing Tronco A1–B2 (72 clases) chip in app.html');
  assert(appHtml.includes('A1 · Foundations (20)'), 'Missing A1 (20) count chip in app.html');
  assert(appHtml.includes('A2 · Waystage (20)'), 'Missing A2 (20) count chip in app.html');
  assert(appHtml.includes('B1 · Threshold (16)'), 'Missing B1 (16) count chip in app.html');
  assert(appHtml.includes('B2 · Vantage (16)'), 'Missing B2 (16) count chip in app.html');
  assert(appHtml.includes('C1–C2 · Mastery (12)'), 'Missing C1–C2 (12) count chip in app.html');
});

test('P3.1b: Unit modal exposes modular 50-minute classes with direct PowerSheet & Slides launchers', () => {
  assert(appHtml.includes('id="mcer-unit-modular-classes-strip"'), 'Missing #mcer-unit-modular-classes-strip in app.html');
  assert(appJs.includes('STEMOS_MCER_CLASSES.getClassesByUnit(unit.id)'), 'Missing getClassesByUnit integration in openMcerUnitModal');
  assert(appJs.includes('powersheet.html?lesson='), 'Missing PowerSheet links inside modular classes strip');
  assert(appJs.includes('window.STEMOS_SLIDES.openDeck'), 'Missing Slides deck trigger inside modular classes strip');
});

test('P3.2: index.html has ZERO outdated "19 rutas/tracks" claims and matches 34 ESP tracks', () => {
  assert.strictEqual(Object.keys(LXP_COURSES).length, 34, 'Expected 34 ESP tracks in courses_index.js');
  assert(!indexHtml.includes('19 rutas'), 'Found stale "19 rutas" in index.html');
  assert(!indexHtml.includes('19 ESP'), 'Found stale "19 ESP" in index.html');
  assert(!indexHtml.includes('19 specialized engineering tracks'), 'Found stale "19 specialized engineering tracks" in index.html');
  assert(indexHtml.includes('34 rutas técnicas'), 'Missing updated "34 rutas técnicas" in index.html');
  assert(indexHtml.includes('34 rutas ESP'), 'Missing updated "34 rutas ESP" in index.html');
  assert(indexHtml.includes('34 specialized engineering tracks'), 'Missing updated "34 specialized engineering tracks" in index.html');
  assert(!appHtml.includes('en el menú lateral y completa el diagnóstico'), 'FAQ still tells students to look for Placement in sidebar');
});

test('P3.3: All 11 Placement MP3 files exist (> 10 KB), playAudioPrompt has Piper/WebSpeech fallback, zero alert()', () => {
  const requiredAudio = ['pt-test-audio.mp3', ...Array.from({ length: 10 }, (_, i) => `pt-l${String(i + 1).padStart(2, '0')}.mp3`)];
  for (const file of requiredAudio) {
    const p = path.join(ROOT, 'content', 'audio', file);
    assert(fs.existsSync(p), `Missing placement audio file: ${file}`);
    const sz = fs.statSync(p).size;
    assert(sz > 10 * 1024, `Placement audio file suspiciously small (${sz} B): ${file}`);
  }
  assert(placementJs.includes('function playAudioPrompt('), 'Missing playAudioPrompt in placement_test.js');
  assert(placementJs.includes('fallbackToSpeechSynthesis'), 'Missing Web Speech API fallback in placement_test.js');
  assert(!placementHtml.includes("alert('Audio SpeechSynthesis"), 'placement.html still uses native alert() on audio check');
});

console.log(`\n🏁 RESULT: ${passed}/${total} P3 CURRICULUM & PLACEMENT TESTS PASSED`);
if (passed !== total) process.exit(1);
