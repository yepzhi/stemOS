#!/usr/bin/env node
/**
 * stemOS Phase P1.3 — Build Lean app-shell.css from dev.css (501 KB -> < 90 KB)
 *
 * Keeps 100% of CSS rules actually referenced by app.html + app.js + LXP scripts,
 * plus the entire FASE 79+ LXP/Duolingo/Prosody block, while tree-shaking unused
 * landing-page/prototype sections (Supaste landing, Gemba, Salary Calculator, etc.).
 * dev.css stays untouched on disk for index.html and legacy tests.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DEV_CSS_PATH = path.join(ROOT, 'dev.css');
const OUT_CSS_PATH = path.join(ROOT, 'app-shell.css');

const APP_SOURCES = [
  'app.html',
  'app.js',
  'content/stemos_payments.js',
  'content/stemos_skeleton.js',
  'content/stemos_tts.js',
  'content/stemos_slides.js',
  'content/stemos_aurora.js',
  'content/stemos_pwa.js',
  'content/stemos_sync.js',
  'content/stemos_phonetics.js',
  'content/stemos_lazy_loader.js',
  'content/stemos_curriculum_config.js',
  'content/career_tracks.js',
  'content/career_paths.js'
];

const combinedSource = APP_SOURCES
  .map((f) => {
    const p = path.join(ROOT, f);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  })
  .join('\n');

const usedTokens = new Set(combinedSource.match(/[a-zA-Z_][a-zA-Z0-9_-]{1,}/g) || []);
const ALWAYS_KEEP_PREFIXES = [
  'duo-',
  'stemos-duo-',
  'prosody-',
  'mcer-',
  'lxp-',
  'sm2-',
  'loading-spinner',
  'wmd-',
  'ed-',
  'sync-',
  'audio-',
  'tts-'
];

function tokenUsed(name) {
  if (usedTokens.has(name)) return true;
  return ALWAYS_KEEP_PREFIXES.some((p) => name.startsWith(p));
}

function stripComments(css) {
  let out = '';
  let i = 0;
  let inStr = null;
  while (i < css.length) {
    const ch = css[i];
    if (inStr) {
      out += ch;
      if (ch === '\\' && i + 1 < css.length) {
        out += css[++i];
      } else if (ch === inStr) {
        inStr = null;
      }
      i++;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      if (end === -1) break;
      // Preserve line count via spaces
      out += ' ';
      i = end + 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function parseTopLevelBlocks(css) {
  const blocks = [];
  let i = 0;
  const len = css.length;
  while (i < len) {
    while (i < len && /\s/.test(css[i])) i++;
    if (i >= len) break;

    const start = i;
    let inStr = null;
    while (i < len) {
      const ch = css[i];
      if (inStr) {
        if (ch === '\\') i++;
        else if (ch === inStr) inStr = null;
        i++;
        continue;
      }
      if (ch === '"' || ch === "'") {
        inStr = ch;
        i++;
        continue;
      }
      if (ch === ';') {
        blocks.push({ type: 'statement', text: css.slice(start, i + 1).trim(), offset: start });
        i++;
        break;
      }
      if (ch === '{') {
        const prelude = css.slice(start, i).trim();
        let depth = 1;
        const bodyStart = i + 1;
        i++;
        while (i < len && depth > 0) {
          const c = css[i];
          if (inStr) {
            if (c === '\\') i++;
            else if (c === inStr) inStr = null;
          } else if (c === '"' || c === "'") {
            inStr = c;
          } else if (c === '{') {
            depth++;
          } else if (c === '}') {
            depth--;
          }
          i++;
        }
        const body = css.slice(bodyStart, i - 1);
        blocks.push({ type: 'block', prelude, body, offset: start });
        break;
      }
      i++;
    }
  }
  return blocks;
}

function selectorMatchesApp(sel) {
  const trimmed = sel.trim();
  if (!trimmed) return false;
  if (/^(:root|html|body|\*|progress\.loading-spinner|::|@)/.test(trimmed)) return true;
  // Drop explicit landing-page namespaces immediately
  if (/\.(supaste-|founder-|gemba-|b2b-quote-|loto-|warroom-|salary-|tax-|talent-hub-|recruiter-|capstone-hero|exec-neg-|multiplant-|blueprint-)/.test(trimmed)) {
    return false;
  }
  // Remove attribute selectors and :not(...) content before scanning class/id tokens
  const clean = trimmed.replace(/\[[^\]]*\]/g, '');
  const idOrClass = clean.match(/[.#][a-zA-Z_-][a-zA-Z0-9_-]*/g);
  if (!idOrClass || idOrClass.length === 0) {
    // Pure element rule (only keep if concise and safe; avoid overriding generic elements from prototype blocks)
    return true;
  }
  return idOrClass.every((tok) => tokenUsed(tok.slice(1)));
}

function minifyDecls(body) {
  return body
    .replace(/\s+/g, ' ')
    .replace(/\s*([;{}])\s*/g, '$1')
    .replace(/:\s+/g, ':')
    .replace(/,\s+/g, ',')
    .replace(/;}/g, '}')
    .trim();
}

const rawDevCss = fs.readFileSync(DEV_CSS_PATH, 'utf8');
// Find where FASE 79 begins (everything from there onward is active LXP/Duolingo/Prosody/WCAG)
const fase79Idx = rawDevCss.indexOf('FASE 79:');
const strippedHead = stripComments(fase79Idx > 0 ? rawDevCss.slice(0, fase79Idx) : rawDevCss);
const strippedTail = fase79Idx > 0 ? stripComments(rawDevCss.slice(fase79Idx)) : '';

const keyframesMap = new Map();
const keptRules = [];

function processBlocks(blocks, forceKeepAll) {
  const out = [];
  for (const b of blocks) {
    if (b.type === 'statement') {
      if (b.text.startsWith('@charset') || b.text.startsWith('@layer')) {
        out.push(b.text);
      }
      continue;
    }
    const prelude = b.prelude.replace(/\s+/g, ' ').trim();
    if (/^@(-webkit-)?keyframes\s+/i.test(prelude)) {
      const kfName = prelude.replace(/^@(-webkit-)?keyframes\s+/i, '').trim();
      keyframesMap.set(kfName, `${prelude}{${minifyDecls(b.body)}}`);
      if (forceKeepAll) out.push(`${prelude}{${minifyDecls(b.body)}}`);
      continue;
    }
    if (/^@(media|supports|container|layer)\b/i.test(prelude)) {
      const inner = parseTopLevelBlocks(b.body);
      const innerKept = processBlocks(inner, forceKeepAll);
      if (innerKept.length > 0) {
        out.push(`${prelude}{${innerKept.join('')}}`);
      }
      continue;
    }
    if (prelude.startsWith('@font-face') || prelude.startsWith('@property')) {
      out.push(`${prelude}{${minifyDecls(b.body)}}`);
      continue;
    }
    if (forceKeepAll) {
      out.push(`${prelude.replace(/\s*,\s*/g, ',')}{${minifyDecls(b.body)}}`);
      continue;
    }
    const selectors = prelude.split(',').map((s) => s.trim()).filter(selectorMatchesApp);
    if (selectors.length > 0) {
      const decls = minifyDecls(b.body);
      if (decls) {
        out.push(`${selectors.join(',')}{${decls}}`);
      }
    }
  }
  return out;
}

keptRules.push(...processBlocks(parseTopLevelBlocks(strippedHead), false));
if (strippedTail) {
  keptRules.push(...processBlocks(parseTopLevelBlocks(strippedTail), true));
}

// Include any @keyframes from head that are actually referenced in keptRules
const cssBody = keptRules.join('\n');
const extraKeyframes = [];
for (const [kfName, kfRule] of keyframesMap.entries()) {
  if (!cssBody.includes(`keyframes ${kfName}`) && new RegExp(`\\b${kfName}\\b`).test(cssBody)) {
    extraKeyframes.push(kfRule);
  }
}

const finalCss =
  `/* stemOS app-shell.css — Consolidated LXP Styles (Auto-generated from dev.css by scripts/build_app_shell_css.cjs) */\n` +
  cssBody +
  (extraKeyframes.length ? '\n' + extraKeyframes.join('\n') : '') +
  '\n';

fs.writeFileSync(OUT_CSS_PATH, finalCss, 'utf8');

const origKB = (fs.statSync(DEV_CSS_PATH).size / 1024).toFixed(1);
const outKB = (Buffer.byteLength(finalCss, 'utf8') / 1024).toFixed(1);
const pct = (((fs.statSync(DEV_CSS_PATH).size - Buffer.byteLength(finalCss, 'utf8')) / fs.statSync(DEV_CSS_PATH).size) * 100).toFixed(1);

console.log(`✅ Built app-shell.css from dev.css`);
console.log(`   Original dev.css : ${origKB} KB`);
console.log(`   New app-shell.css: ${outKB} KB (-${pct}% CSS payload!)`);
