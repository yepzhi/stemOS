#!/usr/bin/env node
/**
 * stemOS Phase P2 Verification Suite — UI Navigation Hierarchy, Native Popover,
 * Above-the-Fold Collapse & Zero Spanglish / Imperative Voice Consistency
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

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
console.log('🎨 stemOS Phase P2 — UI Hierarchy, 5-Tab Parity & Zero Spanglish Suite');
console.log('═══════════════════════════════════════════════════════════════════\n');

test('Rule 1.1 & 1.2: Desktop Rail and Mobile Dock have exact 5-destination parity (no Placement action in rail)', () => {
  const railMatch = appHtml.match(/<nav class="ed-rail-nav"[\s\S]*?<\/nav>/);
  const dockMatch = appHtml.match(/<nav class="ed-mobile-bottom-dock"[\s\S]*?<\/nav>/);
  assert(railMatch && dockMatch, 'Missing Desktop Rail or Mobile Dock <nav>');

  const railViews = [...railMatch[0].matchAll(/data-view="([^"]+)"/g)].map(m => m[1]);
  const dockViews = [...dockMatch[0].matchAll(/data-view="([^"]+)"/g)].map(m => m[1]);
  assert.deepStrictEqual(railViews, ['all-units', 'world-map', 'atwork-lab', 'glossary', 'micro-badges']);
  assert.deepStrictEqual(dockViews, railViews, 'Desktop Rail and Mobile Dock destination order must match 100%');

  const railLabels = [...railMatch[0].matchAll(/<span class="ed-rail-label">([^<]+)<\/span>/g)].map(m => m[1].trim());
  const dockLabels = [...dockMatch[0].matchAll(/<span class="ed-dock-label">([^<]+)<\/span>/g)].map(m => m[1].trim());
  assert.deepStrictEqual(railLabels, ['Cursos', 'Mapa', 'atWork Lab', 'Glosario', 'Badges']);
  assert.deepStrictEqual(dockLabels, railLabels, 'Desktop Rail and Mobile Dock labels must match 100%');

  assert(!railMatch[0].includes('placement.html'), 'Placement external action must not sit inside Desktop Rail <nav>');
});

test('Rule 2.2: Both Desktop Rail and Mobile Dock use dual outline/filled SVGs + physical indicator + aria-current', () => {
  const railMatch = appHtml.match(/<nav class="ed-rail-nav"[\s\S]*?<\/nav>/);
  assert.strictEqual((railMatch[0].match(/class="dock-icon-outline"/g) || []).length, 5);
  assert.strictEqual((railMatch[0].match(/class="dock-icon-filled"/g) || []).length, 5);
  assert(railMatch[0].includes('aria-current="page"'), 'Missing aria-current="page" on active rail tab');
  assert(appHtml.includes('.ed-rail-btn.active .dock-icon-filled'), 'Missing active filled-SVG CSS toggle for Desktop Rail');
  assert(appHtml.includes('.ed-rail-btn.active .ed-rail-label'), 'Missing active label weight rule for Desktop Rail');
});

test('Phase P2.1: Compact header consolidates utilities into native [popover="auto"] with progressive fallback', () => {
  assert(appHtml.includes('id="btn-header-utilities-menu"'), 'Missing utilities popover trigger button');
  assert(appHtml.includes('popovertarget="header-utilities-popover"'), 'Missing declarative popovertarget binding');
  assert(appHtml.includes('id="header-utilities-popover"'), 'Missing #header-utilities-popover container');
  assert(appHtml.includes('popover="auto"'), 'Utilities menu must use native popover="auto"');
  assert(appHtml.includes('id="popover-link-placement"'), 'Placement link must live inside utilities popover');
  assert(appHtml.includes('@supports not selector(:popover-open)'), 'Missing @supports fallback CSS for popover');
  assert(appJs.includes("Object.hasOwn(HTMLElement.prototype, 'popover')"), 'Missing feature-detected popover JS fallback');
});

test('Phase P2.1 & Rule 4.1: Unified Hero Card merges KPIs with 1 Primary + 1 Ghost button (no panoramic duplicate)', () => {
  assert(appHtml.includes('class="stemos-active-path-card stemos-hero-next"'), 'Missing unified Hero Next Step card');
  assert(appHtml.includes('class="stemos-hero-kpis-strip"'), 'Missing consolidated KPI strip inside Hero Card');
  assert(appHtml.includes('class="stemos-btn-primary" id="btn-active-path-resume"'), 'Missing single primary CTA button');
  assert(appHtml.includes('class="stemos-btn-ghost" id="btn-active-path-syllabus"'), 'Missing ghost secondary button');
  assert(!appHtml.includes('Práctica Complementaria Universitaria · Preparación para Certificaciones Externas'), 'Redundant MCER badge clutter should be removed');
});

test('Rule 5.1 & 5.2 (Zero Spanglish & Imperative Voice): KPIs, Exam Modal, Hero & index.html are 100% consistent', () => {
  for (const banned of ['Course Completion', 'Average Test Score', 'Time on Task', 'Submit Exam', 'Claim Open Badge', 'Track Certification Exam', 'PASSED! Open Badge Unlocked.']) {
    assert(!appHtml.includes(banned), `Spanglish/English leftover still in app.html: "${banned}"`);
  }
  assert(appHtml.includes('Avance del curso'), 'Missing Spanish KPI "Avance del curso"');
  assert(appHtml.includes('Promedio de exámenes'), 'Missing Spanish KPI "Promedio de exámenes"');
  assert(appHtml.includes('Tiempo de estudio'), 'Missing Spanish KPI "Tiempo de estudio"');
  assert(appHtml.includes('Continúa tu lección'), 'Missing imperative Hero primary CTA');
  assert(appHtml.includes('Explora el temario'), 'Missing imperative Hero ghost CTA');
  assert(appHtml.includes('Envía tu examen'), 'Missing imperative Exam Submit CTA');
  assert(appHtml.includes('Reclama tu insignia'), 'Missing imperative Exam Claim CTA');
  assert(indexHtml.includes("btn_pricing: 'Solicita cotización institucional'"), 'index.html Spanish CTA should use imperative voice');
});

test('Rule 3.1: Exam close button and header controls satisfy >= 44px touch target minimum', () => {
  assert(appHtml.includes('id="btn-close-exam" aria-label="Cerrar examen" style="min-width:44px; min-height:44px;'), '#btn-close-exam must be >= 44x44px');
  assert(appHtml.includes('min-height: 44px;\n            min-width: 44px;'), 'Header menu trigger must be >= 44x44px');
});

console.log(`\n🏁 RESULT: ${passed}/${total} P2 UI HIERARCHY & COPY TESTS PASSED`);
if (passed !== total) process.exit(1);
