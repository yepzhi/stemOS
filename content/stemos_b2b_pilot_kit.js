/**
 * stemOS Phase 8 — Kit de Piloto Institucional B2B
 * 1) Importación masiva de alumnos desde CSV/Excel (pegar o archivo)
 * 2) Generador real de lotes de vouchers/licencias (hasta 500) con descarga Excel (.xls) y CSV
 * 3) Reporte Ejecutivo de Impacto (Pre vs Post + 5 KPIs IA + Retención) listo para imprimir/PDF
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (typeof root !== 'undefined') {
    root.STEMOS_B2B_PILOT_KIT = api;
  }
}(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  const VOUCHER_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escXml(v) {
    const raw = String(v == null ? '' : v);
    const safe = /^[=+\-@]/.test(raw) ? ("'" + raw) : raw;
    return escHtml(safe);
  }

  function escCsvCell(v) {
    const raw = String(v == null ? '' : v);
    const safe = /^[=+\-@]/.test(raw) ? ("'" + raw) : raw;
    return '"' + safe.replace(/"/g, '""') + '"';
  }

  function splitCsvLine(line, delimiter) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function detectDelimiter(headerLine) {
    if (headerLine.includes('\t')) return '\t';
    const semi = (headerLine.match(/;/g) || []).length;
    const comma = (headerLine.match(/,/g) || []).length;
    return semi > comma ? ';' : ',';
  }

  /**
   * Parses CSV / TSV / semicolon-separated roster text into normalized student records.
   * Supports columns: nombre, matricula, correo/email, track/carrera.
   */
  function parseStudentRosterCSV(rawText, defaultTrack) {
    const clean = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();
    if (!clean) {
      return { ok: false, students: [], skipped: 0, totalRows: 0, message: 'No hay filas para importar.' };
    }

    const lines = clean.split('\n').map(l => l.trim()).filter(Boolean);
    if (!lines.length) {
      return { ok: false, students: [], skipped: 0, totalRows: 0, message: 'Archivo vacío.' };
    }

    const delim = detectDelimiter(lines[0]);
    const firstCols = splitCsvLine(lines[0], delim).map(c => c.toLowerCase());
    const looksLikeHeader = firstCols.some(c =>
      /^(nombre|name|alumno|estudiante|matricula|id|correo|email|track|carrera)/.test(c)
    );

    let colMap = { name: 0, matricula: 1, email: 2, track: 3 };
    let startIdx = 0;
    if (looksLikeHeader) {
      startIdx = 1;
      const findCol = (re, fallback) => {
        const idx = firstCols.findIndex(c => re.test(c));
        return idx >= 0 ? idx : fallback;
      };
      colMap = {
        name: findCol(/nombre|name|alumno|estudiante/, 0),
        matricula: findCol(/matricula|id|clave|control/, 1),
        email: findCol(/correo|email|mail/, 2),
        track: findCol(/track|carrera|esp|especialidad|grupo/, 3)
      };
    }

    const seen = new Set();
    const students = [];
    let skipped = 0;

    for (let i = startIdx; i < lines.length; i++) {
      const lineDelim = lines[i].includes(delim) ? delim : detectDelimiter(lines[i]);
      const cols = splitCsvLine(lines[i], lineDelim);
      const name = String(cols[colMap.name] || '').trim();
      const matricula = String(cols[colMap.matricula] || '').trim();
      const email = String(cols[colMap.email] || '').trim().toLowerCase();
      const espTrack = String(cols[colMap.track] || defaultTrack || 'MCER + ESP General').trim();

      if (!name || (!matricula && !email)) {
        skipped++;
        continue;
      }
      const dedupeKey = (email || matricula).toLowerCase();
      if (seen.has(dedupeKey)) {
        skipped++;
        continue;
      }
      seen.add(dedupeKey);
      students.push({
        id: 'imp-' + (matricula || email).replace(/[^a-zA-Z0-9_-]/g, ''),
        name,
        matricula: matricula || ('IMP-' + String(students.length + 1).padStart(4, '0')),
        email: email || `${matricula.replace(/[^a-zA-Z0-9]/g, '')}@alumno.stemos.org`,
        espTrack,
        source: 'csv-import'
      });
    }

    return {
      ok: students.length > 0,
      students,
      skipped,
      totalRows: Math.max(0, lines.length - startIdx),
      message: students.length
        ? `${students.length} alumnos válidos listos${skipped ? ` (${skipped} omitidos/duplicados)` : ''}.`
        : 'No se encontraron filas válidas (requiere Nombre y Matrícula o Correo).'
    };
  }

  function randomCodeSegment(len, seedNum) {
    let out = '';
    for (let i = 0; i < len; i++) {
      let r;
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const arr = new Uint32Array(1);
        crypto.getRandomValues(arr);
        r = arr[0] % VOUCHER_ALPHABET.length;
      } else {
        r = Math.floor(((Math.sin(seedNum + i * 17) + 1) * 0.5) * VOUCHER_ALPHABET.length) % VOUCHER_ALPHABET.length;
      }
      out += VOUCHER_ALPHABET[r];
    }
    return out;
  }

  /**
   * Generates 1 to 500 unique institutional access vouchers.
   */
  function generateVoucherBatch(options = {}) {
    const rawPrefix = String(options.prefix || 'STEMOS-B2B').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16) || 'STEMOS';
    const count = Math.max(1, Math.min(500, parseInt(options.count, 10) || 25));
    const plan = String(options.plan || 'Annual Institutional (12 meses)').trim();
    const institutionName = String(options.institutionName || 'Institución Aliada').trim();
    const createdAt = new Date().toISOString().slice(0, 10);
    const validUntil = String(options.validUntil || new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));

    const used = new Set();
    const vouchers = [];
    for (let i = 0; i < count; i++) {
      let code;
      let attempts = 0;
      do {
        const seq = String(i + 1).padStart(3, '0');
        code = `${rawPrefix}-${seq}-${randomCodeSegment(4, (i + 1) * 97 + attempts)}`;
        attempts++;
      } while (used.has(code) && attempts < 10);
      used.add(code);
      vouchers.push({
        index: i + 1,
        code,
        plan,
        institutionName,
        status: 'Disponible',
        validUntil,
        createdAt
      });
    }
    return {
      prefix: rawPrefix,
      count: vouchers.length,
      plan,
      institutionName,
      createdAt,
      validUntil,
      vouchers
    };
  }

  function buildVoucherBatchExcelXml(batch) {
    const list = (batch && batch.vouchers) || [];
    const header = ['#', 'Código Voucher', 'Institución', 'Plan / Licencia', 'Estado', 'Válido Hasta', 'Fecha Emisión']
      .map(h => `<Cell><Data ss:Type="String">${escXml(h)}</Data></Cell>`).join('');
    const rows = list.map(v => `<Row>
      <Cell><Data ss:Type="Number">${Number(v.index)}</Data></Cell>
      <Cell><Data ss:Type="String">${escXml(v.code)}</Data></Cell>
      <Cell><Data ss:Type="String">${escXml(v.institutionName)}</Data></Cell>
      <Cell><Data ss:Type="String">${escXml(v.plan)}</Data></Cell>
      <Cell><Data ss:Type="String">${escXml(v.status)}</Data></Cell>
      <Cell><Data ss:Type="String">${escXml(v.validUntil)}</Data></Cell>
      <Cell><Data ss:Type="String">${escXml(v.createdAt)}</Data></Cell>
    </Row>`).join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="Vouchers_stemOS">
  <Table>
   <Row>${header}</Row>
   ${rows}
  </Table>
 </Worksheet>
</Workbook>`;
  }

  function buildVoucherBatchCSV(batch) {
    const list = (batch && batch.vouchers) || [];
    const lines = [['#', 'Codigo Voucher', 'Institucion', 'Plan', 'Estado', 'Valido Hasta', 'Fecha Emision'].map(escCsvCell).join(',')];
    for (const v of list) {
      lines.push([v.index, v.code, v.institutionName, v.plan, v.status, v.validUntil, v.createdAt].map(escCsvCell).join(','));
    }
    return '\uFEFF' + lines.join('\n');
  }

  /**
   * Builds print-ready HTML Executive Impact Report (Pre vs Post + KPIs + Retention)
   */
  function buildExecutiveImpactPdfHtml(opts = {}) {
    const analytics = root.STEMOS_PHASE7_ANALYTICS || (typeof require === 'function' ? require('./stemos_phase7_analytics.js') : null);
    const students = Array.isArray(opts.students) && opts.students.length
      ? opts.students
      : (analytics ? analytics.generateDemoCohort30() : []);
    const kpis = opts.kpis || (analytics ? analytics.computeCohortKPIs(students) : {});
    const inst = opts.institutionName || 'Institución Tecnológica Aliada';
    const cohort = opts.cohortName || 'Cohorte Piloto Ingeniería 2026';
    const period = opts.period || 'Ciclo 2026';
    const certCount = Number(opts.certificatesCount || Math.round((kpis.espReadinessPct || 40) * 0.24));
    const svgChart = analytics ? analytics.renderPrePostSvgChart(kpis) : '';
    const dateStr = new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'long', day: 'numeric' });
    const atRisk = students.filter(s => (Number(s.daysInactive) || 0) > 7);

    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<title>Reporte Ejecutivo de Impacto — ${escHtml(inst)}</title>
<style>
  @page { size: letter; margin: 14mm; }
  body { font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; color: #0f172a; margin: 0; padding: 20px; line-height: 1.45; }
  .exec-head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 12px; margin-bottom: 18px; gap: 16px; }
  .exec-brand { font-size: 14pt; font-weight: 900; color: #0284c7; }
  .exec-brand span { color: #0f766e; }
  .exec-kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 18px; }
  .exec-kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; background: #f8fafc; }
  .exec-kpi-lbl { font-size: 8.5pt; font-weight: 700; color: #475569; text-transform: uppercase; }
  .exec-kpi-val { font-size: 16pt; font-weight: 900; color: #0f172a; margin-top: 2px; }
  .exec-section { margin-bottom: 16px; }
  .exec-section h2 { font-size: 11.5pt; color: #0369a1; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin: 0 0 8px; }
  .exec-chart-box { background: #0f172a; border-radius: 10px; padding: 12px; margin-bottom: 14px; }
  table { width: 100%; border-collapse: collapse; font-size: 9pt; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
  th { background: #f1f5f9; }
  .no-print { text-align: right; margin-bottom: 12px; }
  .print-btn { background: #0284c7; color: #fff; border: none; padding: 9px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }
  @media print { .no-print { display: none; } body { padding: 0; } }
</style>
</head>
<body>
  <div class="no-print">
    <button class="print-btn" onclick="window.print()">Imprimir / Guardar PDF Ejecutivo</button>
  </div>
  <header class="exec-head">
    <div>
      <div class="exec-brand">stem<span>OS</span> &bull; Reporte Ejecutivo de Impacto Institucional</div>
      <h1 style="margin:4px 0 2px; font-size:16pt;">${escHtml(inst)}</h1>
      <div style="font-size:9.5pt; color:#475569;">${escHtml(cohort)} &bull; ${escHtml(period)} &bull; Emitido el ${escHtml(dateStr)}</div>
    </div>
    <div style="text-align:right; font-size:9pt; color:#334155;">
      <div><strong>Total Alumnos:</strong> ${Number(kpis.totalStudents || students.length)}</div>
      <div><strong>Certificados Pre-Validados:</strong> ${certCount}</div>
    </div>
  </header>

  <section class="exec-kpis">
    <div class="exec-kpi">
      <div class="exec-kpi-lbl">Ganancia Pre → Post Test</div>
      <div class="exec-kpi-val">+${Number(kpis.avgDeltaPoints || 0)} pts</div>
      <div style="font-size:8.5pt; color:#0f766e;">${kpis.preAvg || 0} → ${kpis.postAvg || 0} / 100</div>
    </div>
    <div class="exec-kpi">
      <div class="exec-kpi-lbl">Subieron Nivel MCER</div>
      <div class="exec-kpi-val">${Number(kpis.improvedLevelPct || 0)}%</div>
      <div style="font-size:8.5pt; color:#475569;">${kpis.improvedLevelCount || 0} de ${kpis.totalStudents || 0} alumnos</div>
    </div>
    <div class="exec-kpi">
      <div class="exec-kpi-lbl">Autonomía IA sin Pistas</div>
      <div class="exec-kpi-val">${Number(kpis.aiAutonomyRatio || 0)}%</div>
      <div style="font-size:8.5pt; color:#475569;">ESP Readiness (≥B1): ${Number(kpis.espReadinessPct || 0)}%</div>
    </div>
  </section>

  <section class="exec-section">
    <h2>1. Evidencia Comparativa Pre-Test vs. Post-Test por Banda MCER</h2>
    <div class="exec-chart-box">${svgChart}</div>
  </section>

  <section class="exec-section">
    <h2>2. Desempeño por Competencia Lingüística y Cuello de Botella</h2>
    <table>
      <thead><tr><th>Competencia</th><th>Promedio Pre-Test</th><th>Promedio Post-Test</th><th>Ganancia</th></tr></thead>
      <tbody>
        ${(kpis.skillDeltas || []).map(sk => `
          <tr>
            <td><strong>${escHtml(sk.label)}</strong></td>
            <td>${sk.preAvg}%</td>
            <td><strong>${sk.postAvg}%</strong></td>
            <td>${sk.delta >= 0 ? '+' : ''}${sk.delta}%</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <p style="font-size:9pt; color:#334155; margin-top:8px;">
      <strong>Cuello de botella detectado:</strong> ${escHtml(kpis.bottleneckSkill?.label || 'Listening')} (${kpis.bottleneckSkill?.postAvg || 0}% promedio).
      <strong>Retención semanal:</strong> ${kpis.active7dCount || 0} activos en los últimos 7 días; ${atRisk.length} alumnos requieren seguimiento (>7 días sin acceso).
    </p>
  </section>
</body>
</html>`;
  }

  function openExecutiveImpactReportPrint(opts = {}) {
    const html = buildExecutiveImpactPdfHtml(opts);
    if (!html || typeof window === 'undefined') return false;
    const win = window.open('', '_blank', 'width=940,height=800');
    if (!win) return false;
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { try { win.print(); } catch (_) {} }, 260);
    return true;
  }

  return {
    version: '1.0.0',
    parseStudentRosterCSV,
    generateVoucherBatch,
    buildVoucherBatchExcelXml,
    buildVoucherBatchCSV,
    buildExecutiveImpactPdfHtml,
    openExecutiveImpactReportPrint
  };
}));
