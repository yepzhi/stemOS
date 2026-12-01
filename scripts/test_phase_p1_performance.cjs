#!/usr/bin/env node
/**
 * stemOS Phase P1 Verification Suite — Lazy Loading, Per-Track Chunks & CSS Consolidation
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');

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

function measureHtmlLocalAssets(htmlFile) {
  const htmlPath = path.join(ROOT, htmlFile);
  const html = fs.readFileSync(htmlPath, 'utf8');
  const assetRefs = [];
  const regex = /(?:src|href)=["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/gi;
  let m;
  while ((m = regex.exec(html)) !== null) {
    const raw = m[1];
    if (/^https?:\/\//i.test(raw)) continue;
    const clean = raw.split('?')[0].replace(/^\//, '');
    if (!assetRefs.includes(clean)) assetRefs.push(clean);
  }
  let rawBytes = fs.statSync(htmlPath).size;
  let gzipBytes = zlib.gzipSync(fs.readFileSync(htmlPath)).length;
  for (const rel of assetRefs) {
    const full = path.join(ROOT, rel);
    if (fs.existsSync(full)) {
      const buf = fs.readFileSync(full);
      rawBytes += buf.length;
      gzipBytes += zlib.gzipSync(buf).length;
    }
  }
  return { rawBytes, gzipBytes, assetRefs };
}

(async () => {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('⚡ stemOS Phase P1 — Lazy Loading, Chunks & CSS Performance Suite');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  const fullCourses = require(path.join(ROOT, 'content/courses.js'));
  const { LXP_COURSES, LXP_COURSES_MODULE_MAP } = require(path.join(ROOT, 'content/courses_index.js'));
  const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const appShellCss = fs.readFileSync(path.join(ROOT, 'app-shell.css'), 'utf8');

  await test('courses_index.js is < 100 KB and indexes all 34 tracks & 196 modules', () => {
    const idxBytes = fs.statSync(path.join(ROOT, 'content/courses_index.js')).size;
    assert(idxBytes < 100 * 1024, `courses_index.js too large: ${(idxBytes / 1024).toFixed(1)} KB`);
    const origKeys = Object.keys(fullCourses);
    const idxKeys = Object.keys(LXP_COURSES);
    assert.strictEqual(idxKeys.length, origKeys.length, `Track count mismatch: ${idxKeys.length} vs ${origKeys.length}`);
    assert(Object.keys(LXP_COURSES_MODULE_MAP).length >= 190, 'Missing module-to-track lookup entries');
    for (const k of origKeys) {
      assert.strictEqual(LXP_COURSES[k]._hydrated, false, `Expected _hydrated=false on ${k}`);
      assert.strictEqual(LXP_COURSES[k].modules.length, fullCourses[k].modules.length, `Module count mismatch on ${k}`);
    }
  });

  await test('All 34 per-track JSON chunks exist in content/tracks/ and match courses.js', () => {
    for (const [trackId, origTrack] of Object.entries(fullCourses)) {
      const chunkPath = path.join(ROOT, 'content', 'tracks', `${trackId}.json`);
      assert(fs.existsSync(chunkPath), `Missing chunk: ${chunkPath}`);
      const parsed = JSON.parse(fs.readFileSync(chunkPath, 'utf8'));
      assert.strictEqual(parsed.id || trackId, origTrack.id || trackId);
      assert.strictEqual(parsed.modules.length, origTrack.modules.length);
    }
  });

  await test('StemOSLazy hydrates tracks in-place preserving existing object references', async () => {
    const fakeWin = {
      LXP_COURSES: JSON.parse(JSON.stringify(LXP_COURSES)),
      LXP_COURSES_MODULE_MAP: Object.assign({}, LXP_COURSES_MODULE_MAP)
    };
    // Simulate cached coursesData reference inside app.js
    const cachedRef = fakeWin.LXP_COURSES.cybersecurity;
    assert.strictEqual(cachedRef._hydrated, false);
    assert.strictEqual(cachedRef.modules[0].readings[0].content, undefined);

    const prevFetch = global.fetch;
    global.fetch = async (url) => {
      const clean = String(url).split('?')[0].replace(/^\//, '');
      const text = fs.readFileSync(path.join(ROOT, clean), 'utf8');
      return { ok: true, status: 200, json: async () => JSON.parse(text) };
    };
    try {
      // Load lazy loader against fakeWin via Function wrapper
      const loaderCode = fs.readFileSync(path.join(ROOT, 'content/stemos_lazy_loader.js'), 'utf8');
      const runLoader = new Function('window', 'globalThis', 'module', loaderCode);
      runLoader(fakeWin, fakeWin, {});
      assert(fakeWin.StemOSLazy, 'StemOSLazy failed to attach to window');

      const trackId = fakeWin.StemOSLazy.resolveTrackIdForModule(cachedRef.modules[0].id);
      assert.strictEqual(trackId, 'cybersecurity');

      await fakeWin.StemOSLazy.ensureTrackLoaded('cybersecurity');
      assert.strictEqual(cachedRef._hydrated, true, 'In-place hydration did not mutate cached reference');
      assert(cachedRef.modules[0].readings[0].content && cachedRef.modules[0].readings[0].content.length > 100, 'Hydrated reading content missing');
    } finally {
      global.fetch = prevFetch;
    }
  });

  await test('app-shell.css is < 90 KB, balanced, valid calc(), and retains core LXP selectors', () => {
    const bytes = Buffer.byteLength(appShellCss, 'utf8');
    assert(bytes < 90 * 1024, `app-shell.css exceeds 90 KB: ${(bytes / 1024).toFixed(1)} KB`);
    const opens = (appShellCss.match(/\{/g) || []).length;
    const closes = (appShellCss.match(/\}/g) || []).length;
    assert.strictEqual(opens, closes, `Unbalanced braces in app-shell.css (${opens}/${closes})`);
    for (const sel of ['.stemos-duo-path-view', '.duo-node-btn', '.duo-prosody-blueprint', 'progress.loading-spinner:indeterminate', 'prefers-reduced-motion']) {
      assert(appShellCss.includes(sel), `Missing essential selector in app-shell.css: ${sel}`);
    }
    assert(!/calc\([^)]*\d\+[a-z0-9]/i.test(appShellCss), 'Broken calc() without space around + operator');
  });

  await test('app.html & index.html eliminate monolithic courses.js and heavy secondary eager scripts', () => {
    for (const [name, html] of [['app.html', appHtml], ['index.html', indexHtml]]) {
      assert(!html.includes('/content/courses.js'), `${name} still eagerly loads courses.js`);
      assert(!html.includes('/content/phrases_library.js'), `${name} still eagerly loads phrases_library.js`);
      assert(!html.includes('/world-map.js'), `${name} still eagerly loads world-map.js`);
      assert(!html.includes('world-map.css'), `${name} still eagerly loads world-map.css`);
      assert(!html.includes('/content/placement_test.js'), `${name} still eagerly loads placement_test.js`);
    }
    assert(appHtml.includes('app-shell.css'), 'app.html missing app-shell.css');
    assert(!appHtml.includes('href="dev.css'), 'app.html still eagerly loads dev.css');
    assert(appHtml.includes('/content/courses_index.js'), 'app.html missing courses_index.js');
    assert(appHtml.includes('/content/stemos_lazy_loader.js'), 'app.html missing stemos_lazy_loader.js');
  });

  await test('Initial transfer payload budget: app.html < 1.0 MB gzipped & index.html < 0.35 MB gzipped', () => {
    const appStats = measureHtmlLocalAssets('app.html');
    const idxStats = measureHtmlLocalAssets('index.html');
    console.log(`    → app.html   local payload: ${(appStats.rawBytes / 1024).toFixed(1)} KB raw | ${(appStats.gzipBytes / 1024).toFixed(1)} KB gzipped (${appStats.assetRefs.length} local assets)`);
    console.log(`    → index.html local payload: ${(idxStats.rawBytes / 1024).toFixed(1)} KB raw | ${(idxStats.gzipBytes / 1024).toFixed(1)} KB gzipped (${idxStats.assetRefs.length} local assets)`);
    assert(appStats.gzipBytes < 1024 * 1024, `app.html gzipped payload exceeds 1 MB: ${(appStats.gzipBytes / 1024).toFixed(1)} KB`);
    assert(appStats.rawBytes < 3.6 * 1024 * 1024, `app.html raw payload too high: ${(appStats.rawBytes / 1024).toFixed(1)} KB`);
    assert(idxStats.gzipBytes < 350 * 1024, `index.html gzipped payload exceeds 350 KB: ${(idxStats.gzipBytes / 1024).toFixed(1)} KB`);
  });

  await test('sw.js caches courses_index.js, app-shell.css, and runtime /content/tracks/ chunks', () => {
    assert(!swJs.includes("  '/content/courses.js',"), 'sw.js precache still downloads 5.3 MB courses.js');
    assert(swJs.includes('/content/courses_index.js'), 'sw.js missing courses_index.js');
    assert(swJs.includes('/content/stemos_lazy_loader.js'), 'sw.js missing stemos_lazy_loader.js');
    assert(swJs.includes('/app-shell.css'), 'sw.js missing app-shell.css');
    assert(swJs.includes('/content/tracks/'), 'sw.js missing runtime cache for /content/tracks/');
  });

  console.log(`\n🏁 RESULT: ${passed}/${total} P1 PERFORMANCE & LAZY-LOAD TESTS PASSED`);
  if (passed !== total) process.exit(1);
})();
