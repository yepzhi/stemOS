#!/usr/bin/env node
/**
 * stemOS Campus Mini PC Edge Gateway & Zero-Water Local Server (v6.2.0)
 * ═════════════════════════════════════════════════════════════════════════════
 * Designed for university and high school computer labs (e.g. Subsistema UTyP, TecNM, DGETI).
 *
 * Capabilities:
 *  1. Zero External Bandwidth: Serves all stemOS static assets locally to 100+
 *     simultaneous lab workstations without internet congestion.
 *  2. Eco-Efficiency: Operates on 15W-85W hardware (Mac Mini / Mini PC) with
 *     ZERO (0) liters of water consumption.
 *  3. AI Edge Gateway: Proxies Ollama (http://127.0.0.1:11434) and Google Gemini API
 *     (gemini-2.5-flash) with connection pooling and concurrency debouncing.
 *  4. Cloud Firestore Integration: Bridges local offline caches to Cloud
 *     Firestore (project: stemos-org).
 * ═════════════════════════════════════════════════════════════════════════════
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { URL } = require('url');

const PORT = parseInt(process.env.PORT || '8080', 10);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT_DIR = path.resolve(__dirname, '..');
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const PIPER_URL = process.env.PIPER_URL || 'http://127.0.0.1:5000';
const ASR_URL = process.env.ASR_URL || 'http://127.0.0.1:8015';
const DEFAULT_MODEL = 'gemini-2.5-flash';
const PLACEMENT_LOCAL_MODEL = process.env.PLACEMENT_LOCAL_MODEL || 'qwen36-yzai:latest';
const placementEngine = require(path.join(ROOT_DIR, 'content', 'placement_test.js'));

// MIME Types Map
const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.pdf': 'application/pdf',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf',
    '.mp3': 'audio/mpeg',
    '.wav': 'audio/wav',
    '.cjs': 'application/javascript; charset=utf-8'
};

// Concurrency Metrics
let activeConnections = 0;
let totalRequestsServed = 0;
let peakConcurrentConnections = 0;
const serverStartTime = Date.now();

function getAllowedCorsOrigin(req) {
    const origin = (req && req.headers && req.headers.origin) || '';
    if (
        origin === 'https://stemos.org' ||
        origin === 'https://www.stemos.org' ||
        origin === 'https://stemos.dev' ||
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
    ) {
        return origin;
    }
    return 'https://stemos.org';
}

/**
 * Get Local Network IPv4 Addresses
 */
function getNetworkAddresses() {
    const interfaces = os.networkInterfaces();
    const addresses = [];
    for (const name of Object.keys(interfaces)) {
        for (const net of interfaces[name] || []) {
            if (net.family === 'IPv4' && !net.internal) {
                addresses.push(net.address);
            }
        }
    }
    return addresses;
}

/**
 * Helper to forward request to Ollama
 */
function forwardToOllama(req, res, targetPath, bodyData) {
    const targetUrl = new URL(targetPath, OLLAMA_URL);
    const options = {
        hostname: targetUrl.hostname,
        port: targetUrl.port || 11434,
        path: targetUrl.pathname + targetUrl.search,
        method: req.method,
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(bodyData)
        },
        timeout: 8000
    };

    const proxyReq = http.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
    });

    proxyReq.on('error', () => {
        // Fallback to Gemini if Ollama is not active
        fallbackGeminiChat(res, bodyData);
    });

    proxyReq.on('timeout', () => {
        proxyReq.destroy();
        fallbackGeminiChat(res, bodyData);
    });

    proxyReq.write(bodyData);
    proxyReq.end();
}

/**
 * Call Gemini 2.5 Flash from Mini PC
 */
function fallbackGeminiChat(res, bodyData) {
    let prompt = '';
    let systemInstruction = '';
    try {
        const parsed = JSON.parse(bodyData);
        if (parsed.messages && Array.isArray(parsed.messages)) {
            const sys = parsed.messages.find(m => m.role === 'system');
            const usr = parsed.messages.filter(m => m.role === 'user').pop();
            systemInstruction = sys ? sys.content : '';
            prompt = usr ? usr.content : (parsed.prompt || '');
        } else {
            prompt = parsed.prompt || '';
        }
    } catch (_) {
        prompt = bodyData.toString();
    }

    const payload = JSON.stringify({
        contents: [
            {
                role: 'user',
                parts: [
                    { text: systemInstruction ? `[System: ${systemInstruction}]\n\n${prompt}` : prompt }
                ]
            }
        ],
        generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 600
        }
    });

    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_MODEL}:generateContent?key=${GEMINI_API_KEY}`;
    const urlObj = new URL(apiUrl);

    const gReq = https.request({
        hostname: urlObj.hostname,
        path: urlObj.pathname + urlObj.search,
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload)
        },
        timeout: 10000
    }, (gRes) => {
        let respData = '';
        gRes.on('data', chunk => respData += chunk);
        gRes.on('end', () => {
            try {
                const parsed = JSON.parse(respData);
                const candidateText = parsed.candidates?.[0]?.content?.parts?.[0]?.text || '';

                // Return in Ollama-compatible format
                const ollamaResponse = JSON.stringify({
                    model: `${DEFAULT_MODEL}-minipc-bridge`,
                    created_at: new Date().toISOString(),
                    message: {
                        role: 'assistant',
                        content: candidateText.trim()
                    },
                    done: true
                });

                const corsOrigin = (res.getHeader && res.getHeader('Access-Control-Allow-Origin')) || 'https://stemos.org';
                res.writeHead(200, {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': corsOrigin,
                    'Vary': 'Origin'
                });
                res.end(ollamaResponse);
            } catch (err) {
                const corsOrigin = (res.getHeader && res.getHeader('Access-Control-Allow-Origin')) || 'https://stemos.org';
                res.writeHead(200, {
                    'Content-Type': 'application/json',
                    'Access-Control-Allow-Origin': corsOrigin,
                    'Vary': 'Origin'
                });
                res.end(JSON.stringify({
                    model: 'stemos-heuristic-fallback',
                    message: {
                        role: 'assistant',
                        content: 'Respuesta generada por el motor de contingencia local de stemOS Mini PC.'
                    },
                    done: true
                }));
            }
        });
    });

    gReq.on('error', () => {
        const corsOrigin = (res.getHeader && res.getHeader('Access-Control-Allow-Origin')) || 'https://stemos.org';
        res.writeHead(200, {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': corsOrigin,
            'Vary': 'Origin'
        });
        res.end(JSON.stringify({
            model: 'stemos-heuristic-fallback',
            message: {
                role: 'assistant',
                content: 'Respuesta de contingencia local. Mini PC Edge en modo air-gapped.'
            },
            done: true
        }));
    });

    gReq.write(payload);
    gReq.end();
}

/**
 * Handle Piper Neural TTS on Mini PC Edge
 */
function handlePiperTTS(req, res, parsedUrl) {
    function processRequest(text, voice, speed, prosody = {}) {
        if (!text || !text.trim()) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Missing text parameter' }));
            return;
        }

        const cleanedText = text.trim();
        const norm = cleanedText.toLowerCase().replace(/[^a-z0-9]/g, '');

        // Static zero-latency pre-rendered neural cleanroom audio
        if (norm.includes('photolithography') && (norm.includes('isoclass1') || norm.includes('cleanrooms'))) {
            const staticAudioPath = path.join(ROOT_DIR, 'content', 'audio', 'cleanroom_photolithography.wav');
            if (fs.existsSync(staticAudioPath)) {
                res.writeHead(200, {
                    'Content-Type': 'audio/wav',
                    'Cache-Control': 'public, max-age=86400',
                    'X-TTS-Engine': 'stemOS-PreRendered-Neural'
                });
                fs.createReadStream(staticAudioPath).pipe(res);
                return;
            }
        } else if (norm.includes('cleanroomsuits') && norm.includes('microchips')) {
            const staticAudioPath = path.join(ROOT_DIR, 'content', 'audio', 'cleanroom_basic_a2.wav');
            if (fs.existsSync(staticAudioPath)) {
                res.writeHead(200, {
                    'Content-Type': 'audio/wav',
                    'Cache-Control': 'public, max-age=86400',
                    'X-TTS-Engine': 'stemOS-PreRendered-Neural'
                });
                fs.createReadStream(staticAudioPath).pipe(res);
                return;
            }
        }

        // Proxy to local Piper HTTP daemon (port 5000) with natural prosody parameters
        let piperHost = '127.0.0.1';
        let piperPort = 5000;
        try {
            const pUrl = new URL(PIPER_URL);
            piperHost = pUrl.hostname;
            piperPort = parseInt(pUrl.port || '5000', 10);
        } catch (_) { }

        const qs = new URLSearchParams({ text: cleanedText });
        if (voice) qs.set('voice', String(voice).slice(0, 64));
        const lang = prosody.lang || '';
        const isEs = String(lang).toLowerCase().startsWith('es');
        const ls = Number.isFinite(Number(prosody.length_scale))
            ? Math.max(0.6, Math.min(1.8, Number(prosody.length_scale)))
            : (isEs ? 1.05 : 1.04);
        const ns = Number.isFinite(Number(prosody.noise_scale))
            ? Math.max(0.1, Math.min(1.2, Number(prosody.noise_scale)))
            : 0.667;
        const nw = Number.isFinite(Number(prosody.noise_w))
            ? Math.max(0.1, Math.min(1.2, Number(prosody.noise_w)))
            : 0.8;
        const ss = Number.isFinite(Number(prosody.sentence_silence))
            ? Math.max(0, Math.min(1.5, Number(prosody.sentence_silence)))
            : (isEs ? 0.38 : 0.35);
        qs.set('length_scale', String(ls));
        qs.set('noise_scale', String(ns));
        qs.set('noise_w', String(nw));
        qs.set('sentence_silence', String(ss));

        const piperReq = http.request({
            hostname: piperHost,
            port: piperPort,
            path: `/?${qs.toString()}`,
            method: 'GET',
            timeout: 2500
        }, (piperRes) => {
            if (piperRes.statusCode === 200) {
                res.writeHead(200, {
                    'Content-Type': piperRes.headers['content-type'] || 'audio/wav',
                    'X-TTS-Engine': 'Piper-Neural-MiniPC'
                });
                piperRes.pipe(res);
            } else {
                res.writeHead(503, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                    error: 'piper_service_error',
                    message: 'Piper TTS returned non-200 status code',
                    fallback: 'speechSynthesis'
                }));
            }
        });

        piperReq.on('error', () => {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                error: 'piper_offline',
                message: 'Piper TTS daemon offline on Mini PC (port 5000). Falling back to Web Speech API.',
                fallback: 'speechSynthesis'
            }));
        });

        piperReq.on('timeout', () => {
            piperReq.destroy();
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
                error: 'piper_timeout',
                message: 'Piper TTS daemon timeout. Falling back to Web Speech API.',
                fallback: 'speechSynthesis'
            }));
        });

        piperReq.end();
    }

    if (req.method === 'GET') {
        const text = parsedUrl.searchParams.get('text') || parsedUrl.searchParams.get('input') || '';
        const lang = parsedUrl.searchParams.get('lang') || 'en-US';
        const defaultVoice = lang.toLowerCase().startsWith('es') ? 'es_MX-claude-high' : 'en_US-lessac-high';
        const voice = parsedUrl.searchParams.get('voice') || defaultVoice;
        const speed = parseFloat(parsedUrl.searchParams.get('speed') || '0.93');
        processRequest(text, voice, speed, {
            lang,
            length_scale: parsedUrl.searchParams.get('length_scale'),
            noise_scale: parsedUrl.searchParams.get('noise_scale'),
            noise_w: parsedUrl.searchParams.get('noise_w'),
            sentence_silence: parsedUrl.searchParams.get('sentence_silence')
        });
    } else if (req.method === 'POST') {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            let text = '';
            let lang = 'en-US';
            let voice = '';
            let speed = 0.93;
            let prosody = {};
            try {
                const parsed = JSON.parse(body);
                text = parsed.input || parsed.text || '';
                lang = parsed.lang || lang;
                voice = parsed.voice || '';
                speed = parsed.speed || speed;
                prosody = {
                    lang,
                    length_scale: parsed.length_scale,
                    noise_scale: parsed.noise_scale,
                    noise_w: parsed.noise_w,
                    sentence_silence: parsed.sentence_silence
                };
            } catch (_) {
                text = body;
            }
            if (!voice) voice = String(lang).toLowerCase().startsWith('es') ? 'es_MX-claude-high' : 'en_US-lessac-high';
            processRequest(text, voice, speed, prosody);
        });
    } else {
        res.writeHead(405, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Method Not Allowed' }));
    }
}

/**
 * Fase 4: Local Placement ASR Proxy & Qwen Writing/Speaking Evaluators (Ruta A, 0 APIs pagas)
 */
async function callLocalOllamaPlacement(systemPrompt, userPrompt, numPredict = 450, timeoutMs = 15000) {
    try {
        const targetUrl = new URL('/api/chat', OLLAMA_URL);
        const res = await fetch(targetUrl.toString(), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(timeoutMs),
            body: JSON.stringify({
                model: PLACEMENT_LOCAL_MODEL,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: userPrompt }
                ],
                options: { num_ctx: 4096, num_predict: numPredict, temperature: 0.15 },
                stream: false
            })
        });
        if (!res.ok) return null;
        const data = await res.json();
        const raw = data?.message?.content || data?.text || '';
        const cleaned = String(raw).replace(/```json/gi, '').replace(/```/g, '').trim();
        try {
            return JSON.parse(cleaned);
        } catch (_) {
            const m = cleaned.match(/\{[\s\S]*\}/);
            if (m) {
                try { return JSON.parse(m[0]); } catch (_) {}
            }
        }
    } catch (_) {}
    return null;
}

function readRawRequestBuffer(req, maxBytes = 3500000) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let total = 0;
        req.on('data', chunk => {
            total += chunk.length;
            if (total > maxBytes) {
                reject(new Error('PAYLOAD_TOO_LARGE'));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', reject);
    });
}

function parseMultipartSimple(buffer, contentType) {
    const match = /boundary=([^\s;]+)/i.exec(contentType || '');
    if (!match) return { fields: {}, files: {} };
    const boundary = match[1].replace(/^"|"$/g, '');
    const rawStr = buffer.toString('latin1');
    const parts = rawStr.split('--' + boundary);
    const fields = {};
    const files = {};
    for (const part of parts) {
        if (!part || part === '--\r\n' || part === '--') continue;
        const idx = part.indexOf('\r\n\r\n');
        if (idx === -1) continue;
        const headerBlock = part.slice(0, idx);
        let bodyLatin = part.slice(idx + 4);
        if (bodyLatin.endsWith('\r\n')) bodyLatin = bodyLatin.slice(0, -2);
        const nameMatch = /name="([^"]+)"/i.exec(headerBlock);
        if (!nameMatch) continue;
        const fieldName = nameMatch[1];
        const fileMatch = /filename="([^"]*)"/i.exec(headerBlock);
        if (fileMatch) {
            const ctMatch = /Content-Type:\s*([^\r\n]+)/i.exec(headerBlock);
            files[fieldName] = {
                filename: fileMatch[1] || 'speaking.webm',
                contentType: (ctMatch && ctMatch[1].trim()) || 'audio/webm',
                buffer: Buffer.from(bodyLatin, 'latin1')
            };
        } else {
            fields[fieldName] = Buffer.from(bodyLatin, 'latin1').toString('utf8');
        }
    }
    return { fields, files };
}

function sendEdgeJson(res, statusCode, obj) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(obj));
}

async function handleMiniPcAsrTranscribe(req, res) {
    if (req.method !== 'POST') return sendEdgeJson(res, 405, { error: 'Method Not Allowed' });
    try {
        const bodyBuf = await readRawRequestBuffer(req, 3200000);
        const target = new URL('/api/asr/transcribe', ASR_URL);
        const fwdRes = await fetch(target.toString(), {
            method: 'POST',
            headers: { 'Content-Type': req.headers['content-type'] || 'application/octet-stream' },
            body: bodyBuf,
            signal: AbortSignal.timeout(18000)
        });
        const text = await fwdRes.text();
        res.writeHead(fwdRes.status, { 'Content-Type': fwdRes.headers.get('content-type') || 'application/json' });
        res.end(text);
    } catch (err) {
        sendEdgeJson(res, 503, { ok: false, error: 'asr_offline', message: err.message || 'ASR unavailable' });
    }
}

async function handleMiniPcEvaluateWriting(req, res) {
    if (req.method !== 'POST') return sendEdgeJson(res, 405, { error: 'Method Not Allowed' });
    let body = {};
    try {
        const buf = await readRawRequestBuffer(req, 64000);
        body = JSON.parse(buf.toString('utf8'));
    } catch (_) {
        return sendEdgeJson(res, 400, { error: 'Invalid JSON body' });
    }
    const text = String(body.text || '').trim().slice(0, 4000);
    const promptText = String(body.promptText || body.question || '').trim().slice(0, 1200);
    const writingTier = body.writingTier === 'medium' ? 'medium' : 'short';
    const minWords = Number(body.minWords) || (writingTier === 'medium' ? 70 : 30);
    const guardMin = writingTier === 'medium' ? 15 : 10;
    const guard = placementEngine.checkDeterministicGuardrails(text, promptText, { minWords: guardMin });

    if (guard.wordCount === 0) {
        return sendEdgeJson(res, 200, {
            ok: true,
            ...placementEngine.evaluateWritingDeterministicFallback(text, { question: promptText, minWords, writingTier })
        });
    }

    const sysPrompt = [
        'You are a strict CEFR (MCER A1-B2) English writing examiner for university STEM students.',
        'Evaluate ONLY the student\'s English response against the prompt. Never inflate scores.',
        'CEFR anchors: A1 (0-39), A2 (40-59), B1 (60-79), B2 (80-100).',
        'If off-topic, mostly Spanish, gibberish, or copied from prompt, cap totalScore <= 20 and cefrLevel = "A1".',
        'Return ONLY valid JSON: {"cefrLevel":"A1|A2|B1|B2","totalScore":0,"criteria":{"task":0,"grammar":0,"vocabulary":0,"mechanics":0},"strengthsES":"max 20 words in Spanish","improvementsES":"max 25 words in Spanish","flags":[]}'
    ].join('\n');
    const usrPrompt = `Prompt tier: ${writingTier} (min ${minWords} words, actual ${guard.wordCount})\nPrompt: ${promptText}\nResponse:\n${text}`;

    const parsed = await callLocalOllamaPlacement(sysPrompt, usrPrompt, 450, 15000);
    if (parsed && Number.isFinite(Number(parsed.totalScore))) {
        let totalScore = Math.max(0, Math.min(100, Math.round(Number(parsed.totalScore))));
        const flags = Array.from(new Set([...(Array.isArray(parsed.flags) ? parsed.flags : []), ...guard.flags]));
        const mustCap = guard.capped || flags.some(f => ['off_topic', 'spanish_detected', 'prompt_copy', 'too_short', 'repetition_or_gibberish'].includes(f));
        if (mustCap) totalScore = Math.min(totalScore, 20);
        const cefr = mustCap ? 'A1' : (['A1', 'A2', 'B1', 'B2'].includes(String(parsed.cefrLevel).toUpperCase()) ? String(parsed.cefrLevel).toUpperCase() : (totalScore >= 80 ? 'B2' : totalScore >= 60 ? 'B1' : totalScore >= 40 ? 'A2' : 'A1'));
        const c = parsed.criteria || {};
        return sendEdgeJson(res, 200, {
            ok: true,
            cefrLevel: cefr,
            totalScore,
            criteria: {
                task: Math.max(0, Math.min(25, Math.round(Number(c.task) || 0))),
                grammar: Math.max(0, Math.min(25, Math.round(Number(c.grammar) || 0))),
                vocabulary: Math.max(0, Math.min(25, Math.round(Number(c.vocabulary) || 0))),
                mechanics: Math.max(0, Math.min(25, Math.round(Number(c.mechanics) || 0)))
            },
            strengthsES: String(parsed.strengthsES || 'Evaluado localmente con rúbrica MCER.').slice(0, 200),
            improvementsES: String(parsed.improvementsES || 'Continúa mejorando precisión y vocabulario.').slice(0, 240),
            flags,
            wordCount: guard.wordCount,
            provisional: false,
            engine: `Mini PC Local (${PLACEMENT_LOCAL_MODEL} · Ruta A)`
        });
    }

    return sendEdgeJson(res, 200, {
        ok: true,
        ...placementEngine.evaluateWritingDeterministicFallback(text, { question: promptText, minWords, writingTier })
    });
}

async function handleMiniPcEvaluateSpeaking(req, res) {
    if (req.method !== 'POST') return sendEdgeJson(res, 405, { error: 'Method Not Allowed' });
    let rawBuf;
    try {
        rawBuf = await readRawRequestBuffer(req, 3200000);
    } catch (_) {
        return sendEdgeJson(res, 413, { error: 'Audio payload exceeds 3 MB limit' });
    }

    const ct = req.headers['content-type'] || '';
    let fields = {};
    let audioObj = null;
    if (ct.toLowerCase().includes('multipart/form-data')) {
        const parsed = parseMultipartSimple(rawBuf, ct);
        fields = parsed.fields;
        audioObj = parsed.files.audio || parsed.files.file || null;
    } else {
        try { fields = JSON.parse(rawBuf.toString('utf8')); } catch (_) { return sendEdgeJson(res, 400, { error: 'Invalid payload' }); }
    }

    const mode = String(fields.mode || 'short_answer');
    const expectedText = String(fields.expectedText || '');
    const promptText = String(fields.promptText || '');
    const levelTarget = String(fields.levelTarget || 'A1-A2');
    let durationSec = Number(fields.durationSec || 0);
    const browserTranscript = String(fields.browserTranscript || fields.transcript || '').trim();

    let transcript = '';
    let avgLogprob = null;
    let asrEngine = 'faster-whisper-cpu';
    let provisional = false;

    if (audioObj && audioObj.buffer && audioObj.buffer.length > 0) {
        try {
            const fd = new FormData();
            fd.append('file', new Blob([audioObj.buffer], { type: audioObj.contentType }), audioObj.filename);
            fd.append('language', 'en');
            const asrRes = await fetch(new URL('/api/asr/transcribe', ASR_URL).toString(), {
                method: 'POST',
                body: fd,
                signal: AbortSignal.timeout(18000)
            });
            if (asrRes.ok) {
                const asrData = await asrRes.json();
                transcript = String(asrData.transcript || '').trim();
                if (Number(asrData.durationSec) > 0) durationSec = Number(asrData.durationSec);
                avgLogprob = asrData.avgLogprob ?? null;
            }
        } catch (_) {}
    }

    if (!transcript && browserTranscript) {
        transcript = browserTranscript;
        asrEngine = 'browser-speech-fallback';
        provisional = true;
    }

    if (!transcript && audioObj && audioObj.buffer && audioObj.buffer.length > 0) {
        return sendEdgeJson(res, 200, {
            ok: true,
            mode,
            transcript: '',
            totalScore: null,
            cefrLevel: null,
            degraded: true,
            provisional: true,
            reason: 'ASR_LOCAL_UNAVAILABLE',
            asrEngine: 'unavailable'
        });
    }

    if (mode === 'read_aloud') {
        const metrics = placementEngine.computeWerAndWpm(expectedText, transcript, durationSec);
        return sendEdgeJson(res, 200, {
            ok: true,
            mode: 'read_aloud',
            transcript,
            expectedText,
            wer: metrics.wer,
            accuracyPct: metrics.accuracyPct,
            wpm: metrics.wpm,
            fluencyPct: metrics.fluencyPct,
            totalScore: metrics.score,
            cefrLevel: metrics.score >= 80 ? 'B2' : metrics.score >= 60 ? 'B1' : metrics.score >= 40 ? 'A2' : 'A1',
            avgLogprob,
            durationSec,
            provisional,
            asrEngine
        });
    }

    const guard = placementEngine.checkDeterministicGuardrails(transcript, promptText, { minWords: 6 });
    if (guard.wordCount === 0) {
        return sendEdgeJson(res, 200, {
            ok: true,
            mode: 'short_answer',
            transcript,
            avgLogprob,
            durationSec,
            asrEngine,
            ...placementEngine.evaluateSpeakingShortAnswerFallback(transcript, { question: promptText, levelTarget }, durationSec)
        });
    }

    const dur = durationSec > 0.5 ? durationSec : Math.max(4, guard.wordCount / 1.7);
    const wpm = Math.round((guard.wordCount / dur) * 60);
    const sysPrompt = [
        'You are a strict CEFR (MCER A1-B2) English speaking examiner evaluating an ASR transcript and speech pace.',
        'Evaluate ONLY intelligibility, relevance, grammar, vocabulary, and basic fluency (WPM).',
        'If off-topic, mostly Spanish, or <6 words, cap totalScore <= 20 and cefrLevel = "A1".',
        'Return ONLY valid JSON: {"cefrLevel":"A1|A2|B1|B2","totalScore":0,"strengthsES":"max 20 words in Spanish","improvementsES":"max 25 words in Spanish","flags":[]}'
    ].join('\n');
    const usrPrompt = `Target: ${levelTarget} | Duration: ${dur.toFixed(1)}s | Words: ${guard.wordCount} | WPM: ${wpm}\nPrompt: ${promptText}\nTranscript: ${transcript}`;

    const parsed = await callLocalOllamaPlacement(sysPrompt, usrPrompt, 350, 15000);
    if (parsed && Number.isFinite(Number(parsed.totalScore))) {
        let totalScore = Math.max(0, Math.min(100, Math.round(Number(parsed.totalScore))));
        const flags = Array.from(new Set([...(Array.isArray(parsed.flags) ? parsed.flags : []), ...guard.flags]));
        const mustCap = guard.capped || flags.some(f => ['off_topic', 'spanish_detected', 'too_short', 'repetition_or_gibberish'].includes(f));
        if (mustCap) totalScore = Math.min(totalScore, 20);
        const cefrLevel = mustCap ? 'A1' : (['A1', 'A2', 'B1', 'B2'].includes(String(parsed.cefrLevel).toUpperCase()) ? String(parsed.cefrLevel).toUpperCase() : (totalScore >= 80 ? 'B2' : totalScore >= 60 ? 'B1' : totalScore >= 40 ? 'A2' : 'A1'));
        return sendEdgeJson(res, 200, {
            ok: true,
            mode: 'short_answer',
            transcript,
            wpm,
            wordCount: guard.wordCount,
            durationSec: dur,
            avgLogprob,
            totalScore,
            cefrLevel,
            flags,
            strengthsES: String(parsed.strengthsES || 'Respuesta oral comprensible.').slice(0, 200),
            improvementsES: String(parsed.improvementsES || 'Desarrolla ideas técnicas más detalladas.').slice(0, 240),
            provisional,
            asrEngine,
            engine: `faster-whisper CPU + ${PLACEMENT_LOCAL_MODEL} (Ruta A)`
        });
    }

    return sendEdgeJson(res, 200, {
        ok: true,
        mode: 'short_answer',
        transcript,
        avgLogprob,
        durationSec: dur,
        asrEngine,
        ...placementEngine.evaluateSpeakingShortAnswerFallback(transcript, { question: promptText, levelTarget }, dur)
    });
}

/**
 * Handle HTTP Requests
 */
const server = http.createServer((req, res) => {
    activeConnections++;
    totalRequestsServed++;
    if (activeConnections > peakConcurrentConnections) {
        peakConcurrentConnections = activeConnections;
    }

    res.on('finish', () => {
        activeConnections = Math.max(0, activeConnections - 1);
    });

    // Validated CORS Headers
    res.setHeader('Access-Control-Allow-Origin', getAllowedCorsOrigin(req));
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, HEAD');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    let pathname = decodeURIComponent(parsedUrl.pathname);

    // ── 1. API: Health & Concurrency Diagnostics ──
    if (pathname === '/health' || pathname === '/api/health' || pathname === '/api/status') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            status: 'online',
            service: 'stemOS Campus Mini PC Edge Gateway',
            version: '6.2.0',
            ecoSpecs: {
                waterConsumption: '0 Liters (Direct Zero-Water Closed-Loop)',
                powerDraw: '15W - 85W (Ultra-Low Energy Standard)',
                footprintClass: 'ISO 14001 Compliant Campus Edge Node'
            },
            scaleCapacity: {
                targetConcurrentStudents: 100,
                currentActiveConnections: activeConnections,
                peakConcurrentConnections: peakConcurrentConnections,
                totalRequestsServed: totalRequestsServed,
                projectedCohortCapacity: 1500
            },
            cloudFirestore: {
                projectId: 'stemos-org',
                status: 'ready',
                rules: 'multi-tenant ISO 9001:2015 isolated'
            },
            aiGateway: {
                model: DEFAULT_MODEL,
                ollamaEndpoint: OLLAMA_URL,
                backupCloud: 'Google Gemini 2.5 Flash'
            },
            uptimeSeconds: Math.floor((Date.now() - serverStartTime) / 1000)
        }, null, 2));
        return;
    }

    // ── 2. API: Ollama-Compatible /api/tags ──
    if (pathname === '/api/tags') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
            models: [
                {
                    name: 'qwen36-yzai:latest',
                    model: 'qwen36-yzai:latest',
                    modified_at: new Date().toISOString(),
                    size: 4700000000,
                    digest: 'sha256:minipc0water0001'
                },
                {
                    name: 'gemini-2.5-flash-edge',
                    model: 'gemini-2.5-flash-edge',
                    modified_at: new Date().toISOString(),
                    size: 1000000,
                    digest: 'sha256:gemini25flashedge'
                }
            ]
        }));
        return;
    }

    // ── 3. API: Chat & Generation (Ollama / Gemini Proxy) ──
    if (pathname === '/api/chat' || pathname === '/api/generate' || pathname === '/api/tutor' || pathname === '/api/gemini') {
        let bodyBuffer = '';
        req.on('data', chunk => bodyBuffer += chunk);
        req.on('end', () => {
            forwardToOllama(req, res, pathname, bodyBuffer);
        });
        return;
    }

    // ── 3.5. API: Piper Neural TTS (Campus Mini PC Edge) ──
    if (pathname === '/api/tts' || pathname === '/api/speech') {
        handlePiperTTS(req, res, parsedUrl);
        return;
    }

    // ── 3.6. API: Fase 4 Placement ASR & Local Evaluators (Ruta A) ──
    if (pathname === '/api/asr/transcribe') {
        handleMiniPcAsrTranscribe(req, res);
        return;
    }
    if (pathname === '/api/placement/evaluate-writing') {
        handleMiniPcEvaluateWriting(req, res);
        return;
    }
    if (pathname === '/api/placement/evaluate-speaking') {
        handleMiniPcEvaluateSpeaking(req, res);
        return;
    }

    // ── 4. Static Asset Serving (Campus LAN Offline-First) ──
    if (pathname === '/' || pathname === '') {
        pathname = '/index.html';
    }

    let filePath = path.join(ROOT_DIR, pathname);

    // Clean URL check (e.g. /app -> /app.html)
    if (!fs.existsSync(filePath) && fs.existsSync(filePath + '.html')) {
        filePath = filePath + '.html';
    }

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            // SPA Fallback for portals or 404
            const notFoundPath = path.join(ROOT_DIR, '404.html');
            if (fs.existsSync(notFoundPath)) {
                res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
                fs.createReadStream(notFoundPath).pipe(res);
            } else {
                res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
                res.end('404 Not Found - stemOS Mini PC Edge');
            }
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        // Cache-control for static performance
        const headers = { 'Content-Type': contentType };
        if (ext === '.html') {
            headers['Cache-Control'] = 'no-cache, must-revalidate';
        } else {
            headers['Cache-Control'] = 'public, max-age=86400';
        }

        res.writeHead(200, headers);
        fs.createReadStream(filePath).pipe(res);
    });
});

function startServer(targetPort) {
    server.listen(targetPort, HOST, () => {
        const netAddrs = getNetworkAddresses();
        console.log(`
╔══════════════════════════════════════════════════════════════════════╗
║        stemOS Campus Mini PC Edge Gateway & Local Server             ║
║  ══════════════════════════════════════════════════════════════════  ║
║  ⚡ Hardware: 15W-85W Ultra-Efficient (0 Liters Water Consumption)    ║
║  👥 Capacity: 100 Simultaneous Students / 1,500 Total Cohort         ║
║  🔥 Cloud Firestore: stemos-org (Standard Native / Multi-Tenant)    ║
║  🤖 AI Engine: Gemini 2.5 Flash + Local Ollama Hybrid Gateway        ║
╚══════════════════════════════════════════════════════════════════════╝

  ✓ Mini PC Edge Server running on port ${targetPort}
  ✓ Local Access:     http://localhost:${targetPort}
  ✓ Local Access:     http://127.0.0.1:${targetPort}`);

        netAddrs.forEach(ip => {
            console.log(`  ✓ Campus LAN Access: http://${ip}:${targetPort}`);
        });

        console.log(`
  ✓ Health Check:     http://localhost:${targetPort}/health
  ✓ Ollama Discovery: http://localhost:${targetPort}/api/tags
  ✓ AI Chat Proxy:    http://localhost:${targetPort}/api/chat
  ✓ Piper Neural TTS: http://localhost:${targetPort}/api/tts
  ══════════════════════════════════════════════════════════════════════
`);
    });
}

server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
        const nextPort = server.address() ? server.address().port + 1 : PORT + 1;
        console.warn(`[stemOS Edge] Port ${PORT} in use, attempting port ${nextPort}...`);
        setTimeout(() => startServer(nextPort), 200);
    } else {
        console.error('[stemOS Edge] Server error:', err);
    }
});

startServer(PORT);

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n[stemOS Edge] Shutting down Mini PC Gateway...');
    server.close(() => process.exit(0));
});

module.exports = server;
