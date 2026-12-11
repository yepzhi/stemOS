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
    const NON_EXEMPTION_NOTICE = 'El Modo Audio NO sustituye quizzes ni actividades en pantalla. El track solo llega al 100% cuando las completas.';
    const WORDS_PER_MINUTE = 145;
    const MIN_VERIFIED_COVERAGE_RATIO = 0.90;
    const MAX_ALLOWED_SKIP_GAP_SEC = 20;
    const SEGMENT_HEARD_THRESHOLD_RATIO = 0.75;
    const BG_SESSION_STORAGE_KEY = 'stemos_audio_bg_session';
    // Patrón adaptado de hopradio/SERGRadio (silentAudio.js): 1s MP3 silencioso para mantener viva
    // la sesión de audio del navegador en segundo plano / pantalla bloqueada entre segmentos TTS.
    const SILENT_MP3_BASE64 = '//uQxAAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
    const SILENT_KEEPALIVE_DATA_URL = `data:audio/mp3;base64,${SILENT_MP3_BASE64}`;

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

    function normalizeSegmentHeardMap(rawMap, segmentsLen) {
        const out = {};
        if (!rawMap || typeof rawMap !== 'object') return out;
        Object.keys(rawMap).forEach(k => {
            const idx = Number(k);
            const val = Number(rawMap[k]);
            if (Number.isInteger(idx) && idx >= 0 && (segmentsLen <= 0 || idx < segmentsLen) && Number.isFinite(val) && val > 0) {
                out[idx] = Math.round(val * 10) / 10;
            }
        });
        return out;
    }

    /**
     * Evalúa si una lección cumplió cobertura real de escucha por segmentos
     * (sin permitir marcar completo cuando el alumno saltó partes grandes).
     */
    function evaluateLessonListeningCompletion(lessonMeta, rec) {
        const segments = (lessonMeta && Array.isArray(lessonMeta.segments)) ? lessonMeta.segments : [];
        const totalSegments = segments.length;
        const record = rec || {};
        const heardMap = normalizeSegmentHeardMap(record.segmentHeardSec, totalSegments);
        const completedSet = new Set(
            Array.isArray(record.completedSegments)
                ? record.completedSegments.map(Number).filter(n => Number.isInteger(n) && n >= 0 && (totalSegments <= 0 || n < totalSegments))
                : []
        );

        if (totalSegments === 0) {
            const totalSec = Math.max(1, Number(lessonMeta && lessonMeta.durationSec) || Number(record.durationSec) || 1);
            const coveredSec = Math.min(totalSec, Math.max(0, Number(record.listenedSec) || 0));
            const coverageRatio = coveredSec / totalSec;
            return {
                coveredSec: Math.round(coveredSec * 10) / 10,
                totalSec,
                coverageRatio,
                coveragePct: Math.min(100, Math.round(coverageRatio * 100)),
                completedSegmentIndices: [],
                missingSegmentIndices: [],
                maxContiguousGapSec: coveredSec >= totalSec * MIN_VERIFIED_COVERAGE_RATIO ? 0 : Math.round((totalSec - coveredSec) * 10) / 10,
                isVerifiedComplete: coverageRatio >= MIN_VERIFIED_COVERAGE_RATIO
            };
        }

        let totalSec = 0;
        let coveredSec = 0;
        const completedSegmentIndices = [];
        const missingSegmentIndices = [];
        let maxContiguousGapSec = 0;
        let currentGapSec = 0;

        for (let i = 0; i < totalSegments; i++) {
            const seg = segments[i];
            const segDur = Math.max(1, Number(seg.estimatedSec) || ((Number(seg.endSec) || 0) - (Number(seg.startSec) || 0)) || 2);
            totalSec += segDur;
            const heard = Math.min(segDur, heardMap[i] || (completedSet.has(i) ? segDur : 0));
            const isSegCovered = completedSet.has(i) || (heard >= segDur * SEGMENT_HEARD_THRESHOLD_RATIO);
            if (isSegCovered) {
                coveredSec += Math.max(heard, segDur);
                completedSegmentIndices.push(i);
                currentGapSec = 0;
            } else {
                coveredSec += heard;
                missingSegmentIndices.push(i);
                currentGapSec += Math.max(0, segDur - heard);
                if (currentGapSec > maxContiguousGapSec) {
                    maxContiguousGapSec = currentGapSec;
                }
            }
        }

        totalSec = Math.max(1, totalSec);
        const coverageRatio = Math.min(1, coveredSec / totalSec);
        const coveragePct = Math.min(100, Math.round(coverageRatio * 100));
        const isShortLesson = totalSec <= 25;
        const isVerifiedComplete = isShortLesson
            ? coverageRatio >= 0.85
            : (coverageRatio >= MIN_VERIFIED_COVERAGE_RATIO && maxContiguousGapSec <= MAX_ALLOWED_SKIP_GAP_SEC);

        return {
            coveredSec: Math.round(coveredSec * 10) / 10,
            totalSec: Math.round(totalSec * 10) / 10,
            coverageRatio,
            coveragePct,
            completedSegmentIndices,
            missingSegmentIndices,
            maxContiguousGapSec: Math.round(maxContiguousGapSec * 10) / 10,
            isVerifiedComplete
        };
    }

    /**
     * Registra tiempo real escuchado en un segmento específico (solo durante reproducción activa, nunca al hacer seek).
     */
    function recordSegmentListening(userProgress, lessonMeta, segmentIndex, realDeltaSec, opts = {}) {
        if (!lessonMeta || !lessonMeta.lessonId) return null;
        const ap = ensureAudioProgress(userProgress);
        const segments = Array.isArray(lessonMeta.segments) ? lessonMeta.segments : [];
        const totalSegments = segments.length;
        const idx = Math.max(0, Math.min(Math.max(0, totalSegments - 1), Math.floor(Number(segmentIndex) || 0)));
        const seg = segments[idx] || { estimatedSec: Number(lessonMeta.durationSec) || 2 };
        const segDur = Math.max(1, Number(seg.estimatedSec) || 2);
        const dur = Math.max(1, Number(lessonMeta.durationSec) || 1);
        const prev = ap.lessons[lessonMeta.lessonId] || {};
        const segmentHeardSec = normalizeSegmentHeardMap(prev.segmentHeardSec, totalSegments);
        const completedSet = new Set(Array.isArray(prev.completedSegments) ? prev.completedSegments.map(Number) : []);

        const prevHeard = segmentHeardSec[idx] || 0;
        const delta = Math.max(0, Number(realDeltaSec) || 0);
        let nextHeard = Math.min(segDur, prevHeard + delta);
        if (opts.naturalEnd === true) {
            nextHeard = segDur;
            completedSet.add(idx);
        } else if (nextHeard >= segDur * SEGMENT_HEARD_THRESHOLD_RATIO) {
            completedSet.add(idx);
        }
        segmentHeardSec[idx] = Math.round(nextHeard * 10) / 10;

        const completedSegments = Array.from(completedSet).filter(n => Number.isInteger(n) && n >= 0 && (totalSegments <= 0 || n < totalSegments)).sort((a, b) => a - b);
        const evalRes = evaluateLessonListeningCompletion(lessonMeta, {
            segmentHeardSec,
            completedSegments,
            durationSec: dur,
            listenedSec: prev.listenedSec
        });

        const isAlreadyAudioDone = prev.status === 'audio_completed';
        const now = Date.now();
        const rec = {
            lessonId: lessonMeta.lessonId,
            sourceType: lessonMeta.sourceType || prev.sourceType || 'esp',
            trackId: lessonMeta.trackId || prev.trackId || '',
            moduleId: lessonMeta.moduleId || prev.moduleId || '',
            title: lessonMeta.title || prev.title || '',
            status: isAlreadyAudioDone ? 'audio_completed' : 'in_progress',
            verificationStatus: isAlreadyAudioDone
                ? 'verified_complete'
                : (evalRes.isVerifiedComplete ? 'verified_complete' : (evalRes.missingSegmentIndices.length > 0 && idx >= Math.max(0, totalSegments - 1) ? 'incomplete_skipped' : 'in_progress')),
            segmentIndex: idx,
            positionSec: typeof prev.positionSec === 'number' ? prev.positionSec : 0,
            durationSec: dur,
            listenedSec: evalRes.coveredSec,
            percent: isAlreadyAudioDone ? 100 : Math.min(95, evalRes.coveragePct),
            verifiedCoveragePct: isAlreadyAudioDone ? 100 : evalRes.coveragePct,
            totalSegments: totalSegments,
            segmentHeardSec: segmentHeardSec,
            completedSegments: completedSegments,
            skippedSegments: evalRes.missingSegmentIndices,
            completedAt: prev.completedAt || null,
            updatedAt: now
        };
        ap.lessons[lessonMeta.lessonId] = rec;
        return rec;
    }

    /**
     * Guarda la posición exacta de escucha en userProgress.audioProgress para retomar donde se quedó.
     * Nunca altera userProgress.completedReadings ni calificaciones, ni acredita segmentos saltados.
     */
    function recordAudioPosition(userProgress, lessonMeta, segmentIndex, positionSec) {
        if (!lessonMeta || !lessonMeta.lessonId) return null;
        const ap = ensureAudioProgress(userProgress);
        const segments = Array.isArray(lessonMeta.segments) ? lessonMeta.segments : [];
        const totalSegments = segments.length;
        const dur = Math.max(1, Number(lessonMeta.durationSec) || 1);
        const clampedPos = Math.max(0, Math.min(dur, Number(positionSec) || 0));
        const prev = ap.lessons[lessonMeta.lessonId] || {};
        const segmentHeardSec = normalizeSegmentHeardMap(prev.segmentHeardSec, totalSegments);
        const completedSegments = Array.isArray(prev.completedSegments) ? prev.completedSegments.slice() : [];
        const hasSegmentTracking = Object.keys(segmentHeardSec).length > 0 || completedSegments.length > 0;

        let listenedSec = Math.max(Number(prev.listenedSec) || 0, clampedPos);
        let computedPct = Math.min(95, Math.round((listenedSec / dur) * 100));
        let evalRes = null;
        if (hasSegmentTracking) {
            evalRes = evaluateLessonListeningCompletion(lessonMeta, {
                segmentHeardSec,
                completedSegments,
                durationSec: dur,
                listenedSec: prev.listenedSec
            });
            listenedSec = evalRes.coveredSec;
            computedPct = Math.min(95, evalRes.coveragePct);
        }

        const isAlreadyAudioDone = prev.status === 'audio_completed';
        const now = Date.now();

        const rec = {
            lessonId: lessonMeta.lessonId,
            sourceType: lessonMeta.sourceType || prev.sourceType || 'esp',
            trackId: lessonMeta.trackId || prev.trackId || '',
            moduleId: lessonMeta.moduleId || prev.moduleId || '',
            title: lessonMeta.title || prev.title || '',
            status: isAlreadyAudioDone ? 'audio_completed' : 'in_progress',
            verificationStatus: isAlreadyAudioDone
                ? 'verified_complete'
                : (prev.verificationStatus || 'in_progress'),
            segmentIndex: Math.max(0, Math.floor(Number(segmentIndex) || 0)),
            positionSec: Math.round(clampedPos * 10) / 10,
            durationSec: dur,
            listenedSec: Math.round(listenedSec * 10) / 10,
            percent: isAlreadyAudioDone ? 100 : computedPct,
            verifiedCoveragePct: isAlreadyAudioDone ? 100 : (evalRes ? evalRes.coveragePct : computedPct),
            totalSegments: totalSegments,
            segmentHeardSec: segmentHeardSec,
            completedSegments: completedSegments,
            skippedSegments: evalRes ? evalRes.missingSegmentIndices : (Array.isArray(prev.skippedSegments) ? prev.skippedSegments : []),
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
     * Intenta completar una lección solo si la verificación por segmentos confirma escucha completa.
     * Si se saltaron partes grandes, NO la marca como completada y devuelve los segmentos faltantes.
     */
    function tryCompleteLessonByAudio(userProgress, lessonMeta) {
        if (!lessonMeta || !lessonMeta.lessonId) {
            return { completed: false, reason: 'INVALID_LESSON', evaluation: null, record: null };
        }
        const ap = ensureAudioProgress(userProgress);
        const prev = ap.lessons[lessonMeta.lessonId] || {};
        const evalRes = evaluateLessonListeningCompletion(lessonMeta, prev);
        if (!evalRes.isVerifiedComplete) {
            const segments = Array.isArray(lessonMeta.segments) ? lessonMeta.segments : [];
            const dur = Math.max(1, Number(lessonMeta.durationSec) || 1);
            const now = Date.now();
            const rec = Object.assign({}, prev, {
                lessonId: lessonMeta.lessonId,
                sourceType: lessonMeta.sourceType || prev.sourceType || 'esp',
                trackId: lessonMeta.trackId || prev.trackId || '',
                moduleId: lessonMeta.moduleId || prev.moduleId || '',
                title: lessonMeta.title || prev.title || '',
                status: prev.status === 'audio_completed' ? 'audio_completed' : 'in_progress',
                verificationStatus: prev.status === 'audio_completed' ? 'verified_complete' : 'incomplete_skipped',
                durationSec: dur,
                listenedSec: evalRes.coveredSec,
                percent: prev.status === 'audio_completed' ? 100 : Math.min(95, evalRes.coveragePct),
                verifiedCoveragePct: prev.status === 'audio_completed' ? 100 : evalRes.coveragePct,
                totalSegments: segments.length,
                completedSegments: evalRes.completedSegmentIndices,
                skippedSegments: evalRes.missingSegmentIndices,
                updatedAt: now
            });
            ap.lessons[lessonMeta.lessonId] = rec;
            return {
                completed: prev.status === 'audio_completed',
                reason: prev.status === 'audio_completed' ? 'ALREADY_COMPLETED' : 'SKIPPED_SEGMENTS',
                evaluation: evalRes,
                record: rec
            };
        }

        const record = markLessonAudioCompleted(userProgress, lessonMeta, { requireVerification: false });
        return {
            completed: true,
            reason: 'VERIFIED_COMPLETE',
            evaluation: evalRes,
            record
        };
    }

    /**
     * Marca una lección elegible como "Completada por audio" en userProgress.audioProgress.
     * INVARIANTE: jamás marca completedReadings, completedModules ni quizzes como aprobados.
     */
    function markLessonAudioCompleted(userProgress, lessonMeta, opts = {}) {
        if (!lessonMeta || !lessonMeta.lessonId) return null;
        if (opts && opts.requireVerification === true) {
            const res = tryCompleteLessonByAudio(userProgress, lessonMeta);
            return res.record;
        }
        const ap = ensureAudioProgress(userProgress);
        const segments = Array.isArray(lessonMeta.segments) ? lessonMeta.segments : [];
        const dur = Math.max(1, Number(lessonMeta.durationSec) || 1);
        const prev = ap.lessons[lessonMeta.lessonId] || {};
        const now = Date.now();
        const fullSegHeard = {};
        const allIndices = [];
        segments.forEach((seg, idx) => {
            fullSegHeard[idx] = Math.max(1, Number(seg.estimatedSec) || 2);
            allIndices.push(idx);
        });
        const rec = {
            lessonId: lessonMeta.lessonId,
            sourceType: lessonMeta.sourceType || prev.sourceType || 'esp',
            trackId: lessonMeta.trackId || prev.trackId || '',
            moduleId: lessonMeta.moduleId || prev.moduleId || '',
            title: lessonMeta.title || prev.title || '',
            status: 'audio_completed',
            verificationStatus: 'verified_complete',
            segmentIndex: Math.max(0, (segments.length ? segments.length - 1 : 0)),
            positionSec: dur,
            durationSec: dur,
            listenedSec: dur,
            percent: 100,
            verifiedCoveragePct: 100,
            totalSegments: segments.length,
            segmentHeardSec: fullSegHeard,
            completedSegments: allIndices,
            skippedSegments: [],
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
            const mergedHeard = {};
            const lHeard = lr.segmentHeardSec || {};
            const cHeard = cr.segmentHeardSec || {};
            Object.keys(lHeard).forEach(k => { mergedHeard[k] = Number(lHeard[k]) || 0; });
            Object.keys(cHeard).forEach(k => { mergedHeard[k] = Math.max(mergedHeard[k] || 0, Number(cHeard[k]) || 0); });
            const mergedCompletedSet = new Set([
                ...(Array.isArray(lr.completedSegments) ? lr.completedSegments : []),
                ...(Array.isArray(cr.completedSegments) ? cr.completedSegments : [])
            ]);
            const mergedCompleted = Array.from(mergedCompletedSet).sort((a, b) => a - b);
            const maxPct = Math.min(100, Math.max(lr.percent || 0, cr.percent || 0));
            mergedLessons[lid] = Object.assign({}, useCloudPos ? cr : lr, {
                status: isAudioDone ? 'audio_completed' : 'in_progress',
                verificationStatus: isAudioDone ? 'verified_complete' : ((useCloudPos ? cr.verificationStatus : lr.verificationStatus) || 'in_progress'),
                listenedSec: listenedSec,
                durationSec: dur,
                percent: isAudioDone ? 100 : maxPct,
                verifiedCoveragePct: isAudioDone ? 100 : Math.max(lr.verifiedCoveragePct || 0, cr.verifiedCoveragePct || 0, maxPct),
                segmentHeardSec: mergedHeard,
                completedSegments: mergedCompleted,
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

    /**
     * Genera la lista de pendientes ("To-Do") del Modo Audio:
     * qué lecciones faltan por escuchar (o completar sin saltos) y qué actividades con pantalla siguen pendientes.
     */
    function buildAudioTodoList(playlist, userProgress, isQuizDoneFn) {
        const lessons = (playlist && Array.isArray(playlist.lessons)) ? playlist.lessons : [];
        const ap = ensureAudioProgress(userProgress);
        const pendingAudio = [];
        const pendingScreenActivities = [];
        let completedAllCount = 0;

        lessons.forEach((lesson, idx) => {
            const rec = ap.lessons[lesson.lessonId] || null;
            const audioDone = Boolean(rec && rec.status === 'audio_completed');
            const quizDone = typeof isQuizDoneFn === 'function'
                ? Boolean(isQuizDoneFn(lesson.lessonId, lesson))
                : Boolean(userProgress && userProgress.completedReadings && userProgress.completedReadings[lesson.lessonId]);
            const evalRes = evaluateLessonListeningCompletion(lesson, rec);

            if (!audioDone) {
                pendingAudio.push({
                    index: idx,
                    lessonId: lesson.lessonId,
                    title: lesson.title,
                    subtitle: lesson.subtitle || '',
                    coveragePct: rec ? (rec.verifiedCoveragePct != null ? rec.verifiedCoveragePct : (rec.percent || 0)) : 0,
                    verificationStatus: rec ? (rec.verificationStatus || 'in_progress') : 'not_started',
                    missingSegmentsCount: evalRes.missingSegmentIndices.length,
                    durationSec: lesson.durationSec || 0
                });
            }

            if (!quizDone) {
                const defaultActivities = lesson.sourceType === 'mcer'
                    ? ['Ejercicios interactivos y Quiz de unidad en pantalla']
                    : ['Quiz de comprensión en pantalla'];
                const activities = (Array.isArray(lesson.pendingActivities) && lesson.pendingActivities.length > 0)
                    ? lesson.pendingActivities.slice()
                    : defaultActivities;
                pendingScreenActivities.push({
                    index: idx,
                    lessonId: lesson.lessonId,
                    title: lesson.title,
                    audioDone: audioDone,
                    activities: activities
                });
            }

            if (audioDone && quizDone) {
                completedAllCount++;
            }
        });

        return {
            pendingAudio,
            pendingScreenActivities,
            completedAllCount,
            totalLessons: lessons.length,
            counts: {
                pendingAudioCount: pendingAudio.length,
                pendingScreenCount: pendingScreenActivities.length,
                totalPendingActions: pendingAudio.length + pendingScreenActivities.length
            }
        };
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // CONTROLADOR DE REPRODUCCIÓN EN NAVEGADOR (MANOS LIBRES Y SEGUNDO PLANO)
    // ═══════════════════════════════════════════════════════════════════════════
    const runtime = {
        getUserProgress: () => ({}),
        saveProgress: () => {},
        ensureTrackLoaded: async () => null,
        onProgressChange: () => {},
        isQuizDoneFn: null,
        playlist: null,
        lessonIndex: 0,
        segmentIndex: 0,
        positionSec: 0,
        isPlaying: false,
        shouldBePlaying: false,
        manualPause: false,
        isExpanded: false,
        speed: 1,
        autoAdvance: true,
        tickerId: null,
        lastTickAt: 0,
        lastSavedAt: 0,
        autoAdvanceTimer: null,
        interSegmentTimer: null,
        playRunId: 0,
        keepAliveAudio: null,
        lastVerificationAlert: null
    };

    function configure(hooks) {
        if (!hooks || typeof hooks !== 'object') return;
        if (typeof hooks.getUserProgress === 'function') runtime.getUserProgress = hooks.getUserProgress;
        if (typeof hooks.saveProgress === 'function') runtime.saveProgress = hooks.saveProgress;
        if (typeof hooks.ensureTrackLoaded === 'function') runtime.ensureTrackLoaded = hooks.ensureTrackLoaded;
        if (typeof hooks.onProgressChange === 'function') runtime.onProgressChange = hooks.onProgressChange;
        if (typeof hooks.isQuizDoneFn === 'function') runtime.isQuizDoneFn = hooks.isQuizDoneFn;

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
        if (runtime.interSegmentTimer) {
            clearTimeout(runtime.interSegmentTimer);
            runtime.interSegmentTimer = null;
        }
    }

    function ensureKeepAliveAudio() {
        if (typeof Audio === 'undefined') return null;
        if (!runtime.keepAliveAudio) {
            try {
                const el = new Audio(SILENT_KEEPALIVE_DATA_URL);
                el.loop = true;
                el.volume = 0.01;
                el.preload = 'auto';
                runtime.keepAliveAudio = el;
            } catch (_) {
                return null;
            }
        }
        return runtime.keepAliveAudio;
    }

    function startKeepAlive() {
        if (typeof root !== 'undefined' && root.STEMOS_TTS && typeof root.STEMOS_TTS.unlockAudio === 'function') {
            root.STEMOS_TTS.unlockAudio();
        }
        const el = ensureKeepAliveAudio();
        if (!el) return;
        try {
            if (el.paused) {
                const p = el.play();
                if (p && typeof p.catch === 'function') p.catch(() => {});
            }
        } catch (_) {}
    }

    function stopKeepAlive() {
        if (!runtime.keepAliveAudio) return;
        try {
            runtime.keepAliveAudio.pause();
        } catch (_) {}
    }

    function saveBgSessionSnapshot() {
        if (typeof localStorage === 'undefined') return;
        const lesson = getCurrentLesson();
        if (!lesson || !runtime.playlist) return;
        try {
            localStorage.setItem(BG_SESSION_STORAGE_KEY, JSON.stringify({
                trackId: runtime.playlist.trackId,
                sourceType: runtime.playlist.sourceType,
                lessonId: lesson.lessonId,
                lessonIndex: runtime.lessonIndex,
                segmentIndex: runtime.segmentIndex,
                positionSec: Math.round(runtime.positionSec * 10) / 10,
                shouldBePlaying: runtime.shouldBePlaying,
                updatedAt: Date.now()
            }));
        } catch (_) {}
    }

    function clearBgSessionSnapshot() {
        if (typeof localStorage === 'undefined') return;
        try { localStorage.removeItem(BG_SESSION_STORAGE_KEY); } catch (_) {}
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
            saveBgSessionSnapshot();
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
                album: 'stemOS · Aprende mientras manejas',
                artwork: [
                    { src: '/icon-192.svg', sizes: '192x192', type: 'image/svg+xml' },
                    { src: '/icon-512.svg', sizes: '512x512', type: 'image/svg+xml' }
                ]
            });
            navigator.mediaSession.playbackState = runtime.isPlaying ? 'playing' : 'paused';
            if (typeof navigator.mediaSession.setPositionState === 'function' && lesson.durationSec > 0) {
                const dur = Math.max(1, Number(lesson.durationSec) || 1);
                const pos = Math.max(0, Math.min(dur, Number(runtime.positionSec) || 0));
                navigator.mediaSession.setPositionState({
                    duration: dur,
                    playbackRate: Math.max(0.5, Math.min(2.0, Number(runtime.speed) || 1)),
                    position: pos
                });
            }
            navigator.mediaSession.setActionHandler('play', () => player.resume());
            navigator.mediaSession.setActionHandler('pause', () => player.pause());
            navigator.mediaSession.setActionHandler('seekbackward', () => player.seek(-15));
            navigator.mediaSession.setActionHandler('seekforward', () => player.seek(15));
            navigator.mediaSession.setActionHandler('previoustrack', () => player.prevLesson());
            navigator.mediaSession.setActionHandler('nexttrack', () => player.nextLesson());
            navigator.mediaSession.setActionHandler('stop', () => player.pause());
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
        runtime.shouldBePlaying = true;
        runtime.manualPause = false;
        runtime.lastVerificationAlert = null;
        runtime.lastTickAt = Date.now();
        startKeepAlive();

        if (runtime.positionSec < seg.startSec || runtime.positionSec >= seg.endSec) {
            runtime.positionSec = seg.startSec;
        }

        clearTimers();
        runtime.tickerId = setInterval(() => {
            if (!runtime.isPlaying || runId !== runtime.playRunId) return;
            const now = Date.now();
            const rawWallDt = Math.min(1.5, Math.max(0, (now - runtime.lastTickAt) / 1000));
            const dt = rawWallDt * runtime.speed;
            runtime.lastTickAt = now;
            runtime.positionSec = Math.min(seg.endSec, runtime.positionSec + dt);
            const up = runtime.getUserProgress();
            recordSegmentListening(up, lesson, runtime.segmentIndex, dt);
            persistPosition(false);
            updateDockUI();
        }, 250);

        // Pre-cargar el siguiente segmento para transición fluida sin cortes en segundo plano
        const nextSeg = lesson.segments[runtime.segmentIndex + 1];
        if (nextSeg && typeof root !== 'undefined' && root.STEMOS_TTS && typeof root.STEMOS_TTS.prefetch === 'function') {
            root.STEMOS_TTS.prefetch(nextSeg.text, { lang: nextSeg.lang || 'en-US', speed: runtime.speed });
        }

        updateMediaSessionMetadata();
        updateDockUI();

        const advanceToNextSegment = (naturalEnd) => {
            if (!runtime.isPlaying || runId !== runtime.playRunId) return;
            const up = runtime.getUserProgress();
            if (naturalEnd) {
                recordSegmentListening(up, lesson, runtime.segmentIndex, 0, { naturalEnd: true });
            }
            runtime.positionSec = seg.endSec;
            const prevKind = seg.kind;
            runtime.segmentIndex++;
            if (runtime.segmentIndex < lesson.segments.length) {
                persistPosition(false);
                const upcoming = lesson.segments[runtime.segmentIndex];
                const pauseMs = (upcoming && upcoming.kind !== prevKind) ? 520 : 320;
                runtime.interSegmentTimer = setTimeout(() => {
                    if (!runtime.isPlaying || runId !== runtime.playRunId) return;
                    speakCurrentSegment();
                }, pauseMs);
            } else {
                handleLessonCompleted();
            }
        };

        if (typeof root !== 'undefined' && root.STEMOS_TTS && typeof root.STEMOS_TTS.speak === 'function') {
            root.STEMOS_TTS.speak(seg.text, {
                lang: seg.lang || 'en-US',
                speed: runtime.speed,
                source: 'audio_mode',
                persistOffline: true,
                onSource: (src) => {
                    runtime.lastVoiceSource = src;
                    updateVoiceSourceBadge();
                },
                onEnd: () => advanceToNextSegment(true),
                onError: () => advanceToNextSegment(false)
            });
        } else {
            // Fallback seguro sin motor TTS (ej. entornos headless)
            runtime.autoAdvanceTimer = setTimeout(() => advanceToNextSegment(true), Math.max(500, (seg.estimatedSec * 1000) / runtime.speed));
        }
    }

    function handleLessonCompleted() {
        clearTimers();
        runtime.isPlaying = false;
        const lesson = getCurrentLesson();
        if (!lesson) {
            runtime.shouldBePlaying = false;
            stopKeepAlive();
            return;
        }
        const up = runtime.getUserProgress();
        const completionRes = tryCompleteLessonByAudio(up, lesson);
        runtime.saveProgress();
        runtime.onProgressChange();
        saveBgSessionSnapshot();

        if (!completionRes.completed) {
            runtime.shouldBePlaying = false;
            stopKeepAlive();
            const ev = completionRes.evaluation || {};
            const missingCount = Array.isArray(ev.missingSegmentIndices) ? ev.missingSegmentIndices.length : 0;
            runtime.lastVerificationAlert = `Escucha incompleta (${ev.coveragePct || 0}% real). Saltaste ${missingCount} segmento(s): escucha las partes faltantes para marcarla completada.`;
            updateMediaSessionMetadata();
            updateDockUI();
            return;
        }

        runtime.lastVerificationAlert = null;
        const hasNext = runtime.playlist && (runtime.lessonIndex + 1 < runtime.playlist.lessons.length);
        if (runtime.autoAdvance && hasNext) {
            updateDockUI();
            const statusEl = typeof document !== 'undefined' ? document.getElementById('stemos-audio-status-note') : null;
            if (statusEl) statusEl.textContent = 'Escucha verificada al 100%. Avanzando a la siguiente lección...';
            runtime.autoAdvanceTimer = setTimeout(() => {
                player.playAt(runtime.lessonIndex + 1, true);
            }, 1400);
        } else {
            runtime.shouldBePlaying = false;
            stopKeepAlive();
            updateMediaSessionMetadata();
            updateDockUI();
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

        playLessonById: function (lessonId, autoPlay = true) {
            if (!runtime.playlist || !Array.isArray(runtime.playlist.lessons)) return false;
            const foundIdx = runtime.playlist.lessons.findIndex(l => l.lessonId === lessonId);
            if (foundIdx < 0) return false;
            this.playAt(foundIdx, autoPlay);
            return true;
        },

        playAt: function (lessonIndex, autoPlay = true) {
            if (!runtime.playlist || !runtime.playlist.lessons.length) return;
            const safeIdx = Math.max(0, Math.min(runtime.playlist.lessons.length - 1, lessonIndex));
            stopTtsEngine();
            clearTimers();
            runtime.playRunId++;
            runtime.lessonIndex = safeIdx;
            runtime.lastVerificationAlert = null;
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
                runtime.shouldBePlaying = false;
                stopKeepAlive();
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
            runtime.shouldBePlaying = false;
            runtime.manualPause = true;
            runtime.playRunId++;
            clearTimers();
            stopTtsEngine();
            stopKeepAlive();
            persistPosition(true);
            saveBgSessionSnapshot();
            updateMediaSessionMetadata();
            updateDockUI();
        },

        resume: function () {
            const lesson = getCurrentLesson();
            if (!lesson) return;
            if (runtime.positionSec >= lesson.durationSec - 0.5) {
                const up = runtime.getUserProgress();
                const saved = getLessonAudioStatus(up, lesson.lessonId);
                const ev = evaluateLessonListeningCompletion(lesson, saved);
                if (!ev.isVerifiedComplete && ev.missingSegmentIndices.length > 0) {
                    const firstMissing = ev.missingSegmentIndices[0];
                    const targetSeg = lesson.segments[firstMissing];
                    runtime.segmentIndex = firstMissing;
                    runtime.positionSec = targetSeg ? targetSeg.startSec : 0;
                } else {
                    runtime.segmentIndex = 0;
                    runtime.positionSec = 0;
                }
            }
            speakCurrentSegment();
        },

        jumpToFirstMissingSegment: function () {
            const lesson = getCurrentLesson();
            if (!lesson || !lesson.segments || !lesson.segments.length) return false;
            const up = runtime.getUserProgress();
            const saved = getLessonAudioStatus(up, lesson.lessonId);
            const ev = evaluateLessonListeningCompletion(lesson, saved);
            if (!ev.missingSegmentIndices || ev.missingSegmentIndices.length === 0) return false;
            const firstMissing = ev.missingSegmentIndices[0];
            const seg = lesson.segments[firstMissing];
            if (!seg) return false;
            runtime.segmentIndex = firstMissing;
            runtime.positionSec = seg.startSec;
            runtime.lastVerificationAlert = null;
            speakCurrentSegment();
            return true;
        },

        seek: function (deltaSec) {
            const lesson = getCurrentLesson();
            if (!lesson) return;
            const res = seekLessonPosition(lesson.segments, runtime.positionSec, deltaSec);
            runtime.positionSec = res.targetSec;
            runtime.segmentIndex = res.segmentIndex;
            runtime.lastVerificationAlert = null;
            persistPosition(true);
            if (runtime.isPlaying || runtime.shouldBePlaying) {
                stopTtsEngine();
                speakCurrentSegment();
            } else {
                updateMediaSessionMetadata();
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
                updateMediaSessionMetadata();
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
            runtime.shouldBePlaying = false;
            runtime.lastVerificationAlert = null;
            clearBgSessionSnapshot();
            updateDockUI();
        },

        isActive: function () {
            return Boolean(runtime.playlist && (runtime.isPlaying || runtime.shouldBePlaying));
        },

        restoreSessionIfAvailable: async function (resolvePlaylistFn) {
            if (runtime.playlist || typeof localStorage === 'undefined' || typeof resolvePlaylistFn !== 'function') return false;
            try {
                const raw = localStorage.getItem(BG_SESSION_STORAGE_KEY);
                if (!raw) return false;
                const snap = JSON.parse(raw);
                if (!snap || !snap.trackId || !snap.lessonId) return false;
                if (Date.now() - (snap.updatedAt || 0) > 12 * 3600 * 1000) return false;
                const playlist = await resolvePlaylistFn(snap);
                if (!playlist || !Array.isArray(playlist.lessons) || playlist.lessons.length === 0) return false;
                bindDockEvents();
                this.openPlaylist(playlist, snap.lessonId, false);
                return true;
            } catch (_) {
                return false;
            }
        },

        getState: function () {
            return {
                hasPlaylist: Boolean(runtime.playlist),
                lesson: getCurrentLesson(),
                lessonIndex: runtime.lessonIndex,
                segmentIndex: runtime.segmentIndex,
                positionSec: runtime.positionSec,
                isPlaying: runtime.isPlaying,
                shouldBePlaying: runtime.shouldBePlaying,
                isExpanded: runtime.isExpanded,
                speed: runtime.speed,
                autoAdvance: runtime.autoAdvance
            };
        }
    };

    function renderDockTodoHtml(playlist, userProgress) {
        if (!playlist) return '';
        const todo = buildAudioTodoList(playlist, userProgress, runtime.isQuizDoneFn);
        const audioItems = todo.pendingAudio.slice(0, 4).map(item => `
            <li class="stemos-audio-dock-todo-item">
                <button type="button" class="stemos-audio-dock-todo-btn" data-dock-jump-lesson="${esc(item.lessonId)}">
                    <span><i class="fa-solid fa-headphones" aria-hidden="true"></i> ${esc(item.title)}</span>
                    <span class="stemos-audio-todo-meta">${item.coveragePct}%</span>
                </button>
            </li>
        `).join('');
        const quizItems = todo.pendingScreenActivities.slice(0, 4).map(item => `
            <li class="stemos-audio-dock-todo-item stemos-audio-dock-todo-screen">
                <span><i class="fa-solid fa-mobile-screen-button" aria-hidden="true"></i> ${esc(item.title)}</span>
                <span class="stemos-audio-quiz-pending-badge">Quiz pendiente</span>
            </li>
        `).join('');

        return `
            <div class="stemos-audio-dock-todo-head">
                <strong><i class="fa-solid fa-list-check" aria-hidden="true"></i> Pendientes del track</strong>
                <span>${todo.counts.pendingAudioCount} audio · ${todo.counts.pendingScreenCount} en pantalla</span>
            </div>
            ${todo.counts.totalPendingActions === 0
                ? '<div class="stemos-audio-dock-todo-empty">Track completado al 100% (audio + actividades).</div>'
                : `<ul class="stemos-audio-dock-todo-list">${audioItems}${quizItems}</ul>`}
        `;
    }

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

        dock.style.display = 'flex';
        dock.classList.toggle('is-expanded', runtime.isExpanded);

        const up = runtime.getUserProgress();
        const saved = getLessonAudioStatus(up, lesson.lessonId);
        const evalRes = evaluateLessonListeningCompletion(lesson, saved);
        const totalInPlaylist = runtime.playlist ? runtime.playlist.lessons.length : 1;
        const pct = lesson.durationSec > 0 ? Math.min(100, Math.round((runtime.positionSec / lesson.durationSec) * 100)) : 0;
        const currentSeg = lesson.segments[runtime.segmentIndex] || lesson.segments[0] || {};
        const verifiedPct = (saved && saved.status === 'audio_completed') ? 100 : evalRes.coveragePct;
        const quizDone = typeof runtime.isQuizDoneFn === 'function'
            ? Boolean(runtime.isQuizDoneFn(lesson.lessonId, lesson))
            : Boolean(up && up.completedReadings && up.completedReadings[lesson.lessonId]);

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
        setText('stemos-audio-mini-sub', `${formatTime(runtime.positionSec)} / ${formatTime(lesson.durationSec)} · ${verifiedPct}% real · ${runtime.speed}x`);
        setText('stemos-audio-coverage-label', `Escucha verificada: ${verifiedPct}% (${evalRes.completedSegmentIndices.length}/${lesson.segments.length} segmentos)`);

        const quizBadge = document.getElementById('stemos-audio-quiz-badge');
        if (quizBadge) {
            if (quizDone) {
                quizBadge.style.display = 'none';
            } else {
                quizBadge.style.display = 'inline-flex';
                quizBadge.textContent = 'Quiz pendiente';
            }
        }

        const segMapEl = document.getElementById('stemos-audio-segments-map');
        if (segMapEl) {
            const doneSet = new Set(evalRes.completedSegmentIndices);
            segMapEl.innerHTML = lesson.segments.map((s, idx) => {
                const cls = idx === runtime.segmentIndex
                    ? 'is-current'
                    : (doneSet.has(idx) ? 'is-heard' : 'is-pending');
                return `<span class="stemos-audio-seg-dot ${cls}" title="Segmento ${idx + 1}: ${esc(s.kindLabel || '')}"></span>`;
            }).join('');
        }

        const jumpMissingBtn = document.getElementById('btn-audio-jump-missing');
        if (jumpMissingBtn) {
            const showMissing = Boolean(
                (!saved || saved.status !== 'audio_completed') &&
                evalRes.missingSegmentIndices.length > 0 &&
                (runtime.lastVerificationAlert || (saved && saved.verificationStatus === 'incomplete_skipped') || runtime.segmentIndex > evalRes.missingSegmentIndices[0])
            );
            jumpMissingBtn.style.display = showMissing ? 'inline-flex' : 'none';
        }

        const fillEl = document.getElementById('stemos-audio-progress-fill');
        if (fillEl) fillEl.style.width = `${pct}%`;

        const statusNote = document.getElementById('stemos-audio-status-note');
        if (statusNote) {
            if (runtime.lastVerificationAlert) {
                statusNote.textContent = runtime.lastVerificationAlert;
            } else if (saved && saved.status === 'audio_completed') {
                statusNote.textContent = quizDone
                    ? 'Lección completada en audio y evaluación.'
                    : 'Audio completado. Quiz pendiente: recuerda completar las actividades en pantalla.';
            } else if (saved && saved.verificationStatus === 'incomplete_skipped') {
                statusNote.textContent = `Escucha incompleta (${verifiedPct}% real). Falta escuchar ${evalRes.missingSegmentIndices.length} segmento(s) saltado(s).`;
            } else {
                statusNote.textContent = NON_EXEMPTION_NOTICE;
            }
        }

        const dockTodoEl = document.getElementById('stemos-audio-dock-todo');
        if (dockTodoEl && runtime.playlist) {
            dockTodoEl.innerHTML = renderDockTodoHtml(runtime.playlist, up);
            dockTodoEl.querySelectorAll('[data-dock-jump-lesson]').forEach(btn => {
                btn.addEventListener('click', () => {
                    const lid = btn.getAttribute('data-dock-jump-lesson');
                    if (lid) player.playLessonById(lid, true);
                });
            });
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
        updateVoiceSourceBadge();
    }

    const OFFLINE_INDEX_KEY = 'stemos_audio_offline_tracks_v1';
    const activeOfflineDownloads = new Map();

    function readOfflineIndex() {
        if (typeof localStorage === 'undefined') return {};
        try {
            const raw = localStorage.getItem(OFFLINE_INDEX_KEY);
            return raw ? (JSON.parse(raw) || {}) : {};
        } catch (_) {
            return {};
        }
    }

    function writeOfflineIndex(indexObj) {
        if (typeof localStorage === 'undefined') return;
        try { localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(indexObj || {})); } catch (_) {}
    }

    function collectUniqueTrackSegments(playlist) {
        if (!playlist || !Array.isArray(playlist.lessons)) return [];
        const seen = new Set();
        const items = [];
        const tts = (typeof root !== 'undefined') ? root.STEMOS_TTS : null;
        playlist.lessons.forEach((lesson) => {
            (lesson.segments || []).forEach((seg) => {
                if (!seg || !seg.text) return;
                const lang = seg.lang || 'en-US';
                const staticUrl = (tts && typeof tts.getStaticAudioUrl === 'function') ? tts.getStaticAudioUrl(seg.text) : null;
                const key = staticUrl ? `static::${staticUrl}` : `tts::${lang}::${seg.text}`;
                if (seen.has(key)) return;
                seen.add(key);
                items.push({ text: seg.text, lang: lang, staticUrl: staticUrl });
            });
        });
        return items;
    }

    function getTrackOfflineStats(trackId) {
        const index = readOfflineIndex();
        const entry = index[String(trackId || '')];
        if (!entry) {
            return { downloaded: false, partial: false, cachedSegments: 0, totalSegments: 0, bytes: 0, updatedAt: 0 };
        }
        return {
            downloaded: Boolean(entry.cachedSegments > 0 && entry.cachedSegments >= entry.totalSegments),
            partial: Boolean(entry.cachedSegments > 0 && entry.cachedSegments < entry.totalSegments),
            cachedSegments: Number(entry.cachedSegments) || 0,
            totalSegments: Number(entry.totalSegments) || 0,
            bytes: Number(entry.bytes) || 0,
            staticOnly: Boolean(entry.staticOnly),
            updatedAt: Number(entry.updatedAt) || 0
        };
    }

    function isTrackDownloaded(trackId) {
        return getTrackOfflineStats(trackId).downloaded;
    }

    function getTotalOfflineBytes() {
        const index = readOfflineIndex();
        return Object.values(index).reduce((sum, item) => sum + (Number(item && item.bytes) || 0), 0);
    }

    function cancelOfflineDownload(trackId) {
        const job = activeOfflineDownloads.get(String(trackId || ''));
        if (job) job.aborted = true;
    }

    async function downloadTrackOffline(playlist, onProgress) {
        if (!playlist || !playlist.trackId) return { ok: false, reason: 'invalid-playlist' };
        const tid = String(playlist.trackId);
        const items = collectUniqueTrackSegments(playlist);
        if (!items.length) return { ok: false, reason: 'empty-track' };

        const job = { aborted: false };
        activeOfflineDownloads.set(tid, job);

        const tts = (typeof root !== 'undefined') ? root.STEMOS_TTS : null;
        let done = 0;
        let cachedCount = 0;
        let totalBytes = 0;
        let staticOnly = false;
        const cachedKeys = [];
        let cursor = 0;

        const report = () => {
            if (typeof onProgress === 'function') {
                onProgress({
                    trackId: tid,
                    done: done,
                    total: items.length,
                    cachedCount: cachedCount,
                    bytes: totalBytes,
                    pct: Math.round((done / items.length) * 100),
                    staticOnly: staticOnly
                });
            }
        };
        report();

        const worker = async () => {
            while (cursor < items.length && !job.aborted) {
                const idx = cursor++;
                const seg = items[idx];
                let res = { ok: false, bytes: 0 };
                if (tts && typeof tts.fetchAudioForOffline === 'function') {
                    res = await tts.fetchAudioForOffline(seg.text, { lang: seg.lang, speed: 1.0 });
                } else if (seg.staticUrl && typeof fetch === 'function' && typeof window !== 'undefined' && 'caches' in window) {
                    try {
                        const r = await fetch(seg.staticUrl);
                        if (r && r.ok) {
                            const b = await r.blob();
                            const c = await window.caches.open('stemos-audio-offline-v1');
                            await c.put(seg.staticUrl, new Response(b, { status: 200 }));
                            res = { ok: true, source: 'static-mp3', url: seg.staticUrl, bytes: b.size };
                        }
                    } catch (_) {}
                }
                if (res && res.ok) {
                    cachedCount++;
                    totalBytes += Number(res.bytes) || 0;
                    if (res.url) cachedKeys.push(res.url);
                } else if (res && res.source === 'circuit-open') {
                    staticOnly = true;
                }
                done++;
                report();
            }
        };

        await Promise.all([worker(), worker()]);
        activeOfflineDownloads.delete(tid);

        if (job.aborted) {
            return { ok: false, aborted: true, cachedSegments: cachedCount, totalSegments: items.length };
        }

        const index = readOfflineIndex();
        index[tid] = {
            trackId: tid,
            trackTitle: playlist.trackTitle || tid,
            cachedSegments: cachedCount,
            totalSegments: items.length,
            bytes: totalBytes,
            staticOnly: staticOnly,
            urls: Array.from(new Set(cachedKeys)),
            updatedAt: Date.now()
        };
        writeOfflineIndex(index);

        return {
            ok: cachedCount > 0,
            downloaded: cachedCount >= items.length,
            partial: cachedCount > 0 && cachedCount < items.length,
            cachedSegments: cachedCount,
            totalSegments: items.length,
            bytes: totalBytes,
            staticOnly: staticOnly
        };
    }

    async function removeTrackOffline(trackId) {
        const tid = String(trackId || '');
        cancelOfflineDownload(tid);
        const index = readOfflineIndex();
        const entry = index[tid];
        if (entry && Array.isArray(entry.urls) && typeof window !== 'undefined' && 'caches' in window) {
            // Preserve URLs still referenced by other downloaded tracks
            const otherUrls = new Set();
            Object.keys(index).forEach((k) => {
                if (k !== tid && index[k] && Array.isArray(index[k].urls)) {
                    index[k].urls.forEach(u => otherUrls.add(u));
                }
            });
            try {
                const cache = await window.caches.open('stemos-audio-offline-v1');
                await Promise.all(
                    entry.urls
                        .filter(u => !otherUrls.has(u))
                        .map(u => cache.delete(u).catch(() => false))
                );
            } catch (_) {}
        }
        delete index[tid];
        writeOfflineIndex(index);
        return true;
    }

    function formatBytesMB(bytes) {
        const n = Number(bytes) || 0;
        if (n <= 0) return '0 MB';
        if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
        return `${(n / (1024 * 1024)).toFixed(1)} MB`;
    }

    function updateVoiceSourceBadge() {
        if (typeof document === 'undefined') return;
        const badgeEl = document.getElementById('stemos-audio-engine-source');
        if (!badgeEl) return;
        const ttsStatus = (typeof root !== 'undefined' && root.STEMOS_TTS && typeof root.STEMOS_TTS.getEngineStatus === 'function')
            ? root.STEMOS_TTS.getEngineStatus()
            : { lastSource: runtime.lastVoiceSource || 'idle', circuitOpen: false, online: true };
        const src = runtime.lastVoiceSource || ttsStatus.lastSource || 'idle';
        let label = 'Motor de voz listo';
        let modeClass = 'is-ready';
        if (src === 'static-mp3' || src === 'offline-cache') {
            label = 'Audio neural guardado offline';
            modeClass = 'is-offline-ready';
        } else if (src === 'neural-tts') {
            label = 'Voz neural en vivo';
            modeClass = 'is-neural';
        } else if (src === 'device-voice') {
            label = ttsStatus.circuitOpen
                ? 'Voz natural del dispositivo (servidor de audio en reposo)'
                : 'Voz natural del dispositivo';
            modeClass = 'is-device';
        }
        badgeEl.className = `stemos-audio-engine-source ${modeClass}`;
        badgeEl.textContent = label;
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
        on('btn-audio-jump-missing', () => player.jumpToFirstMissingSegment());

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
            if (getCurrentLesson()) {
                persistPosition(true);
                saveBgSessionSnapshot();
            }
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('beforeunload', saveOnLeave);
            window.addEventListener('pagehide', saveOnLeave);
            window.addEventListener('online', () => {
                if (runtime.shouldBePlaying && !runtime.manualPause && !runtime.isPlaying) {
                    speakCurrentSegment();
                }
            });
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'hidden') {
                    // Nunca cortar reproducción al minimizar o salir de la pestaña; solo persistir avance
                    saveOnLeave();
                } else if (document.visibilityState === 'visible') {
                    if (runtime.shouldBePlaying && !runtime.manualPause) {
                        startKeepAlive();
                        const audioEl = (typeof root !== 'undefined' && root.STEMOS_TTS && root.STEMOS_TTS.getAudioElement)
                            ? root.STEMOS_TTS.getAudioElement()
                            : null;
                        if (audioEl && audioEl.paused && !audioEl.ended && audioEl.src) {
                            audioEl.play().catch(() => {});
                        } else if (!runtime.isPlaying) {
                            speakCurrentSegment();
                        }
                    }
                }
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
        if (typeof isQuizDoneFn === 'function') runtime.isQuizDoneFn = isQuizDoneFn;

        const summary = computeTrackAudioSummary(playlist.trackId, playlist, userProgress, isQuizDoneFn);
        const todo = buildAudioTodoList(playlist, userProgress, isQuizDoneFn);
        const ap = ensureAudioProgress(userProgress);
        const offStats = getTrackOfflineStats(playlist.trackId);
        const offBtnText = offStats.downloaded
            ? `Guardado offline (${formatBytesMB(offStats.bytes)})`
            : (offStats.partial
                ? `Offline parcial (${offStats.cachedSegments}/${offStats.totalSegments})`
                : 'Descargar offline');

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
            const evalRes = evaluateLessonListeningCompletion(lesson, rec);
            const pct = audioDone ? 100 : (rec ? (rec.verifiedCoveragePct != null ? rec.verifiedCoveragePct : rec.percent) : 0);

            let badgeHtml = `<span class="stemos-audio-pill pending">Por escuchar</span>`;
            if (quizDone && audioDone) {
                badgeHtml = `<span class="stemos-audio-pill quiz-done"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Completada</span>`;
            } else if (quizDone) {
                badgeHtml = `<span class="stemos-audio-pill quiz-done"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Quiz aprobado</span>`;
            } else if (audioDone) {
                badgeHtml = `<span class="stemos-audio-pill audio-done"><i class="fa-solid fa-headphones" aria-hidden="true"></i> Audio completo</span>`;
            } else if (rec && rec.verificationStatus === 'incomplete_skipped') {
                badgeHtml = `<span class="stemos-audio-pill in-progress"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Escucha incompleta (${pct}% · faltan ${evalRes.missingSegmentIndices.length} partes)</span>`;
            } else if (pct > 0) {
                badgeHtml = `<span class="stemos-audio-pill in-progress"><i class="fa-solid fa-clock" aria-hidden="true"></i> ${pct}% verificado</span>`;
            }

            const quizBadgeHtml = quizDone
                ? ''
                : `<span class="stemos-audio-quiz-pending-badge"><i class="fa-solid fa-clipboard-question" aria-hidden="true"></i> Quiz pendiente</span>`;

            return `
                <li class="stemos-audio-lesson-row">
                    <div class="stemos-audio-lesson-info">
                        <div class="stemos-audio-lesson-title">${idx + 1}. ${esc(lesson.title)}</div>
                        <div class="stemos-audio-lesson-meta">
                            <span>${esc(lesson.subtitle)}</span>
                            <span>&bull;</span>
                            <span>${formatMinutesLabel(lesson.durationSec)}</span>
                            ${badgeHtml}
                            ${quizBadgeHtml}
                        </div>
                    </div>
                    <button type="button" class="stemos-listen-lesson-btn stemos-audio-row-play" data-audio-lesson-id="${esc(lesson.lessonId)}" aria-label="Escuchar lección ${esc(lesson.title)}">
                        <i class="fa-solid fa-play" aria-hidden="true"></i>
                        <span>${pct > 0 && !audioDone ? 'Retomar' : 'Escuchar'}</span>
                    </button>
                </li>
            `;
        }).join('');

        const todoAudioHtml = todo.pendingAudio.length === 0
            ? `<li class="stemos-audio-todo-done"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Todas las lecciones de audio están verificadas al 100%.</li>`
            : todo.pendingAudio.slice(0, 6).map(item => `
                <li class="stemos-audio-todo-item">
                    <div class="stemos-audio-todo-text">
                        <strong>${esc(item.title)}</strong>
                        <span>${item.verificationStatus === 'incomplete_skipped' ? `Incompleta (${item.coveragePct}% · faltan ${item.missingSegmentsCount} partes)` : `${item.coveragePct}% escuchado`}</span>
                    </div>
                    <button type="button" class="stemos-audio-todo-play" data-audio-lesson-id="${esc(item.lessonId)}">
                        <i class="fa-solid fa-play" aria-hidden="true"></i> ${item.coveragePct > 0 ? 'Retomar' : 'Escuchar'}
                    </button>
                </li>
            `).join('');

        const todoScreenHtml = todo.pendingScreenActivities.length === 0
            ? `<li class="stemos-audio-todo-done"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Todas las actividades en pantalla están completadas.</li>`
            : todo.pendingScreenActivities.slice(0, 6).map(item => `
                <li class="stemos-audio-todo-item">
                    <div class="stemos-audio-todo-text">
                        <strong>${esc(item.title)}</strong>
                        <span>${esc(item.activities.join(' · '))}</span>
                    </div>
                    <span class="stemos-audio-quiz-pending-badge">Quiz pendiente</span>
                </li>
            `).join('');

        containerEl.innerHTML = `
            <div class="stemos-audio-card">
                <div class="stemos-audio-card-head">
                    <div>
                        <span class="stemos-audio-eyebrow"><i class="fa-solid fa-headphones" aria-hidden="true"></i> Modo Audio &middot; Aprende mientras manejas</span>
                        <h3 class="stemos-audio-heading">Escuchar track: ${esc(playlist.trackTitle)}</h3>
                        <p class="stemos-audio-sub">Sigue escuchando incluso al cambiar de sección. Se verifica escucha completa por segmentos (sin saltos grandes).</p>
                    </div>
                    <div class="stemos-audio-cta-group">
                        <span class="stemos-audio-duration-badge"><i class="fa-solid fa-clock" aria-hidden="true"></i> ${esc(summary.totalMinutesLabel)}</span>
                        ${targetStart ? `
                            <button type="button" class="stemos-audio-primary-btn" id="btn-play-track-audio-${esc(playlist.trackId)}">
                                <i class="fa-solid fa-play" aria-hidden="true"></i>
                                <span>${resumeLesson ? 'Retomar audio del track' : 'Escuchar track completo'}</span>
                            </button>
                        ` : ''}
                        <button type="button" class="stemos-audio-offline-btn ${offStats.downloaded ? 'is-saved' : ''}" id="btn-offline-track-audio-${esc(playlist.trackId)}">
                            <i class="fa-solid ${offStats.downloaded ? 'fa-circle-check' : 'fa-cloud-arrow-down'}" aria-hidden="true"></i>
                            <span>${esc(offBtnText)}</span>
                        </button>
                        ${(offStats.downloaded || offStats.partial) ? `
                            <button type="button" class="stemos-audio-offline-del-btn" id="btn-offline-del-${esc(playlist.trackId)}" aria-label="Eliminar descarga offline del track">
                                <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                                <span>Eliminar</span>
                            </button>
                        ` : ''}
                    </div>
                </div>
                <div class="stemos-audio-offline-progress" id="stemos-audio-offline-prog-${esc(playlist.trackId)}" style="display:none;" role="status" aria-live="polite">
                    <div class="stemos-audio-offline-prog-meta">
                        <span id="stemos-audio-offline-prog-label-${esc(playlist.trackId)}">Preparando descarga offline...</span>
                        <span id="stemos-audio-offline-prog-pct-${esc(playlist.trackId)}">0%</span>
                    </div>
                    <div class="stemos-audio-track-bar" aria-hidden="true">
                        <div class="stemos-audio-track-bar-fill" id="stemos-audio-offline-prog-fill-${esc(playlist.trackId)}" style="width:0%;"></div>
                    </div>
                </div>
                <div class="stemos-audio-nonexempt-bar" role="note">
                    <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
                    <span>${NON_EXEMPTION_NOTICE}</span>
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
                <div class="stemos-audio-todo-box" id="stemos-audio-todo-box-${esc(playlist.trackId)}">
                    <div class="stemos-audio-todo-header">
                        <strong><i class="fa-solid fa-list-check" aria-hidden="true"></i> Lista de pendientes del track</strong>
                        <span class="stemos-audio-todo-counts">${todo.counts.pendingAudioCount} por escuchar &middot; ${todo.counts.pendingScreenCount} actividades en pantalla</span>
                    </div>
                    <div class="stemos-audio-todo-cols">
                        <div class="stemos-audio-todo-col">
                            <div class="stemos-audio-todo-col-title">Por escuchar (${todo.counts.pendingAudioCount})</div>
                            <ul class="stemos-audio-todo-list">${todoAudioHtml}</ul>
                        </div>
                        <div class="stemos-audio-todo-col">
                            <div class="stemos-audio-todo-col-title">Actividades pendientes en pantalla (${todo.counts.pendingScreenCount})</div>
                            <ul class="stemos-audio-todo-list">${todoScreenHtml}</ul>
                        </div>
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

        const cssTid = (typeof CSS !== 'undefined' && CSS.escape) ? CSS.escape(playlist.trackId) : playlist.trackId;
        const offBtn = containerEl.querySelector(`#btn-offline-track-audio-${cssTid}`);
        const offDelBtn = containerEl.querySelector(`#btn-offline-del-${cssTid}`);
        const offProgBox = containerEl.querySelector(`#stemos-audio-offline-prog-${cssTid}`);
        const offProgLabel = containerEl.querySelector(`#stemos-audio-offline-prog-label-${cssTid}`);
        const offProgPct = containerEl.querySelector(`#stemos-audio-offline-prog-pct-${cssTid}`);
        const offProgFill = containerEl.querySelector(`#stemos-audio-offline-prog-fill-${cssTid}`);

        if (offBtn) {
            offBtn.addEventListener('click', async () => {
                if (activeOfflineDownloads.has(String(playlist.trackId))) {
                    cancelOfflineDownload(playlist.trackId);
                    return;
                }
                offBtn.disabled = true;
                if (offProgBox) offProgBox.style.display = 'block';
                const res = await downloadTrackOffline(playlist, (p) => {
                    if (offProgLabel) offProgLabel.textContent = `Descargando segmentos (${p.done}/${p.total})...`;
                    if (offProgPct) offProgPct.textContent = `${p.pct}%`;
                    if (offProgFill) offProgFill.style.width = `${p.pct}%`;
                });
                if (offProgLabel) {
                    if (res.downloaded) {
                        offProgLabel.textContent = `Listo para manejar sin internet (${formatBytesMB(res.bytes)}).`;
                    } else if (res.partial) {
                        offProgLabel.textContent = `Audios base guardados (${res.cachedSegments}/${res.totalSegments}). Resto usa voz natural del dispositivo si la Mini PC está apagada.`;
                    } else {
                        offProgLabel.textContent = 'Servidor de voz en reposo: el track reproducirá usando la voz natural de tu dispositivo sin consumir datos.';
                    }
                }
                offBtn.disabled = false;
                setTimeout(() => renderTrackAudioPanel(containerEl, opts), 1400);
            });
        }

        if (offDelBtn) {
            offDelBtn.addEventListener('click', async () => {
                await removeTrackOffline(playlist.trackId);
                renderTrackAudioPanel(containerEl, opts);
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
        version: '2.1.0',
        ALLOWED_SPEEDS,
        SAFETY_NOTICE,
        NON_EXEMPTION_NOTICE,
        MIN_VERIFIED_COVERAGE_RATIO,
        MAX_ALLOWED_SKIP_GAP_SEC,
        SEGMENT_HEARD_THRESHOLD_RATIO,
        OFFLINE_AUDIO_CACHE_NAME: 'stemos-audio-offline-v1',
        stripMarkdownForSpeech,
        estimateSpeechSeconds,
        formatTime,
        formatMinutesLabel,
        buildEspReadingAudioPlan,
        buildMcerUnitAudioPlan,
        buildEspTrackPlaylist,
        buildMcerLevelPlaylist,
        ensureAudioProgress,
        recordSegmentListening,
        evaluateLessonListeningCompletion,
        tryCompleteLessonByAudio,
        recordAudioPosition,
        markLessonAudioCompleted,
        getLessonAudioStatus,
        computeTrackAudioSummary,
        buildAudioTodoList,
        seekLessonPosition,
        mergeAudioProgressMonotonic,
        configure,
        player,
        bindDockEvents,
        renderTrackAudioPanel,
        downloadTrackOffline,
        removeTrackOffline,
        cancelOfflineDownload,
        isTrackDownloaded,
        getTrackOfflineStats,
        getTotalOfflineBytes
    };
}));
