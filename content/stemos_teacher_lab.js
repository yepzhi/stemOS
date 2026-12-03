/**
 * stemOS Teacher LAB — Generador de Clases, Prácticas y Evaluaciones desde PDF (Fase 2)
 * ════════════════════════════════════════════════════════════════════════════════════════
 * Permite a cualquier docente:
 *  1. Subir su propio PDF (material privado del maestro, sin mezclarse con catálogos).
 *  2. Ingresar instrucciones y configurar selectores: Tema, Duración (min), Nivel,
 *     Idioma, Formato/Énfasis y número de preguntas de evaluación (5 o 10).
 *  3. Generar clase completa minuto a minuto, cuestionario de práctica y cuestionario
 *     de evaluación de 5 o 10 preguntas con respuesta correcta marcada solo para maestro.
 *  4. Usar la salida virtual en plataforma (Vista Maestro / Vista Alumno) o imprimir en PDF.
 *  5. Rechazar PDFs ilegibles o vacíos sin inventar contenido.
 * ════════════════════════════════════════════════════════════════════════════════════════
 */
(function (root, factory) {
    const api = factory(root);
    if (typeof define === 'function' && define.amd) {
        define([], () => api);
    } else if (typeof module === 'object' && module.exports) {
        module.exports = api;
    }
    if (typeof root !== 'undefined') {
        root.STEMOS_TEACHER_LAB = api;
    }
    if (typeof window !== 'undefined') {
        window.STEMOS_TEACHER_LAB = api;
    }
}(typeof self !== 'undefined' ? self : this, function (root) {
    'use strict';

    const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB por defecto (pendiente confirmación del dueño)
    const MIN_READABLE_CHARS = 60;
    const MIN_READABLE_WORDS = 15;

    const SELECTOR_OPTIONS = {
        durations: [30, 45, 50, 60, 90, 120],
        levels: [
            { value: 'basico', label: 'Básico / Introductorio' },
            { value: 'intermedio', label: 'Intermedio' },
            { value: 'avanzado', label: 'Avanzado' },
            { value: 'secundaria', label: 'Secundaria / Preparatoria' },
            { value: 'universitario', label: 'Universitario / Profesional' }
        ],
        languages: [
            { value: 'es', label: 'Español' },
            { value: 'en', label: 'Inglés' },
            { value: 'bilingue', label: 'Bilingüe (Español + Inglés)' }
        ],
        formats: [
            { value: 'equilibrado', label: 'Equilibrado (Teoría + Práctica + Cierre)' },
            { value: 'teoria', label: 'Énfasis en Teoría y Conceptos' },
            { value: 'practica', label: 'Énfasis en Práctica y Ejercicios' },
            { value: 'discusion', label: 'Énfasis en Discusión y Análisis' },
            { value: 'repaso', label: 'Repaso Intensivo' },
            { value: 'proyecto', label: 'Aprendizaje Basado en Proyecto / Caso' }
        ],
        evalCounts: [5, 10]
    };

    const STOPWORDS = new Set([
        'para', 'como', 'este', 'esta', 'estos', 'estas', 'sobre', 'entre', 'donde', 'cuando',
        'porque', 'desde', 'hasta', 'cada', 'todo', 'toda', 'todos', 'todas', 'pero', 'sino',
        'también', 'tambien', 'puede', 'pueden', 'será', 'sera', 'debe', 'deben', 'tiene',
        'tienen', 'hacia', 'mediante', 'según', 'segun', 'durante', 'dentro', 'fuera',
        'that', 'this', 'with', 'from', 'they', 'them', 'their', 'have', 'has', 'been',
        'were', 'will', 'would', 'could', 'should', 'which', 'where', 'when', 'what',
        'about', 'into', 'through', 'between', 'under', 'over', 'more', 'most', 'some',
        'such', 'only', 'also', 'than', 'then', 'there', 'these', 'those', 'being'
    ]);

    function esc(val) {
        return String(val == null ? '' : val)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function normalizeSpaces(str) {
        return String(str || '')
            .replace(/\r\n?/g, '\n')
            .replace(/[ \t]+/g, ' ')
            .replace(/\n{3,}/g, '\n\n')
            .trim();
    }

    function countWords(text) {
        const clean = String(text || '').trim();
        if (!clean) return 0;
        return clean.split(/\s+/).filter(w => /[a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9]/.test(w)).length;
    }

    function checkReadablePdfText(text) {
        const clean = normalizeSpaces(text);
        const chars = clean.replace(/\s+/g, '').length;
        const words = countWords(clean);
        return {
            ok: chars >= MIN_READABLE_CHARS && words >= MIN_READABLE_WORDS,
            chars,
            words,
            cleanText: clean
        };
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // EXTRACTOR DE TEXTO PDF (PDF.js sin Worker + Fallback Nativo JS / Zlib)
    // ═══════════════════════════════════════════════════════════════════════════
    function decodePdfLiteralString(raw) {
        let out = '';
        for (let i = 0; i < raw.length; i++) {
            const ch = raw[i];
            if (ch === '\\' && i + 1 < raw.length) {
                const next = raw[i + 1];
                if (next === 'n') { out += '\n'; i++; }
                else if (next === 'r') { out += '\r'; i++; }
                else if (next === 't') { out += '\t'; i++; }
                else if (next === 'b') { out += '\b'; i++; }
                else if (next === 'f') { out += '\f'; i++; }
                else if (next === '(' || next === ')' || next === '\\') { out += next; i++; }
                else if (/[0-7]/.test(next)) {
                    const oct = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/)[0];
                    out += String.fromCharCode(parseInt(oct, 8));
                    i += oct.length;
                } else {
                    out += next;
                    i++;
                }
            } else {
                out += ch;
            }
        }
        return out;
    }

    function decodePdfHexString(hex) {
        const clean = hex.replace(/[^0-9a-fA-F]/g, '');
        if (!clean) return '';
        const padded = clean.length % 2 === 1 ? clean + '0' : clean;
        // UTF-16BE BOM FEFF
        if (/^feff/i.test(padded) && padded.length >= 8) {
            let out = '';
            for (let i = 4; i + 3 < padded.length; i += 4) {
                out += String.fromCharCode(parseInt(padded.slice(i, i + 4), 16));
            }
            return out;
        }
        let out = '';
        for (let i = 0; i + 1 < padded.length; i += 2) {
            const code = parseInt(padded.slice(i, i + 2), 16);
            if (code >= 32 || code === 10 || code === 13 || code === 9) {
                out += String.fromCharCode(code);
            }
        }
        return out;
    }

    function extractTextFromPdfOperators(contentStr) {
        const parts = [];
        const btRegex = /BT([\s\S]*?)ET/g;
        let btMatch;
        while ((btMatch = btRegex.exec(contentStr)) !== null) {
            const block = btMatch[1];
            const opRegex = /\(((?:\\.|[^\\()])*)\)\s*(?:Tj|'|")|<([0-9a-fA-F\s]+)>\s*Tj|\[((?:[^\[\]]|\([^)]*\)|<[0-9a-fA-F\s]*>)*)\]\s*TJ/g;
            let opMatch;
            const lineParts = [];
            while ((opMatch = opRegex.exec(block)) !== null) {
                if (opMatch[1] !== undefined) {
                    lineParts.push(decodePdfLiteralString(opMatch[1]));
                } else if (opMatch[2] !== undefined) {
                    lineParts.push(decodePdfHexString(opMatch[2]));
                } else if (opMatch[3] !== undefined) {
                    const arrStr = opMatch[3];
                    const itemRegex = /\(((?:\\.|[^\\()])*)\)|<([0-9a-fA-F\s]+)>|(-?\d+(?:\.\d+)?)/g;
                    let itemMatch;
                    let sub = '';
                    while ((itemMatch = itemRegex.exec(arrStr)) !== null) {
                        if (itemMatch[1] !== undefined) sub += decodePdfLiteralString(itemMatch[1]);
                        else if (itemMatch[2] !== undefined) sub += decodePdfHexString(itemMatch[2]);
                        else if (itemMatch[3] !== undefined && parseFloat(itemMatch[3]) < -120) sub += ' ';
                    }
                    if (sub) lineParts.push(sub);
                }
            }
            if (lineParts.length) {
                parts.push(lineParts.join(' '));
            }
        }
        return parts.join('\n');
    }

    async function inflateDeflateBytes(uint8) {
        // Node.js environment
        if (typeof process !== 'undefined' && process.versions && process.versions.node && typeof require === 'function') {
            try {
                const zlib = require('zlib');
                try {
                    return new Uint8Array(zlib.inflateSync(Buffer.from(uint8)));
                } catch (_) {
                    return new Uint8Array(zlib.inflateRawSync(Buffer.from(uint8)));
                }
            } catch (_) {
                return null;
            }
        }
        // Browser DecompressionStream
        if (typeof DecompressionStream !== 'undefined' && typeof Response !== 'undefined') {
            for (const fmt of ['deflate', 'deflate-raw']) {
                try {
                    const ds = new DecompressionStream(fmt);
                    const stream = new Blob([uint8]).stream().pipeThrough(ds);
                    const ab = await new Response(stream).arrayBuffer();
                    return new Uint8Array(ab);
                } catch (_) {}
            }
        }
        return null;
    }

    function bytesToLatin1(uint8) {
        let out = '';
        const chunk = 8192;
        for (let i = 0; i < uint8.length; i += chunk) {
            out += String.fromCharCode.apply(null, uint8.subarray(i, Math.min(uint8.length, i + chunk)));
        }
        return out;
    }

    function latin1ToBytes(str) {
        const out = new Uint8Array(str.length);
        for (let i = 0; i < str.length; i++) {
            out[i] = str.charCodeAt(i) & 0xff;
        }
        return out;
    }

    function decodeUtf8OrLatin1(uint8) {
        if (typeof TextDecoder !== 'undefined') {
            try {
                return new TextDecoder('utf-8', { fatal: false }).decode(uint8);
            } catch (_) {}
        }
        return bytesToLatin1(uint8);
    }

    async function extractTextNativeFallback(uint8) {
        const rawLatin1 = bytesToLatin1(uint8);
        const pageMatches = rawLatin1.match(/\/Type\s*\/Page\b(?!s)/g);
        const pageCount = pageMatches ? pageMatches.length : 1;

        const chunks = [];
        const streamRegex = /<<([\s\S]*?)>>\s*stream\r?\n([\s\S]*?)\r?\n?endstream/g;
        let m;
        while ((m = streamRegex.exec(rawLatin1)) !== null) {
            const dict = m[1];
            const bodyStr = m[2];
            const isFlate = /\/FlateDecode\b/.test(dict);
            let contentStr = bodyStr;
            if (isFlate) {
                const inflated = await inflateDeflateBytes(latin1ToBytes(bodyStr));
                if (!inflated) continue;
                contentStr = decodeUtf8OrLatin1(inflated);
            }
            if (contentStr.includes('BT') && contentStr.includes('ET')) {
                const extracted = extractTextFromPdfOperators(contentStr);
                if (extracted.trim()) chunks.push(extracted.trim());
            }
        }

        // También capturar operadores BT/ET sin diccionario stream explícito
        if (chunks.length === 0 && rawLatin1.includes('BT') && rawLatin1.includes('ET')) {
            const direct = extractTextFromPdfOperators(rawLatin1);
            if (direct.trim()) chunks.push(direct.trim());
        }

        const text = normalizeSpaces(chunks.join('\n\n'));
        return { text, pageCount, method: 'native-pdf-parser' };
    }

    let pdfJsPromise = null;
    function loadPdfJsInBrowser() {
        if (typeof window === 'undefined' || typeof document === 'undefined') return Promise.resolve(null);
        if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
        if (pdfJsPromise) return pdfJsPromise;

        pdfJsPromise = new Promise((resolve) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
            script.async = true;
            script.onload = () => resolve(window.pdfjsLib || null);
            script.onerror = () => resolve(null);
            document.head.appendChild(script);
        });
        return pdfJsPromise;
    }

    /**
     * Extrae texto legible desde un ArrayBuffer o Uint8Array de PDF.
     */
    async function extractTextFromPdfBuffer(inputBuffer, options = {}) {
        const maxBytes = options.maxBytes || MAX_PDF_BYTES;
        if (!inputBuffer) {
            return { ok: false, errorCode: 'EMPTY_FILE', message: 'No se recibió ningún archivo PDF.' };
        }
        const uint8 = inputBuffer instanceof Uint8Array ? inputBuffer : new Uint8Array(inputBuffer);
        if (uint8.byteLength === 0) {
            return { ok: false, errorCode: 'EMPTY_FILE', message: 'El archivo PDF está vacío.' };
        }
        if (uint8.byteLength > maxBytes) {
            return {
                ok: false,
                errorCode: 'FILE_TOO_LARGE',
                message: `El PDF supera el tamaño máximo permitido (${Math.round(maxBytes / (1024 * 1024))} MB).`
            };
        }

        const header = bytesToLatin1(uint8.subarray(0, 16));
        if (!header.includes('%PDF-')) {
            return {
                ok: false,
                errorCode: 'INVALID_PDF',
                message: 'El archivo seleccionado no tiene formato PDF válido.'
            };
        }

        let extractedText = '';
        let pageCount = 1;
        let method = 'native-pdf-parser';

        // En navegador: intentar PDF.js con disableWorker: true (compatible con CSP default-src 'self')
        if (options.usePdfJs !== false && typeof window !== 'undefined') {
            try {
                const pdfjs = await loadPdfJsInBrowser();
                if (pdfjs && typeof pdfjs.getDocument === 'function') {
                    const loadingTask = pdfjs.getDocument({ data: uint8, disableWorker: true });
                    const pdfDoc = await loadingTask.promise;
                    pageCount = pdfDoc.numPages || 1;
                    const pageTexts = [];
                    const maxPages = Math.min(pageCount, 40);
                    for (let p = 1; p <= maxPages; p++) {
                        const page = await pdfDoc.getPage(p);
                        const tc = await page.getTextContent();
                        const line = (tc.items || []).map(it => it.str || '').join(' ');
                        if (line.trim()) pageTexts.push(line.trim());
                    }
                    extractedText = normalizeSpaces(pageTexts.join('\n\n'));
                    method = 'pdfjs-no-worker';
                }
            } catch (_) {
                // Caer al parser nativo
            }
        }

        if (!checkReadablePdfText(extractedText).ok) {
            const nativeRes = await extractTextNativeFallback(uint8);
            if (nativeRes.text && nativeRes.text.length > extractedText.length) {
                extractedText = nativeRes.text;
                pageCount = nativeRes.pageCount || pageCount;
                method = nativeRes.method;
            }
        }

        const check = checkReadablePdfText(extractedText);
        if (!check.ok) {
            return {
                ok: false,
                errorCode: 'INSUFFICIENT_PDF_TEXT',
                pageCount,
                chars: check.chars,
                words: check.words,
                message: 'No se pudo extraer suficiente texto legible del PDF (puede estar escaneado como imagen o protegido). Sube un PDF con texto seleccionable para generar la clase sin inventar contenido.'
            };
        }

        return {
            ok: true,
            text: check.cleanText,
            pageCount,
            chars: check.chars,
            words: check.words,
            method,
            topics: detectTopicsFromText(check.cleanText)
        };
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // DETECCIÓN DE TEMAS Y GENERADOR BASADO EXCLUSIVAMENTE EN EL PDF
    // ═══════════════════════════════════════════════════════════════════════════
    function detectTopicsFromText(text) {
        const clean = normalizeSpaces(text);
        if (!clean) return [];
        const lines = clean.split('\n').map(l => l.trim()).filter(Boolean);
        const candidates = [];

        lines.forEach(line => {
            if (line.length >= 6 && line.length <= 90) {
                const isNumberedHeading = /^(\d+(?:\.\d+)*[.)]?\s+|[IVX]+\.\s+|[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9\s:,\-]{4,})$/.test(line);
                const endsSentence = /[.!?]$/.test(line);
                if (isNumberedHeading || (!endsSentence && countWords(line) <= 10)) {
                    const cleanedHeading = line.replace(/^(\d+(?:\.\d+)*[.)]?\s+)/, '').trim();
                    if (cleanedHeading.length >= 4 && !candidates.includes(cleanedHeading)) {
                        candidates.push(cleanedHeading);
                    }
                }
            }
        });

        // Completar con frases clave si hay pocos encabezados
        if (candidates.length < 3) {
            const sentences = splitSentences(clean);
            sentences.slice(0, 6).forEach(s => {
                const short = s.split(/[,;:]/)[0].trim();
                if (short.length >= 10 && short.length <= 75 && !candidates.includes(short)) {
                    candidates.push(short);
                }
            });
        }

        return candidates.slice(0, 8);
    }

    function splitSentences(text) {
        const clean = normalizeSpaces(text).replace(/\n+/g, ' ');
        const raw = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
        return raw
            .map(s => s.trim())
            .filter(s => s.length >= 25 && countWords(s) >= 5);
    }

    function extractKeywordCandidates(sentence, allSentences) {
        const tokens = sentence
            .replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s-]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length >= 4 && !STOPWORDS.has(w.toLowerCase()));
        // Priorizar términos técnicos, números/unidades o sustantivos largos
        const ranked = tokens.sort((a, b) => b.length - a.length);
        const target = ranked[0] || tokens[0];
        if (!target) return null;

        // Recolectar distractores reales desde otras oraciones del mismo PDF
        const pool = [];
        allSentences.forEach(s => {
            if (s === sentence) return;
            const words = s.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑüÜ0-9\s-]/g, ' ').split(/\s+/);
            words.forEach(w => {
                if (w.length >= 4 && !STOPWORDS.has(w.toLowerCase()) && w.toLowerCase() !== target.toLowerCase()) {
                    if (!pool.some(p => p.toLowerCase() === w.toLowerCase())) {
                        pool.push(w);
                    }
                }
            });
        });
        return { target, distractors: pool };
    }

    function buildTimelineForDuration(durationMinutes, focusFormat, topic, isEn) {
        const total = Math.max(15, Math.min(180, parseInt(durationMinutes, 10) || 50));
        const weightsByFormat = {
            teoria: [0.12, 0.45, 0.23, 0.12, 0.08],
            practica: [0.10, 0.22, 0.43, 0.15, 0.10],
            discusion: [0.12, 0.23, 0.35, 0.20, 0.10],
            repaso: [0.10, 0.25, 0.30, 0.25, 0.10],
            proyecto: [0.10, 0.20, 0.45, 0.15, 0.10],
            equilibrado: [0.12, 0.30, 0.30, 0.18, 0.10]
        };
        const w = weightsByFormat[focusFormat] || weightsByFormat.equilibrado;
        const mins = w.map(x => Math.max(2, Math.round(total * x)));
        const diff = total - mins.reduce((a, b) => a + b, 0);
        mins[1] = Math.max(2, mins[1] + diff);

        const labels = isEn
            ? [
                { phase: 'Opening & Prior Knowledge', details: `Introduce "${topic}", activate prior knowledge, and share class objectives.` },
                { phase: 'Guided Explanation from PDF', details: `Present core concepts, definitions, and examples extracted from the uploaded material.` },
                { phase: 'Core Class Activity', details: `Run ${focusFormat} workshop/exercises directly anchored to the PDF cases.` },
                { phase: 'Practice Quiz & Check', details: `Apply the practice questions to verify comprehension and clarify misconceptions.` },
                { phase: 'Closing & Evaluation Prep', details: `Summarize takeaways and transition to the formative/summative evaluation.` }
            ]
            : [
                { phase: 'Apertura y encuadre', details: `Presentar el tema "${topic}", los objetivos de la sesión y activar conocimientos previos.` },
                { phase: 'Desarrollo conceptual (material PDF)', details: `Explicación estructurada de los puntos clave y ejemplos extraídos del PDF del docente.` },
                { phase: 'Actividad central en clase', details: `Dinámica de enfoque "${focusFormat}" aplicando los conceptos revisados del documento.` },
                { phase: 'Práctica guiada y verificación', details: `Resolución del cuestionario de práctica y retroalimentación grupal.` },
                { phase: 'Cierre y evaluación', details: `Síntesis final y aplicación o asignación del cuestionario de evaluación.` }
            ];

        let cursor = 0;
        return mins.map((m, idx) => {
            const start = cursor;
            const end = cursor + m;
            cursor = end;
            return {
                range: `${String(start).padStart(2, '0')}–${String(end).padStart(2, '0')} min`,
                minutes: m,
                phase: labels[idx].phase,
                details: labels[idx].details
            };
        });
    }

    /**
     * Construye preguntas de opción múltiple verificables a partir de oraciones reales del PDF.
     */
    function buildGroundedMcqs(sentences, count, topic, isEn) {
        const questions = [];
        const usable = sentences.slice();
        if (usable.length === 0) return questions;

        for (let i = 0; i < count; i++) {
            const src = usable[i % usable.length];
            const kw = extractKeywordCandidates(src, usable);
            const fallbackPool = isEn
                ? ['Not specified in the source text', 'Opposite parameter value', 'Unrelated external process']
                : ['Concepto no descrito en el material', 'Valor o condición opuesta al texto', 'Proceso ajeno al documento base'];

            if (kw && kw.target) {
                const escapedTarget = kw.target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const blanked = src.replace(new RegExp(`\\b${escapedTarget}\\b`), '________');
                const distractors = [];
                for (let j = 0; j < kw.distractors.length && distractors.length < 3; j++) {
                    const cand = kw.distractors[(j + i * 2) % kw.distractors.length];
                    if (cand && !distractors.includes(cand) && cand.toLowerCase() !== kw.target.toLowerCase()) {
                        distractors.push(cand);
                    }
                }
                while (distractors.length < 3) {
                    distractors.push(fallbackPool[distractors.length]);
                }

                const correctIdx = i % 4;
                const options = [];
                let dPtr = 0;
                for (let o = 0; o < 4; o++) {
                    options.push(o === correctIdx ? kw.target : distractors[dPtr++]);
                }

                questions.push({
                    id: `eval-q${i + 1}`,
                    prompt: isEn
                        ? `Based on the class material (${topic}), complete the statement accurately: "${blanked}"`
                        : `De acuerdo con el material visto en clase (${topic}), completa correctamente el enunciado: "${blanked}"`,
                    options: options,
                    correctIndex: correctIdx,
                    topicCovered: topic,
                    rationale: isEn
                        ? `Verified directly in source PDF: "${src}"`
                        : `Justificación directa del PDF fuente: "${src}"`
                });
            } else {
                const correctIdx = i % 4;
                const options = [];
                let fPtr = 0;
                for (let o = 0; o < 4; o++) {
                    options.push(o === correctIdx ? src : fallbackPool[fPtr++]);
                }
                questions.push({
                    id: `eval-q${i + 1}`,
                    prompt: isEn
                        ? `Which statement matches the content covered in "${topic}"?`
                        : `¿Qué afirmación corresponde con el contenido visto en "${topic}"?`,
                    options: options,
                    correctIndex: correctIdx,
                    topicCovered: topic,
                    rationale: src
                });
            }
        }
        return questions;
    }

    /**
     * Generador determinista 100% anclado al PDF del maestro y sus instrucciones.
     * Válido para cualquier tema/asignatura (Física, Historia, Biología, Matemáticas, Inglés, etc.).
     */
    function buildDeterministicGroundedPackage(params) {
        const cleanPdf = normalizeSpaces(params.pdfText || '');
        const check = checkReadablePdfText(cleanPdf);
        if (!check.ok) {
            return {
                ok: false,
                errorCode: 'INSUFFICIENT_PDF_TEXT',
                message: 'El PDF no contiene suficiente texto legible para construir una clase sin inventar información.'
            };
        }

        const language = params.language || 'es';
        const isEn = language === 'en';
        const durationMinutes = Math.max(15, Math.min(180, parseInt(params.durationMinutes, 10) || 50));
        const level = params.level || 'intermedio';
        const focusFormat = params.focusFormat || 'equilibrado';
        const evalQuestionCount = Number(params.evalQuestionCount) === 10 ? 10 : 5;
        const detectedTopics = detectTopicsFromText(cleanPdf);
        const topic = (params.topic && String(params.topic).trim()) || detectedTopics[0] || (isEn ? 'Uploaded PDF Topic' : 'Tema del material PDF');
        const instructions = normalizeSpaces(params.instructions || '');
        const sentences = splitSentences(cleanPdf);
        const usableSentences = sentences.length > 0 ? sentences : [cleanPdf.slice(0, 240)];

        const timeline = buildTimelineForDuration(durationMinutes, focusFormat, topic, isEn);

        const sections = [];
        const sectionSize = Math.max(2, Math.ceil(usableSentences.length / 3));
        for (let i = 0; i < 3; i++) {
            const slice = usableSentences.slice(i * sectionSize, (i + 1) * sectionSize);
            if (slice.length > 0) {
                sections.push({
                    heading: isEn ? `Core Block ${i + 1}: ${detectedTopics[i] || topic}` : `Bloque ${i + 1}: ${detectedTopics[i] || topic}`,
                    summary: slice.join(' ')
                });
            }
        }

        const examples = usableSentences
            .filter(s => /\d|ejemplo|example|caso|case|por ejemplo|for example|como|such as/i.test(s))
            .slice(0, 3);
        if (examples.length === 0) {
            examples.push(...usableSentences.slice(0, Math.min(2, usableSentences.length)));
        }

        const activityGuidance = {
            teoria: isEn ? 'Concept map comparing key definitions from the PDF.' : 'Mapa conceptual comparando definiciones y principios clave del PDF.',
            practica: isEn ? 'Guided problem-solving sheet using real cases from the material.' : 'Resolución guiada de ejercicios o casos prácticos basados en el material.',
            discusion: isEn ? 'Structured debate in pairs analyzing implications of the reading.' : 'Debate estructurado en parejas sobre los hallazgos del documento.',
            repaso: isEn ? 'Rapid synthesis round-robin covering every core concept.' : 'Ronda rápida de síntesis y preguntas relámpago sobre los temas clave.',
            proyecto: isEn ? 'Mini-project brief applying the PDF concepts to a concrete scenario.' : 'Diseño de mini-proyecto aplicado a partir de los conceptos del PDF.',
            equilibrado: isEn ? 'Collaborative application activity followed by whole-group debrief.' : 'Actividad colaborativa de aplicación y puesta en común grupal.'
        };

        const practiceCount = Math.min(5, Math.max(3, usableSentences.length));
        const practiceQuiz = buildGroundedMcqs(usableSentences, practiceCount, topic, isEn).map((q, idx) => ({
            id: `prac-q${idx + 1}`,
            type: 'mcq',
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            explanation: q.rationale
        }));

        const evaluationQuiz = buildGroundedMcqs(usableSentences, evalQuestionCount, topic, isEn);

        const pkg = {
            ok: true,
            id: `tlab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            createdAt: new Date().toISOString(),
            sourceFileName: params.fileName || 'documento.pdf',
            teacherName: params.teacherName || 'Docente stemOS',
            engine: 'Motor Local Basado en PDF (Sin datos inventados)',
            params: {
                topic,
                durationMinutes,
                level,
                language,
                focusFormat,
                evalQuestionCount,
                instructions
            },
            lessonPlan: {
                title: isEn ? `Class Plan: ${topic}` : `Clase: ${topic}`,
                topic,
                durationMinutes,
                level,
                language,
                focusFormat,
                teacherInstructionsApplied: instructions || (isEn ? 'Standard coverage of uploaded PDF.' : 'Cobertura integral del PDF subido.'),
                objectives: isEn
                    ? [
                        `Understand and explain the central concepts of "${topic}" from the source PDF.`,
                        `Apply key ideas during a ${durationMinutes}-minute ${focusFormat} session adapted to ${level} level.`
                    ]
                    : [
                        `Comprender y explicar los conceptos fundamentales de "${topic}" a partir del PDF subido.`,
                        `Aplicar los contenidos clave en una sesión de ${durationMinutes} min con énfasis en ${focusFormat} (nivel ${level}).`
                    ],
                timeline,
                sections,
                examples,
                activities: [
                    activityGuidance[focusFormat] || activityGuidance.equilibrado,
                    instructions ? (isEn ? `Teacher emphasis: ${instructions}` : `Indicación específica del docente: ${instructions}`) : null
                ].filter(Boolean),
                closing: isEn
                    ? 'Recap the main points from the PDF, resolve final questions, and launch the evaluation quiz.'
                    : 'Recapitular las ideas centrales del PDF, resolver dudas finales y aplicar el cuestionario de evaluación.'
            },
            practiceQuiz,
            evaluationQuiz
        };

        return pkg;
    }

    /**
     * Valida la estructura JSON regresada por IA y la normaliza para garantizar exactitud de duración y 5/10 preguntas.
     */
    function normalizeAiPackage(aiData, params) {
        if (!aiData || typeof aiData !== 'object' || !aiData.lessonPlan || !Array.isArray(aiData.evaluationQuiz)) {
            return null;
        }
        const expectedCount = Number(params.evalQuestionCount) === 10 ? 10 : 5;
        if (aiData.evaluationQuiz.length !== expectedCount) {
            return null;
        }
        const validQuestions = aiData.evaluationQuiz.every(q =>
            q && typeof q.prompt === 'string' && Array.isArray(q.options) && q.options.length === 4 &&
            typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
        );
        if (!validQuestions) return null;

        const durationMinutes = Math.max(15, Math.min(180, parseInt(params.durationMinutes, 10) || 50));
        const timeline = Array.isArray(aiData.lessonPlan.timeline) && aiData.lessonPlan.timeline.length > 0
            ? aiData.lessonPlan.timeline
            : buildTimelineForDuration(durationMinutes, params.focusFormat || 'equilibrado', params.topic || 'Clase', params.language === 'en');

        return {
            ok: true,
            id: `tlab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            createdAt: new Date().toISOString(),
            sourceFileName: params.fileName || 'documento.pdf',
            teacherName: params.teacherName || 'Docente stemOS',
            engine: aiData.engine || 'stemOS AI Engine (Basado en PDF)',
            params: {
                topic: params.topic,
                durationMinutes,
                level: params.level || 'intermedio',
                language: params.language || 'es',
                focusFormat: params.focusFormat || 'equilibrado',
                evalQuestionCount: expectedCount,
                instructions: params.instructions || ''
            },
            lessonPlan: Object.assign({}, aiData.lessonPlan, {
                durationMinutes,
                timeline
            }),
            practiceQuiz: Array.isArray(aiData.practiceQuiz) ? aiData.practiceQuiz : [],
            evaluationQuiz: aiData.evaluationQuiz.map((q, idx) => Object.assign({ id: `eval-q${idx + 1}` }, q))
        };
    }

    /**
     * Genera la clase completa, el cuestionario de práctica y el cuestionario de evaluación (5 o 10 preguntas).
     */
    async function generateTeacherLabPackage(params) {
        const cleanPdf = normalizeSpaces(params && params.pdfText);
        const check = checkReadablePdfText(cleanPdf);
        if (!check.ok) {
            return {
                ok: false,
                errorCode: 'INSUFFICIENT_PDF_TEXT',
                message: 'El PDF no tiene suficiente texto legible para generar la clase sin inventar contenido.'
            };
        }

        const evalQuestionCount = Number(params.evalQuestionCount) === 10 ? 10 : 5;
        const reqPayload = {
            pdfText: cleanPdf.slice(0, 18000),
            instructions: normalizeSpaces(params.instructions || '').slice(0, 2000),
            topic: params.topic || '',
            durationMinutes: Math.max(15, Math.min(180, parseInt(params.durationMinutes, 10) || 50)),
            level: params.level || 'intermedio',
            language: params.language || 'es',
            focusFormat: params.focusFormat || 'equilibrado',
            evalQuestionCount
        };

        if (params.preferLocal !== true && typeof fetch === 'function' && typeof window !== 'undefined') {
            try {
                const controller = new AbortController();
                const timer = setTimeout(() => controller.abort(), 18000);
                const res = await fetch('/api/teacher-lab/generate', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(reqPayload),
                    signal: controller.signal
                });
                clearTimeout(timer);
                if (res.ok) {
                    const data = await res.json();
                    if (data && !data.fallbackRequired) {
                        const normalized = normalizeAiPackage(data, Object.assign({}, params, reqPayload));
                        if (normalized) return normalized;
                    }
                }
            } catch (_) {
                // Caer al generador local determinista anclado al PDF
            }
        }

        return buildDeterministicGroundedPackage(Object.assign({}, params, reqPayload));
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // GENERADOR DE PDF IMPRIMIBLE (VISTA MAESTRO CON CLAVE / VISTA ALUMNO LIMPIA)
    // ═══════════════════════════════════════════════════════════════════════════
    function buildPrintableHtml(pkg, options = {}) {
        if (!pkg || !pkg.lessonPlan) return '';
        const mode = options.mode === 'student' ? 'student' : 'teacher';
        const includeLogo = options.includeLogo !== false;
        const teacherName = options.teacherName || pkg.teacherName || '';
        const lp = pkg.lessonPlan;
        const letters = ['A', 'B', 'C', 'D'];

        const logoMarkup = includeLogo
            ? `<span class="tlab-print-logo">stemOS <em>Teacher LAB</em></span>`
            : `<span class="tlab-print-logo">Guía de Clase</span>`;

        const lessonHtml = mode === 'teacher' ? `
            <section class="tlab-print-section">
                <h2>1. Plan de Clase Completo (${esc(lp.durationMinutes)} min)</h2>
                <div class="tlab-meta-grid">
                    <div><strong>Tema:</strong> ${esc(lp.topic)}</div>
                    <div><strong>Nivel:</strong> ${esc(lp.level)}</div>
                    <div><strong>Idioma:</strong> ${esc(lp.language)}</div>
                    <div><strong>Formato / Énfasis:</strong> ${esc(lp.focusFormat)}</div>
                </div>
                <h3>Objetivos de Aprendizaje</h3>
                <ul>${(lp.objectives || []).map(o => `<li>${esc(o)}</li>`).join('')}</ul>
                <h3>Estructura por Minutos</h3>
                <table class="tlab-print-table">
                    <thead><tr><th>Tiempo</th><th>Fase</th><th>Desarrollo</th></tr></thead>
                    <tbody>
                        ${(lp.timeline || []).map(t => `<tr><td><strong>${esc(t.range)}</strong> (${esc(t.minutes)}m)</td><td>${esc(t.phase)}</td><td>${esc(t.details)}</td></tr>`).join('')}
                    </tbody>
                </table>
                <h3>Desarrollo Basado en el Material PDF</h3>
                ${(lp.sections || []).map(s => `<div class="tlab-prose-block"><h4>${esc(s.heading)}</h4><p>${esc(s.summary)}</p></div>`).join('')}
                ${(lp.examples && lp.examples.length) ? `<h3>Ejemplos y Puntos Clave</h3><ul>${lp.examples.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
                ${(lp.activities && lp.activities.length) ? `<h3>Actividades</h3><ul>${lp.activities.map(a => `<li>${esc(a)}</li>`).join('')}</ul>` : ''}
                <p><strong>Cierre:</strong> ${esc(lp.closing || '')}</p>
            </section>
        ` : '';

        const practiceHtml = `
            <section class="tlab-print-section">
                <h2>${mode === 'teacher' ? '2. ' : '1. '}Cuestionario de Práctica en Clase</h2>
                ${(pkg.practiceQuiz || []).map((q, idx) => `
                    <div class="tlab-print-q">
                        <p><strong>${idx + 1}.</strong> ${esc(q.prompt)}</p>
                        <ol type="A" class="tlab-print-opts">
                            ${(q.options || []).map(opt => `<li>${esc(opt)}</li>`).join('')}
                        </ol>
                    </div>
                `).join('')}
            </section>
        `;

        const evalHtml = `
            <section class="tlab-print-section page-break-before">
                <h2>${mode === 'teacher' ? '3. ' : '2. '}Cuestionario de Evaluación (${(pkg.evaluationQuiz || []).length} preguntas)</h2>
                ${(pkg.evaluationQuiz || []).map((q, idx) => `
                    <div class="tlab-print-q">
                        <p><strong>${idx + 1}.</strong> ${esc(q.prompt)}</p>
                        <ol type="A" class="tlab-print-opts">
                            ${(q.options || []).map(opt => `<li>${esc(opt)}</li>`).join('')}
                        </ol>
                    </div>
                `).join('')}
            </section>
        `;

        // INVARIANTE: La clave de respuestas SOLO se incluye en modo 'teacher'
        const answerKeyHtml = mode === 'teacher' ? `
            <section class="tlab-print-section page-break-before">
                <h2>4. Clave de Respuestas (Uso Exclusivo del Maestro)</h2>
                <table class="tlab-print-table">
                    <thead><tr><th>#</th><th>Respuesta Correcta</th><th>Justificación del PDF</th></tr></thead>
                    <tbody>
                        ${(pkg.evaluationQuiz || []).map((q, idx) => {
                            const ansLetter = letters[q.correctIndex] || 'A';
                            const ansText = (q.options && q.options[q.correctIndex]) || '';
                            return `<tr><td><strong>${idx + 1}</strong></td><td><strong>${ansLetter})</strong> ${esc(ansText)}</td><td>${esc(q.rationale || '')}</td></tr>`;
                        }).join('')}
                    </tbody>
                </table>
            </section>
        ` : '';

        return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>${esc(lp.title)} — ${mode === 'teacher' ? 'Guía del Maestro' : 'Hoja del Alumno'}</title>
<style>
  @page { size: letter; margin: 14mm; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #0f172a; margin: 0; padding: 20px; line-height: 1.45; font-size: 11pt; }
  .tlab-print-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 10px; margin-bottom: 16px; gap: 16px; }
  .tlab-print-logo { font-weight: 800; font-size: 13pt; color: #0284c7; }
  .tlab-print-logo em { font-style: normal; color: #0f766e; }
  .tlab-print-title { margin: 4px 0 2px; font-size: 15pt; }
  .tlab-print-meta { font-size: 9.5pt; color: #475569; }
  .tlab-student-fields { min-width: 220px; font-size: 9.5pt; }
  .tlab-field-line { border-bottom: 1px solid #334155; height: 18px; margin-bottom: 6px; }
  .tlab-meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px 10px; border-radius: 6px; margin-bottom: 12px; font-size: 9.5pt; }
  .tlab-print-section { margin-bottom: 18px; }
  .tlab-print-section h2 { font-size: 12.5pt; color: #0f172a; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin: 0 0 10px; }
  .tlab-print-section h3 { font-size: 10.5pt; margin: 10px 0 6px; color: #0369a1; }
  .tlab-print-table { width: 100%; border-collapse: collapse; margin: 8px 0 12px; font-size: 9.5pt; }
  .tlab-print-table th, .tlab-print-table td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  .tlab-print-table th { background: #f1f5f9; }
  .tlab-print-q { margin-bottom: 12px; break-inside: avoid; }
  .tlab-print-q p { margin: 0 0 4px; }
  .tlab-print-opts { margin: 0; padding-left: 20px; }
  .tlab-print-opts li { margin-bottom: 2px; }
  .page-break-before { page-break-before: always; break-before: page; }
  .tlab-no-print { margin-bottom: 14px; text-align: right; }
  .tlab-print-btn { background: #0284c7; color: #fff; border: none; padding: 8px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; }
  @media print { .tlab-no-print { display: none; } body { padding: 0; } }
</style>
</head>
<body>
  <div class="tlab-no-print">
    <button class="tlab-print-btn" onclick="window.print()">Imprimir / Guardar como PDF</button>
  </div>
  <header class="tlab-print-header">
    <div>
      ${logoMarkup}
      <h1 class="tlab-print-title">${esc(lp.title)}</h1>
      <div class="tlab-print-meta">
        ${teacherName ? `Docente: ${esc(teacherName)} &bull; ` : ''}Fuente: ${esc(pkg.sourceFileName || 'PDF del docente')} &bull; ${esc(lp.durationMinutes)} min
      </div>
    </div>
    ${mode === 'student' ? `
      <div class="tlab-student-fields">
        <div>Nombre del alumno:</div><div class="tlab-field-line"></div>
        <div>Grupo / Fecha:</div><div class="tlab-field-line"></div>
      </div>
    ` : ''}
  </header>
  ${lessonHtml}
  ${practiceHtml}
  ${evalHtml}
  ${answerKeyHtml}
</body>
</html>`;
    }

    function openPrintDialog(pkg, options = {}) {
        const html = buildPrintableHtml(pkg, options);
        if (!html || typeof window === 'undefined') return false;
        const win = window.open('', '_blank', 'width=920,height=780');
        if (!win) return false;
        win.document.open();
        win.document.write(html);
        win.document.close();
        win.focus();
        setTimeout(() => {
            try { win.print(); } catch (_) {}
        }, 250);
        return true;
    }

    // ═══════════════════════════════════════════════════════════════════════════
    // ALMACENAMIENTO PRIVADO DEL DOCENTE (NO MEZCLADO CON CATÁLOGO NI ALUMNOS)
    // ═══════════════════════════════════════════════════════════════════════════
    function storageKeyForTeacher(teacherId) {
        return `stemos_teacher_lab_classes_${String(teacherId || 'default').replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    }

    function loadClassesFromStorage(teacherId) {
        if (typeof localStorage === 'undefined') return [];
        try {
            const raw = localStorage.getItem(storageKeyForTeacher(teacherId));
            const list = raw ? JSON.parse(raw) : [];
            return Array.isArray(list) ? list : [];
        } catch (_) {
            return [];
        }
    }

    function saveClassToStorage(teacherId, pkg) {
        if (typeof localStorage === 'undefined' || !pkg || !pkg.id) return [];
        const existing = loadClassesFromStorage(teacherId).filter(item => item.id !== pkg.id);
        const updated = [pkg, ...existing].slice(0, 20);
        try {
            localStorage.setItem(storageKeyForTeacher(teacherId), JSON.stringify(updated));
        } catch (_) {}
        return updated;
    }

    function deleteClassFromStorage(teacherId, pkgId) {
        if (typeof localStorage === 'undefined') return [];
        const updated = loadClassesFromStorage(teacherId).filter(item => item.id !== pkgId);
        try {
            localStorage.setItem(storageKeyForTeacher(teacherId), JSON.stringify(updated));
        } catch (_) {}
        return updated;
    }

    return {
        version: '1.0.0',
        MAX_PDF_BYTES,
        MIN_READABLE_CHARS,
        MIN_READABLE_WORDS,
        SELECTOR_OPTIONS,
        checkReadablePdfText,
        extractTextFromPdfBuffer,
        detectTopicsFromText,
        buildDeterministicGroundedPackage,
        generateTeacherLabPackage,
        buildPrintableHtml,
        openPrintDialog,
        loadClassesFromStorage,
        saveClassToStorage,
        deleteClassFromStorage
    };
}));
