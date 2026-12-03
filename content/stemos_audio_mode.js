/**
 * stemOS Modo Audio — Aprende mientras manejas (Fase 1)
 * ═════════════════════════════════════════════════════════════════════════════
 * Capa de audio sobre el catálogo existente de stemOS (34 tracks ESP + MCER).
 * - Audita y selecciona solo contenido audio-elegible (lecturas, explicaciones,
 *   vocabulario, diálogos y resúmenes).
 * - Excluye quizzes, exámenes, ejercicios de escritura y actividades interactivas.
 * - Integra progreso "Completada por audio" en userProgress.audioProgress sin
 *   alterar la lógica de certificación ni marcar quizzes como aprobados.
 * - Reproductor manos libres: play/pausa, ±15s, velocidades 0.75x/1x/1.25x/1.5x,
 *   auto-avance opcional y retomar donde se quedó.
 * ═════════════════════════════════════════════════════════════════════════════
 */
(function (root, factory) {
    const api = factory(root);
    if (typeof define === 'function' && define.amd) {
        define([], () => api);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = api;
    }
    if (typeof root !== 'undefined') {
        root.STEMOS_AUDIO_MODE = api;
    }
    if (typeof window !== 'undefined') {
        window.STEMOS_AUDIO_MODE = api;
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const ALLOWED_SPEEDS = [0.75, 1, 1.25, 1.5];
    const SAFETY_NOTICE = 'Conduce seguro: usa manos libres o Bluetooth y no manipules el teléfono mientras manejas.';
    const WORDS_PER_MINUTE = 145;

    function esc(val) {
        return String(val == null ? '' : val)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    /**
     * Limpia markdown, HTML, fórmulas LaTeX y tablas para lectura fluida por voz.
     */
    function stripMarkdownForSpeech(md) {
        if (!md) return '';
        let s = String(md);
        // Eliminar bloques de código con triple backtick
        s = s.replace(/```[\s\S]*?```/g, ' ');
        // Eliminar bloques LaTeX $$...$$ y inline $...$
        s = s.replace(/\$\$[\s\S]*?\$\$/g, ' ');
        s = s.replace(/\$([^$\n]{1,120})\$/g, '$1');
        // Convertir filas de tablas markdown en texto separado
        s = s.replace(/^\|[-:\s|]+\|$/gm, ' ');
        s = s.replace(/\|/g, ', ');
        // Quitar etiquetas HTML
        s = s.replace(/<[^>]+>/g, ' ');
        // Quitar enlaces markdown [texto](url) -> texto
        s = s.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
        // Quitar encabezados, citas, viñetas y énfasis
        s = s.replace(/^#{1,6}\s+/gm, '');
        s = s.replace(/^>\s?/gm, '');
        s = s.replace(/^[-*+]\s+/gm, '');
        s = s.replace(/[*_`~]/g, '');
        // Normalizar saltos y espacios
        s = s.replace(/&nbsp;/g, ' ')
            .replace(/&amp;/g, 'and')
            .replace(/&mdash;/g, ' — ')
            .replace(/&ndash;/g, ' - ')
            .replace(/\s+/g, ' ')
            .trim();
        return s;
    }

    /**
     * Estima segundos de audio de un texto de forma determinista (~145 ppm).
     */
    function estimateSpeechSeconds(text) {
        const clean = stripMarkdownForSpeech(text);
        if (!clean) return 0;
        const words = clean.split(/\s+/).filter(Boolean).length;
        return Math.max(2, Math.round((words / WORDS_PER_MINUTE) * 60));
    }

    function formatTime(totalSec) {
        const sec = Math.max(0, Math.floor(Number(totalSec) || 0));
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m}:${String(s).padStart(2, '0')}`;
    }

    function formatMinutesLabel(totalSec) {
        const mins = Math.max(1, Math.round((Number(totalSec) || 0) / 60));
        return `${mins} min de audio`;
    }

    /**
     * Divide un texto largo en segmentos manejables para TTS y saltos ±15s precisos.
     */
    function splitTextIntoSpeechChunks(rawText, maxWords = 55) {
        const clean = stripMarkdownForSpeech(rawText);
        if (!clean) return [];
        const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
        const chunks = [];
        let buf = '';
        let bufWords = 0;

        for (let i = 0; i < sentences.length; i++) {
            const sent = sentences[i].trim();
            if (!sent) continue;
            const wCount = sent.split(/\s+/).filter(Boolean).length;
            if (buf && (bufWords + wCount > maxWords)) {
                chunks.push(buf.trim());
                buf = sent;
                bufWords = wCount;
            } else {
                buf = buf ? `${buf} ${sent}` : sent;
                bufWords += wCount;
            }
        }
        if (buf.trim()) chunks.push(buf.trim());
        return chunks;
    }

    /**
     * Normaliza timeline de segmentos con startSec / endSec acumulados.
     */
    function finalizeSegmentsTimeline(rawSegments) {
        let cursor = 0;
        const segments = [];
        for (let i = 0; i < rawSegments.length; i++) {
            const item = rawSegments[i];
            const clean = stripMarkdownForSpeech(item.text);
            if (!clean) continue;
            const est = Math.max(2, item.estimatedSec || estimateSpeechSeconds(clean));
            segments.push({
                index: segments.length,
                kind: item.kind || 'reading',
                kindLabel: item.kindLabel || 'Lectura',
                lang: item.lang || 'en-US',
                title: item.title || '',
                text: clean,
                estimatedSec: est,
                startSec: cursor,
                endSec: cursor + est
            });
            cursor += est;
        }
        return { segments, durationSec: cursor };
    }

    /**
     * Construye el plan de audio de una lectura ESP (solo contenido audio-elegible).
     * Excluye reading.questions y mod.socraticChallenges.
     */
    function buildEspReadingAudioPlan(trackId, mod, reading, modIndex = 0, readingIndex = 0) {
        if (!mod || !reading) return null;
        const raw = [];
        const modTitle = mod.titleES || mod.title || `Módulo ${modIndex + 1}`;
        const readTitle = reading.title || `Lectura ${readingIndex + 1}`;

        raw.push({
            kind: 'intro',
            kindLabel: 'Introducción',
            lang: 'es-MX',
            title: modTitle,
            text: `Módulo ${modIndex + 1}: ${modTitle}. Lección: ${readTitle}.`
        });

        // Separar cuerpo de lectura y Key Takeaway (resumen)
        const contentStr = String(reading.content || '');
        const takeawaySplit = contentStr.split(/key takeaway\s*:/i);
        const mainBody = takeawaySplit[0] || '';
        const takeawayBody = takeawaySplit.length > 1 ? takeawaySplit.slice(1).join(' ') : '';

        const bodyParagraphs = mainBody.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
        bodyParagraphs.forEach(para => {
            const chunks = splitTextIntoSpeechChunks(para, 55);
            chunks.forEach(chunk => {
                raw.push({
                    kind: 'reading',
                    kindLabel: 'Lectura técnica',
                    lang: 'en-US',
                    title: readTitle,
                    text: chunk
                });
            });
        });

        if (Array.isArray(reading.vocabulary) && reading.vocabulary.length > 0) {
            raw.push({
                kind: 'vocab_intro',
                kindLabel: 'Vocabulario',
                lang: 'es-MX',
                title: 'Vocabulario clave',
                text: `Vocabulario clave de la lección, ${reading.vocabulary.length} términos.`
            });
            reading.vocabulary.forEach(v => {
                if (v && v.en) {
                    raw.push({
                        kind: 'vocabulary',
                        kindLabel: 'Vocabulario',
                        lang: 'en-US',
                        title: v.en,
                        text: v.definition ? `${v.en}. ${v.definition}` : v.en
                    });
                    if (v.es) {
                        raw.push({
                            kind: 'vocabulary',
                            kindLabel: 'Traducción',
                            lang: 'es-MX',
                            title: v.en,
                            text: `${v.en} significa ${v.es}.`
                        });
                    }
                }
            });
        }

        // Incluir diálogo del módulo en la primera lectura si existe
        if (readingIndex === 0 && Array.isArray(mod.dialogue) && mod.dialogue.length > 0) {
            raw.push({
                kind: 'dialogue_intro',
                kindLabel: 'Diálogo',
                lang: 'es-MX',
                title: 'Diálogo en contexto',
                text: 'Diálogo práctico de la unidad.'
            });
            mod.dialogue.forEach(line => {
                const lineEn = line && (line.content || line.en || line.text);
                if (lineEn) {
                    const speaker = line.role || line.speaker ? `${line.role || line.speaker} says: ` : '';
                    raw.push({
                        kind: 'dialogue',
                        kindLabel: 'Diálogo',
                        lang: 'en-US',
                        title: line.role || line.speaker || 'Diálogo',
                        text: `${speaker}${lineEn}`
                    });
                }
            });
        }

        if (takeawayBody.trim()) {
            raw.push({
                kind: 'summary',
                kindLabel: 'Resumen',
                lang: 'en-US',
                title: 'Resumen de la lección',
                text: `Key takeaway: ${takeawayBody}`
            });
        }

        const { segments, durationSec } = finalizeSegmentsTimeline(raw);
        const pendingActivities = [];
        if (Array.isArray(reading.questions) && reading.questions.length > 0) {
            pendingActivities.push(`Quiz de comprensión (${reading.questions.length} preguntas en pantalla)`);
        }
        if (readingIndex === 0 && Array.isArray(mod.socraticChallenges) && mod.socraticChallenges.length > 0) {
            pendingActivities.push(`Reto Socrático (${mod.socraticChallenges.length} pasos en pantalla)`);
        }

        return {
            lessonId: reading.id,
            sourceType: 'esp',
            trackId: trackId,
            moduleId: mod.id,
            moduleIndex: modIndex,
            readingIndex: readingIndex,
            title: readTitle,
            subtitle: modTitle,
            segments: segments,
            durationSec: durationSec,
            hasPendingQuiz: Boolean(reading.questions && reading.questions.length > 0),
            pendingActivities: pendingActivities
        };
    }

    /**
     * Construye el plan de audio de una unidad o clase MCER (solo contenido audio-elegible).
     * Excluye vocabExercises, grammarDrills, listeningLab.questions, reading.questions,
     * writingLab, crucible (evaluación) y unitQuiz.
     */
    function buildMcerUnitAudioPlan(unit, levelCode = 'A1') {
        if (!unit || !unit.id) return null;
        const raw = [];
        const unitTitle = unit.titleES || unit.title || unit.id;
        const cefr = unit.cefr || unit.level || levelCode || 'A1';

        raw.push({
            kind: 'intro',
            kindLabel: 'Introducción',
            lang: 'es-MX',
            title: unitTitle,
            text: `Nivel ${cefr}. ${unitTitle}. ${unit.canDo ? 'Objetivo: ' + unit.canDo : ''}`
        });

        if (unit.grammarBox && (unit.grammarBox.explanationES || unit.grammarBox.tipsES || unit.grammarBox.explanation)) {
            const expEs = unit.grammarBox.explanationES || unit.grammarBox.explanation || '';
            const tipsEs = unit.grammarBox.tipsES || unit.grammarBox.goldenRule || '';
            if (expEs) {
                splitTextIntoSpeechChunks(expEs, 55).forEach(chunk => {
                    raw.push({
                        kind: 'explanation',
                        kindLabel: 'Explicación',
                        lang: 'es-MX',
                        title: 'Explicación gramatical',
                        text: chunk
                    });
                });
            }
            if (tipsEs) {
                raw.push({
                    kind: 'explanation',
                    kindLabel: 'Consejo clave',
                    lang: 'es-MX',
                    title: 'Consejo práctico',
                    text: tipsEs
                });
            }
        }

        const vocabList = Array.isArray(unit.vocabulary) ? unit.vocabulary : (Array.isArray(unit.vocab) ? unit.vocab : []);
        if (vocabList.length > 0) {
            raw.push({
                kind: 'vocab_intro',
                kindLabel: 'Vocabulario',
                lang: 'es-MX',
                title: 'Vocabulario',
                text: `Vocabulario esencial de la unidad, ${vocabList.length} palabras y frases.`
            });
            vocabList.forEach(v => {
                const enWord = v && (v.en || v.term);
                if (enWord) {
                    const ex = v.example || v.sample || '';
                    raw.push({
                        kind: 'vocabulary',
                        kindLabel: 'Vocabulario',
                        lang: 'en-US',
                        title: enWord,
                        text: ex ? `${enWord}. ${ex}` : enWord
                    });
                    if (v.es) {
                        raw.push({
                            kind: 'vocabulary',
                            kindLabel: 'Significado',
                            lang: 'es-MX',
                            title: enWord,
                            text: `${enWord} en español es ${v.es}.`
                        });
                    }
                }
            });
        }

        const dialogueLines = (unit.dialogue && Array.isArray(unit.dialogue.lines))
            ? unit.dialogue.lines
            : (Array.isArray(unit.dialogue) ? unit.dialogue : []);
        if (dialogueLines.length > 0) {
            raw.push({
                kind: 'dialogue_intro',
                kindLabel: 'Diálogo',
                lang: 'es-MX',
                title: 'Diálogo de práctica',
                text: 'Escucha el diálogo modelo en inglés.'
            });
            dialogueLines.forEach(line => {
                const txt = line && (line.text || line.en || line.content);
                if (txt) {
                    const spk = line.speaker ? `${line.speaker}: ` : '';
                    raw.push({
                        kind: 'dialogue',
                        kindLabel: 'Diálogo',
                        lang: 'en-US',
                        title: line.speaker || 'Diálogo',
                        text: `${spk}${txt}`
                    });
                }
            });
        }

        if (unit.listeningLab && (unit.listeningLab.script || unit.listeningLab.audioScript)) {
            const script = unit.listeningLab.script || unit.listeningLab.audioScript;
            splitTextIntoSpeechChunks(script, 55).forEach(chunk => {
                raw.push({
                    kind: 'reading',
                    kindLabel: 'Audio de práctica',
                    lang: 'en-US',
                    title: unit.listeningLab.title || 'Comprensión auditiva',
                    text: chunk
                });
            });
        }

        if (unit.reading && (unit.reading.text || unit.reading.passage)) {
            const passage = unit.reading.text || unit.reading.passage;
            splitTextIntoSpeechChunks(passage, 55).forEach(chunk => {
                raw.push({
                    kind: 'reading',
                    kindLabel: 'Lectura',
                    lang: 'en-US',
                    title: unit.reading.title || 'Lectura de la unidad',
                    text: chunk
                });
            });
        }

        if (Array.isArray(unit.commonMistakes) && unit.commonMistakes.length > 0) {
            const summaryLines = unit.commonMistakes
                .slice(0, 3)
                .map(m => `${m.exp || ''}${m.good ? ' Forma correcta: ' + m.good : ''}`)
                .filter(Boolean)
                .join(' ');
            if (summaryLines) {
                raw.push({
                    kind: 'summary',
                    kindLabel: 'Resumen y errores comunes',
                    lang: 'es-MX',
                    title: 'Resumen de errores frecuentes',
                    text: `Resumen para evitar errores comunes: ${summaryLines}`
                });
            }
        }

        const { segments, durationSec } = finalizeSegmentsTimeline(raw);
        return {
            lessonId: unit.id,
            sourceType: 'mcer',
            trackId: `mcer-${cefr}`,
            moduleId: unit.id,
            title: unit.title || unitTitle,
            subtitle: `${cefr} · ${unit.titleES || unit.title || ''}`,
            segments: segments,
            durationSec: durationSec,
            hasPendingQuiz: true,
            pendingActivities: [
                'Ejercicios de vocabulario y gramática en pantalla',
                'Escritura IA y Crisol de voz',
                'Mastery Quiz de unidad'
            ]
        };
    }

    /**
     * Construye la lista completa de reproducción de un Track ESP.
     */
    function buildEspTrackPlaylist(trackId, track) {
        const lessons = [];
        if (track && Array.isArray(track.modules)) {
            track.modules.forEach((mod, mIdx) => {
                if (Array.isArray(mod.readings)) {
                    mod.readings.forEach((reading, rIdx) => {
                        const plan = buildEspReadingAudioPlan(trackId, mod, reading, mIdx, rIdx);
                        if (plan && plan.segments.length > 0) {
                            lessons.push(plan);
                        }
                    });
                }
            });
        }
        const totalDurationSec = lessons.reduce((acc, l) => acc + l.durationSec, 0);
        return {
            trackId: trackId,
            sourceType: 'esp',
            trackTitle: (track && (track.title || track.titleEN)) || trackId,
            lessons: lessons,
            totalDurationSec: totalDurationSec,
            totalMinutes: Math.max(lessons.length ? 1 : 0, Math.round(totalDurationSec / 60)),
            totalMinutesLabel: lessons.length ? formatMinutesLabel(totalDurationSec) : '0 min de audio'
        };
    }

    /**
     * Construye la lista de reproducción de un nivel/track MCER.
     */
    function buildMcerLevelPlaylist(levelCode, units) {
        const lessons = [];
        if (Array.isArray(units)) {
            units.forEach(u => {
                const plan = buildMcerUnitAudioPlan(u, levelCode);
                if (plan && plan.segments.length > 0) {
                    lessons.push(plan);
                }
            });
        }
        const totalDurationSec = lessons.reduce((acc, l) => acc + l.durationSec, 0);
        const normLvl = levelCode || 'MCER';
        return {
            trackId: `mcer-${normLvl}`,
            sourceType: 'mcer',
            trackTitle: normLvl === 'all' ? 'Tronco MCER A1–B2' : `Inglés General MCER ${normLvl}`,
            lessons: lessons,
            totalDurationSec: totalDurationSec,
            totalMinutes: Math.max(lessons.length ? 1 : 0, Math.round(totalDurationSec / 60)),
            totalMinutesLabel: lessons.length ? formatMinutesLabel(totalDurationSec) : '0 min de audio'
        };
    }

    /**
     * Asegura la estructura audioProgress dentro de userProgress existente (sin crear sistema paralelo).
     */
    function ensureAudioProgress(userProgress) {
        const up = (userProgress && typeof userProgress === 'object') ? userProgress : {};
        if (!up.audioProgress || typeof up.audioProgress !== 'object') {
            up.audioProgress = {};
        }
        if (!up.audioProgress.lessons || typeof up.audioProgress.lessons !== 'object') {
            up.audioProgress.lessons = {};
        }
        if (!up.audioProgress.prefs || typeof up.audioProgress.prefs !== 'object') {
            up.audioProgress.prefs = { speed: 1, autoAdvance: true };
        }
        if (!ALLOWED_SPEEDS.includes(Number(up.audioProgress.prefs.speed))) {
            up.audioProgress.prefs.speed = 1;
        }
        if (typeof up.audioProgress.prefs.autoAdvance !== 'boolean') {
            up.audioProgress.prefs.autoAdvance = true;
        }
        if (!('lastLesson' in up.audioProgress)) {
            up.audioProgress.lastLesson = null;
        }
        return up.audioProgress;
    }

    /**
     * Guarda la posición exacta de escucha en userProgress.audioProgress para retomar donde se quedó.
     * Nunca altera userProgress.completedReadings ni calificaciones.
     */
    function recordAudioPosition(userProgress, lessonMeta, segmentIndex, positionSec) {
        if (!lessonMeta || !lessonMeta.lessonId) return null;
        const ap = ensureAudioProgress(userProgress);
        const dur = Math.max(1, Number(lessonMeta.durationSec) || 1);
        const clampedPos = Math.max(0, Math.min(dur, Number(positionSec) || 0));
        const prev = ap.lessons[lessonMeta.lessonId] || {};
        const maxListened = Math.max(Number(prev.listenedSec) || 0, clampedPos);
        const computedPct = Math.min(100, Math.round((maxListened / dur) * 100));
        const isAlreadyAudioDone = prev.status === 'audio_completed';
        const now = Date.now();

        const rec = {
            lessonId: lessonMeta.lessonId,
            sourceType: lessonMeta.sourceType || prev.sourceType || 'esp',
            trackId: lessonMeta.trackId || prev.trackId || '',
            moduleId: lessonMeta.moduleId || prev.moduleId || '',
            title: lessonMeta.title || prev.title || '',
            status: isAlreadyAudioDone ? 'audio_completed' : 'in_progress',
            segmentIndex: Math.max(0, Math.floor(Number(segmentIndex) || 0)),
            positionSec: Math.round(clampedPos * 10) / 10,
            durationSec: dur,
            listenedSec: Math.round(maxListened * 10) / 10,
            percent: isAlreadyAudioDone ? 100 : computedPct,
            completedAt: prev.completedAt || null,
            updatedAt: now
        };
        ap.lessons[lessonMeta.lessonId] = rec;
        ap.lastLesson = {
            lessonId: rec.lessonId,
            trackId: rec.trackId,
            sourceType: rec.sourceType,
            segmentIndex: rec.segmentIndex,
            positionSec: rec.positionSec,
            title: rec.title,
            updatedAt: now
        };
        return rec;
    }

    /**
     * Marca una lección elegible como "Completada por audio" en userProgress.audioProgress.
     * INVARIANTE: jamás marca completedReadings, completedModules ni quizzes como aprobados.
     */
    function markLessonAudioCompleted(userProgress, lessonMeta) {
        if (!lessonMeta || !lessonMeta.lessonId) return null;
        const ap = ensureAudioProgress(userProgress);
        const dur = Math.max(1, Number(lessonMeta.durationSec) || 1);
        const prev = ap.lessons[lessonMeta.lessonId] || {};
        const now = Date.now();
        const rec = {
            lessonId: lessonMeta.lessonId,
            sourceType: lessonMeta.sourceType || prev.sourceType || 'esp',
            trackId: lessonMeta.trackId || prev.trackId || '',
            moduleId: lessonMeta.moduleId || prev.moduleId || '',
            title: lessonMeta.title || prev.title || '',
            status: 'audio_completed',
            segmentIndex: Math.max(0, (lessonMeta.segments ? lessonMeta.segments.length - 1 : 0)),
            positionSec: dur,
            durationSec: dur,
            listenedSec: dur,
            percent: 100,
            completedAt: prev.completedAt || now,
            updatedAt: now
        };
        ap.lessons[lessonMeta.lessonId] = rec;
        ap.lastLesson = {
            lessonId: rec.lessonId,
            trackId: rec.trackId,
            sourceType: rec.sourceType,
            segmentIndex: 0,
            positionSec: 0,
            title: rec.title,
            updatedAt: now
        };
        return rec;
    }

    function getLessonAudioStatus(userProgress, lessonId) {
        const ap = ensureAudioProgress(userProgress);
        return ap.lessons[lessonId] || null;
    }

    /**
     * Calcula el avance integrado del track sumando lecciones completadas por audio
     * y evaluaciones aprobadas. Nunca llega a 100% si faltan quizzes/actividades en pantalla.
     */
    function computeTrackAudioSummary(trackId, playlist, userProgress, isQuizDoneFn) {
        const lessons = (playlist && Array.isArray(playlist.lessons)) ? playlist.lessons : [];
        const totalLessons = lessons.length;
        const ap = ensureAudioProgress(userProgress);

        let audioCompletedCount = 0;
        let quizCompletedCount = 0;
        let inProgressCount = 0;
        let weightedUnits = 0;

        lessons.forEach(lesson => {
            const quizDone = typeof isQuizDoneFn === 'function'
                ? Boolean(isQuizDoneFn(lesson.lessonId, lesson))
                : Boolean(userProgress && userProgress.completedReadings && userProgress.completedReadings[lesson.lessonId]);
            const rec = ap.lessons[lesson.lessonId];
            const audioDone = Boolean(rec && rec.status === 'audio_completed');

            if (quizDone) {
                quizCompletedCount++;
                weightedUnits += 1.0;
            } else if (audioDone) {
                audioCompletedCount++;
                weightedUnits += 0.5;
            } else if (rec && rec.listenedSec > 0) {
                inProgressCount++;
                const partialRatio = Math.min(0.4, (rec.percent / 100) * 0.4);
                weightedUnits += partialRatio;
            }
        });

        const isFullyComplete = totalLessons > 0 && quizCompletedCount >= totalLessons;
        let combinedPercent = totalLessons > 0 ? Math.round((weightedUnits / totalLessons) * 100) : 0;
        if (!isFullyComplete) {
            combinedPercent = Math.min(95, combinedPercent);
        }

        return {
            trackId: trackId,
            totalLessons: totalLessons,
            audioCompletedCount: audioCompletedCount,
            quizCompletedCount: quizCompletedCount,
            inProgressCount: inProgressCount,
            totalDurationSec: playlist ? playlist.totalDurationSec : 0,
            totalMinutes: playlist ? playlist.totalMinutes : 0,
            totalMinutesLabel: playlist ? playlist.totalMinutesLabel : '0 min de audio',
            combinedPercent: combinedPercent,
            isFullyComplete: isFullyComplete
        };
    }

    /**
     * Calcula la nueva posición y segmento al adelantar/retroceder ±15 segundos.
     */
    function seekLessonPosition(segments, currentSec, deltaSec) {
        if (!Array.isArray(segments) || segments.length === 0) {
            return { targetSec: 0, segmentIndex: 0, segmentOffsetSec: 0 };
        }
        const totalDur = segments[segments.length - 1].endSec || 0;
        const targetSec = Math.max(0, Math.min(Math.max(0, totalDur - 0.5), (Number(currentSec) || 0) + (Number(deltaSec) || 0)));
        for (let i = 0; i < segments.length; i++) {
            if (targetSec < segments[i].endSec || i === segments.length - 1) {
                return {
                    targetSec: targetSec,
                    segmentIndex: i,
                    segmentOffsetSec: Math.max(0, targetSec - segments[i].startSec)
                };
            }
        }
        return { targetSec: 0, segmentIndex: 0, segmentOffsetSec: 0 };
    }

    /**
     * Fusión monotónica de audioProgress para sincronización con Firestore.
     */
    function mergeAudioProgressMonotonic(localAp, cloudAp) {
        const l = ensureAudioProgress({ audioProgress: localAp });
        const c = ensureAudioProgress({ audioProgress: cloudAp });
        const mergedLessons = Object.assign({}, l.lessons);

        Object.keys(c.lessons).forEach(lid => {
            const cr = c.lessons[lid];
            const lr = mergedLessons[lid];
            if (!lr) {
                mergedLessons[lid] = Object.assign({}, cr);
                return;
            }
            const useCloudPos = (cr.updatedAt || 0) > (lr.updatedAt || 0);
            const isAudioDone = lr.status === 'audio_completed' || cr.status === 'audio_completed';
            const dur = Math.max(lr.durationSec || 0, cr.durationSec || 0, 1);
            const listenedSec = Math.max(lr.listenedSec || 0, cr.listenedSec || 0);
            mergedLessons[lid] = Object.assign({}, useCloudPos ? cr : lr, {
                status: isAudioDone ? 'audio_completed' : 'in_progress',
                listenedSec: listenedSec,
                durationSec: dur,
                percent: isAudioDone ? 100 : Math.min(100, Math.max(lr.percent || 0, cr.percent || 0)),
                completedAt: lr.completedAt || cr.completedAt || null
            });
        });

        const lLast = l.lastLesson;
        const cLast = c.lastLesson;
        let lastLesson = lLast || cLast || null;
        if (lLast && cLast) {
            lastLesson = (cLast.updatedAt || 0) > (lLast.updatedAt || 0) ? cLast : lLast;
        }

        return {
            lessons: mergedLessons,
            prefs: Object.assign({ speed: 1, autoAdvance: true }, c.prefs || {}, l.prefs || {}),
            lastLesson: lastLesson
        };
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // CONTROLADOR DE REPRODUCCIÓN EN NAVEGADOR (MANOS LIBRES)
    // ═══════════════════════════════════════════════════════════════════════════
    const runtime = {
        getUserProgress: () => ({}),
        saveProgress: () => {},
        ensureTrackLoaded: async () => null,
        onProgressChange: () => {},
        playlist: null,
        lessonIndex: 0,
        segmentIndex: 0,
        positionSec: 0,
        isPlaying: false,
        isExpanded: false,
        speed: 1,
        autoAdvance: true,
        tickerId: null,
        lastTickAt: 0,
        lastSavedAt: 0,
        autoAdvanceTimer: null,
        playRunId: 0
    };

    function configure(hooks) {
        if (!hooks || typeof hooks !== 'object') return;
        if (typeof hooks.getUserProgress === 'function') runtime.getUserProgress = hooks.getUserProgress;
        if (typeof hooks.saveProgress === 'function') runtime.saveProgress = hooks.saveProgress;
        if (typeof hooks.ensureTrackLoaded === 'function') runtime.ensureTrackLoaded = hooks.ensureTrackLoaded;
        if (typeof hooks.onProgressChange === 'function') runtime.onProgressChange = hooks.onProgressChange;

        const up = runtime.getUserProgress();
        const ap = ensureAudioProgress(up);
        runtime.speed = ap.prefs.speed || 1;
        runtime.autoAdvance = ap.prefs.autoAdvance !== false;
    }

    function clearTimers() {
        if (runtime.tickerId) {
            clearInterval(runtime.tickerId);
            runtime.tickerId = null;
        }
        if (runtime.autoAdvanceTimer) {
            clearTimeout(runtime.autoAdvanceTimer);
            runtime.autoAdvanceTimer = null;
        }
    }

    function stopTtsEngine() {
        if (typeof root !== 'undefined' && root.STEMOS_TTS && typeof root.STEMOS_TTS.stop === 'function') {
            root.STEMOS_TTS.stop();
        } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            try { window.speechSynthesis.cancel(); } catch (_) {}
        }
    }

    function persistPosition(forceSave = false) {
        const lesson = getCurrentLesson();
        if (!lesson) return;
        const up = runtime.getUserProgress();
        recordAudioPosition(up, lesson, runtime.segmentIndex, runtime.positionSec);
        const now = Date.now();
        if (forceSave || (now - runtime.lastSavedAt >= 4500)) {
            runtime.lastSavedAt = now;
            runtime.saveProgress();
            runtime.onProgressChange();
        }
    }

    function getCurrentLesson() {
        if (!runtime.playlist || !Array.isArray(runtime.playlist.lessons)) return null;
        return runtime.playlist.lessons[runtime.lessonIndex] || null;
    }

    function updateMediaSessionMetadata() {
        if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
        const lesson = getCurrentLesson();
        if (!lesson) return;
        try {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: lesson.title,
                artist: runtime.playlist ? runtime.playlist.trackTitle : 'stemOS Modo Audio',
                album: 'stemOS · Aprende mientras manejas'
            });
            navigator.mediaSession.setActionHandler('play', () => player.resume());
            navigator.mediaSession.setActionHandler('pause', () => player.pause());
            navigator.mediaSession.setActionHandler('seekbackward', () => player.seek(-15));
            navigator.mediaSession.setActionHandler('seekforward', () => player.seek(15));
            navigator.mediaSession.setActionHandler('previoustrack', () => player.prevLesson());
            navigator.mediaSession.setActionHandler('nexttrack', () => player.nextLesson());
        } catch (_) {}
    }

    function speakCurrentSegment() {
        const lesson = getCurrentLesson();
        if (!lesson || !lesson.segments || !lesson.segments.length) return;
        if (runtime.segmentIndex >= lesson.segments.length) {
            handleLessonCompleted();
            return;
        }
        const seg = lesson.segments[runtime.segmentIndex];
        runtime.playRunId++;
        const runId = runtime.playRunId;
        runtime.isPlaying = true;
        runtime.lastTickAt = Date.now();

        if (runtime.positionSec < seg.startSec || runtime.positionSec >= seg.endSec) {
            runtime.positionSec = seg.startSec;
        }

        clearTimers();
        runtime.tickerId = setInterval(() => {
            if (!runtime.isPlaying || runId !== runtime.playRunId) return;
            const now = Date.now();
            const dt = ((now - runtime.lastTickAt) / 1000) * runtime.speed;
            runtime.lastTickAt = now;
            runtime.positionSec = Math.min(seg.endSec, runtime.positionSec + dt);
            persistPosition(false);
            updateDockUI();
        }, 250);

        updateMediaSessionMetadata();
        updateDockUI();

        const onSegFinished = () => {
            if (!runtime.isPlaying || runId !== runtime.playRunId) return;
            runtime.positionSec = seg.endSec;
            runtime.segmentIndex++;
            if (runtime.segmentIndex < lesson.segments.length) {
                persistPosition(false);
                speakCurrentSegment();
            } else {
                handleLessonCompleted();
            }
        };

        if (typeof root !== 'undefined' && root.STEMOS_TTS && typeof root.STEMOS_TTS.speak === 'function') {
            root.STEMOS_TTS.speak(seg.text, {
                lang: seg.lang || 'en-US',
                speed: runtime.speed,
                onEnd: onSegFinished,
                onError: onSegFinished
            });
        } else {
            // Fallback seguro sin motor TTS (ej. entornos headless)
            runtime.autoAdvanceTimer = setTimeout(onSegFinished, Math.max(500, (seg.estimatedSec * 1000) / runtime.speed));
        }
    }

    function handleLessonCompleted() {
        clearTimers();
        runtime.isPlaying = false;
        const lesson = getCurrentLesson();
        if (!lesson) return;
        const up = runtime.getUserProgress();
        markLessonAudioCompleted(up, lesson);
        runtime.saveProgress();
        runtime.onProgressChange();
        updateDockUI();

        const hasNext = runtime.playlist && (runtime.lessonIndex + 1 < runtime.playlist.lessons.length);
        if (runtime.autoAdvance && hasNext) {
            const statusEl = typeof document !== 'undefined' ? document.getElementById('stemos-audio-status-note') : null;
            if (statusEl) statusEl.textContent = 'Lección completada por audio. Avanzando a la siguiente...';
            runtime.autoAdvanceTimer = setTimeout(() => {
                player.playAt(runtime.lessonIndex + 1, true);
            }, 1400);
        }
    }

    const player = {
        openPlaylist: function (playlist, startLessonId, autoPlay = true) {
            if (!playlist || !Array.isArray(playlist.lessons) || playlist.lessons.length === 0) return false;
            runtime.playlist = playlist;
            let idx = 0;
            if (startLessonId) {
                const foundIdx = playlist.lessons.findIndex(l => l.lessonId === startLessonId);
                if (foundIdx >= 0) idx = foundIdx;
            }
            this.playAt(idx, autoPlay);
            return true;
        },

        playAt: function (lessonIndex, autoPlay = true) {
            if (!runtime.playlist || !runtime.playlist.lessons.length) return;
            const safeIdx = Math.max(0, Math.min(runtime.playlist.lessons.length - 1, lessonIndex));
            stopTtsEngine();
            clearTimers();
            runtime.playRunId++;
            runtime.lessonIndex = safeIdx;
            const lesson = getCurrentLesson();
            const up = runtime.getUserProgress();
            const saved = getLessonAudioStatus(up, lesson.lessonId);

            // Retomar donde se quedó si hay posición guardada y no ha terminado
            if (saved && saved.status === 'in_progress' && saved.positionSec > 0 && saved.positionSec < lesson.durationSec - 1) {
                runtime.segmentIndex = Math.min(lesson.segments.length - 1, Math.max(0, saved.segmentIndex || 0));
                runtime.positionSec = saved.positionSec;
            } else {
                runtime.segmentIndex = 0;
                runtime.positionSec = 0;
            }

            if (autoPlay) {
                speakCurrentSegment();
            } else {
                runtime.isPlaying = false;
                updateDockUI();
            }
        },

        togglePlay: function () {
            if (!getCurrentLesson()) return;
            if (runtime.isPlaying) {
                this.pause();
            } else {
                this.resume();
            }
        },

        pause: function () {
            runtime.isPlaying = false;
            runtime.playRunId++;
            clearTimers();
            stopTtsEngine();
            persistPosition(true);
            updateDockUI();
        },

        resume: function () {
            const lesson = getCurrentLesson();
            if (!lesson) return;
            if (runtime.positionSec >= lesson.durationSec - 0.5) {
                runtime.segmentIndex = 0;
                runtime.positionSec = 0;
            }
            speakCurrentSegment();
        },

        seek: function (deltaSec) {
            const lesson = getCurrentLesson();
            if (!lesson) return;
            const res = seekLessonPosition(lesson.segments, runtime.positionSec, deltaSec);
            runtime.positionSec = res.targetSec;
            runtime.segmentIndex = res.segmentIndex;
            persistPosition(true);
            if (runtime.isPlaying) {
                stopTtsEngine();
                speakCurrentSegment();
            } else {
                updateDockUI();
            }
        },

        setSpeed: function (speed) {
            const val = Number(speed);
            if (!ALLOWED_SPEEDS.includes(val)) return;
            runtime.speed = val;
            const up = runtime.getUserProgress();
            const ap = ensureAudioProgress(up);
            ap.prefs.speed = val;
            runtime.saveProgress();
            if (typeof root !== 'undefined' && root.STEMOS_TTS && typeof root.STEMOS_TTS.setSpeed === 'function') {
                root.STEMOS_TTS.setSpeed(val);
            }
            if (runtime.isPlaying) {
                stopTtsEngine();
                speakCurrentSegment();
            } else {
                updateDockUI();
            }
        },

        setAutoAdvance: function (enabled) {
            runtime.autoAdvance = Boolean(enabled);
            const up = runtime.getUserProgress();
            const ap = ensureAudioProgress(up);
            ap.prefs.autoAdvance = runtime.autoAdvance;
            runtime.saveProgress();
            updateDockUI();
        },

        prevLesson: function () {
            if (!runtime.playlist || runtime.lessonIndex <= 0) return;
            this.playAt(runtime.lessonIndex - 1, true);
        },

        nextLesson: function () {
            if (!runtime.playlist || runtime.lessonIndex + 1 >= runtime.playlist.lessons.length) return;
            this.playAt(runtime.lessonIndex + 1, true);
        },

        setExpanded: function (expanded) {
            runtime.isExpanded = Boolean(expanded);
            updateDockUI();
        },

        close: function () {
            this.pause();
            runtime.playlist = null;
            runtime.isExpanded = false;
            updateDockUI();
        },

        getState: function () {
            return {
                hasPlaylist: Boolean(runtime.playlist),
                lesson: getCurrentLesson(),
                lessonIndex: runtime.lessonIndex,
                segmentIndex: runtime.segmentIndex,
                positionSec: runtime.positionSec,
                isPlaying: runtime.isPlaying,
                isExpanded: runtime.isExpanded,
                speed: runtime.speed,
                autoAdvance: runtime.autoAdvance
            };
        }
    };

    function updateDockUI() {
        if (typeof document === 'undefined') return;
        const dock = document.getElementById('stemos-audio-player-dock');
        if (!dock) return;

        const lesson = getCurrentLesson();
        if (!lesson) {
            dock.style.display = 'none';
            dock.classList.remove('is-expanded');
            return;
        }

        dock.style.display = 'block';
        dock.classList.toggle('is-expanded', runtime.isExpanded);

        const up = runtime.getUserProgress();
        const saved = getLessonAudioStatus(up, lesson.lessonId);
        const totalInPlaylist = runtime.playlist ? runtime.playlist.lessons.length : 1;
        const pct = lesson.durationSec > 0 ? Math.min(100, Math.round((runtime.positionSec / lesson.durationSec) * 100)) : 0;
        const currentSeg = lesson.segments[runtime.segmentIndex] || lesson.segments[0] || {};

        const setText = (id, txt) => {
            const el = document.getElementById(id);
            if (el) el.textContent = txt;
        };

        setText('stemos-audio-track-label', `${runtime.playlist ? runtime.playlist.trackTitle : 'Modo Audio'} · Lección ${runtime.lessonIndex + 1}/${totalInPlaylist}`);
        setText('stemos-audio-lesson-title', lesson.title);
        setText('stemos-audio-segment-label', `${currentSeg.kindLabel || 'Audio'} · ${currentSeg.lang === 'es-MX' ? 'Español' : 'Inglés'}`);
        setText('stemos-audio-segment-preview', currentSeg.text || '');
        setText('stemos-audio-time-current', formatTime(runtime.positionSec));
        setText('stemos-audio-time-total', formatTime(lesson.durationSec));
        setText('stemos-audio-mini-title', lesson.title);
        setText('stemos-audio-mini-sub', `${formatTime(runtime.positionSec)} / ${formatTime(lesson.durationSec)} · ${runtime.speed}x`);

        const fillEl = document.getElementById('stemos-audio-progress-fill');
        if (fillEl) fillEl.style.width = `${pct}%`;

        const statusNote = document.getElementById('stemos-audio-status-note');
        if (statusNote) {
            if (saved && saved.status === 'audio_completed') {
                statusNote.textContent = 'Completada por audio · Quizzes y actividades interactivas siguen pendientes en pantalla.';
            } else if (lesson.hasPendingQuiz) {
                statusNote.textContent = 'Escuchar avanza el contenido; los quizzes y evaluaciones requieren pantalla.';
            } else {
                statusNote.textContent = 'Progreso guardado automáticamente para retomar donde te quedaste.';
            }
        }

        const playButtons = [document.getElementById('btn-audio-play-pause'), document.getElementById('btn-audio-mini-play')];
        playButtons.forEach(btn => {
            if (!btn) return;
            btn.setAttribute('aria-label', runtime.isPlaying ? 'Pausar audio' : 'Reproducir audio');
            btn.innerHTML = runtime.isPlaying
                ? '<i class="fa-solid fa-pause" aria-hidden="true"></i>'
                : '<i class="fa-solid fa-play" aria-hidden="true"></i>';
        });

        dock.querySelectorAll('[data-audio-speed]').forEach(btn => {
            const sp = Number(btn.getAttribute('data-audio-speed'));
            const active = sp === runtime.speed;
            btn.classList.toggle('is-active', active);
            btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        });

        const autoChk = document.getElementById('chk-audio-autoadvance');
        if (autoChk) autoChk.checked = runtime.autoAdvance;

        const prevBtn = document.getElementById('btn-audio-prev');
        const nextBtn = document.getElementById('btn-audio-next');
        if (prevBtn) prevBtn.disabled = runtime.lessonIndex <= 0;
        if (nextBtn) nextBtn.disabled = !runtime.playlist || runtime.lessonIndex + 1 >= runtime.playlist.lessons.length;

        const expandBtn = document.getElementById('btn-audio-toggle-expand');
        if (expandBtn) {
            expandBtn.setAttribute('aria-expanded', runtime.isExpanded ? 'true' : 'false');
            expandBtn.innerHTML = runtime.isExpanded
                ? '<i class="fa-solid fa-chevron-down" aria-hidden="true"></i> <span>Minimizar</span>'
                : '<i class="fa-solid fa-up-right-and-down-left-from-center" aria-hidden="true"></i> <span>Controles</span>';
        }
    }

    function bindDockEvents() {
        if (typeof document === 'undefined' || root.__STEMOS_AUDIO_DOCK_BOUND__) return;
        const dock = document.getElementById('stemos-audio-player-dock');
        if (!dock) return;
        root.__STEMOS_AUDIO_DOCK_BOUND__ = true;

        const on = (id, fn) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('click', fn);
        };

        on('btn-audio-play-pause', () => player.togglePlay());
        on('btn-audio-mini-play', () => player.togglePlay());
        on('btn-audio-back-15', () => player.seek(-15));
        on('btn-audio-fwd-15', () => player.seek(15));
        on('btn-audio-prev', () => player.prevLesson());
        on('btn-audio-next', () => player.nextLesson());
        on('btn-audio-toggle-expand', () => player.setExpanded(!runtime.isExpanded));
        on('btn-audio-close-dock', () => player.close());

        dock.querySelectorAll('[data-audio-speed]').forEach(btn => {
            btn.addEventListener('click', () => {
                player.setSpeed(Number(btn.getAttribute('data-audio-speed')));
            });
        });

        const autoChk = document.getElementById('chk-audio-autoadvance');
        if (autoChk) {
            autoChk.addEventListener('change', () => player.setAutoAdvance(autoChk.checked));
        }

        const saveOnLeave = () => {
            if (getCurrentLesson()) persistPosition(true);
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('beforeunload', saveOnLeave);
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') saveOnLeave();
            });
        }
    }

    /**
     * Renderiza la sección "Escuchar track / Modo Audio" para un track ESP o nivel MCER.
     */
    function renderTrackAudioPanel(containerEl, opts) {
        if (!containerEl || !opts || !opts.playlist) return;
        const playlist = opts.playlist;
        const userProgress = opts.userProgress || runtime.getUserProgress();
        const isQuizDoneFn = opts.isQuizDoneFn;
        const summary = computeTrackAudioSummary(playlist.trackId, playlist, userProgress, isQuizDoneFn);
        const ap = ensureAudioProgress(userProgress);

        const resumeLesson = (ap.lastLesson && ap.lastLesson.trackId === playlist.trackId)
            ? playlist.lessons.find(l => l.lessonId === ap.lastLesson.lessonId)
            : null;
        const firstIncomplete = playlist.lessons.find(l => {
            const st = ap.lessons[l.lessonId];
            return !st || st.status !== 'audio_completed';
        });
        const targetStart = resumeLesson || firstIncomplete || playlist.lessons[0];

        const listHtml = playlist.lessons.map((lesson, idx) => {
            const rec = ap.lessons[lesson.lessonId];
            const quizDone = typeof isQuizDoneFn === 'function'
                ? Boolean(isQuizDoneFn(lesson.lessonId, lesson))
                : Boolean(userProgress && userProgress.completedReadings && userProgress.completedReadings[lesson.lessonId]);
            const audioDone = Boolean(rec && rec.status === 'audio_completed');
            const pct = audioDone ? 100 : (rec ? rec.percent : 0);

            let badgeHtml = `<span class="stemos-audio-pill pending">Pendiente</span>`;
            if (quizDone) {
                badgeHtml = `<span class="stemos-audio-pill quiz-done"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Completada</span>`;
            } else if (audioDone) {
                badgeHtml = `<span class="stemos-audio-pill audio-done"><i class="fa-solid fa-headphones" aria-hidden="true"></i> Completada por audio · Quiz pendiente</span>`;
            } else if (pct > 0) {
                badgeHtml = `<span class="stemos-audio-pill in-progress"><i class="fa-solid fa-clock" aria-hidden="true"></i> ${pct}% escuchada</span>`;
            }

            return `
                <li class="stemos-audio-lesson-row">
                    <div class="stemos-audio-lesson-info">
                        <div class="stemos-audio-lesson-title">${idx + 1}. ${esc(lesson.title)}</div>
                        <div class="stemos-audio-lesson-meta">
                            <span>${esc(lesson.subtitle)}</span>
                            <span>&bull;</span>
                            <span>${formatMinutesLabel(lesson.durationSec)}</span>
                            ${badgeHtml}
                        </div>
                    </div>
                    <button type="button" class="stemos-listen-lesson-btn stemos-audio-row-play" data-audio-lesson-id="${esc(lesson.lessonId)}" aria-label="Escuchar lección ${esc(lesson.title)}">
                        <i class="fa-solid fa-play" aria-hidden="true"></i>
                        <span>${pct > 0 && !audioDone ? 'Retomar' : 'Escuchar'}</span>
                    </button>
                </li>
            `;
        }).join('');

        containerEl.innerHTML = `
            <div class="stemos-audio-card">
                <div class="stemos-audio-card-head">
                    <div>
                        <span class="stemos-audio-eyebrow"><i class="fa-solid fa-headphones" aria-hidden="true"></i> Modo Audio &middot; Aprende mientras manejas</span>
                        <h3 class="stemos-audio-heading">Escuchar track: ${esc(playlist.trackTitle)}</h3>
                        <p class="stemos-audio-sub">No tienes tiempo frente a la pantalla: avanza lecturas, vocabulario y diálogos escuchando. Los quizzes siguen pendientes en pantalla.</p>
                    </div>
                    <div class="stemos-audio-cta-group">
                        <span class="stemos-audio-duration-badge"><i class="fa-solid fa-clock" aria-hidden="true"></i> ${esc(summary.totalMinutesLabel)}</span>
                        ${targetStart ? `
                            <button type="button" class="stemos-audio-primary-btn" id="btn-play-track-audio-${esc(playlist.trackId)}">
                                <i class="fa-solid fa-play" aria-hidden="true"></i>
                                <span>${resumeLesson ? 'Retomar audio del track' : 'Escuchar track completo'}</span>
                            </button>
                        ` : ''}
                    </div>
                </div>
                <div class="stemos-audio-safety-bar" role="note">
                    <i class="fa-solid fa-shield-halved" aria-hidden="true"></i>
                    <span>${SAFETY_NOTICE}</span>
                </div>
                <div class="stemos-audio-summary-row">
                    <span>Progreso integrado del track: <strong>${summary.combinedPercent}%</strong> (${summary.audioCompletedCount} por audio &middot; ${summary.quizCompletedCount}/${summary.totalLessons} con evaluación)</span>
                    <div class="stemos-audio-track-bar" aria-hidden="true">
                        <div class="stemos-audio-track-bar-fill" style="width:${summary.combinedPercent}%;"></div>
                    </div>
                </div>
                <details class="stemos-audio-list-details">
                    <summary>Ver ${playlist.lessons.length} lecciones escuchables de este track</summary>
                    <ul class="stemos-audio-lessons-list">${listHtml}</ul>
                </details>
            </div>
        `;

        const mainBtn = containerEl.querySelector(`#btn-play-track-audio-${CSS && CSS.escape ? CSS.escape(playlist.trackId) : playlist.trackId}`);
        if (mainBtn && targetStart) {
            mainBtn.addEventListener('click', () => {
                bindDockEvents();
                player.setExpanded(true);
                player.openPlaylist(playlist, targetStart.lessonId, true);
            });
        }

        containerEl.querySelectorAll('[data-audio-lesson-id]').forEach(btn => {
            btn.addEventListener('click', () => {
                const lid = btn.getAttribute('data-audio-lesson-id');
                bindDockEvents();
                player.setExpanded(true);
                player.openPlaylist(playlist, lid, true);
            });
        });
    }

    return {
        version: '1.0.0',
        ALLOWED_SPEEDS,
        SAFETY_NOTICE,
        stripMarkdownForSpeech,
        estimateSpeechSeconds,
        formatTime,
        formatMinutesLabel,
        buildEspReadingAudioPlan,
        buildMcerUnitAudioPlan,
        buildEspTrackPlaylist,
        buildMcerLevelPlaylist,
        ensureAudioProgress,
        recordAudioPosition,
        markLessonAudioCompleted,
        getLessonAudioStatus,
        computeTrackAudioSummary,
        seekLessonPosition,
        mergeAudioProgressMonotonic,
        configure,
        player,
        bindDockEvents,
        renderTrackAudioPanel
    };
}));
