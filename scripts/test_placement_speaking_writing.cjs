#!/usr/bin/env node
/**
 * stemOS Fase 4 Verification Suite — Placement Test Speaking & Writing (Ruta A, 100% Local)
 * Verifica:
 *  1. Corrección de contrato (assignedLevel/level, totalScore/score, summary)
 *  2. Sesión de 32 ítems (10G + 8L + 8R + 4 Speaking + 2 Writing) y temporizador 40m
 *  3. Pesos con Speaking reducido (22.5/22.5/22.5/22.5/10) y modo sin micrófono (25/25/25/25)
 *  4. Regla de techo productivo (no superar productiveLevel + 1)
 *  5. Guardrails deterministas (muy corto, español, copia del enunciado, repetición -> <= 20, A1)
 *  6. Cálculo WER / WPM en Read Aloud
 *  7. Sanitizador anti-blobs de audio para Firestore / localStorage
 *  8. Endpoints worker.js (sin APIs comerciales, degradación local provisional)
 *  9. Integridad UI en placement.html, teacher.html, admin.html, firebase_adapter.js, gemini_service.js
 * 10. Calibración real local (Qwen local A1-B2 JSON + ASR local faster-whisper CPU en :8015 si está activo)
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const placement = require(path.join(ROOT, 'content/placement_test.js'));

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
  const code = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  const uri = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  return (await import(uri)).default;
}

(async () => {
  console.log('═══════════════════════════════════════════════════════════════════');
  console.log('🧪 stemOS Fase 4 — Placement Speaking & Writing (Ruta A Local)');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  await test('4.1 Contrato unificado: evaluateAnswers devuelve assignedLevel/level, totalScore/score y summary', () => {
    const sess = placement.createRapidCheckSession({ folio: 'TEST-CONTRACT' });
    const answers = {};
    sess.questions.forEach((q, idx) => {
      if (idx < 16) answers[q.id] = q.correct;
    });
    const res = placement.evaluateAnswers(answers, sess.questions);
    assert.strictEqual(res.assignedLevel, res.level, 'assignedLevel and level must match');
    assert.strictEqual(res.totalScore, res.score, 'totalScore and score must match');
    assert(typeof res.summary === 'string' && res.summary.length > 15, 'summary must be a non-empty string');
    assert.strictEqual(res.level, 'B1', `Expected B1 for 16/26 (62%), got ${res.level}`);
  });

  await test('4.2 Sesión compacta 30–45 min: 26 objetivos (10G+8L+8R) + 4 Speaking + 2 Writing = 32 ítems', () => {
    const sess = placement.createRapidCheckSession({ folio: 'TEST-SESS' });
    assert.strictEqual(sess.version, '3.0.0');
    assert.strictEqual(sess.durationMinutes, 40);
    assert.strictEqual(sess.objectiveCount, 26);
    assert.strictEqual(sess.speakingItems.length, 4);
    assert.strictEqual(sess.writingItems.length, 2);
    assert.strictEqual(sess.totalQuestions, 32);

    const bySec = {};
    sess.allItems.forEach(item => { bySec[item.section] = (bySec[item.section] || 0) + 1; });
    assert.deepStrictEqual(bySec, { grammar: 10, listening: 8, reading: 8, speaking: 4, writing: 2 });

    const spTypes = sess.speakingItems.map(s => s.speakingType);
    assert.strictEqual(spTypes.filter(t => t === 'read_aloud').length, 2, 'Expected 2 Read Aloud items');
    assert.strictEqual(spTypes.filter(t => t === 'short_answer').length, 2, 'Expected 2 Short Answer items');
    assert.strictEqual(sess.writingItems[0].writingTier, 'short');
    assert.strictEqual(sess.writingItems[1].writingTier, 'medium');
  });

  await test('4.3 Pesos con Speaking reducido (22.5/22.5/22.5/22.5/10) y modo sin micrófono (25/25/25/25)', () => {
    const sess = placement.createRapidCheckSession({ folio: 'TEST-WEIGHTS' });
    const answers = {};
    sess.questions.forEach(q => { answers[q.id] = q.correct; }); // 100% objective
    const objEval = placement.evaluateAnswers(answers, sess.questions);

    // 5 skills active
    const comp5 = placement.evaluateCompositePlacement({
      objectiveEval: objEval,
      writingResults: [{ totalScore: 80 }, { totalScore: 80 }],
      speakingResults: [{ totalScore: 50 }, { totalScore: 50 }, { totalScore: 50 }, { totalScore: 50 }],
      speakingSkipped: false
    });
    assert.deepStrictEqual(comp5.weights, { grammar: 0.225, listening: 0.225, reading: 0.225, writing: 0.225, speaking: 0.10 });
    assert.strictEqual(comp5.diagnosticScope, '5-skills-full');
    // 100*0.675 + 80*0.225 + 50*0.10 = 67.5 + 18 + 5 = 90.5 -> 91
    assert.strictEqual(comp5.totalScore, 91);
    assert.strictEqual(comp5.assignedLevel, 'B2');

    // No microphone (Speaking skipped) -> 25/25/25/25
    const comp4 = placement.evaluateCompositePlacement({
      objectiveEval: objEval,
      writingResults: [{ totalScore: 80 }, { totalScore: 80 }],
      speakingResults: [],
      speakingSkipped: true
    });
    assert.deepStrictEqual(comp4.weights, { grammar: 0.25, listening: 0.25, reading: 0.25, writing: 0.25, speaking: 0 });
    assert.strictEqual(comp4.diagnosticScope, '4-skills-no-speaking');
    assert.strictEqual(comp4.speakingSkipped, true);
    assert.strictEqual(comp4.sectionScores.speaking.pct, null);
    assert.strictEqual(comp4.totalScore, 95); // 100*0.75 + 80*0.25 = 95
  });

  await test('4.4 Regla de techo productivo: receptivo B2 + productivo A1 se limita a A2', () => {
    const sess = placement.createRapidCheckSession({ folio: 'TEST-CAP' });
    const answers = {};
    sess.questions.forEach(q => { answers[q.id] = q.correct; }); // 100% G/L/R
    const objEval = placement.evaluateAnswers(answers, sess.questions);

    const capped = placement.evaluateCompositePlacement({
      objectiveEval: objEval,
      writingResults: [{ totalScore: 15 }, { totalScore: 15 }],
      speakingResults: [{ totalScore: 20 }, { totalScore: 20 }],
      speakingSkipped: false
    });
    assert.strictEqual(capped.rawCompositeLevel, 'B1');
    assert.strictEqual(capped.productiveLevel, 'A1');
    assert.strictEqual(capped.assignedLevel, 'A2', 'Final level must not exceed productiveLevel + 1');
    assert.strictEqual(capped.productiveCapApplied, true);
  });

  await test('4.5 Guardrails deterministas: texto corto, español, copia del enunciado y repetición', () => {
    const promptText = 'Write a professional email to a plant manager explaining an unexpected production delay and root cause.';
    const gShort = placement.checkDeterministicGuardrails('Hello team.', promptText, { minWords: 10 });
    assert(gShort.capped && gShort.flags.includes('too_short'));

    const gSpan = placement.checkDeterministicGuardrails('Buenos días equipo, la máquina tiene un problema muy grande en la línea de producción hoy.', promptText, { minWords: 10 });
    assert(gSpan.capped && gSpan.flags.includes('spanish_detected'));

    const gCopy = placement.checkDeterministicGuardrails(promptText, promptText, { minWords: 10 });
    assert(gCopy.capped && gCopy.flags.includes('prompt_copy'));

    const gRep = placement.checkDeterministicGuardrails('good good good good good good good good good good good good', promptText, { minWords: 10 });
    assert(gRep.capped && gRep.flags.includes('repetition_or_gibberish'));

    const fbSpan = placement.evaluateWritingDeterministicFallback('Hola buenos días necesito ayuda con la máquina porque no funciona hoy.', { question: promptText, minWords: 30, writingTier: 'short' });
    assert(fbSpan.totalScore <= 20, `Spanish writing must be capped <= 20, got ${fbSpan.totalScore}`);
    assert.strictEqual(fbSpan.cefrLevel, 'A1');
    assert.strictEqual(fbSpan.provisional, true);
  });

  await test('4.6 Cálculo de WER y WPM en Read Aloud', () => {
    const expected = 'Please check the pressure gauge and place the calibrated wrench on the red workbench.';
    const exact = placement.computeWerAndWpm(expected, expected, 7);
    assert.strictEqual(exact.wer, 0);
    assert.strictEqual(exact.accuracyPct, 100);
    assert(exact.wpm >= 100 && exact.wpm <= 140);
    assert(exact.score >= 95);

    const noisy = placement.computeWerAndWpm(expected, 'Please check pressure and place wrench.', 8);
    assert(noisy.wer > 0.3 && noisy.accuracyPct < 75);
    assert(noisy.score < exact.score);
  });

  await test('4.7 Sanitizador anti-blobs: elimina Blob, ArrayBuffer, audioUrl y data:audio/*', () => {
    const dirty = {
      student: { folio: 'STEMOS-MCER-9999' },
      result: { assignedLevel: 'B1', totalScore: 72 },
      speakingDetails: [{
        promptId: 'sp-1',
        transcript: 'Good morning team.',
        audioBlob: new Blob(['fake-audio'], { type: 'audio/webm' }),
        audioUrl: 'blob:https://stemos.org/1234',
        audioBase64: 'data:audio/webm;base64,AAAA',
        nested: { rawAudio: new Uint8Array([1, 2, 3]), keepText: 'valid' }
      }]
    };
    const clean = placement.sanitizePlacementPayloadForStorage(dirty);
    assert.strictEqual(clean.speakingDetails[0].audioBlob, undefined);
    assert.strictEqual(clean.speakingDetails[0].audioUrl, undefined);
    assert.strictEqual(clean.speakingDetails[0].audioBase64, undefined);
    assert.strictEqual(clean.speakingDetails[0].nested.rawAudio, undefined);
    assert.strictEqual(clean.speakingDetails[0].nested.keepText, 'valid');
    assert.strictEqual(clean.speakingDetails[0].transcript, 'Good morning team.');
  });

  await test('4.8 Worker.js: endpoints /evaluate-writing y /evaluate-speaking sin APIs pagas y con degradación provisional', async () => {
    const workerSrc = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
    assert(!/azure.*speech|speechace|elsa/i.test(workerSrc), 'worker.js must NEVER integrate paid speech APIs');
    const worker = await loadWorker();

    // Test health keeps P5 + adds Fase4-Placement
    const hRes = await worker.fetch(new Request('https://stemos.org/api/health'), {});
    const hData = await hRes.json();
    assert(/^7\.\d+\.\d+-production$/.test(hData.version), 'version debe ser 7.x.x-production');
    assert(hData.phases.includes('Fase4-Placement'));
    assert.strictEqual(hData.placementLocalOnly, true);

    // Offline upstream -> must degrade locally with provisional: true (never call Gemini even if key present)
    const wReq = new Request('https://stemos.org/api/placement/evaluate-writing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.4.1' },
      body: JSON.stringify({
        promptText: 'Write a short message to your supervisor.',
        writingTier: 'short',
        minWords: 30,
        text: 'Good morning supervisor. Today I am working on assembly line two and calibrating the torque sensors. I need a digital multimeter to finish the verification before noon.'
      })
    });
    const wRes = await worker.fetch(wReq, { YZAI_URL: 'http://127.0.0.1:59999' });
    assert.strictEqual(wRes.status, 200);
    const wJson = await wRes.json();
    assert.strictEqual(wJson.ok, true);
    assert.strictEqual(wJson.provisional, true);
    assert(typeof wJson.totalScore === 'number' && wJson.totalScore > 20);

    // Speaking read_aloud with browserTranscript backup when ASR unreachable
    const spReq = new Request('https://stemos.org/api/placement/evaluate-speaking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.4.2' },
      body: JSON.stringify({
        mode: 'read_aloud',
        expectedText: 'Good morning team please wear safety glasses before entering line two.',
        durationSec: 5,
        browserTranscript: 'Good morning team please wear safety glasses before entering line two.'
      })
    });
    const spRes = await worker.fetch(spReq, { YZAI_URL: 'http://127.0.0.1:59999' });
    assert.strictEqual(spRes.status, 200);
    const spJson = await spRes.json();
    assert.strictEqual(spJson.ok, true);
    assert.strictEqual(spJson.accuracyPct, 100);
    assert(spJson.totalScore >= 90);
  });

  await test('4.9 UI y Portales: placement.html, teacher.html, admin.html, firebase_adapter.js, gemini_service.js', () => {
    const pHtml = fs.readFileSync(path.join(ROOT, 'placement.html'), 'utf8');
    const tHtml = fs.readFileSync(path.join(ROOT, 'teacher.html'), 'utf8');
    const aHtml = fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8');
    const fbJs = fs.readFileSync(path.join(ROOT, 'content/firebase_adapter.js'), 'utf8');
    const gJs = fs.readFileSync(path.join(ROOT, 'content/gemini_service.js'), 'utf8');

    assert(pHtml.includes('id="btn-mic-test"'), 'Missing mic test button');
    assert(pHtml.includes('id="btn-mic-test-inst"'), 'Missing instructions mic test button');
    assert(pHtml.includes('id="speaking-rec-status"'), 'Missing visible speaking recording status');
    assert(pHtml.includes('acquireSpeakingStream') && pHtml.includes('releaseSpeakingStream'), 'Missing persistent mic stream lifecycle helpers');
    assert(!pHtml.includes('min-width:180px'), 'Quiz next button must not have inline min-width:180px overriding mobile CSS');
    assert(pHtml.includes('.audio-player-card {'), 'Missing responsive .audio-player-card rule');
    assert(pHtml.includes('id="btn-skip-speaking-intro"'), 'Missing skip mic intro button');
    assert(pHtml.includes('id="btn-skip-speaking-inline"'), 'Missing skip mic inline button');
    assert(pHtml.includes('id="speaking-panel"'), 'Missing speaking panel');
    assert(pHtml.includes('id="writing-panel"'), 'Missing writing panel');
    assert(pHtml.includes('id="writing-word-count"'), 'Missing word counter');
    assert(pHtml.includes('id="writing-paste-warning"'), 'Missing paste block warning');
    assert(pHtml.includes("ta.addEventListener('paste'"), 'Missing paste event blocker');
    assert(pHtml.includes('id="res-writing-bar"') && pHtml.includes('id="res-speaking-bar"'), 'Missing 5-skill bars on scorecard');
    assert(!pHtml.includes('49 * 60') && pHtml.includes('40 * 60'), 'Timer must be 40 min');

    assert(tHtml.includes('id="sb-writing-metric"') && tHtml.includes('id="sb-speaking-metric"'), 'teacher.html missing Writing/Speaking metrics');
    assert(tHtml.includes('Writing (%),Speaking (%)'), 'teacher.html CSV export missing Writing/Speaking');
    assert(aHtml.includes('id="admin-avg-writing"') && aHtml.includes('id="admin-avg-speaking"'), 'admin.html missing Writing/Speaking averages');
    assert(aHtml.includes('Writing (%),Speaking (%),Alcance Diagnostico'), 'admin.html CSV export missing Writing/Speaking');
    assert(fbJs.includes('sanitizePlacementPayloadForStorage'), 'firebase_adapter.js must sanitize audio blobs');
    assert(gJs.includes('evaluatePlacementWriting') && gJs.includes('evaluatePlacementSpeaking'), 'gemini_service.js missing placement evaluators');
  });

  await test('4.11 Audio Listening completo (19 MP3s) y contenido inglés general MCER (sin jerga industrial pesada)', () => {
    const pSrc = fs.readFileSync(path.join(ROOT, 'content/placement_test.js'), 'utf8');
    const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const listeningItems = [
      ...placement.questions.filter(q => q.section === 'listening'),
      ...Object.values(placement.reactiveBank.listening).flat()
    ];
    assert.strictEqual(listeningItems.length, 18, 'Expected 18 listening items (10 base + 8 bank)');

    const audioIds = ['pt-test-audio', ...listeningItems.map(i => i.id)];
    for (const id of audioIds) {
      const mp3Path = path.join(ROOT, 'content/audio', `${id}.mp3`);
      assert(fs.existsSync(mp3Path), `Missing MP3 asset: ${id}.mp3`);
      assert(fs.statSync(mp3Path).size > 10 * 1024, `MP3 asset too small: ${id}.mp3`);
      assert(pSrc.includes(`'${id}': '/content/audio/${id}.mp3`), `Missing PLACEMENT_AUDIO_FILES entry for ${id}`);
      assert(swSrc.includes(`/content/audio/${id}.mp3`), `Missing SW cache entry for ${id}.mp3`);
    }

    const allTextBlob = JSON.stringify({
      q: placement.questions,
      rb: placement.reactiveBank,
      sp: placement.speakingPrompts,
      wr: placement.writingPrompts
    });
    const bannedIndustrial = /(clamp cylinder|carbide broach|bearing spalling|datamatrix|usmca|reflow soldering|osha 1910|hydraulic press|autoclave|torque wrench|bunny suit|neoprene gloves|cpk|iso class one|micro-cracking|silicon wafers)/i;
    const match = allTextBlob.match(bannedIndustrial);
    assert(!match, `Found heavy industrial jargon in General English Placement Test: ${match && match[0]}`);
  });

  await test('4.10 Calibración real local: Qwen (127.0.0.1:11434) JSON A1-B2 + ASR faster-whisper CPU (127.0.0.1:8015)', async () => {
    // Verify local Qwen JSON calibration if 11434 is listening
    let qwenUp = false;
    try {
      const ping = await fetch('http://127.0.0.1:11434/api/tags', { signal: AbortSignal.timeout(2000) });
      qwenUp = ping.ok;
    } catch (_) {}

    if (qwenUp) {
      const samples = [
        { level: 'A1', text: 'Hello supervisor. My name is Luis. I work in line one. I need wrench.' },
        { level: 'B2', text: 'Dear Manager, Assembly Line 3 experienced a 40-minute stoppage due to pneumatic valve seal wear. We isolated the manifold, replaced the damaged O-ring, and verified zero pressure drop across five test cycles before resuming normal production.' }
      ];
      for (const s of samples) {
        const res = await fetch('http://127.0.0.1:11434/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            model: 'qwen36-yzai:latest',
            messages: [
              { role: 'system', content: 'Return ONLY valid JSON: {"cefrLevel":"A1|A2|B1|B2","totalScore":0,"strengthsES":"ok","improvementsES":"ok"}' },
              { role: 'user', content: `Grade CEFR writing (${s.level} sample):\n${s.text}` }
            ],
            options: { temperature: 0.15, num_predict: 200, num_ctx: 2048 },
            stream: false
          })
        });
        assert(res.ok, `Qwen chat failed with HTTP ${res.status}`);
        const data = await res.json();
        const raw = (data?.message?.content || '').replace(/```json/gi, '').replace(/```/g, '').trim();
        const parsed = JSON.parse(raw);
        assert(['A1', 'A2', 'B1', 'B2'].includes(parsed.cefrLevel), `Invalid cefrLevel from Qwen: ${parsed.cefrLevel}`);
        assert(typeof parsed.totalScore === 'number', 'totalScore must be numeric');
      }
      console.log('    → Qwen local JSON calibration verified (100% valid JSON)');
    } else {
      console.log('    → Qwen local port 11434 not active in this environment; skipped live LLM call');
    }

    // Verify local faster-whisper CPU ASR if 8015 is listening
    let asrUp = false;
    try {
      const h = await fetch('http://127.0.0.1:8015/health', { signal: AbortSignal.timeout(2000) });
      if (h.ok) {
        const hj = await h.json();
        assert.strictEqual(hj.device, 'cpu');
        assert.strictEqual(hj.computeType, 'int8');
        asrUp = true;
      }
    } catch (_) {}

    if (asrUp) {
      const audioBuf = fs.readFileSync(path.join(ROOT, 'content/audio/pt-l01.mp3'));
      const fd = new FormData();
      fd.append('file', new Blob([audioBuf], { type: 'audio/mpeg' }), 'pt-l01.mp3');
      fd.append('language', 'en');
      const trRes = await fetch('http://127.0.0.1:8015/api/asr/transcribe', {
        method: 'POST',
        body: fd,
        signal: AbortSignal.timeout(20000)
      });
      assert(trRes.ok, `ASR transcribe returned ${trRes.status}`);
      const trData = await trRes.json();
      assert.strictEqual(trData.ok, true);
      assert(typeof trData.transcript === 'string' && trData.transcript.toLowerCase().includes('robert'), `Unexpected transcript: ${trData.transcript}`);
      console.log(`    → ASR CPU int8 (${trData.model}) transcribed pt-l01.mp3 in ${trData.latencyMs}ms: "${trData.transcript}"`);
    } else {
      console.log('    → ASR local port 8015 not active in this environment; skipped live ASR call');
    }
  });

  console.log(`\n🏁 RESULT: ${passed}/${total} FASE 4 PLACEMENT SPEAKING & WRITING TESTS PASSED`);
  if (passed !== total) process.exit(1);
})();
