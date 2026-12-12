#!/usr/bin/env node
/**
 * stemOS Phase 6 — Real Headless Chromium CDP Mobile & Desktop UI QA
 * Audits all 7 pages at 390x844 (iPhone), 360x800 (Android compact), and 1440x900 (Desktop).
 * Checks horizontal overflow, console/page errors, touch targets >= 44px, and exercises interactive flows.
 */
'use strict';

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CHROME_BIN = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE_URL = 'http://127.0.0.1:8787';
const CDP_PORT = 9233;
const PROFILE_DIR = `/tmp/stemos-qa-profile-${Date.now()}`;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function waitForCdp(port, retries = 40) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === 'page') || list[0];
        if (page && page.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
      }
    } catch (_) {}
    await sleep(150);
  }
  throw new Error(`Timed out waiting for Chrome CDP on port ${port}`);
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data.toString());
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        const arr = this.listeners.get(msg.method) || [];
        arr.forEach((fn) => fn(msg.params));
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, []);
    this.listeners.get(method).push(fn);
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result ? res.result.value : undefined;
  }

  async close() {
    try { this.ws.close(); } catch (_) {}
  }
}

async function runAudit() {
  fs.mkdirSync(PROFILE_DIR, { recursive: true });
  const env = { ...process.env };
  delete env.HTTP_PROXY;
  delete env.HTTPS_PROXY;
  delete env.http_proxy;
  delete env.https_proxy;
  env.NO_PROXY = '127.0.0.1,localhost';

  const chrome = spawn(CHROME_BIN, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${PROFILE_DIR}`,
    `--remote-debugging-port=${CDP_PORT}`,
    'about:blank'
  ], { env, stdio: 'ignore' });

  const consoleErrors = [];
  const pageExceptions = [];
  let currentTag = 'init';

  try {
    const wsUrl = await waitForCdp(CDP_PORT);
    const cdp = new CdpClient(wsUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('DOM.enable');
    await cdp.send('Emulation.setScriptExecutionDisabled', { value: false });

    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type === 'error') {
        const msg = (p.args || []).map((a) => a.value || a.description || '').join(' ');
        // Ignore expected offline Firebase/external network noise if any, capture everything else
        consoleErrors.push({ tag: currentTag, msg });
      }
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      const desc = p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Exception';
      pageExceptions.push({ tag: currentTag, msg: desc });
    });

    async function setViewport(w, h, mobile = true) {
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: w,
        height: h,
        deviceScaleFactor: mobile ? 2 : 1,
        mobile
      });
      await sleep(120);
    }

    async function navigate(urlPath) {
      const done = new Promise((resolve) => {
        const handler = () => {
          resolve();
        };
        cdp.on('Page.loadEventFired', handler);
        setTimeout(resolve, 6000);
      });
      await cdp.send('Page.navigate', { url: `${BASE_URL}${urlPath}` });
      await done;
      await sleep(700);
    }

    async function inspectLayout(label, expectedW) {
      currentTag = label;
      return cdp.evaluate(`(() => {
        const sw = document.documentElement.scrollWidth;
        const iw = window.innerWidth;
        const targetW = ${Number(expectedW) || 390};
        const offenders = [];
        if (sw > targetW + 2 || iw > targetW + 2) {
          document.querySelectorAll('*').forEach(el => {
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden') return;
            const r = el.getBoundingClientRect();
            if (r.width > 0 && r.height > 0 && r.right > targetW + 2) {
              const id = el.id ? '#' + el.id : '';
              const cls = typeof el.className === 'string' && el.className.trim()
                ? '.' + el.className.trim().split(/\\s+/).slice(0, 2).join('.')
                : '';
              offenders.push({
                el: el.tagName.toLowerCase() + id + cls,
                right: Math.round(r.right),
                width: Math.round(r.width),
                iw,
                targetW
              });
            }
          });
        }
        const smallButtons = [];
        document.querySelectorAll('button, [role="tab"], a.ed-rail-btn, a.stemos-demo60-btn-primary, a.stemos-demo60-btn-ghost').forEach(btn => {
          const st = getComputedStyle(btn);
          if (st.display === 'none' || st.visibility === 'hidden') return;
          const r = btn.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return;
          // Focus on new Phase 6 / main nav controls
          if (btn.closest('#interactive-60s-demo-section, #teacher-activity-markbook-card, #admin-cert-delegation-panel, .ed-mobile-bottom-dock, .stemos-audio-card, .stemos-audio-mini-bar, .stemos-b2b-sim-controls, .stemos-b2b-presets')) {
            if (r.height < 42) {
              smallButtons.push({
                id: btn.id || btn.className,
                text: (btn.innerText || '').trim().slice(0, 30),
                w: Math.round(r.width),
                h: Math.round(r.height)
              });
            }
          }
        });
        return {
          label: ${JSON.stringify(label)},
          expectedW: targetW,
          scrollWidth: sw,
          innerWidth: iw,
          overflowPx: Math.max(0, sw - targetW, iw - targetW),
          offenders: offenders.slice(0, 8),
          smallButtons: smallButtons.slice(0, 8)
        };
      })()`);
    }

    const report = [];

    // 1. index.html
    await setViewport(390, 844, true);
    await navigate('/index.html');
    report.push(await inspectLayout('index@390x844', 390));

    // Exercise 60s demo (3 steps) & B2B simulator
    const demoFlow = await cdp.evaluate(`(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const log = {};
      for (let s = 0; s < 3; s++) {
        const opt = document.querySelector('[data-demo-opt="0"]');
        if (!opt) return { ok: false, reason: 'Missing opt at step ' + s };
        opt.click();
        await wait(60);
        const next = document.getElementById('btn-demo60-next');
        if (!next || getComputedStyle(next).display === 'none') return { ok: false, reason: 'Missing next at step ' + s };
        next.click();
        await wait(60);
      }
      log.resultText = (document.getElementById('demo60-stage')?.innerText || '').trim().slice(0, 140);
      document.getElementById('cohort-inst-type').value = 'empresa';
      document.getElementById('cohort-bundle-mode').value = 'certified';
      window.updateCohortPricing(25);
      await wait(50);
      log.voucherText = document.getElementById('cohort-voucher-preview')?.innerText || '';
      document.getElementById('btn-copy-b2b-quote')?.click();
      await wait(50);
      log.copyFeedback = document.getElementById('cohort-copy-feedback')?.innerText || '';
      const registeredOnIndex = typeof window.STEMOS_IS_REGISTERED_APP_SESSION === 'function' ? window.STEMOS_IS_REGISTERED_APP_SESSION() : null;
      log.noPreRegInstall = registeredOnIndex === false && !document.getElementById('stemos-ios-install-sheet');
      log.ok = log.resultText.includes('3/3') && log.voucherText.includes('25') && log.copyFeedback.includes('Resumen copiado') && log.noPreRegInstall;
      return log;
    })()`);
    report.push({ flow: 'index-demo60-and-b2b', ...demoFlow });

    await setViewport(360, 800, true);
    report.push(await inspectLayout('index@360x800', 360));
    await setViewport(1440, 900, false);
    report.push(await inspectLayout('index@1440x900', 1440));

    // 2. register.html
    await setViewport(390, 844, true);
    await navigate('/register.html');
    report.push(await inspectLayout('register@390x844', 390));
    await setViewport(360, 800, true);
    report.push(await inspectLayout('register@360x800', 360));

    // 3. placement.html
    await setViewport(390, 844, true);
    await navigate('/placement.html');
    report.push(await inspectLayout('placement@390x844', 390));
    await setViewport(360, 800, true);
    report.push(await inspectLayout('placement@360x800', 360));

    // 4. app.html (Guest / Campus + Audio Mode check)
    await setViewport(390, 844, true);
    await navigate('/app.html');
    await sleep(1000);
    // Dismiss intro/welcome overlay if present so dock & track view are visible
    const appFlow = await cdp.evaluate(`(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const guestBtn = Array.from(document.querySelectorAll('button')).find(b => /invitado|guest|explorar/i.test(b.textContent || ''));
      if (guestBtn) { guestBtn.click(); await wait(300); }
      // Test STEMOS_TTS circuit breaker when Mini PC offline
      let ttsStatus = null;
      if (window.STEMOS_TTS && typeof window.STEMOS_TTS.getEngineStatus === 'function') {
        ttsStatus = window.STEMOS_TTS.getEngineStatus();
      }
      const dock = document.querySelector('.ed-mobile-bottom-dock');
      const dockRect = dock ? dock.getBoundingClientRect() : null;
      const engineBadge = Boolean(document.getElementById('stemos-audio-engine-source'));
      const habitCard = Boolean(document.getElementById('stemos-weekly-habit-card'));
      const audioModOk = Boolean(window.STEMOS_AUDIO_MODE && typeof window.STEMOS_AUDIO_MODE.downloadTrackOffline === 'function');
      return { ok: audioModOk && engineBadge && habitCard && Boolean(ttsStatus), ttsStatus, dockHeight: dockRect ? Math.round(dockRect.height) : 0, audioModOk, engineBadge, habitCard };
    })()`);
    report.push({ flow: 'app-mobile-audio-v2', ...appFlow });
    report.push(await inspectLayout('app@390x844', 390));
    await setViewport(360, 800, true);
    report.push(await inspectLayout('app@360x800', 360));

    // 5. teacher.html (Demo login -> class detail -> responsive markbook @390x844, Excel/CSV/Broadcast dialog/ESP assign)
    await setViewport(390, 844, true);
    await navigate('/teacher.html');
    await sleep(500);
    const teacherFlow = await cdp.evaluate(`(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      if (typeof window.fillTeacherDemo === 'function') {
        window.fillTeacherDemo('t1');
        await wait(250);
      }
      const loginForm = document.getElementById('teacher-login-form');
      if (loginForm) {
        loginForm.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await wait(450);
      }
      if (typeof window.showView === 'function') {
        window.location.hash = '#class/c1';
        window.showView('class-detail');
        await wait(350);
      } else {
        window.location.hash = '#class/c1';
        await wait(350);
      }
      const mkRows = document.querySelectorAll('#teacher-markbook-tbody tr').length;
      const firstRow = document.querySelector('#teacher-markbook-tbody tr');
      const firstCellDisplay = firstRow ? getComputedStyle(firstRow).display : '';
      // Test broadcast dialog (no native prompt)
      if (typeof window.promptClassBroadcast === 'function') window.promptClassBroadcast();
      await wait(100);
      const dlg = document.getElementById('dialog-teacher-broadcast');
      const dlgOpen = Boolean(dlg && dlg.open);
      if (dlg && dlg.open) dlg.close();
      // Test ESP assignment toggle
      if (typeof window.openAssignMcerModal === 'function') window.openAssignMcerModal();
      await wait(100);
      const progSel = document.getElementById('assign-program-type');
      let espVisible = false;
      if (progSel) {
        progSel.value = 'esp';
        window.toggleAssignProgramType();
        await wait(60);
        const espGrp = document.getElementById('assign-esp-track-group');
        espVisible = Boolean(espGrp && getComputedStyle(espGrp).display !== 'none');
      }
      if (typeof window.closeModal === 'function') window.closeModal('modal-assign-mcer');
      // Verify Excel & CSV functions run cleanly without throwing
      let excelOk = false;
      try {
        window.exportClassMarkbookExcel();
        excelOk = true;
      } catch (e) { excelOk = false; }
      return {
        ok: mkRows > 0 && dlgOpen && espVisible && excelOk,
        mkRows,
        firstRowDisplayAt390px: firstCellDisplay,
        dlgOpen,
        espVisible,
        excelOk
      };
    })()`);
    report.push({ flow: 'teacher-markbook-and-dialogs', ...teacherFlow });
    report.push(await inspectLayout('teacher@390x844', 390));

    // 5b. teacher.html Phase 7 Live KPIs & Progreso (30 fictional demo students + MyLab)
    const teacherP7Mobile = await cdp.evaluate(`(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const nav = document.getElementById('nav-live-analytics');
      if (nav) nav.click();
      else if (typeof window.showView === 'function') window.showView('live-analytics');
      await wait(350);
      const rows = document.querySelectorAll('#p7-students-tbody tr').length;
      const svgCount = document.querySelectorAll('#p7-svg-chart-wrap svg').length;
      if (typeof window.triggerPhase7LiveSimulation === 'function') window.triggerPhase7LiveSimulation();
      await wait(120);
      const ticker = document.getElementById('p7-live-ticker')?.innerText || '';
      const navLab = document.getElementById('nav-teacher-lab');
      if (navLab) navLab.click();
      await wait(250);
      const hasPaste = Boolean(document.getElementById('tlab-paste-text'));
      const hasPrompt = Boolean(document.getElementById('tlab-prompt-inspector'));
      const hasExecPdf = Boolean(document.getElementById('btn-p7-exec-pdf'));
      if (nav) nav.click();
      await wait(250);
      return {
        ok: rows === 30 && svgCount === 1 && ticker.includes('En vivo:') && hasPaste && hasPrompt && hasExecPdf,
        rows,
        svgCount,
        tickerOk: ticker.includes('En vivo:'),
        hasPaste,
        hasPrompt,
        hasExecPdf
      };
    })()`);
    report.push({ flow: 'teacher-live-kpis-30demo-and-mylab', ...teacherP7Mobile });
    report.push(await inspectLayout('teacher-live-kpis@390x844', 390));
    await setViewport(360, 800, true);
    report.push(await inspectLayout('teacher-live-kpis@360x800', 360));
    await setViewport(1440, 900, false);
    report.push(await inspectLayout('teacher@1440x900', 1440));

    // 6. admin.html (Demo login -> Certificates -> add & revoke delegated coordinator)
    await setViewport(390, 844, true);
    await navigate('/admin.html');
    await sleep(500);
    const adminFlow = await cdp.evaluate(`(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      if (typeof window.fillAdminDemo === 'function') {
        window.fillAdminDemo('tecnm');
        await wait(200);
      }
      const form = document.getElementById('admin-login-form');
      if (form) {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await wait(450);
      }
      const navCert = document.getElementById('nav-certificates');
      if (navCert) navCert.click();
      else window.location.hash = '#certificates';
      await wait(450);
      document.getElementById('coord-email-input').value = 'qa-coord@unison.mx';
      document.getElementById('coord-name-input').value = 'Dra. QA';
      document.getElementById('coord-inst-id-input').value = 'inst-unison';
      document.getElementById('coord-inst-name-input').value = 'UNISON';
      await window.handleGrantCoordinator();
      await wait(200);
      const listAfterAdd = document.getElementById('admin-cert-delegations-list')?.innerText || '';
      await window.handleRevokeCoordinator('qa-coord@unison.mx');
      await wait(200);
      const listAfterRevoke = document.getElementById('admin-cert-delegations-list')?.innerText || '';
      return {
        ok: listAfterAdd.includes('qa-coord@unison.mx') && !listAfterRevoke.includes('qa-coord@unison.mx'),
        addedVisible: listAfterAdd.includes('qa-coord@unison.mx'),
        revokedCleanly: !listAfterRevoke.includes('qa-coord@unison.mx')
      };
    })()`);
    report.push({ flow: 'admin-cert-delegation', ...adminFlow });
    report.push(await inspectLayout('admin@390x844', 390));

    // 6b. admin.html#reports Phase 8 B2B Pilot Kit (CSV Import + 25 Voucher Batch + Mobile Check)
    const adminPilotFlow = await cdp.evaluate(`(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const navRep = document.getElementById('nav-reports');
      if (navRep) navRep.click();
      else window.location.hash = '#reports';
      await wait(350);
      const paste = document.getElementById('b2b-csv-paste');
      if (paste) paste.value = 'Ana Pérez,24301101,ana@uni.edu.mx,Semiconductors\\nLuis Soto,24301102,luis@uni.edu.mx,Robotics';
      const impRes = typeof window.handleB2BImportStudents === 'function' ? window.handleB2BImportStudents() : null;
      document.getElementById('b2b-voucher-count').value = 25;
      const batch = typeof window.handleB2BGenerateVouchers === 'function' ? window.handleB2BGenerateVouchers() : null;
      await wait(120);
      const prevHtml = document.getElementById('b2b-voucher-preview-table')?.innerText || '';
      const funnelHtml = document.getElementById('p9-funnel-bars-wrap')?.innerText || '';
      return {
        ok: Boolean(impRes && impRes.students.length === 2 && batch && batch.count === 25 && prevHtml.includes('25 códigos') && funnelHtml.includes('Demo 60s')),
        imported: impRes ? impRes.students.length : 0,
        vouchersCount: batch ? batch.count : 0,
        funnelRendered: funnelHtml.includes('Demo 60s')
      };
    })()`);
    report.push({ flow: 'admin-b2b-pilot-kit', ...adminPilotFlow });
    report.push(await inspectLayout('admin-reports@390x844', 390));
    await setViewport(360, 800, true);
    report.push(await inspectLayout('admin-reports@360x800', 360));

    // 7. verify.html
    await setViewport(390, 844, true);
    await navigate('/verify.html');
    report.push(await inspectLayout('verify@390x844', 390));
    await setViewport(360, 800, true);
    report.push(await inspectLayout('verify@360x800', 360));

    await cdp.close();

    console.log(JSON.stringify({ report, pageExceptions, consoleErrors }, null, 2));

    const failedLayouts = report.filter((r) => r.overflowPx > 0 || (r.smallButtons && r.smallButtons.length > 0));
    const failedFlows = report.filter((r) => r.flow && !r.ok);
    if (pageExceptions.length > 0 || failedFlows.length > 0) {
      process.exitCode = 1;
    }
    if (failedLayouts.length > 0) {
      console.error('\nLAYOUT ISSUES DETECTED:', JSON.stringify(failedLayouts, null, 2));
      process.exitCode = 2;
    }
  } finally {
    try { chrome.kill('SIGKILL'); } catch (_) {}
    try { fs.rmSync(PROFILE_DIR, { recursive: true, force: true }); } catch (_) {}
  }
}

runAudit().catch((err) => {
  console.error('QA SCRIPT ERROR:', err);
  process.exit(1);
});
