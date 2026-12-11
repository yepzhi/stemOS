#!/usr/bin/env node
/**
 * stemOS Verification Suite: Fase 1 (Modo Audio) & Fase 2 (Teacher LAB)
 */
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');

const ttsApi = require(path.join(ROOT, 'content/stemos_tts.js'));
const audioMode = require(path.join(ROOT, 'content/stemos_audio_mode.js'));
const teacherLab = require(path.join(ROOT, 'content/stemos_teacher_lab.js'));
const mcerTracks = require(path.join(ROOT, 'content/mcer_tracks.js'));

const appHtml = fs.readFileSync(path.join(ROOT, 'app.html'), 'utf8');
const appJs = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
const appShellCss = fs.readFileSync(path.join(ROOT, 'app-shell.css'), 'utf8');
const teacherHtml = fs.readFileSync(path.join(ROOT, 'teacher.html'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
const headersFile = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8');

async function loadWorker() {
  const code = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  const uri = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  return (await import(uri)).default;
}

/**
 * Construye un PDF binario mínimo válido en memoria (opcionalmente con FlateDecode).
 */
function buildSyntheticPdf(textLines, compressed = false) {
  const escaped = textLines.map(line =>
    '(' + line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)') + ') Tj'
  );
  const contentStream = `BT\n/F1 12 Tf\n72 720 Td\n${escaped.join('\n0 -16 Td\n')}\nET\n`;
  const streamBytes = compressed ? zlib.deflateSync(Buffer.from(contentStream, 'latin1')) : Buffer.from(contentStream, 'latin1');
  const dict = compressed
    ? `<< /Length ${streamBytes.length} /Filter /FlateDecode >>`
    : `<< /Length ${streamBytes.length} >>`;

  const header = Buffer.from('%PDF-1.4\n', 'latin1');
  const obj1 = Buffer.from('1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n', 'latin1');
  const obj2 = Buffer.from('2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n', 'latin1');
  const obj3 = Buffer.from('3 0 obj << /Type /Page /Parent 2 0 R /Contents 4 0 R >> endobj\n', 'latin1');
  const obj4Head = Buffer.from(`4 0 obj ${dict}\nstream\n`, 'latin1');
  const obj4Tail = Buffer.from('\nendstream\nendobj\n%%EOF\n', 'latin1');

  return Buffer.concat([header, obj1, obj2, obj3, obj4Head, streamBytes, obj4Tail]);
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
  console.log('🎧🧪 stemOS Fase 1 (Modo Audio) & Fase 2 (Teacher LAB) Test Suite');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  console.log('▶ Fase 1: Modo Audio ("Aprende mientras manejas")');

  await test('STEMOS_TTS selecciona voz en español para es-MX e inglés para en-US', () => {
    const fakeVoices = [
      { name: 'Google US English', lang: 'en-US' },
      { name: 'Google español', lang: 'es-MX' }
    ];
    const esVoice = ttsApi.getBestNeuralVoice('es-MX', fakeVoices);
    const enVoice = ttsApi.getBestNeuralVoice('en-US', fakeVoices);
    assert.strictEqual(esVoice.lang, 'es-MX');
    assert.strictEqual(enVoice.lang, 'en-US');
  });

  await test('buildEspReadingAudioPlan incluye lectura/vocabulario/diálogo y excluye quizzes y retos socráticos', () => {
    const semiTrack = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/tracks/semiconductors.json'), 'utf8'));
    const mod = semiTrack.modules[0];
    const reading = mod.readings[0];
    const plan = audioMode.buildEspReadingAudioPlan('semiconductors', mod, reading, 0, 0);
    assert(plan && plan.segments.length >= 5, 'Plan debe contener múltiples segmentos');
    assert(plan.durationSec > 30, 'Duración estimada debe ser positiva');
    assert.strictEqual(plan.hasPendingQuiz, true, 'Lectura con preguntas debe marcar hasPendingQuiz=true');
    const joined = plan.segments.map(s => s.text).join(' ');
    assert(!joined.includes(reading.questions[0].q), 'Las preguntas del quiz NO deben incluirse en el audio');
    assert(!joined.includes(mod.socraticChallenges[0].botQuestion), 'Los retos socráticos NO deben incluirse en el audio');
  });

  await test('buildMcerUnitAudioPlan incluye explicación/vocab/diálogo/lectura y excluye quiz/escritura/crisol', () => {
    const unit = mcerTracks.getUnitById('a1-u1');
    const plan = audioMode.buildMcerUnitAudioPlan(unit, 'A1');
    assert(plan && plan.segments.length >= 6);
    assert.strictEqual(plan.hasPendingQuiz, true);
    const langs = new Set(plan.segments.map(s => s.lang));
    assert(langs.has('es-MX') && langs.has('en-US'), 'Debe respetar español para explicaciones e inglés para contenido');
    const joined = plan.segments.map(s => s.text).join(' ');
    assert(!joined.includes(unit.quiz[0].q), 'Las preguntas de unitQuiz NO deben incluirse en audio');
  });

  await test('seekLessonPosition calcula saltos exactos ±15 segundos con acotación', () => {
    const segs = [
      { index: 0, startSec: 0, endSec: 12 },
      { index: 1, startSec: 12, endSec: 30 },
      { index: 2, startSec: 30, endSec: 50 }
    ];
    const fwd = audioMode.seekLessonPosition(segs, 5, 15);
    assert.strictEqual(fwd.targetSec, 20);
    assert.strictEqual(fwd.segmentIndex, 1);

    const back = audioMode.seekLessonPosition(segs, 10, -15);
    assert.strictEqual(back.targetSec, 0);
    assert.strictEqual(back.segmentIndex, 0);
  });

  await test('Progreso "Completada por audio" se guarda en userProgress sin completar quizzes ni llegar al 100%', () => {
    const semiTrack = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/tracks/semiconductors.json'), 'utf8'));
    const playlist = audioMode.buildEspTrackPlaylist('semiconductors', semiTrack);
    const up = { xp: 0, completedReadings: {}, completedModules: {}, completedTracks: {}, nodeStatuses: {}, quizStreak: 0 };

    const first = playlist.lessons[0];
    audioMode.recordAudioPosition(up, first, 2, 18.5);
    assert.strictEqual(up.audioProgress.lastLesson.lessonId, first.lessonId);
    assert.strictEqual(up.audioProgress.lastLesson.positionSec, 18.5);
    assert.strictEqual(up.audioProgress.lessons[first.lessonId].status, 'in_progress');

    // Marcar TODAS las lecciones del track como completadas por audio
    playlist.lessons.forEach(l => audioMode.markLessonAudioCompleted(up, l));

    // Invariante crítica: ninguna lectura ni módulo queda marcado como completado por evaluación
    assert.strictEqual(Object.keys(up.completedReadings).length, 0);
    assert.strictEqual(Object.keys(up.completedModules).length, 0);
    assert.strictEqual(Object.keys(up.completedTracks).length, 0);

    const summary = audioMode.computeTrackAudioSummary('semiconductors', playlist, up);
    assert.strictEqual(summary.audioCompletedCount, playlist.lessons.length);
    assert.strictEqual(summary.quizCompletedCount, 0);
    assert.strictEqual(summary.isFullyComplete, false);
    assert(summary.combinedPercent > 0 && summary.combinedPercent < 100, `Avance debe ser >0 y <100 sin quizzes (obtuvo ${summary.combinedPercent}%)`);
  });

  await test('app.html, app.js y app-shell.css exponen UI de Modo Audio, aviso de seguridad y sin promesas de CarPlay/Android Auto', () => {
    assert(appHtml.includes('id="btn-academic-listen-lesson"'));
    assert(appHtml.includes('id="btn-mcer-listen-lesson"'));
    assert(appHtml.includes('Escuchar lección'));
    assert(appHtml.includes('id="esp-audio-mode-panel"'));
    assert(appHtml.includes('id="mcer-audio-mode-panel"'));
    assert(appHtml.includes('id="stemos-audio-player-dock"'));
    assert(appHtml.includes('data-audio-speed="0.75"'));
    assert(appHtml.includes('data-audio-speed="1.5"'));
    assert(appHtml.includes('id="chk-audio-autoadvance"'));
    assert(appHtml.includes('Conduce seguro: usa manos libres'));
    assert(!/carplay|android auto/i.test(appHtml), 'No debe prometer CarPlay ni Android Auto en UI');
    assert(!/carplay|android auto/i.test(appJs), 'No debe prometer CarPlay ni Android Auto en JS');
    assert(appShellCss.includes('.stemos-audio-player-dock'));
    assert(swJs.includes("'/content/stemos_audio_mode.js'"));
  });

  console.log('\n▶ Fase 2: Teacher LAB (PDF -> Clase, Práctica y Evaluación)');

  await test('extractTextFromPdfBuffer extrae texto de PDF sin comprimir y comprimido (FlateDecode)', async () => {
    const lines = [
      '1. Leyes de la Termodinamica',
      'La primera ley establece la conservacion de la energia en sistemas cerrados.',
      'La segunda ley indica que la entropia total de un sistema aislado nunca disminuye.',
      'Por ejemplo, un motor termico convierte energia calorifica en trabajo mecanico.'
    ];
    const plainBuf = buildSyntheticPdf(lines, false);
    const flateBuf = buildSyntheticPdf(lines, true);

    const r1 = await teacherLab.extractTextFromPdfBuffer(plainBuf, { usePdfJs: false });
    assert.strictEqual(r1.ok, true);
    assert(r1.text.includes('conservacion de la energia'));

    const r2 = await teacherLab.extractTextFromPdfBuffer(flateBuf, { usePdfJs: false });
    assert.strictEqual(r2.ok, true);
    assert(r2.text.includes('entropia total'));
    assert(r2.topics.length >= 1);
  });

  await test('extractTextFromPdfBuffer rechaza PDF sin texto legible (escaneado/vacío) sin inventar contenido', async () => {
    const emptyPdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n%%EOF\n', 'latin1');
    const res = await teacherLab.extractTextFromPdfBuffer(emptyPdf, { usePdfJs: false });
    assert.strictEqual(res.ok, false);
    assert.strictEqual(res.errorCode, 'INSUFFICIENT_PDF_TEXT');
  });

  await test('generateTeacherLabPackage genera clase completa de cualquier tema (Física), práctica y evaluación de 5 o 10 preguntas', async () => {
    const physicsText = [
      'Termodinamica Aplicada y Transferencia de Calor.',
      'La primera ley de la termodinamica establece que la energia interna cambia segun el calor agregado menos el trabajo realizado.',
      'La conduccion ocurre cuando el calor se transfiere a traves de un solido mediante colisiones moleculares.',
      'La conveccion transfiere energia termica mediante el movimiento de fluidos como aire o agua.',
      'La radiacion termica propaga energia mediante ondas electromagneticas sin requerir un medio material.',
      'Un ejemplo industrial es el intercambiador de calor de carcasa y tubos que enfria aceite hidraulico.',
      'La eficiencia termica de Carnot depende de las temperaturas absolutas de los depositos caliente y frio.'
    ].join('\n');

    for (const qCount of [5, 10]) {
      for (const mins of [45, 50, 90]) {
        const pkg = await teacherLab.generateTeacherLabPackage({
          pdfText: physicsText,
          fileName: 'termodinamica.pdf',
          teacherName: 'Prof. García',
          topic: 'Transferencia de Calor y Termodinámica',
          instructions: 'Enfocar en ejemplos industriales para bachillerato técnico.',
          durationMinutes: mins,
          level: 'intermedio',
          language: 'es',
          focusFormat: 'practica',
          evalQuestionCount: qCount,
          preferLocal: true
        });
        assert.strictEqual(pkg.ok, true);
        assert.strictEqual(pkg.lessonPlan.durationMinutes, mins);
        const totalBlockMins = pkg.lessonPlan.timeline.reduce((s, b) => s + b.minutes, 0);
        assert.strictEqual(totalBlockMins, mins, `Suma de timeline (${totalBlockMins}) debe igualar duración (${mins})`);
        assert(pkg.practiceQuiz.length >= 3, 'Debe incluir cuestionario de práctica');
        assert.strictEqual(pkg.evaluationQuiz.length, qCount, `Evaluación debe tener exactamente ${qCount} preguntas`);
        pkg.evaluationQuiz.forEach(q => {
          assert.strictEqual(q.options.length, 4);
          assert(q.correctIndex >= 0 && q.correctIndex <= 3);
        });
      }
    }
  });

  await test('buildPrintableHtml incluye clave de respuestas en modo teacher y la oculta totalmente en modo student', async () => {
    const bioText = [
      'Biologia Celular y Mitocondrias.',
      'La mitocondria es el organelo encargado de producir trifosfato de adenosina mediante respiracion celular.',
      'La membrana plasmatica regula el transporte selectivo de nutrientes e iones hacia el citoplasma.',
      'Los ribosomas sintetizan proteinas siguiendo las instrucciones del ARN mensajero.',
      'El nucleo almacena el material genetico en forma de cromatina dentro de celulas eucariotas.'
    ].join('\n');

    const pkg = await teacherLab.generateTeacherLabPackage({
      pdfText: bioText,
      fileName: 'biologia.pdf',
      topic: 'Organelos Celulares',
      durationMinutes: 50,
      evalQuestionCount: 5,
      preferLocal: true
    });

    const teacherPdfHtml = teacherLab.buildPrintableHtml(pkg, { mode: 'teacher', teacherName: 'Mtra. López' });
    const studentPdfHtml = teacherLab.buildPrintableHtml(pkg, { mode: 'student', teacherName: 'Mtra. López' });

    assert(teacherPdfHtml.includes('Plan de Clase Completo'));
    assert(teacherPdfHtml.includes('Clave de Respuestas'));
    assert(teacherPdfHtml.includes('stemOS'));

    assert(!studentPdfHtml.includes('Clave de Respuestas'), 'PDF del alumno NO debe incluir clave de respuestas');
    assert(!studentPdfHtml.includes('Justificación directa'), 'PDF del alumno NO debe mostrar justificaciones de respuesta');
    assert(studentPdfHtml.includes('Nombre del alumno:'));
  });

  await test('worker.js /api/teacher-lab/generate valida método, rechaza PDF insuficiente (422) y responde en POST válido', async () => {
    const worker = await loadWorker();

    const getRes = await worker.fetch(new Request('https://stemos.org/api/teacher-lab/generate', { method: 'GET' }), {});
    assert.strictEqual(getRes.status, 405);

    const emptyRes = await worker.fetch(new Request('https://stemos.org/api/teacher-lab/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.5' },
      body: JSON.stringify({ pdfText: 'corto' })
    }), {});
    assert.strictEqual(emptyRes.status, 422);

    const okRes = await worker.fetch(new Request('https://stemos.org/api/teacher-lab/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.0.6' },
      body: JSON.stringify({
        pdfText: 'La fotosintesis transforma energia luminosa en energia quimica almacenada en glucosa dentro de los cloroplastos vegetales.',
        topic: 'Fotosíntesis',
        durationMinutes: 50,
        evalQuestionCount: 5
      })
    }), {});
    assert.strictEqual(okRes.status, 200);
    const data = await okRes.json();
    assert(data.fallbackRequired === true || Array.isArray(data.evaluationQuiz));
  });

  await test('teacher.html y sw.js integran Teacher LAB completo (PDF, selectores, privacidad, vista maestro/alumno y PDF)', () => {
    for (const id of [
      'nav-teacher-lab', 'view-teacher-lab', 'tlab-pdf-input', 'tlab-instructions',
      'tlab-topic-select', 'tlab-duration', 'tlab-level', 'tlab-language', 'tlab-format',
      'tlab-eval-count', 'btn-tlab-generate', 'tlab-view-mode-teacher', 'tlab-view-mode-student',
      'btn-tlab-print-teacher', 'btn-tlab-print-student'
    ]) {
      assert(teacherHtml.includes(id), `Falta elemento ${id} en teacher.html`);
    }
    assert(teacherHtml.includes('Material privado del docente'));
    assert(swJs.includes("'/content/stemos_teacher_lab.js'"));
  });

  console.log('\n▶ Fase 3: Voz Natural, Segundo Plano, Escucha Verificada y UI');

  await test('STEMOS_TTS mejora prosodia/pausas, selecciona voces Piper high (es_MX-claude-high / en_US-lessac-high) y rechaza espeak sin afirmar Helio', () => {
    const esProfile = ttsApi.getVoiceProfile('es-MX');
    const enProfile = ttsApi.getVoiceProfile('en-US');
    assert.strictEqual(esProfile.piperVoice, 'es_MX-claude-high');
    assert.strictEqual(enProfile.piperVoice, 'en_US-lessac-high');
    assert(esProfile.sentenceSilence >= 0.35);

    const prepared = ttsApi.prepareNaturalSpeech('Objetivo · Repaso — e.g. sensor / válvula', 'es-MX');
    assert(!prepared.includes('·') && !prepared.includes('—'), 'Debe limpiar símbolos robóticos');
    assert(prepared.includes('por ejemplo'), 'Debe expandir abreviaturas para lectura fluida');

    const phrases = ttsApi.splitIntoProsodyPhrases('Primera frase. ¿Segunda pregunta? Tercera; cierre!', 'es-MX');
    assert.strictEqual(phrases.length, 4);
    assert(phrases[1].pauseMs > phrases[0].pauseMs, 'Pregunta debe tener pausa mayor que punto normal');
    assert(phrases[1].pitchHint > phrases[0].pitchHint, 'Pregunta debe tener entonación ligeramente ascendente');

    const mixedVoices = [
      { name: 'espeak-ng es-mx', lang: 'es-MX' },
      { name: 'Microsoft Dalia Online (Natural) - Spanish (Mexico)', lang: 'es-MX' }
    ];
    const picked = ttsApi.getBestNeuralVoice('es-MX', mixedVoices);
    assert.strictEqual(picked.name, 'Microsoft Dalia Online (Natural) - Spanish (Mexico)');
    assert(!/usando voz helio|helio integrada/i.test(appHtml + appJs), 'No debe afirmar falsamente uso de voz Helio');
  });

  await test('worker.js /api/tts soporta lang=es-MX con es_MX-claude-high y prosodia sin hardcodear en-US', async () => {
    const worker = await loadWorker();
    const res = await worker.fetch(new Request('https://stemos.org/api/tts?text=Hola%20estudiante&lang=es-MX', {
      method: 'GET',
      headers: { 'CF-Connecting-IP': '10.0.0.12' }
    }), {});
    assert.strictEqual(res.status, 200);
    const ct = res.headers.get('Content-Type') || '';
    if (ct.includes('application/json')) {
      const data = await res.json();
      assert.strictEqual(data.voice, 'es_MX-claude-high');
      assert.strictEqual(data.lang, 'es-MX');
    }
  });

  await test('Verificación por segmentos impide completar si saltó partes grandes y aprueba al escuchar realmente', () => {
    const semiTrack = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/tracks/semiconductors.json'), 'utf8'));
    const playlist = audioMode.buildEspTrackPlaylist('semiconductors', semiTrack);
    const lesson = playlist.lessons.find(l => l.segments.length >= 4) || playlist.lessons[0];
    const upSkip = { xp: 0, completedReadings: {}, completedModules: {}, completedTracks: {}, nodeStatuses: {}, quizStreak: 0 };

    // Simular escuchar solo el primer segmento y saltar al último con seek (+60s)
    audioMode.recordSegmentListening(upSkip, lesson, 0, lesson.segments[0].estimatedSec, { naturalEnd: true });
    const jumped = audioMode.seekLessonPosition(lesson.segments, lesson.segments[0].endSec, 120);
    audioMode.recordAudioPosition(upSkip, lesson, jumped.segmentIndex, jumped.targetSec);

    const skippedRes = audioMode.tryCompleteLessonByAudio(upSkip, lesson);
    assert.strictEqual(skippedRes.completed, false, 'NO debe marcar completo cuando se saltaron partes grandes');
    assert.strictEqual(skippedRes.reason, 'SKIPPED_SEGMENTS');
    assert.strictEqual(upSkip.audioProgress.lessons[lesson.lessonId].status, 'in_progress');
    assert.strictEqual(upSkip.audioProgress.lessons[lesson.lessonId].verificationStatus, 'incomplete_skipped');
    assert(skippedRes.evaluation.missingSegmentIndices.length >= 1);

    // Ahora escuchar todos los segmentos realmente
    const upFull = { xp: 0, completedReadings: {}, completedModules: {}, completedTracks: {}, nodeStatuses: {}, quizStreak: 0 };
    lesson.segments.forEach((seg, idx) => {
      audioMode.recordSegmentListening(upFull, lesson, idx, seg.estimatedSec, { naturalEnd: true });
    });
    const fullRes = audioMode.tryCompleteLessonByAudio(upFull, lesson);
    assert.strictEqual(fullRes.completed, true, 'Debe marcar completo al escuchar todos los segmentos');
    assert.strictEqual(upFull.audioProgress.lessons[lesson.lessonId].status, 'audio_completed');
    assert.strictEqual(upFull.audioProgress.lessons[lesson.lessonId].verificationStatus, 'verified_complete');
    assert.strictEqual(Object.keys(upFull.completedReadings).length, 0, 'Audio jamás aprueba el quiz en pantalla');
  });

  await test('Reafirmación no exención + Lista de pendientes (To-Do) del Modo Audio', () => {
    const semiTrack = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/tracks/semiconductors.json'), 'utf8'));
    const playlist = audioMode.buildEspTrackPlaylist('semiconductors', semiTrack);
    const up = { xp: 0, completedReadings: {}, completedModules: {}, completedTracks: {}, nodeStatuses: {}, quizStreak: 0 };
    audioMode.markLessonAudioCompleted(up, playlist.lessons[0]);

    const todo = audioMode.buildAudioTodoList(playlist, up, (lid) => Boolean(up.completedReadings[lid]));
    assert.strictEqual(todo.counts.pendingAudioCount, playlist.lessons.length - 1);
    assert.strictEqual(todo.counts.pendingScreenCount, playlist.lessons.length);
    const summary = audioMode.computeTrackAudioSummary('semiconductors', playlist, up);
    assert(summary.combinedPercent < 100, 'El progreso del track no debe llegar al 100% sin actividades en pantalla');
  });

  await test('Reproducción en segundo plano (hopradio/SERGRadio pattern) y protección en stopAllStemOSAudio', () => {
    const audioModeSrc = fs.readFileSync(path.join(ROOT, 'content/stemos_audio_mode.js'), 'utf8');
    assert(audioModeSrc.includes('SILENT_KEEPALIVE_DATA_URL'));
    assert(audioModeSrc.includes('playbackState'));
    assert(audioModeSrc.includes('setPositionState'));
    assert(audioModeSrc.includes("visibilitychange"));
    assert(appJs.includes('audioModeRunning && !options.forceStopAudioMode'));
    assert(appJs.includes('STEMOS_TTS.stopInline'));
    assert(headersFile.includes("media-src 'self' data: blob:"));
  });

  await test('UI Fase 3: botón cerrar rojo, lista de pendientes, badge Quiz pendiente, niveles colapsados y SW v7.0.4', () => {
    assert(appHtml.includes('id="btn-close-utilities-popover" class="stemos-close-btn-red"'));
    assert(appHtml.includes('id="btn-audio-close-dock" class="stemos-audio-close-btn stemos-close-btn-red"'));
    assert(appHtml.includes('id="stemos-audio-quiz-badge"'));
    assert(appHtml.includes('id="stemos-audio-dock-todo"'));
    assert(appHtml.includes('id="mcer-level-compact-bar"'));
    assert(appHtml.includes('id="btn-toggle-other-levels"'));
    assert(appHtml.includes('id="mcer-other-levels-panel" class="mcer-other-levels-panel" hidden'));
    assert(appShellCss.includes('.stemos-close-btn-red'));
    assert(appShellCss.includes('.stemos-audio-todo-box'));
    assert(/const SW_VERSION = '7\.(?:0\.(?:[4-9]|\d{2})|[1-9]\d*\.\d+)';/.test(swJs));
  });

  console.log(`\n🏁 RESULT: ${passed}/${total} MODO AUDIO, TEACHER LAB & FASE 3 TESTS PASSED`);
  if (passed !== total) process.exit(1);
})();
