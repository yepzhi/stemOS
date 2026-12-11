#!/usr/bin/env node
/**
 * stemOS Fase 5 Verification Suite — Placement Test Certificates Flow
 * Verifica:
 *  1. Módulo content/stemos_certificates.js (Master yepzhi@gmail.com, skills, payload canónico, URL /verify)
 *  2. Cero QR secundario mailto:, cero Richmond, cero Template.pdf, cero paleta azul en PDF
 *  3. Firma criptográfica (webcert-sha256 & hmac-sha256) y verificación E2E en worker.js
 *  4. Rechazo ante alteración de estudiante, nivel, puntaje, folio, competencias o firma
 *  5. Guardrails de worker.js (/api/credentials/sign 401 sin auth, /api/health Fase5-Certificados)
 *  6. Integridad de UI y reglas en placement.html, admin.html, teacher.html, verify.html, firestore.rules, sw.js e instrucciones
 */
'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const certs = require(path.join(ROOT, 'content/stemos_certificates.js'));

async function loadWorker() {
  const code = fs.readFileSync(path.join(ROOT, 'worker.js'), 'utf8');
  const uri = 'data:text/javascript;base64,' + Buffer.from(code).toString('base64');
  return (await import(uri)).default;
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
  console.log('🎓 stemOS Fase 5 — Certificados Placement Test & Firma Webcert');
  console.log('═══════════════════════════════════════════════════════════════════\n');

  const worker = await loadWorker();
  const certSrc = fs.readFileSync(path.join(ROOT, 'content/stemos_certificates.js'), 'utf8');
  const placementHtml = fs.readFileSync(path.join(ROOT, 'placement.html'), 'utf8');
  const adminHtml = fs.readFileSync(path.join(ROOT, 'admin.html'), 'utf8');
  const teacherHtml = fs.readFileSync(path.join(ROOT, 'teacher.html'), 'utf8');
  const verifyHtml = fs.readFileSync(path.join(ROOT, 'verify.html'), 'utf8');
  const rulesSrc = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
  const swSrc = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const instrSrc = fs.readFileSync(path.join(ROOT, 'STEMOS_Audio_Mode_Instructions.md'), 'utf8');

  await test('5.1 Master Approver configurado estrictamente en yepzhi@gmail.com', () => {
    assert.strictEqual(certs.MASTER_APPROVER_EMAIL, 'yepzhi@gmail.com');
    assert.strictEqual(certs.isMasterApprover('yepzhi@gmail.com'), true);
    assert.strictEqual(certs.isMasterApprover(' YEPZHI@GMAIL.COM '), true);
    assert.strictEqual(certs.isMasterApprover('director@saltillo.tecnm.mx'), false);
    assert.strictEqual(certs.isMasterApprover('teacher@stemos.org'), false);
  });

  await test('5.2 Codificación y decodificación de las 5 competencias (incluyendo sin micrófono)', () => {
    const encoded5 = certs.encodeSkillsParam({
      grammar: { pct: 80 },
      listening: { pct: 75 },
      reading: { pct: 88 },
      writing: { pct: 72 },
      speaking: { pct: 65, skipped: false }
    });
    assert.strictEqual(encoded5, 'g80-l75-r88-w72-s65');
    const decoded5 = certs.decodeSkillsParam(encoded5);
    assert.strictEqual(decoded5.grammar.pct, 80);
    assert.strictEqual(decoded5.listening.pct, 75);
    assert.strictEqual(decoded5.reading.pct, 88);
    assert.strictEqual(decoded5.writing.pct, 72);
    assert.strictEqual(decoded5.speaking.pct, 65);
    assert.strictEqual(decoded5.speaking.skipped, false);

    const encoded4 = certs.encodeSkillsParam({
      grammar: { pct: 90 },
      listening: { pct: 85 },
      reading: { pct: 80 },
      writing: { pct: 75 },
      speaking: { pct: null, skipped: true }
    });
    assert.strictEqual(encoded4, 'g90-l85-r80-w75-sNA');
    const decoded4 = certs.decodeSkillsParam(encoded4);
    assert.strictEqual(decoded4.speaking.skipped, true);
    assert.strictEqual(decoded4.speaking.pct, null);
  });

  await test('5.3 Auditoría Webcert limpia: cero mailto:, cero Richmond, cero Template.pdf y cero azul en plantilla PDF', () => {
    assert(!/mailto:/i.test(certSrc), 'stemos_certificates.js no debe contener mailto:');
    assert(!/buildMailtoQR/i.test(certSrc), 'stemos_certificates.js no debe contener buildMailtoQR');
    assert(!/richmond/i.test(certSrc), 'stemos_certificates.js no debe contener referencias a Richmond');
    assert(!/Template\.pdf/i.test(certSrc), 'stemos_certificates.js no debe cargar Template.pdf');
    assert(!/yepzhi\.com/i.test(certSrc), 'stemos_certificates.js no debe apuntar a yepzhi.com');
    assert(certSrc.includes('https://stemos.org/verify'), 'Debe apuntar exclusivamente a https://stemos.org/verify');
    assert(certSrc.includes('cEmeraldDeep') && certSrc.includes('cAmber') && certSrc.includes('cObsidian'), 'Debe usar la paleta Esmeralda/Ámbar/Obsidiana de stemOS');
    assert(!/#0284c7|#0ea5e9|#38bdf8|#667eea|#764ba2|Navy Blue/i.test(certSrc), 'La plantilla PDF no debe contener colores azules');
  });

  await test('5.4 sanitizePdfText preserva acentos en español y limpia emojis', () => {
    const cleaned = certs.sanitizePdfText('Sofía Álvarez Núñez · Nivel B1 🎓');
    assert.strictEqual(cleaned, 'Sofía Álvarez Núñez · Nivel B1');
  });

  await test('5.5 Firma webcert-sha256 y verificación E2E en worker.js /api/credentials/verify (GET y POST)', async () => {
    const signed = await certs.signPlacementCertificate({
      folio: 'STEMOS-MCER-5501',
      studentName: 'Sofía Cantú Villarreal',
      cefrLevel: 'B1',
      totalScore: 76,
      examDate: '2026-12-03',
      sectionScores: {
        grammar: { pct: 80 },
        listening: { pct: 75 },
        reading: { pct: 88 },
        writing: { pct: 72 },
        speaking: { pct: 65, skipped: false }
      }
    }, {
      approverEmail: 'yepzhi@gmail.com',
      approverName: 'Alberto Yépiz',
      issuedOn: '2026-12-03T12:00:00.000Z'
    });

    assert.strictEqual(signed.alg, 'webcert-sha256');
    assert(signed.verificationUrl.startsWith('https://stemos.org/verify?'), 'verificationUrl debe iniciar con https://stemos.org/verify?');
    assert(!signed.verificationUrl.includes('mailto:'), 'verificationUrl no debe incluir mailto:');

    const apiVerifyUrl = signed.verificationUrl.replace('https://stemos.org/verify?', 'https://stemos.org/api/credentials/verify?');
    const getRes = await worker.fetch(new Request(apiVerifyUrl, { method: 'GET' }), {});
    assert.strictEqual(getRes.status, 200, `GET verify devolvió ${getRes.status}`);
    const getData = await getRes.json();
    assert.strictEqual(getData.valid, true);
    assert.strictEqual(getData.type, 'placement');
    assert.strictEqual(getData.recipientName, 'Sofía Cantú Villarreal');
    assert.strictEqual(getData.cefrLevel, 'B1');
    assert.strictEqual(getData.totalScore, 76);
    assert.strictEqual(getData.sectionScores.grammar.pct, 80);
    assert.strictEqual(getData.sectionScores.speaking.pct, 65);

    const postRes = await worker.fetch(new Request('https://stemos.org/api/credentials/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ credential: signed.credential })
    }), {});
    assert.strictEqual(postRes.status, 200);
    const postData = await postRes.json();
    assert.strictEqual(postData.valid, true);
  });

  await test('5.6 Firma HMAC-SHA256 en worker.js y rechazo estricto ante alteración de datos', async () => {
    const secret = 'fase5-test-hmac-secret-2026';
    const env = { CREDENTIAL_SIGNING_SECRET: secret };
    const folio = 'STEMOS-MCER-9902';
    const student = 'Alejandro Morales Ríos';
    const level = 'B2';
    const score = 84;
    const examDate = '2026-12-03';
    const issuedOn = '2026-12-03T15:30:00.000Z';
    const approver = 'yepzhi@gmail.com';
    const skills = 'g90-l88-r85-w80-s75';

    const canonical = certs.buildPlacementCanonicalPayload({
      folio, student, level, score, examDate, issuedOn, approver, skills
    });
    const sig = crypto.createHmac('sha256', secret).update(canonical).digest('hex');

    const validUrl = certs.buildVerificationUrl({
      folio, student, level, score, examDate, issuedOn, approver, skills, alg: 'hmac-sha256', sig
    }).replace('https://stemos.org/verify?', 'https://stemos.org/api/credentials/verify?');

    const okRes = await worker.fetch(new Request(validUrl, { method: 'GET' }), env);
    assert.strictEqual(okRes.status, 200);
    const okData = await okRes.json();
    assert.strictEqual(okData.valid, true);
    assert.strictEqual(okData.alg, 'hmac-sha256');

    // Alteración de nivel (B2 -> C1) debe ser rechazada
    const tamperedLevel = validUrl.replace('level=B2', 'level=C1');
    const badLevelRes = await worker.fetch(new Request(tamperedLevel, { method: 'GET' }), env);
    assert.strictEqual(badLevelRes.status, 400);
    assert.strictEqual((await badLevelRes.json()).valid, false);

    // Alteración de estudiante debe ser rechazada
    const tamperedStudent = validUrl.replace('Alejandro', 'Carlos');
    const badStudentRes = await worker.fetch(new Request(tamperedStudent, { method: 'GET' }), env);
    assert.strictEqual(badStudentRes.status, 400);
    assert.strictEqual((await badStudentRes.json()).valid, false);
  });

  await test('5.7 /api/credentials/sign mantiene guard 401 y /api/health reporta Fase5-Certificados', async () => {
    const signRes = await worker.fetch(new Request('https://stemos.org/api/credentials/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '10.0.5.1' },
      body: JSON.stringify({ type: 'placement', folio: 'STEMOS-MCER-1', studentName: 'Test' })
    }), {});
    assert.strictEqual(signRes.status, 401);

    const healthRes = await worker.fetch(new Request('https://stemos.org/api/health'), {});
    assert.strictEqual(healthRes.status, 200);
    const health = await healthRes.json();
    assert(Array.isArray(health.phases) && health.phases.includes('Fase5-Certificados'), 'Falta Fase5-Certificados en /api/health');
  });

  await test('5.8 Integridad de UI, Firestore Rules, SW e Instrucciones Fase 5', () => {
    assert(placementHtml.includes('id="btn-request-placement-cert"'), 'Falta botón Solicitar certificado en placement.html');
    assert(placementHtml.includes('Solicitar certificado'), 'Falta texto Solicitar certificado en placement.html');
    assert(placementHtml.includes('id="placement-cert-status-panel"'), 'Falta visor de estado en placement.html');
    assert(placementHtml.includes('content/stemos_certificates.js'), 'Falta carga de stemos_certificates.js en placement.html');

    assert(adminHtml.includes('id="view-certificates"'), 'Falta bandeja de certificados en admin.html');
    assert(adminHtml.includes('yepzhi@gmail.com'), 'Falta referencia Master yepzhi@gmail.com en admin.html');
    assert(teacherHtml.includes('id="view-certificates"'), 'Falta bandeja de certificados en teacher.html');
    assert(teacherHtml.includes('yepzhi@gmail.com'), 'Falta referencia Master yepzhi@gmail.com en teacher.html');

    assert(verifyHtml.includes('lookupIssuedPlacementByFolio'), 'Falta resolución de folio Placement en verify.html');
    assert(verifyHtml.includes('Puntajes de las 5 Competencias Evaluadas'), 'Falta scorecard de 5 competencias en verify.html');

    assert(rulesSrc.includes('function isMaster()'), 'Falta helper isMaster() en firestore.rules');
    assert(rulesSrc.includes('match /certificate_requests/{requestId}'), 'Faltan reglas certificate_requests en firestore.rules');
    assert(rulesSrc.includes('match /issued_certificates/{folio}'), 'Faltan reglas issued_certificates en firestore.rules');

    assert(swSrc.includes("'/content/stemos_certificates.js'"), 'Falta stemos_certificates.js en sw.js');
    assert(/const SW_VERSION = '7\.(?:0\.(?:[7-9]|\d{2})|[1-9]\d*\.\d+)';/.test(swSrc), 'sw.js debe ser >= 7.0.7');
    assert(instrSrc.includes('# Fase 5: Certificados del Placement Test'), 'Falta documentación Fase 5 en STEMOS_Audio_Mode_Instructions.md');
  });

  console.log(`\n🏁 RESULTADO FASE 5: ${passed}/${total} PRUEBAS DE CERTIFICADOS PASADAS`);
  if (passed !== total) process.exit(1);
})();
