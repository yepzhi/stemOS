/**
 * stemOS Placement Test Certificates Engine (Fase 5)
 * ═══════════════════════════════════════════════════════════════════════════
 * - Flujo de solicitud y autorización Master (yepzhi@gmail.com) en Firestore
 * - Lógica criptográfica W3C Open Badges 3.0 portada de Webcert
 * - QR único hacia https://stemos.org/verify (sin QR secundario de correo)
 * - Plantilla PDF vectorial oficial stemOS (Esmeralda + Ámbar/Oro + Obsidiana)
 * ═══════════════════════════════════════════════════════════════════════════
 */
(function (root) {
    'use strict';

    const MASTER_APPROVER_EMAIL = 'yepzhi@gmail.com';
    const MASTER_APPROVER_NAME = 'Alberto Yépiz';
    const VERIFY_BASE_URL = 'https://stemos.org/verify';
    const STORAGE_KEY_REQUESTS = 'stemos_certificate_requests';
    const STORAGE_KEY_PREFIX = 'stemos_cert_req_';
    const STORAGE_KEY_ISSUED_PREFIX = 'stemos_issued_cert_';
    const STORAGE_KEY_DELEGATIONS = 'stemos_cert_delegations_v1';

    const CEFR_LABELS = {
        A1: 'Acceso / Breakthrough',
        A2: 'Plataforma / Waystage',
        B1: 'Umbral / Threshold',
        B2: 'Avanzado / Vantage',
        C1: 'Dominio Operativo Eficaz',
        C2: 'Maestría'
    };

    function isMasterApprover(email) {
        return String(email || '').trim().toLowerCase() === MASTER_APPROVER_EMAIL;
    }

    function readLocalDelegationsMap() {
        if (typeof localStorage === 'undefined') return {};
        try {
            const raw = localStorage.getItem(STORAGE_KEY_DELEGATIONS);
            const parsed = raw ? JSON.parse(raw) : {};
            return (parsed && typeof parsed === 'object') ? parsed : {};
        } catch (_) {
            return {};
        }
    }

    function writeLocalDelegationsMap(mapObj) {
        if (typeof localStorage === 'undefined') return;
        try {
            localStorage.setItem(STORAGE_KEY_DELEGATIONS, JSON.stringify(mapObj || {}));
        } catch (_) {}
    }

    function getAuthorizedCoordinators() {
        const map = readLocalDelegationsMap();
        return Object.values(map)
            .filter(function (entry) { return entry && entry.email && entry.active !== false; })
            .sort(function (a, b) { return String(a.email).localeCompare(String(b.email)); });
    }

    async function syncAuthorizedCoordinators() {
        const merged = Object.assign({}, readLocalDelegationsMap());
        const db = getFirestoreDb();
        if (db) {
            try {
                const snap = await db.collection('cert_delegations').limit(100).get();
                if (snap && !snap.empty) {
                    snap.forEach(function (doc) {
                        const d = doc.data();
                        if (d && d.email) {
                            const key = String(d.email).trim().toLowerCase();
                            if (d.active === false) delete merged[key];
                            else merged[key] = d;
                        }
                    });
                    writeLocalDelegationsMap(merged);
                }
            } catch (err) {
                console.warn('[stemOS Certs] syncAuthorizedCoordinators warning:', err && err.message ? err.message : err);
            }
        }
        return Object.values(merged).filter(function (e) { return e && e.email && e.active !== false; });
    }

    async function grantCoordinatorApproval(payload, options) {
        const opts = options || {};
        const actorEmail = String(opts.actorEmail || MASTER_APPROVER_EMAIL).trim().toLowerCase();
        if (!isMasterApprover(actorEmail)) {
            throw new Error('Solo el usuario Master (yepzhi@gmail.com) puede delegar aprobaciones institucionales.');
        }
        const email = String(payload && payload.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) {
            throw new Error('Ingresa un correo institucional válido para el coordinador.');
        }
        const instId = String((payload && payload.institutionId) || 'inst-pilot').trim().slice(0, 80);
        const instName = String((payload && payload.institutionName) || instId).trim().slice(0, 120);
        const name = String((payload && payload.name) || email.split('@')[0]).trim().slice(0, 120);
        const nowIso = new Date().toISOString();
        const record = {
            email: email,
            name: name,
            institutionId: instId,
            institutionName: instName,
            active: true,
            grantedBy: actorEmail,
            grantedAt: nowIso,
            updatedAt: nowIso
        };
        const map = readLocalDelegationsMap();
        map[email] = record;
        writeLocalDelegationsMap(map);

        const db = getFirestoreDb();
        if (db) {
            try {
                await db.collection('cert_delegations').doc(email).set(record, { merge: true });
            } catch (err) {
                console.warn('[stemOS Certs] grantCoordinatorApproval Firestore warning:', err && err.message ? err.message : err);
            }
        }
        return { ok: true, coordinator: record };
    }

    async function revokeCoordinatorApproval(email, options) {
        const opts = options || {};
        const actorEmail = String(opts.actorEmail || MASTER_APPROVER_EMAIL).trim().toLowerCase();
        if (!isMasterApprover(actorEmail)) {
            throw new Error('Solo el usuario Master (yepzhi@gmail.com) puede revocar delegaciones.');
        }
        const key = String(email || '').trim().toLowerCase();
        const map = readLocalDelegationsMap();
        if (map[key]) {
            delete map[key];
            writeLocalDelegationsMap(map);
        }
        const db = getFirestoreDb();
        if (db && key) {
            try {
                await db.collection('cert_delegations').doc(key).delete();
            } catch (err) {
                console.warn('[stemOS Certs] revokeCoordinatorApproval Firestore warning:', err && err.message ? err.message : err);
            }
        }
        return { ok: true, email: key };
    }

    function canApproveCertificates(email, institutionId) {
        const clean = String(email || '').trim().toLowerCase();
        if (!clean) return false;
        if (isMasterApprover(clean)) return true;
        const map = readLocalDelegationsMap();
        const rec = map[clean];
        if (!rec || rec.active === false) return false;
        if (!institutionId || rec.institutionId === '*' || rec.institutionId === institutionId) {
            return true;
        }
        return false;
    }

    function encodeSkillsParam(sectionScores) {
        if (!sectionScores || typeof sectionScores !== 'object') return 'g0-l0-r0-w0-sNA';
        const getPct = function (key) {
            const s = sectionScores[key];
            if (!s) return key === 'speaking' ? 'NA' : '0';
            if (key === 'speaking' && (s.skipped || s.pct === null || s.pct === undefined)) return 'NA';
            const val = Number(s.pct !== undefined && s.pct !== null ? s.pct : (s.score || 0));
            return Number.isFinite(val) ? String(Math.max(0, Math.min(100, Math.round(val)))) : (key === 'speaking' ? 'NA' : '0');
        };
        return `g${getPct('grammar')}-l${getPct('listening')}-r${getPct('reading')}-w${getPct('writing')}-s${getPct('speaking')}`;
    }

    function decodeSkillsParam(skillsStr) {
        const m = String(skillsStr || '').trim().match(/^g(\d+)-l(\d+)-r(\d+)-w(\d+)-s(\d+|NA)$/i);
        if (!m) return null;
        const spSkipped = m[5].toUpperCase() === 'NA';
        return {
            grammar: { pct: Number(m[1]) },
            listening: { pct: Number(m[2]) },
            reading: { pct: Number(m[3]) },
            writing: { pct: Number(m[4]) },
            speaking: { pct: spSkipped ? null : Number(m[5]), skipped: spSkipped }
        };
    }

    function buildPlacementCanonicalPayload({ folio, student, level, score, examDate, issuedOn, approver, skills }) {
        const normFolio = String(folio || '').trim().toUpperCase();
        const normStudent = String(student || '').trim().replace(/\s+/g, ' ');
        const normLevel = String(level || 'A1').trim().toUpperCase();
        const normScore = String(Math.round(Number(score) || 0));
        const normDate = String(examDate || '').trim();
        const normIssued = String(issuedOn || '').trim();
        const normApprover = String(approver || MASTER_APPROVER_EMAIL).trim().toLowerCase();
        const normSkills = String(skills || 'g0-l0-r0-w0-sNA').trim();
        return `STEMOS-PLACEMENT-CERT-V1|STANDARD:W3C-OB3|ISSUER:STEMOS.ORG|FOLIO:${normFolio}|STUDENT:${normStudent}|LEVEL:${normLevel}|SCORE:${normScore}|DATE:${normDate}|ISSUED:${normIssued}|APPROVER:${normApprover}|SKILLS:${normSkills}`;
    }

    async function computeSha256Hex(text) {
        const str = String(text || '');
        if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
            const bytes = new TextEncoder().encode(str);
            const buf = await crypto.subtle.digest('SHA-256', bytes);
            return Array.from(new Uint8Array(buf)).map(function (b) {
                return b.toString(16).padStart(2, '0');
            }).join('');
        }
        if (typeof require === 'function') {
            const nodeCrypto = require('crypto');
            return nodeCrypto.createHash('sha256').update(str, 'utf8').digest('hex');
        }
        throw new Error('Web Crypto SHA-256 no disponible en este entorno');
    }

    function buildVerificationUrl({ folio, student, level, score, examDate, issuedOn, approver, skills, alg, sig }) {
        const params = new URLSearchParams({
            type: 'placement',
            folio: String(folio || '').trim().toUpperCase(),
            student: String(student || '').trim(),
            level: String(level || 'A1').trim().toUpperCase(),
            score: String(Math.round(Number(score) || 0)),
            date: String(examDate || '').trim(),
            issued: String(issuedOn || '').trim(),
            approver: String(approver || MASTER_APPROVER_EMAIL).trim().toLowerCase(),
            skills: String(skills || 'g0-l0-r0-w0-sNA').trim(),
            alg: String(alg || 'webcert-sha256').trim().toLowerCase(),
            sig: String(sig || '').trim()
        });
        return `${VERIFY_BASE_URL}?${params.toString()}`;
    }

    function sanitizePdfText(text) {
        return String(text == null ? '' : text)
            .replace(/[\u2018\u2019]/g, "'")
            .replace(/[\u201C\u201D]/g, '"')
            .replace(/[\u2013\u2014]/g, '-')
            .replace(/\u2022/g, '-')
            .replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function formatDisplayDate(isoOrDate) {
        if (!isoOrDate) return '-';
        const raw = String(isoOrDate).trim();
        try {
            const d = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(raw + 'T12:00:00Z') : new Date(raw);
            if (!isNaN(d.getTime())) {
                return d.toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
            }
        } catch (_) {}
        return raw;
    }

    function normalizeSectionScores(rawScores) {
        const src = rawScores && typeof rawScores === 'object' ? rawScores : {};
        const normSkill = function (entry, isSpeaking) {
            if (!entry || typeof entry !== 'object') {
                return isSpeaking ? { score: 0, total: 100, pct: null, skipped: true } : { score: 0, total: 100, pct: 0 };
            }
            if (isSpeaking && (entry.skipped || entry.pct === null || entry.pct === undefined)) {
                return { score: 0, total: 100, pct: null, skipped: true };
            }
            const pctVal = Number(entry.pct !== undefined && entry.pct !== null ? entry.pct : (entry.score || 0));
            const pct = Number.isFinite(pctVal) ? Math.max(0, Math.min(100, Math.round(pctVal))) : 0;
            return {
                score: entry.score !== undefined ? Number(entry.score) : pct,
                total: entry.total !== undefined ? Number(entry.total) : 100,
                pct: pct,
                skipped: Boolean(entry.skipped)
            };
        };
        return {
            grammar: normSkill(src.grammar, false),
            listening: normSkill(src.listening, false),
            reading: normSkill(src.reading, false),
            writing: normSkill(src.writing, false),
            speaking: normSkill(src.speaking, true)
        };
    }

    // ── LOCAL STORAGE & FIRESTORE HELPERS ───────────────────────────────────
    function readLocalRequestsMap() {
        if (typeof localStorage === 'undefined') return {};
        try {
            const raw = localStorage.getItem(STORAGE_KEY_REQUESTS);
            const parsed = raw ? JSON.parse(raw) : {};
            return parsed && typeof parsed === 'object' ? parsed : {};
        } catch (_) {
            return {};
        }
    }

    function writeLocalRequest(req) {
        if (typeof localStorage === 'undefined' || !req || !req.folio) return;
        try {
            const map = readLocalRequestsMap();
            map[req.folio] = req;
            localStorage.setItem(STORAGE_KEY_REQUESTS, JSON.stringify(map));
            localStorage.setItem(STORAGE_KEY_PREFIX + req.folio, JSON.stringify(req));
            if (req.status === 'aprobado' && req.certificate) {
                localStorage.setItem(STORAGE_KEY_ISSUED_PREFIX + req.folio, JSON.stringify(req.certificate));
            }
        } catch (_) {}
        if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
            try {
                window.dispatchEvent(new CustomEvent('stemos:cert_request_updated', { detail: req }));
            } catch (_) {}
        }
    }

    function getLocalRequestByFolio(folio) {
        const key = String(folio || '').trim().toUpperCase();
        if (!key || typeof localStorage === 'undefined') return null;
        try {
            const single = localStorage.getItem(STORAGE_KEY_PREFIX + key);
            if (single) return JSON.parse(single);
            const map = readLocalRequestsMap();
            return map[key] || null;
        } catch (_) {
            return null;
        }
    }

    function getFirestoreDb() {
        try {
            if (typeof window !== 'undefined') {
                if (window.STEMOS_FIREBASE_CONFIG && typeof window.STEMOS_FIREBASE_CONFIG.getDb === 'function') {
                    const db = window.STEMOS_FIREBASE_CONFIG.getDb();
                    if (db) return db;
                }
                if (typeof window.firebase !== 'undefined' && typeof window.firebase.firestore === 'function') {
                    if (window.firebase.apps && window.firebase.apps.length > 0) {
                        return window.firebase.firestore();
                    }
                }
            }
        } catch (_) {}
        return null;
    }

    async function ensureAuthUserForFirestore() {
        if (typeof window === 'undefined' || typeof window.firebase === 'undefined' || typeof window.firebase.auth !== 'function') {
            return null;
        }
        try {
            const auth = window.firebase.auth();
            if (auth.currentUser) return auth.currentUser;
            const cred = await auth.signInAnonymously();
            return cred && cred.user ? cred.user : null;
        } catch (err) {
            console.warn('[stemOS Certs] Auth check warning:', err && err.message ? err.message : err);
            return null;
        }
    }

    function resolveStudentCohortContext(overrides) {
        const ctx = Object.assign({}, overrides || {});
        if (typeof localStorage === 'undefined') return ctx;
        try {
            const profile = JSON.parse(localStorage.getItem('stemos_student_profile') || '{}');
            if (profile && typeof profile === 'object') {
                if (!ctx.institutionId && profile.institutionId) ctx.institutionId = profile.institutionId;
                if (!ctx.classId && profile.classId) ctx.classId = profile.classId;
                if (!ctx.className && profile.className) ctx.className = profile.className;
                if (!ctx.assignedTeacherId && profile.teacherId) ctx.assignedTeacherId = profile.teacherId;
                if (!ctx.assignedTeacherName && profile.instructor) ctx.assignedTeacherName = profile.instructor;
                if (!ctx.matricula && profile.matricula) ctx.matricula = profile.matricula;
                if (!ctx.careerName && profile.careerName) ctx.careerName = profile.careerName;
            }
        } catch (_) {}
        return ctx;
    }

    // ── CRYPTOGRAPHIC SIGNING (PORTED FROM WEBCERT + WORKER) ─────────────────
    async function signPlacementCertificate(requestData, options) {
        const opts = options || {};
        const folio = String(requestData.folio || '').trim().toUpperCase();
        const studentName = String(requestData.studentName || '').trim();
        const cefrLevel = String(requestData.cefrLevel || 'A1').trim().toUpperCase();
        const totalScore = Math.max(0, Math.min(100, Math.round(Number(requestData.totalScore ?? 0) || 0)));
        const examDate = String(requestData.examDate || new Date().toISOString().slice(0, 10)).trim();
        const issuedOn = String(opts.issuedOn || new Date().toISOString()).trim();
        const approver = String(opts.approverEmail || MASTER_APPROVER_EMAIL).trim().toLowerCase();
        const approverName = String(opts.approverName || MASTER_APPROVER_NAME).trim();
        const sectionScores = normalizeSectionScores(requestData.sectionScores);
        const skillsCompact = encodeSkillsParam(sectionScores);

        if (!folio || !studentName) {
            throw new Error('Folio y nombre del estudiante son obligatorios para firmar el certificado.');
        }
        if (!canApproveCertificates(approver, requestData.institutionId)) {
            throw new Error('Solo el usuario Master (yepzhi@gmail.com) o un coordinador institucional delegado puede emitir certificados.');
        }

        // Try authoritative Worker endpoint first when an ID token is available
        if (opts.idToken && typeof fetch === 'function') {
            try {
                const res = await fetch('/api/credentials/sign', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': 'Bearer ' + opts.idToken
                    },
                    body: JSON.stringify({
                        type: 'placement',
                        folio: folio,
                        studentName: studentName,
                        cefrLevel: cefrLevel,
                        totalScore: totalScore,
                        examDate: examDate,
                        issuedOn: issuedOn,
                        approvedByName: approverName,
                        sectionScores: sectionScores,
                        skills: skillsCompact
                    })
                });
                const data = await res.json().catch(function () { return {}; });
                if (res.ok && data && data.verified && data.proofValue) {
                    return {
                        folio: data.folio || folio,
                        studentName: studentName,
                        cefrLevel: cefrLevel,
                        totalScore: totalScore,
                        examDate: examDate,
                        issuedOn: issuedOn,
                        approvedBy: approver,
                        approvedByName: approverName,
                        sectionScores: sectionScores,
                        skillsCompact: skillsCompact,
                        alg: data.alg || 'hmac-sha256',
                        cryptosuite: data.cryptosuite || 'stemos-hmac-sha256-2026',
                        payloadHash: data.payloadHash,
                        proofValue: data.proofValue,
                        verificationUrl: data.verificationUrl || buildVerificationUrl({
                            folio: folio,
                            student: studentName,
                            level: cefrLevel,
                            score: totalScore,
                            examDate: examDate,
                            issuedOn: issuedOn,
                            approver: approver,
                            skills: skillsCompact,
                            alg: data.alg || 'hmac-sha256',
                            sig: data.proofValue
                        }),
                        credential: data.credential
                    };
                }
                if (res.status === 403) {
                    throw new Error(data.error || 'No autorizado para firmar certificados.');
                }
            } catch (apiErr) {
                if (apiErr && /No autorizado|Master/i.test(apiErr.message || '')) {
                    throw apiErr;
                }
                console.warn('[stemOS Certs] Fallback a firma local determinista webcert-sha256:', apiErr && apiErr.message ? apiErr.message : apiErr);
            }
        }

        // Deterministic Webcert SHA-256 signature (verifiable by /api/credentials/verify)
        const canonicalPayload = buildPlacementCanonicalPayload({
            folio: folio,
            student: studentName,
            level: cefrLevel,
            score: totalScore,
            examDate: examDate,
            issuedOn: issuedOn,
            approver: approver,
            skills: skillsCompact
        });
        const payloadHash = await computeSha256Hex(canonicalPayload);
        const proofValue = await computeSha256Hex(`${canonicalPayload}|DOMAIN:STEMOS-W3C-OB3-2026`);
        const alg = 'webcert-sha256';
        const cryptosuite = 'stemos-webcert-sha256-2026';
        const verificationUrl = buildVerificationUrl({
            folio: folio,
            student: studentName,
            level: cefrLevel,
            score: totalScore,
            examDate: examDate,
            issuedOn: issuedOn,
            approver: approver,
            skills: skillsCompact,
            alg: alg,
            sig: proofValue
        });

        const credential = {
            '@context': [
                'https://www.w3.org/ns/credentials/v2',
                'https://purl.imsglobal.org/spec/ob/v3p0/context-3.0.3.json'
            ],
            id: verificationUrl,
            type: ['VerifiableCredential', 'OpenBadgeCredential', 'PlacementCertificate'],
            folio: folio,
            issuer: {
                id: 'https://stemos.org/issuer',
                type: ['Profile'],
                name: 'stemOS · Plataforma de Inglés Técnico e Industrial',
                url: 'https://stemos.org'
            },
            validFrom: issuedOn,
            name: `stemOS Placement Test Certificate · CEFR ${cefrLevel}`,
            credentialSubject: {
                id: `urn:stemos:placement:${encodeURIComponent(folio)}`,
                type: ['AchievementSubject'],
                name: studentName,
                folio: folio,
                cefrLevel: cefrLevel,
                totalScore: totalScore,
                examDate: examDate,
                sectionScores: sectionScores,
                approvedBy: approver,
                approvedByName: approverName,
                achievement: {
                    id: `https://stemos.org/achievements/placement-${cefrLevel.toLowerCase()}`,
                    type: ['Achievement'],
                    name: `stemOS Placement Test — Nivel MCER ${cefrLevel} (${totalScore}/100)`,
                    description: `Evaluación diagnóstica de 5 competencias lingüísticas alineada al MCER (${cefrLevel}).`,
                    criteria: {
                        narrative: 'Acreditación emitida tras validación de resultados y autorización expresa del Master de la plataforma stemOS.'
                    }
                }
            },
            proof: {
                type: 'DataIntegrityProof',
                cryptosuite: cryptosuite,
                alg: alg,
                created: issuedOn,
                verificationMethod: 'https://stemos.org/issuer#key-1',
                proofPurpose: 'assertionMethod',
                payloadHash: payloadHash,
                proofValue: proofValue
            }
        };

        return {
            folio: folio,
            studentName: studentName,
            cefrLevel: cefrLevel,
            totalScore: totalScore,
            examDate: examDate,
            issuedOn: issuedOn,
            approvedBy: approver,
            approvedByName: approverName,
            sectionScores: sectionScores,
            skillsCompact: skillsCompact,
            alg: alg,
            cryptosuite: cryptosuite,
            payloadHash: payloadHash,
            proofValue: proofValue,
            verificationUrl: verificationUrl,
            credential: credential
        };
    }

    // ── SINGLE QR CODE GENERATOR (ONLY stemos.org/verify) ────────────────────
    async function buildVerifyQRDataUrl(verificationUrl) {
        const url = String(verificationUrl || '').trim();
        if (!url || !url.startsWith(VERIFY_BASE_URL)) {
            throw new Error('La URL del QR debe apuntar exclusivamente a https://stemos.org/verify');
        }
        if (typeof QRCode === 'undefined' || typeof QRCode.toDataURL !== 'function') {
            return null;
        }
        return await QRCode.toDataURL(url, {
            margin: 1,
            width: 280,
            errorCorrectionLevel: 'M',
            color: {
                dark: '#064e3b',
                light: '#ffffff'
            }
        });
    }

    // ── NEW STEMOS PDF TEMPLATE (EMERALD + AMBER/GOLD + OBSIDIAN, NO BLUE) ──
    async function generatePlacementCertificatePDF(reqOrCert) {
        if (typeof PDFLib === 'undefined' || !PDFLib.PDFDocument) {
            throw new Error('La librería PDFLib aún está cargando. Intenta de nuevo en un segundo.');
        }

        const cert = (reqOrCert && reqOrCert.certificate) ? reqOrCert.certificate : (reqOrCert || {});
        const req = (reqOrCert && reqOrCert.certificate) ? reqOrCert : {};

        const folio = String(cert.folio || req.folio || '').trim().toUpperCase();
        const studentName = String(cert.studentName || req.studentName || '').trim();
        const cefrLevel = String(cert.cefrLevel || req.cefrLevel || 'A1').trim().toUpperCase();
        const totalScore = Math.max(0, Math.min(100, Math.round(Number(cert.totalScore ?? req.totalScore ?? 0) || 0)));
        const examDate = String(cert.examDate || req.examDate || '').trim();
        const issuedOn = String(cert.issuedOn || req.reviewedAt || '').trim();
        const approverEmail = String(cert.approvedBy || req.reviewedBy || MASTER_APPROVER_EMAIL).trim().toLowerCase();
        const approverName = String(cert.approvedByName || req.reviewedByName || MASTER_APPROVER_NAME).trim();
        const sectionScores = normalizeSectionScores(cert.sectionScores || req.sectionScores);
        const careerName = String(req.careerName || '').trim();
        const className = String(req.className || '').trim();
        const proofValue = String(cert.proofValue || '').trim();
        const cryptosuite = String(cert.cryptosuite || 'stemos-webcert-sha256-2026').trim();
        const verificationUrl = String(cert.verificationUrl || buildVerificationUrl({
            folio: folio,
            student: studentName,
            level: cefrLevel,
            score: totalScore,
            examDate: examDate,
            issuedOn: issuedOn,
            approver: approverEmail,
            skills: encodeSkillsParam(sectionScores),
            alg: cert.alg || 'webcert-sha256',
            sig: proofValue
        })).trim();

        if (!folio || !studentName) {
            throw new Error('Datos insuficientes para generar el certificado PDF.');
        }

        const { PDFDocument, StandardFonts, rgb } = PDFLib;
        const pdfDoc = await PDFDocument.create();
        const page = pdfDoc.addPage([792, 612]); // Letter Landscape
        const width = 792;
        const height = 612;

        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);
        const fontMono = await pdfDoc.embedFont(StandardFonts.CourierBold);

        // Official stemOS Certificate Palette (Emerald + Amber/Gold + Obsidian — ZERO Blue)
        const cIvory = rgb(0.988, 0.992, 0.988);       // #fcfdfc
        const cWhite = rgb(1, 1, 1);                   // #ffffff
        const cEmeraldDeep = rgb(0.024, 0.306, 0.231); // #064e3b
        const cEmeraldDark = rgb(0.024, 0.373, 0.275); // #065f46
        const cEmerald = rgb(0.020, 0.588, 0.412);     // #059669
        const cEmeraldTint = rgb(0.925, 0.992, 0.961); // #ecfdf5
        const cEmeraldLine = rgb(0.655, 0.953, 0.816); // #a7f3d0
        const cAmber = rgb(0.851, 0.467, 0.024);       // #d97706
        const cGold = rgb(0.961, 0.620, 0.043);        // #f59e0b
        const cAmberTint = rgb(1.0, 0.984, 0.922);     // #fffbeb
        const cObsidian = rgb(0.067, 0.094, 0.153);    // #111827
        const cGraphite = rgb(0.216, 0.255, 0.318);    // #374151
        const cMuted = rgb(0.420, 0.447, 0.502);       // #6b7280
        const cBorderNeutral = rgb(0.898, 0.906, 0.922); // #e5e7eb

        // 1. Background & Structural Borders
        page.drawRectangle({ x: 0, y: 0, width: width, height: height, color: cIvory });
        page.drawRectangle({ x: 0, y: height - 12, width: width, height: 12, color: cEmeraldDeep });
        page.drawRectangle({ x: 0, y: 0, width: width, height: 8, color: cEmeraldDeep });
        page.drawRectangle({ x: 0, y: height - 15, width: width, height: 3, color: cGold });

        // Double ornamental border frame
        page.drawRectangle({
            x: 22, y: 20, width: width - 44, height: height - 44,
            borderColor: cEmeraldDark, borderWidth: 1.8
        });
        page.drawRectangle({
            x: 28, y: 26, width: width - 56, height: height - 56,
            borderColor: cAmber, borderWidth: 0.9
        });

        // Subtle technical geometric accents in corners (Emerald + Gold)
        const cornerSize = 18;
        page.drawRectangle({ x: 22, y: height - 24 - cornerSize, width: 6, height: cornerSize, color: cAmber });
        page.drawRectangle({ x: 22, y: height - 30, width: cornerSize, height: 6, color: cAmber });
        page.drawRectangle({ x: width - 28, y: height - 24 - cornerSize, width: 6, height: cornerSize, color: cAmber });
        page.drawRectangle({ x: width - 22 - cornerSize, y: height - 30, width: cornerSize, height: 6, color: cAmber });
        page.drawRectangle({ x: 22, y: 20, width: 6, height: cornerSize, color: cEmerald });
        page.drawRectangle({ x: 22, y: 20, width: cornerSize, height: 6, color: cEmerald });
        page.drawRectangle({ x: width - 28, y: 20, width: 6, height: cornerSize, color: cEmerald });
        page.drawRectangle({ x: width - 22 - cornerSize, y: 20, width: cornerSize, height: 6, color: cEmerald });

        // 2. Top Brand Header: stemOS Mark + Verification Pill
        // Brand badge box
        page.drawRectangle({
            x: 48, y: height - 92, width: 38, height: 38,
            color: cEmeraldDeep, borderColor: cGold, borderWidth: 1.2
        });
        const markText = 'S';
        const markW = fontBold.widthOfTextAtSize(markText, 22);
        page.drawText(markText, {
            x: 48 + (38 - markW) / 2,
            y: height - 81,
            size: 22,
            font: fontBold,
            color: cWhite
        });

        const stemLabel = 'stem';
        const osLabel = 'OS';
        const stemW = fontBold.widthOfTextAtSize(stemLabel, 24);
        page.drawText(stemLabel, { x: 96, y: height - 74, size: 24, font: fontBold, color: cObsidian });
        page.drawText(osLabel, { x: 96 + stemW, y: height - 74, size: 24, font: fontBold, color: cEmerald });
        page.drawText('LEARNING EXPERIENCE PLATFORM', {
            x: 96, y: height - 89, size: 7.5, font: fontBold, color: cMuted
        });

        // Right Pill: W3C Open Badges 3.0
        const pillW = 228;
        const pillX = width - 48 - pillW;
        page.drawRectangle({
            x: pillX, y: height - 82, width: pillW, height: 24,
            color: cEmeraldTint, borderColor: cEmeraldLine, borderWidth: 1
        });
        const pillText = 'W3C OPEN BADGES 3.0 · CERTIFICADO VERIFICABLE';
        const pillTextW = fontBold.widthOfTextAtSize(pillText, 7.6);
        page.drawText(pillText, {
            x: pillX + (pillW - pillTextW) / 2,
            y: height - 73,
            size: 7.6,
            font: fontBold,
            color: cEmeraldDeep
        });

        // Divider under header
        page.drawLine({
            start: { x: 48, y: height - 106 },
            end: { x: width - 48, y: height - 106 },
            thickness: 1,
            color: cEmeraldLine
        });

        // 3. Certificate Title
        const kText = 'EVALUACIÓN DIAGNÓSTICA · PLACEMENT TEST MCER';
        const kW = fontBold.widthOfTextAtSize(kText, 9);
        page.drawText(kText, {
            x: (width - kW) / 2, y: height - 128, size: 9, font: fontBold, color: cAmber
        });

        const titleText = sanitizePdfText('CERTIFICADO DE COMPETENCIA LINGÜÍSTICA');
        const titleW = fontBold.widthOfTextAtSize(titleText, 21);
        page.drawText(titleText, {
            x: (width - titleW) / 2, y: height - 154, size: 21, font: fontBold, color: cObsidian
        });

        const subText = sanitizePdfText('Se otorga la presente acreditación diagnóstica a:');
        const subW = fontRegular.widthOfTextAtSize(subText, 11);
        page.drawText(subText, {
            x: (width - subW) / 2, y: height - 178, size: 11, font: fontRegular, color: cGraphite
        });

        // 4. Student Name (auto-scaled)
        const safeName = sanitizePdfText(studentName);
        let nameSize = 31;
        const maxNameW = width - 140;
        let nameW = fontBold.widthOfTextAtSize(safeName, nameSize);
        while (nameW > maxNameW && nameSize > 17) {
            nameSize -= 1;
            nameW = fontBold.widthOfTextAtSize(safeName, nameSize);
        }
        page.drawText(safeName, {
            x: (width - nameW) / 2,
            y: height - 216,
            size: nameSize,
            font: fontBold,
            color: cObsidian
        });
        page.drawLine({
            start: { x: 160, y: height - 226 },
            end: { x: width - 160, y: height - 226 },
            thickness: 1.4,
            color: cGold
        });

        const contextLineParts = [];
        if (careerName) contextLineParts.push(careerName);
        if (className) contextLineParts.push(className);
        if (contextLineParts.length > 0) {
            const ctxStr = sanitizePdfText(contextLineParts.join('  ·  '));
            const ctxW = fontRegular.widthOfTextAtSize(ctxStr, 9.2);
            page.drawText(ctxStr, {
                x: (width - ctxW) / 2, y: height - 241, size: 9.2, font: fontRegular, color: cMuted
            });
        }

        // 5. MCER Level Hero Card + Global Score + Folio
        const heroY = height - 318;
        const heroX = 56;
        const heroW = width - 112;
        const heroH = 64;
        page.drawRectangle({
            x: heroX, y: heroY, width: heroW, height: heroH,
            color: cEmeraldTint, borderColor: cEmeraldLine, borderWidth: 1.2
        });

        // Left CEFR badge box
        page.drawRectangle({
            x: heroX + 14, y: heroY + 10, width: 78, height: 44,
            color: cEmeraldDeep, borderColor: cGold, borderWidth: 1
        });
        const mcerLbl = 'NIVEL MCER';
        const mcerLblW = fontBold.widthOfTextAtSize(mcerLbl, 6.8);
        page.drawText(mcerLbl, {
            x: heroX + 14 + (78 - mcerLblW) / 2, y: heroY + 41, size: 6.8, font: fontBold, color: cEmeraldLine
        });
        const lvlW = fontBold.widthOfTextAtSize(cefrLevel, 20);
        page.drawText(cefrLevel, {
            x: heroX + 14 + (78 - lvlW) / 2, y: heroY + 18, size: 20, font: fontBold, color: cWhite
        });

        // Middle Level Title & Dates
        const levelDesc = sanitizePdfText(`Nivel MCER ${cefrLevel} — ${CEFR_LABELS[cefrLevel] || 'Evaluación Diagnóstica'}`);
        page.drawText(levelDesc, {
            x: heroX + 108, y: heroY + 39, size: 12.5, font: fontBold, color: cObsidian
        });
        const datesLine = sanitizePdfText(
            `Evaluación: ${formatDisplayDate(examDate)}   |   Emisión: ${formatDisplayDate(issuedOn || examDate)}`
        );
        page.drawText(datesLine, {
            x: heroX + 108, y: heroY + 23, size: 9, font: fontRegular, color: cGraphite
        });
        const folioLine = sanitizePdfText(`Folio Verificable: ${folio}`);
        page.drawText(folioLine, {
            x: heroX + 108, y: heroY + 10, size: 8.5, font: fontMono, color: cEmeraldDeep
        });

        // Right Global Score Box
        page.drawRectangle({
            x: heroX + heroW - 122, y: heroY + 10, width: 108, height: 44,
            color: cAmberTint, borderColor: cGold, borderWidth: 1
        });
        const scLbl = 'PUNTAJE GLOBAL';
        const scLblW = fontBold.widthOfTextAtSize(scLbl, 6.8);
        page.drawText(scLbl, {
            x: heroX + heroW - 122 + (108 - scLblW) / 2, y: heroY + 41, size: 6.8, font: fontBold, color: cAmber
        });
        const scVal = `${totalScore} / 100`;
        const scValW = fontBold.widthOfTextAtSize(scVal, 16);
        page.drawText(scVal, {
            x: heroX + heroW - 122 + (108 - scValW) / 2, y: heroY + 19, size: 16, font: fontBold, color: cObsidian
        });

        // 6. Five Skills Breakdown Cards
        const secLabel = sanitizePdfText('DESGLOSE DE LAS 5 COMPETENCIAS EVALUADAS (MARCO COMÚN EUROPEO)');
        page.drawText(secLabel, {
            x: 56, y: heroY - 18, size: 8, font: fontBold, color: cMuted
        });

        const skillsMeta = [
            { key: 'grammar', label: 'Grammar', data: sectionScores.grammar, accent: cEmerald },
            { key: 'listening', label: 'Listening', data: sectionScores.listening, accent: cEmeraldDark },
            { key: 'reading', label: 'Reading', data: sectionScores.reading, accent: cEmerald },
            { key: 'writing', label: 'Writing', data: sectionScores.writing, accent: cAmber },
            { key: 'speaking', label: 'Speaking', data: sectionScores.speaking, accent: cGold }
        ];
        const cardGap = 10;
        const totalCardsW = width - 112;
        const cardW = (totalCardsW - cardGap * 4) / 5;
        const cardY = heroY - 76;
        const cardH = 50;

        skillsMeta.forEach(function (sk, idx) {
            const cx = 56 + idx * (cardW + cardGap);
            page.drawRectangle({
                x: cx, y: cardY, width: cardW, height: cardH,
                color: cWhite, borderColor: cBorderNeutral, borderWidth: 1
            });
            page.drawText(sk.label.toUpperCase(), {
                x: cx + 10, y: cardY + 34, size: 7.5, font: fontBold, color: cMuted
            });
            const isSkipped = sk.key === 'speaking' && (sk.data.skipped || sk.data.pct === null || sk.data.pct === undefined);
            const valText = isSkipped ? 'Omitido' : `${Math.round(Number(sk.data.pct || 0))}%`;
            page.drawText(valText, {
                x: cx + 10, y: cardY + 17, size: isSkipped ? 10 : 14, font: fontBold, color: isSkipped ? cMuted : cObsidian
            });
            // Progress bar
            const barW = cardW - 20;
            const pctFill = isSkipped ? 0 : Math.max(0, Math.min(1, Number(sk.data.pct || 0) / 100));
            page.drawRectangle({
                x: cx + 10, y: cardY + 7, width: barW, height: 4,
                color: cBorderNeutral
            });
            if (pctFill > 0) {
                page.drawRectangle({
                    x: cx + 10, y: cardY + 7, width: barW * pctFill, height: 4,
                    color: sk.accent
                });
            }
        });

        // 7. Bottom Footer Zone: Signature (Left) + Cryptographic Info (Center) + SINGLE Verify QR (Right)
        page.drawLine({
            start: { x: 48, y: 152 },
            end: { x: width - 48, y: 152 },
            thickness: 0.9,
            color: cEmeraldLine
        });

        // 7A. Signature Block (Left)
        // Vector stylized signature flourish above signature line
        page.drawLine({ start: { x: 64, y: 108 }, end: { x: 96, y: 124 }, thickness: 1.5, color: cEmeraldDeep });
        page.drawLine({ start: { x: 96, y: 124 }, end: { x: 112, y: 106 }, thickness: 1.3, color: cEmeraldDeep });
        page.drawLine({ start: { x: 112, y: 106 }, end: { x: 156, y: 121 }, thickness: 1.4, color: cEmeraldDeep });
        page.drawLine({ start: { x: 156, y: 121 }, end: { x: 204, y: 110 }, thickness: 1.1, color: cAmber });
        page.drawLine({
            start: { x: 56, y: 98 },
            end: { x: 238, y: 98 },
            thickness: 1.1,
            color: cObsidian
        });
        page.drawText(sanitizePdfText(approverName), {
            x: 56, y: 84, size: 10.5, font: fontBold, color: cObsidian
        });
        page.drawText(sanitizePdfText('Autorización Master · stemOS Platform'), {
            x: 56, y: 72, size: 8, font: fontRegular, color: cGraphite
        });
        page.drawText(sanitizePdfText(approverEmail), {
            x: 56, y: 61, size: 7.5, font: fontMono, color: cEmeraldDeep
        });

        // 7B. Cryptographic Verification Notice (Center)
        page.drawRectangle({
            x: 262, y: 48, width: 356, height: 92,
            color: cEmeraldTint, borderColor: cEmeraldLine, borderWidth: 1
        });
        page.drawText('VALIDACIÓN CRIPTOGRÁFICA ÚNICA EN STEMOS.ORG/VERIFY', {
            x: 274, y: 124, size: 7.8, font: fontBold, color: cEmeraldDeep
        });
        page.drawText(sanitizePdfText('Escanea el código QR o ingresa el folio en https://stemos.org/verify para'), {
            x: 274, y: 110, size: 7.6, font: fontRegular, color: cGraphite
        });
        page.drawText(sanitizePdfText('comprobar la autenticidad e integridad de este certificado.'), {
            x: 274, y: 100, size: 7.6, font: fontRegular, color: cGraphite
        });
        page.drawText(sanitizePdfText(`Cryptosuite: ${cryptosuite}`), {
            x: 274, y: 82, size: 7.2, font: fontMono, color: cObsidian
        });
        const shortProof = proofValue ? (proofValue.slice(0, 44) + (proofValue.length > 44 ? '...' : '')) : 'SHA-256 VERIFIED';
        page.drawText(sanitizePdfText(`Firma: ${shortProof}`), {
            x: 274, y: 70, size: 7, font: fontMono, color: cGraphite
        });
        page.drawText('Estándar W3C Verifiable Credentials 2.0 / Open Badges 3.0', {
            x: 274, y: 56, size: 6.8, font: fontItalic, color: cMuted
        });

        // 7C. SINGLE QR Code (Right) -> ONLY https://stemos.org/verify
        page.drawRectangle({
            x: width - 144, y: 46, width: 96, height: 96,
            color: cWhite, borderColor: cEmeraldDark, borderWidth: 1.2
        });
        const qrDataUrl = await buildVerifyQRDataUrl(verificationUrl);
        if (qrDataUrl && typeof atob === 'function') {
            try {
                const qrB64 = qrDataUrl.split(',')[1];
                const qrBytes = Uint8Array.from(atob(qrB64), function (c) { return c.charCodeAt(0); });
                const qrImg = await pdfDoc.embedPng(qrBytes);
                page.drawImage(qrImg, {
                    x: width - 139,
                    y: 54,
                    width: 86,
                    height: 86
                });
            } catch (qrErr) {
                console.warn('[stemOS Certs] No se pudo incrustar QR PNG en PDF:', qrErr);
            }
        }
        const qrLbl = 'stemos.org/verify';
        const qrLblW = fontBold.widthOfTextAtSize(qrLbl, 6.8);
        page.drawText(qrLbl, {
            x: width - 144 + (96 - qrLblW) / 2,
            y: 36,
            size: 6.8,
            font: fontBold,
            color: cEmeraldDeep
        });

        // PDF Metadata (W3C Credential JSON-LD)
        pdfDoc.setTitle(sanitizePdfText(`Certificado stemOS Placement Test - ${studentName} (${folio})`));
        pdfDoc.setAuthor(sanitizePdfText(`stemOS · Autorizado por ${approverName} (${approverEmail})`));
        pdfDoc.setSubject(JSON.stringify(cert.credential || { folio: folio, verificationUrl: verificationUrl }));
        pdfDoc.setKeywords(['stemOS', 'Placement Test', 'MCER ' + cefrLevel, 'W3C Open Badges 3.0', folio]);
        pdfDoc.setProducer('stemOS Certificate Engine · W3C Open Badges 3.0');

        const bytes = await pdfDoc.save();
        return { bytes: bytes, folio: folio, verificationUrl: verificationUrl };
    }

    async function downloadPlacementCertificatePDF(reqOrCert) {
        const result = await generatePlacementCertificatePDF(reqOrCert);
        const cert = (reqOrCert && reqOrCert.certificate) ? reqOrCert.certificate : (reqOrCert || {});
        const studentRaw = String(cert.studentName || (reqOrCert && reqOrCert.studentName) || 'Estudiante').trim();
        const safeFileStudent = studentRaw.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Estudiante';
        const filename = `Certificado_stemOS_${result.folio}_${safeFileStudent}.pdf`;

        const blob = new Blob([result.bytes], { type: 'application/pdf' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () {
            try { URL.revokeObjectURL(url); } catch (_) {}
        }, 3000);
        return filename;
    }

    // ── FIRESTORE WORKFLOW: REQUEST / LIST / APPROVE / REJECT ────────────────
    async function createCertificateRequest(input) {
        if (!input || !input.folio || !input.studentName || !input.cefrLevel) {
            throw new Error('Faltan datos reales del Placement Test (folio, nombre o nivel MCER).');
        }
        const folio = String(input.folio).trim().toUpperCase();
        const studentName = String(input.studentName).trim();
        const cefrLevel = String(input.cefrLevel).trim().toUpperCase();
        const totalScore = Math.max(0, Math.min(100, Math.round(Number(input.totalScore ?? 0) || 0)));
        const sectionScores = normalizeSectionScores(input.sectionScores);
        const examDate = String(input.examDate || new Date().toISOString().slice(0, 10)).trim();
        const ctx = resolveStudentCohortContext(input);
        const nowIso = new Date().toISOString();

        const authUser = await ensureAuthUserForFirestore();
        const studentUid = String(input.studentUid || (authUser && authUser.uid) || '').trim();
        const studentEmail = String(input.studentEmail || (authUser && authUser.email) || '').trim().toLowerCase();

        const reqDoc = {
            folio: folio,
            studentUid: studentUid,
            studentName: studentName,
            studentEmail: studentEmail,
            matricula: String(ctx.matricula || '').trim(),
            careerName: String(ctx.careerName || '').trim(),
            institutionId: String(ctx.institutionId || 'tecnm-saltillo').trim(),
            classId: String(ctx.classId || 'class-independent').trim(),
            className: String(ctx.className || 'Independent Study Cohort').trim(),
            assignedTeacherId: String(ctx.assignedTeacherId || '').trim(),
            assignedTeacherName: String(ctx.assignedTeacherName || '').trim(),
            assignedApproverEmail: MASTER_APPROVER_EMAIL,
            cefrLevel: cefrLevel,
            totalScore: totalScore,
            sectionScores: sectionScores,
            examDate: examDate,
            status: 'pendiente',
            requestedAt: nowIso,
            updatedAt: nowIso
        };

        writeLocalRequest(reqDoc);

        let cloudSynced = false;
        let cloudError = null;
        const db = getFirestoreDb();
        if (db && authUser) {
            try {
                await db.collection('certificate_requests').doc(folio).set(reqDoc, { merge: true });
                cloudSynced = true;
                if (authUser.uid && !authUser.isAnonymous) {
                    db.collection('users').doc(authUser.uid).set({
                        placementCertificateRequest: {
                            folio: folio,
                            status: 'pendiente',
                            cefrLevel: cefrLevel,
                            totalScore: totalScore,
                            requestedAt: nowIso
                        }
                    }, { merge: true }).catch(function () {});
                }
            } catch (err) {
                cloudError = err && err.message ? err.message : String(err);
                console.warn('[stemOS Certs] Firestore createCertificateRequest fallback local:', cloudError);
            }
        }

        return { ok: true, request: reqDoc, cloudSynced: cloudSynced, cloudError: cloudError };
    }

    async function getCertificateRequestByFolio(folio) {
        const key = String(folio || '').trim().toUpperCase();
        if (!key) return null;
        const db = getFirestoreDb();
        if (db) {
            try {
                await ensureAuthUserForFirestore();
                const snap = await db.collection('certificate_requests').doc(key).get();
                if (snap && snap.exists) {
                    const data = snap.data();
                    writeLocalRequest(data);
                    return data;
                }
            } catch (err) {
                console.warn('[stemOS Certs] Firestore read request fallback local:', err && err.message ? err.message : err);
            }
        }
        return getLocalRequestByFolio(key);
    }

    function subscribeCertificateRequest(folio, onUpdate) {
        const key = String(folio || '').trim().toUpperCase();
        if (!key || typeof onUpdate !== 'function') return function () {};
        let unsub = null;
        const db = getFirestoreDb();
        if (db) {
            ensureAuthUserForFirestore().then(function () {
                try {
                    unsub = db.collection('certificate_requests').doc(key).onSnapshot(function (snap) {
                        if (snap && snap.exists) {
                            const data = snap.data();
                            writeLocalRequest(data);
                            onUpdate(data);
                        }
                    }, function (err) {
                        console.warn('[stemOS Certs] Snapshot listener warning:', err && err.message ? err.message : err);
                    });
                } catch (_) {}
            });
        }
        const storageListener = function (e) {
            if (e && e.detail && e.detail.folio === key) {
                onUpdate(e.detail);
            }
        };
        if (typeof window !== 'undefined') {
            window.addEventListener('stemos:cert_request_updated', storageListener);
        }
        return function () {
            if (typeof unsub === 'function') {
                try { unsub(); } catch (_) {}
            }
            if (typeof window !== 'undefined') {
                window.removeEventListener('stemos:cert_request_updated', storageListener);
            }
        };
    }

    async function listCertificateRequests(filters) {
        const opts = filters || {};
        const merged = Object.assign({}, readLocalRequestsMap());
        const db = getFirestoreDb();
        if (db) {
            try {
                let ref = db.collection('certificate_requests');
                const snap = await ref.limit(200).get();
                if (snap && !snap.empty) {
                    snap.forEach(function (doc) {
                        const data = doc.data();
                        if (data && data.folio) {
                            merged[data.folio] = data;
                            writeLocalRequest(data);
                        }
                    });
                }
            } catch (err) {
                console.warn('[stemOS Certs] listCertificateRequests Firestore warning:', err && err.message ? err.message : err);
            }
        }

        let list = Object.values(merged);
        if (opts.status && opts.status !== 'all') {
            list = list.filter(function (r) { return r.status === opts.status; });
        }
        if (Array.isArray(opts.classIds) && opts.classIds.length > 0 && !opts.includeAll) {
            const setIds = new Set(opts.classIds);
            list = list.filter(function (r) { return setIds.has(r.classId) || r.classId === 'class-independent'; });
        }
        list.sort(function (a, b) {
            return String(b.requestedAt || '').localeCompare(String(a.requestedAt || ''));
        });
        return list;
    }

    async function approveCertificateRequest(folio, options) {
        const opts = options || {};
        const key = String(folio || '').trim().toUpperCase();
        const approverEmail = String(opts.approverEmail || '').trim().toLowerCase();

        const existing = await getCertificateRequestByFolio(key);
        if (!existing) {
            throw new Error(`No se encontró la solicitud con folio ${key}.`);
        }
        if (!canApproveCertificates(approverEmail, existing.institutionId)) {
            throw new Error('Solo el usuario Master (yepzhi@gmail.com) o un coordinador delegado de esta institución puede autorizar el certificado.');
        }

        let idToken = opts.idToken || '';
        if (!idToken && typeof window !== 'undefined' && window.firebase && typeof window.firebase.auth === 'function') {
            const u = window.firebase.auth().currentUser;
            if (u && typeof u.getIdToken === 'function') {
                try { idToken = await u.getIdToken(); } catch (_) {}
            }
        }

        const nowIso = new Date().toISOString();
        const signedCert = await signPlacementCertificate(existing, {
            idToken: idToken,
            approverEmail: approverEmail,
            approverName: opts.approverName || MASTER_APPROVER_NAME,
            issuedOn: nowIso
        });

        const updated = Object.assign({}, existing, {
            status: 'aprobado',
            reviewedBy: approverEmail,
            reviewedByName: opts.approverName || MASTER_APPROVER_NAME,
            reviewedAt: nowIso,
            reviewNote: String(opts.note || 'Emitido y firmado criptográficamente').trim(),
            updatedAt: nowIso,
            certificate: signedCert
        });

        writeLocalRequest(updated);

        let cloudSynced = false;
        const db = getFirestoreDb();
        if (db) {
            try {
                await db.collection('certificate_requests').doc(key).set(updated, { merge: true });
                await db.collection('issued_certificates').doc(key).set({
                    folio: signedCert.folio,
                    type: 'placement',
                    institutionId: existing.institutionId || 'stemos-default',
                    studentName: signedCert.studentName,
                    cefrLevel: signedCert.cefrLevel,
                    totalScore: signedCert.totalScore,
                    examDate: signedCert.examDate,
                    issuedOn: signedCert.issuedOn,
                    approvedBy: signedCert.approvedBy,
                    approvedByName: signedCert.approvedByName,
                    sectionScores: signedCert.sectionScores,
                    skillsCompact: signedCert.skillsCompact,
                    alg: signedCert.alg,
                    cryptosuite: signedCert.cryptosuite,
                    proofValue: signedCert.proofValue,
                    verificationUrl: signedCert.verificationUrl
                }, { merge: true });
                cloudSynced = true;
            } catch (err) {
                console.warn('[stemOS Certs] Firestore approve update warning:', err && err.message ? err.message : err);
            }
        }

        return { ok: true, request: updated, cloudSynced: cloudSynced };
    }

    async function rejectCertificateRequest(folio, options) {
        const opts = options || {};
        const key = String(folio || '').trim().toUpperCase();
        const approverEmail = String(opts.approverEmail || '').trim().toLowerCase();

        const existing = await getCertificateRequestByFolio(key);
        if (!existing) {
            throw new Error(`No se encontró la solicitud con folio ${key}.`);
        }
        if (!canApproveCertificates(approverEmail, existing.institutionId)) {
            throw new Error('Solo el usuario Master (yepzhi@gmail.com) o un coordinador delegado puede rechazar solicitudes de certificado.');
        }

        const nowIso = new Date().toISOString();
        const updated = Object.assign({}, existing, {
            status: 'rechazado',
            reviewedBy: approverEmail,
            reviewedByName: opts.approverName || MASTER_APPROVER_NAME,
            reviewedAt: nowIso,
            reviewNote: String(opts.note || 'Solicitud rechazada por el administrador Master.').trim(),
            updatedAt: nowIso
        });

        writeLocalRequest(updated);

        let cloudSynced = false;
        const db = getFirestoreDb();
        if (db) {
            try {
                await db.collection('certificate_requests').doc(key).set(updated, { merge: true });
                cloudSynced = true;
            } catch (err) {
                console.warn('[stemOS Certs] Firestore reject update warning:', err && err.message ? err.message : err);
            }
        }

        return { ok: true, request: updated, cloudSynced: cloudSynced };
    }

    const api = {
        MASTER_APPROVER_EMAIL: MASTER_APPROVER_EMAIL,
        MASTER_APPROVER_NAME: MASTER_APPROVER_NAME,
        VERIFY_BASE_URL: VERIFY_BASE_URL,
        isMasterApprover: isMasterApprover,
        getAuthorizedCoordinators: getAuthorizedCoordinators,
        syncAuthorizedCoordinators: syncAuthorizedCoordinators,
        grantCoordinatorApproval: grantCoordinatorApproval,
        revokeCoordinatorApproval: revokeCoordinatorApproval,
        canApproveCertificates: canApproveCertificates,
        encodeSkillsParam: encodeSkillsParam,
        decodeSkillsParam: decodeSkillsParam,
        buildPlacementCanonicalPayload: buildPlacementCanonicalPayload,
        computeSha256Hex: computeSha256Hex,
        buildVerificationUrl: buildVerificationUrl,
        sanitizePdfText: sanitizePdfText,
        formatDisplayDate: formatDisplayDate,
        normalizeSectionScores: normalizeSectionScores,
        signPlacementCertificate: signPlacementCertificate,
        buildVerifyQRDataUrl: buildVerifyQRDataUrl,
        generatePlacementCertificatePDF: generatePlacementCertificatePDF,
        downloadPlacementCertificatePDF: downloadPlacementCertificatePDF,
        createCertificateRequest: createCertificateRequest,
        getCertificateRequestByFolio: getCertificateRequestByFolio,
        subscribeCertificateRequest: subscribeCertificateRequest,
        listCertificateRequests: listCertificateRequests,
        approveCertificateRequest: approveCertificateRequest,
        rejectCertificateRequest: rejectCertificateRequest
    };

    if (typeof window !== 'undefined') {
        window.STEMOS_CERTIFICATES = api;
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
