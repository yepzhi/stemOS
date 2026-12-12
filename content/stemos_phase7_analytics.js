/**
 * stemOS Phase 7 — Pre vs. Post-Test Progress Evidence, Retention Radar,
 * Live Teacher KPIs & 30-Student Fictional Demo Engine.
 * Zero paid cloud polling: pure local analytics + visibility-gated SafePoller (>= 60s).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (typeof root !== 'undefined') {
    root.STEMOS_PHASE7_ANALYTICS = api;
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CEFR_ORDER = ['A1', 'A2', 'B1', 'B2'];
  const SKILL_KEYS = ['grammar', 'listening', 'reading', 'writing', 'speaking'];
  const SKILL_LABELS = {
    grammar: 'Grammar & Syntax',
    listening: 'Listening Comprehension',
    reading: 'Technical Reading',
    writing: 'Writing Production',
    speaking: 'Speaking Fluency'
  };

  function cefrIndex(level) {
    const idx = CEFR_ORDER.indexOf(String(level || 'A1').toUpperCase().trim());
    return idx >= 0 ? idx : 0;
  }

  function scoreToCefr(score) {
    const n = Number(score) || 0;
    if (n >= 76) return 'B2';
    if (n >= 56) return 'B1';
    if (n >= 36) return 'A2';
    return 'A1';
  }

  function escHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escXml(v) {
    const raw = String(v == null ? '' : v);
    // Neutralize Excel formula injection prefixes
    const safe = /^[=+\-@]/.test(raw) ? ("'" + raw) : raw;
    return safe
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function clamp(num, min, max) {
    return Math.max(min, Math.min(max, num));
  }

  /**
   * 5-metric Risk Score (0-100) for early dropout intervention
   */
  function computeStudentRiskScore(st) {
    const days = Number(st.daysInactive) || 0;
    const total = Math.max(1, Number(st.tasksTotal) || 12);
    const completed = Number(st.tasksCompleted) || 0;
    const pctTasks = (completed / total) * 100;
    const streak = Number(st.streakDays) || 0;
    const grade = Number(st.avgGrade) || 0;

    let risk = 0;
    if (days > 7) risk += 48 + Math.min(18, (days - 7) * 3);
    else if (days >= 4) risk += 24 + (days - 4) * 5;
    else risk += days * 4;

    if (pctTasks < 40) risk += 26;
    else if (pctTasks < 70) risk += 14;

    if (streak === 0) risk += 10;
    if (grade > 0 && grade < 65) risk += 10;

    return clamp(Math.round(risk), 4, 99);
  }

  /**
   * Deterministic 30-student fictional Mexican cohort for live Teacher KPIs & Pre/Post demos
   */
  function generateDemoCohort30() {
    const rosterSpec = [
      ['Sofía Martínez López', '24301001', 'Semiconductors & Cleanroom', 32, 64, 11, 88, 1, 22.4, 11, 2, 92, 'Completó Lab 11: Lithography QA'],
      ['Diego Alejandro Ruiz', '24301002', 'Electromobility & BMS', 38, 69, 10, 86, 0, 19.8, 9, 3, 89, 'Aprobó Audio Challenge BMS'],
      ['Valeria Hernández Cruz', '24301003', 'Robotics & PLC', 52, 79, 12, 94, 0, 25.0, 15, 1, 96, 'Alcanzó nivel B2 en Post-Test'],
      ['Mateo Sánchez Morales', '24301004', 'Industrial QA & IATF', 28, 45, 7, 74, 5, 11.2, 2, 12, 64, 'Completó módulo Corrective Action'],
      ['Camila Torres Navarro', '24301005', 'Semiconductors & Cleanroom', 41, 71, 10, 85, 2, 18.5, 6, 4, 86, 'Entregó práctica Cleanroom PPE'],
      ['Sebastián Flores Vega', '24301006', 'Aerospace MRO', 26, 33, 4, 61, 11, 4.5, 0, 14, 48, 'Sin actividad hace 11 días'],
      ['Renata Díaz Mendoza', '24301007', 'Electromobility & BMS', 44, 77, 11, 91, 1, 23.1, 12, 2, 94, 'Subió A2 → B2 (+33 pts)'],
      ['Emiliano Castro Ortiz', '24301008', 'Robotics & PLC', 34, 60, 9, 82, 3, 15.6, 4, 6, 80, 'Evaluación Writing calificada (84)'],
      ['Ximena Vargas Reyes', '24301009', 'Medical Devices ISO 13485', 57, 82, 12, 95, 0, 26.2, 18, 1, 97, 'Certificado B2 pre-validado'],
      ['Santiago Ramírez Jiménez', '24301010', 'Industrial QA & IATF', 30, 34, 3, 58, 13, 3.8, 0, 16, 44, 'Sin actividad hace 13 días'],
      ['Regina Morales Silva', '24301011', 'Semiconductors & Cleanroom', 39, 66, 10, 84, 2, 17.4, 5, 5, 83, 'Completó Quiz Wafer Fab'],
      ['Leonardo Guzmán Peña', '24301012', 'Automotive Tier-1', 49, 73, 11, 89, 1, 20.5, 8, 3, 90, 'Listening Crucible completado'],
      ['Mariana Ortega Chávez', '24301013', 'AI & Cloud Ops', 61, 85, 12, 96, 0, 24.8, 14, 1, 98, 'Top autonomía IA (98%)'],
      ['Daniel Medina Aguilar', '24301014', 'Electromobility & BMS', 33, 42, 5, 68, 9, 6.2, 0, 13, 54, 'Sin actividad hace 9 días'],
      ['Lucía Rojas Delgado', '24301015', 'Robotics & PLC', 42, 68, 9, 83, 4, 16.0, 1, 7, 79, 'Retomó ruta MCER B1'],
      ['Alejandro Muñoz León', '24301016', 'Industrial QA & IATF', 29, 54, 8, 77, 2, 14.3, 4, 8, 73, 'Subió A1 → A2 (+25 pts)'],
      ['Natalia Salazar Campos', '24301017', 'Medical Devices ISO 13485', 55, 78, 11, 90, 0, 21.7, 10, 2, 93, 'Completó Audit Writing B2'],
      ['Iker Domínguez Herrera', '24301018', 'Automotive Tier-1', 31, 35, 4, 59, 10, 5.1, 0, 15, 49, 'Sin actividad hace 10 días'],
      ['Andrea Cabrera Fuentes', '24301019', 'Semiconductors & Cleanroom', 46, 74, 10, 87, 1, 19.2, 7, 4, 88, 'Pronunciación Audio v2 completada'],
      ['Tomás Paredes Luna', '24301020', 'Aerospace MRO', 37, 59, 8, 79, 6, 12.9, 1, 10, 69, 'Requiere refuerzo Listening'],
      ['Paula Márquez Carrillo', '24301021', 'AI & Cloud Ops', 63, 86, 12, 93, 0, 23.6, 13, 2, 95, 'Defensa técnica B2 aprobada'],
      ['Gael Ibarra Contreras', '24301022', 'Electromobility & BMS', 24, 49, 8, 76, 3, 13.7, 3, 9, 71, 'Avance +25 pts vs Pre-Test'],
      ['Fernanda Espinosa Soto', '24301023', 'Robotics & PLC', 40, 63, 9, 81, 2, 16.8, 6, 6, 82, 'Práctica PLC Escalado enviada'],
      ['Nicolás Guerrero Valdez', '24301024', 'Industrial QA & IATF', 35, 38, 4, 62, 12, 4.9, 0, 14, 52, 'Sin actividad hace 12 días'],
      ['Sofía Carrillo Beltrán', '24301025', 'Medical Devices ISO 13485', 48, 76, 11, 90, 1, 21.0, 9, 3, 91, 'Subió A2 → B2 en Post-Test'],
      ['Bruno Pacheco Maldonado', '24301026', 'Automotive Tier-1', 33, 52, 7, 75, 5, 10.4, 2, 11, 66, 'Pendiente Speaking ítem 4'],
      ['Isabella Acosta Miranda', '24301027', 'Semiconductors & Cleanroom', 51, 79, 11, 92, 0, 22.9, 11, 2, 94, 'Completó Escenario EUV Fab'],
      ['Emilio Cortés Lozano', '24301028', 'Aerospace MRO', 27, 32, 3, 55, 8, 4.2, 0, 17, 45, 'Sin actividad hace 8 días'],
      ['Abril Vázquez Pacheco', '24301029', 'AI & Cloud Ops', 43, 67, 10, 85, 2, 18.1, 7, 5, 84, 'Subió A2 → B1 (+24 pts)'],
      ['Mauricio Estrada Ponce', '24301030', 'Electromobility & BMS', 36, 58, 8, 80, 4, 14.8, 3, 8, 76, 'Completó diagnóstico de salida']
    ];

    return rosterSpec.map((row, i) => {
      const [name, matricula, espTrack, preScore, postScore, tasksCompleted, avgGrade, daysInactive, hoursStudied, streakDays, aiHintsUsed, unassistedPct, lastActivity] = row;
      const preCefr = scoreToCefr(preScore);
      const postCefr = scoreToCefr(postScore);
      // Realistic 5-skill profile where Listening & Speaking start weaker and form clear cohort bottlenecks
      const preSkills = {
        grammar: clamp(preScore + 6, 15, 95),
        listening: clamp(preScore - 7, 12, 92),
        reading: clamp(preScore + 4, 15, 95),
        writing: clamp(preScore - 3, 12, 92),
        speaking: clamp(preScore - 6, 10, 90)
      };
      const postSkills = {
        grammar: clamp(postScore + 7, 18, 98),
        listening: clamp(postScore - 9, 15, 94),
        reading: clamp(postScore + 6, 18, 98),
        writing: clamp(postScore - 2, 16, 95),
        speaking: clamp(postScore - 5, 14, 93)
      };
      const st = {
        id: `demo-std-${i + 1}`,
        name,
        matricula,
        email: `a${matricula}@hermosillo-stem.edu.mx`,
        espTrack,
        program: 'ESP + MCER Hybrid',
        cohort: 'Cohorte Piloto Ingeniería 2026',
        preCefr,
        preScore,
        postCefr,
        postScore,
        preSkills,
        postSkills,
        tasksCompleted,
        tasksTotal: 12,
        avgGrade,
        daysInactive,
        hoursStudied,
        streakDays,
        aiHintsUsed,
        unassistedPct,
        lastActivity,
        xp: Math.round(hoursStudied * 95 + tasksCompleted * 80)
      };
      st.cefrDeltaPoints = st.postScore - st.preScore;
      st.cefrStepsGained = Math.max(0, cefrIndex(st.postCefr) - cefrIndex(st.preCefr));
      st.riskScore = computeStudentRiskScore(st);
      st.riskTier = daysInactive > 7 ? 'high' : (daysInactive >= 4 ? 'medium' : 'low');
      return st;
    });
  }

  /**
   * Computes cohort KPIs including Pre vs Post progression and 5 innovative AI-blended metrics
   */
  function computeCohortKPIs(rawStudents) {
    const students = Array.isArray(rawStudents) ? rawStudents : [];
    const n = students.length;
    if (n === 0) {
      return {
        totalStudents: 0,
        preAvg: 0,
        postAvg: 0,
        avgDeltaPoints: 0,
        improvedLevelCount: 0,
        improvedLevelPct: 0,
        active7dCount: 0,
        dropoutRiskCount: 0,
        warningCount: 0,
        cefrVelocityIndex: 0,
        aiAutonomyRatio: 0,
        espReadinessPct: 0,
        bandDistribution: {
          pre: { A1: 0, A2: 0, B1: 0, B2: 0 },
          post: { A1: 0, A2: 0, B1: 0, B2: 0 }
        },
        skillDeltas: [],
        bottleneckSkill: {
          skill: 'listening',
          label: SKILL_LABELS.listening,
          postAvg: 0,
          recommendedMyLabPrompt: 'Refuerza comprensión auditiva técnica con 5 preguntas de escenario real y vocabulario clave.'
        }
      };
    }

    const bandsPre = { A1: 0, A2: 0, B1: 0, B2: 0 };
    const bandsPost = { A1: 0, A2: 0, B1: 0, B2: 0 };
    let sumPre = 0;
    let sumPost = 0;
    let improvedLevelCount = 0;
    let dropoutRiskCount = 0;
    let warningCount = 0;
    let velocitySum = 0;
    let velocityCount = 0;
    let sumAutonomy = 0;
    let espReadyCount = 0;

    const skillAcc = {};
    for (const sk of SKILL_KEYS) skillAcc[sk] = { pre: 0, post: 0, count: 0 };

    for (const raw of students) {
      const preScore = Number(raw.preScore ?? raw.cefrScore ?? 0);
      const postScore = Number(raw.postScore ?? raw.postCefrScore ?? preScore);
      const preCefr = raw.preCefr || raw.cefrLevel || scoreToCefr(preScore);
      const postCefr = raw.postCefr || raw.postCefrLevel || scoreToCefr(postScore);

      if (bandsPre[preCefr] !== undefined) bandsPre[preCefr]++;
      else bandsPre.A1++;
      if (bandsPost[postCefr] !== undefined) bandsPost[postCefr]++;
      else bandsPost.A1++;

      sumPre += preScore;
      sumPost += postScore;
      if (cefrIndex(postCefr) > cefrIndex(preCefr)) improvedLevelCount++;

      const days = Number(raw.daysInactive) || 0;
      if (days > 7) dropoutRiskCount++;
      else if (days >= 4) warningCount++;

      const hrs = Math.max(1, Number(raw.hoursStudied) || 8);
      const gain = postScore - preScore;
      if (gain > 0) {
        velocitySum += (gain / hrs) * 10;
        velocityCount++;
      }

      sumAutonomy += Number(raw.unassistedPct ?? Math.max(45, 96 - (Number(raw.aiHintsUsed) || 0) * 3));

      const tasksDone = Number(raw.tasksCompleted) || 0;
      const tasksTot = Math.max(1, Number(raw.tasksTotal) || 12);
      if (cefrIndex(postCefr) >= cefrIndex('B1') && (tasksDone / tasksTot) >= 0.7) {
        espReadyCount++;
      }

      const preSk = raw.preSkills || raw.sectionScores || {};
      const postSk = raw.postSkills || raw.postSectionScores || preSk;
      for (const sk of SKILL_KEYS) {
        const pv = typeof preSk[sk] === 'object' ? Number(preSk[sk]?.pct ?? preSk[sk]?.score ?? preScore) : Number(preSk[sk] ?? preScore);
        const qv = typeof postSk[sk] === 'object' ? Number(postSk[sk]?.pct ?? postSk[sk]?.score ?? postScore) : Number(postSk[sk] ?? postScore);
        skillAcc[sk].pre += pv;
        skillAcc[sk].post += qv;
        skillAcc[sk].count++;
      }
    }

    const skillDeltas = SKILL_KEYS.map((sk) => {
      const preA = Math.round(skillAcc[sk].pre / Math.max(1, skillAcc[sk].count));
      const postA = Math.round(skillAcc[sk].post / Math.max(1, skillAcc[sk].count));
      return {
        skill: sk,
        label: SKILL_LABELS[sk],
        preAvg: preA,
        postAvg: postA,
        delta: postA - preA
      };
    });

    const sortedByLowestPost = [...skillDeltas].sort((a, b) => a.postAvg - b.postAvg);
    const worst = sortedByLowestPost[0] || skillDeltas[0];
    const promptBySkill = {
      listening: `Genera una sesión de refuerzo enfocada en ${worst.label}: incluye diálogo breve de planta/laboratorio, glosario auditivo clave y 5 preguntas tipo diagnóstico con retroalimentación.`,
      speaking: `Crea una micro-clase de práctica oral guiada (${worst.label}): incluye 3 frases modelo en voz alta, 2 preguntas de respuesta rápida en contexto laboral y rúbrica simple.`,
      writing: `Diseña un taller de redacción técnica breve (${worst.label}): incluye estructura de correo de reporte/incidente y 5 reactivos de corrección de coherencia y conectores.`,
      grammar: `Refuerza estructuras de alta frecuencia (${worst.label}): contraste de tiempos verbales en procedimientos técnicos con 5 reactivos contextualizados.`,
      reading: `Prepara una guía de comprensión de manuales técnicos (${worst.label}) con extracción de especificaciones y 5 preguntas de inferencia directa.`
    };

    const preAvg = Math.round((sumPre / n) * 10) / 10;
    const postAvg = Math.round((sumPost / n) * 10) / 10;

    return {
      totalStudents: n,
      preAvg,
      postAvg,
      avgDeltaPoints: Math.round((postAvg - preAvg) * 10) / 10,
      improvedLevelCount,
      improvedLevelPct: Math.round((improvedLevelCount / n) * 100),
      active7dCount: n - dropoutRiskCount,
      dropoutRiskCount,
      warningCount,
      cefrVelocityIndex: velocityCount > 0 ? Math.round((velocitySum / velocityCount) * 10) / 10 : 0,
      aiAutonomyRatio: Math.round(sumAutonomy / n),
      espReadinessPct: Math.round((espReadyCount / n) * 100),
      bandDistribution: { pre: bandsPre, post: bandsPost },
      skillDeltas,
      bottleneckSkill: {
        skill: worst.skill,
        label: worst.label,
        postAvg: worst.postAvg,
        delta: worst.delta,
        recommendedMyLabPrompt: promptBySkill[worst.skill] || promptBySkill.listening
      }
    };
  }

  /**
   * Client-side live activity simulator for demos ($0 cloud cost)
   */
  function simulateLiveEvent(students, preferredIdx) {
    const list = Array.isArray(students) ? students.map(s => Object.assign({}, s)) : [];
    if (!list.length) return { students: list, event: null };
    const idx = typeof preferredIdx === 'number' && preferredIdx >= 0 && preferredIdx < list.length
      ? preferredIdx
      : Math.floor(Math.random() * list.length);
    const st = list[idx];
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');

    let actionText = '';
    let metricBadge = '';
    if (st.daysInactive > 7) {
      st.daysInactive = 0;
      st.streakDays = 1;
      st.tasksCompleted = Math.min(st.tasksTotal, st.tasksCompleted + 1);
      st.postScore = clamp(st.postScore + 4, 0, 100);
      st.postCefr = scoreToCefr(st.postScore);
      actionText = 'Regresó tras alerta (>7d) y entregó módulo de rescate';
      metricBadge = '+4 pts Post-Test';
    } else if (st.tasksCompleted < st.tasksTotal) {
      st.tasksCompleted += 1;
      st.hoursStudied = Math.round((st.hoursStudied + 0.8) * 10) / 10;
      st.avgGrade = clamp(Math.round((st.avgGrade * 0.85) + (92 * 0.15)), 0, 100);
      st.postScore = clamp(st.postScore + 2, 0, 100);
      st.postCefr = scoreToCefr(st.postScore);
      st.daysInactive = 0;
      actionText = `Completó tarea ${st.tasksCompleted}/${st.tasksTotal} (${st.espTrack})`;
      metricBadge = `${st.postCefr} · ${st.postScore}/100`;
    } else {
      st.postScore = clamp(st.postScore + 2, 0, 100);
      st.postCefr = scoreToCefr(st.postScore);
      st.unassistedPct = clamp((st.unassistedPct || 85) + 1, 0, 99);
      actionText = 'Completó evaluación de salida sin pistas de IA';
      metricBadge = `Autonomía ${st.unassistedPct}%`;
    }
    st.cefrDeltaPoints = st.postScore - st.preScore;
    st.cefrStepsGained = Math.max(0, cefrIndex(st.postCefr) - cefrIndex(st.preCefr));
    st.riskScore = computeStudentRiskScore(st);
    st.riskTier = st.daysInactive > 7 ? 'high' : (st.daysInactive >= 4 ? 'medium' : 'low');
    st.lastActivity = actionText;

    return {
      students: list,
      event: {
        timestamp: `${hh}:${mm}:${ss}`,
        studentName: st.name,
        matricula: st.matricula,
        actionText,
        metricBadge
      }
    };
  }

  /**
   * Native SVG chart showing Pre vs Post CEFR distribution
   */
  function renderPrePostSvgChart(kpis) {
    const pre = (kpis && kpis.bandDistribution && kpis.bandDistribution.pre) || { A1: 0, A2: 0, B1: 0, B2: 0 };
    const post = (kpis && kpis.bandDistribution && kpis.bandDistribution.post) || { A1: 0, A2: 0, B1: 0, B2: 0 };
    const maxVal = Math.max(1, ...CEFR_ORDER.map(l => Math.max(pre[l] || 0, post[l] || 0)));

    const chartW = 460;
    const chartH = 210;
    const baseLineY = 166;
    const plotH = 126;

    const groups = CEFR_ORDER.map((lvl, idx) => {
      const gx = 52 + idx * 104;
      const preV = pre[lvl] || 0;
      const postV = post[lvl] || 0;
      const preH = Math.round((preV / maxVal) * plotH);
      const postH = Math.round((postV / maxVal) * plotH);
      return `
        <g transform="translate(${gx}, 0)">
          <rect x="0" y="${baseLineY - preH}" width="32" height="${Math.max(4, preH)}" rx="5" fill="#64748b" opacity="0.88" />
          <text x="16" y="${baseLineY - preH - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="#cbd5e1">${preV}</text>
          <rect x="38" y="${baseLineY - postH}" width="32" height="${Math.max(4, postH)}" rx="5" fill="#14b8a6" />
          <text x="54" y="${baseLineY - postH - 6}" text-anchor="middle" font-size="11" font-weight="800" fill="#5eead4">${postV}</text>
          <text x="35" y="188" text-anchor="middle" font-size="12.5" font-weight="800" fill="#f8fafc">${lvl}</text>
        </g>
      `;
    }).join('');

    return `<svg viewBox="0 0 ${chartW} ${chartH}" role="img" aria-label="Distribución de alumnos por nivel MCER en Pre-Test versus Post-Test" style="width:100%; height:auto; max-height:225px; display:block;">
      <title>Comparativa Pre-Test vs Post-Test por Nivel MCER</title>
      <desc>Gráfica de barras comparando alumnos en A1, A2, B1 y B2 antes y después de cursar stemOS.</desc>
      <line x1="28" y1="${baseLineY}" x2="${chartW - 20}" y2="${baseLineY}" stroke="rgba(148,163,184,0.3)" stroke-width="1.5" />
      <g transform="translate(28, 12)">
        <rect x="0" y="0" width="12" height="12" rx="3" fill="#64748b" />
        <text x="18" y="10" font-size="11" font-weight="700" fill="#cbd5e1">Pre-Test (Entrada)</text>
        <rect x="148" y="0" width="12" height="12" rx="3" fill="#14b8a6" />
        <text x="166" y="10" font-size="11" font-weight="700" fill="#5eead4">Post-Test (Salida)</text>
      </g>
      ${groups}
    </svg>`;
  }

  /**
   * Builds weekly digest report for teacher + gentle reminder list for >7d inactive students
   */
  function buildWeeklyDigestSummary(students, cohortName) {
    const kpis = computeCohortKPIs(students);
    const inactiveList = (students || []).filter(s => (Number(s.daysInactive) || 0) > 7);
    const names = inactiveList.map(s => `- ${s.name} (${s.daysInactive} días inactivo · avance ${s.tasksCompleted}/${s.tasksTotal})`).join('\n');
    return [
      `📊 Resumen Semanal stemOS — ${cohortName || 'Cohorte Activa'}`,
      `• Alumnos en cohorte: ${kpis.totalStudents} (${kpis.active7dCount} activos esta semana)`,
      `• Progreso Pre → Post Test: ${kpis.preAvg} → ${kpis.postAvg} pts (+${kpis.avgDeltaPoints} pts promedio)`,
      `• Subieron ≥1 banda MCER: ${kpis.improvedLevelPct}% (${kpis.improvedLevelCount}/${kpis.totalStudents})`,
      `• Autonomía IA sin pistas: ${kpis.aiAutonomyRatio}% | ESP Readiness (≥B1): ${kpis.espReadinessPct}%`,
      `• Cuello de botella actual: ${kpis.bottleneckSkill.label} (${kpis.bottleneckSkill.postAvg}% promedio)`,
      '',
      `⚠️ Alumnos con >7 días sin actividad (${inactiveList.length}):`,
      names || 'Ningún alumno en alerta esta semana.',
      '',
      '💬 Recordatorio suave sugerido para alumnos inactivos:',
      '"¡Hola! Tu racha en stemOS te espera. Completa solo 1 micro-lección de 5 minutos hoy (o escucha 1 track en Modo Audio) para recuperar tu ritmo esta semana."'
    ].join('\n');
  }

  /**
   * Builds SpreadsheetML (.xls) report with Pre vs Post + KPIs sheets
   */
  function buildPhase7ImpactWorkbookXml(students, cohortName) {
    const kpis = computeCohortKPIs(students);
    const list = Array.isArray(students) ? students : [];
    const safeCohort = escXml(cohortName || 'Cohorte stemOS');

    const kpiRows = [
      ['Cohorte', cohortName || 'Cohorte stemOS'],
      ['Total Alumnos', kpis.totalStudents],
      ['Promedio Pre-Test', kpis.preAvg],
      ['Promedio Post-Test', kpis.postAvg],
      ['Ganancia Promedio (pts)', kpis.avgDeltaPoints],
      ['% Subió de Nivel MCER', kpis.improvedLevelPct + '%'],
      ['CEFR Velocity Index (pts / 10h)', kpis.cefrVelocityIndex],
      ['Autonomía IA (%)', kpis.aiAutonomyRatio + '%'],
      ['ESP Readiness (≥B1 y ≥70% tareas)', kpis.espReadinessPct + '%'],
      ['Alumnos en Riesgo (>7d inactivos)', kpis.dropoutRiskCount],
      ['Cuello de Botella', `${kpis.bottleneckSkill.label} (${kpis.bottleneckSkill.postAvg}%)`]
    ].map(([k, v]) => `<Row><Cell><Data ss:Type="String">${escXml(k)}</Data></Cell><Cell><Data ss:Type="String">${escXml(v)}</Data></Cell></Row>`).join('');

    const stdHeader = ['Matrícula', 'Alumno', 'Track ESP', 'Pre MCER', 'Pre Pts', 'Post MCER', 'Post Pts', 'Delta Pts', 'Tareas', 'Calif Promedio', 'Horas', 'Autonomía IA %', 'Días Inactivo', 'Riesgo (0-100)']
      .map(h => `<Cell><Data ss:Type="String">${escXml(h)}</Data></Cell>`).join('');

    const stdRows = list.map(s => {
      const cells = [
        ['String', s.matricula || ''],
        ['String', s.name || ''],
        ['String', s.espTrack || ''],
        ['String', s.preCefr || 'A1'],
        ['Number', Number(s.preScore || 0)],
        ['String', s.postCefr || 'A1'],
        ['Number', Number(s.postScore || 0)],
        ['Number', Number(s.cefrDeltaPoints ?? (s.postScore - s.preScore) ?? 0)],
        ['String', `${s.tasksCompleted || 0}/${s.tasksTotal || 12}`],
        ['Number', Number(s.avgGrade || 0)],
        ['Number', Number(s.hoursStudied || 0)],
        ['Number', Number(s.unassistedPct || 0)],
        ['Number', Number(s.daysInactive || 0)],
        ['Number', Number(s.riskScore ?? computeStudentRiskScore(s))]
      ];
      return `<Row>${cells.map(([t, val]) => `<Cell><Data ss:Type="${t}">${t === 'Number' ? Number(val) : escXml(val)}</Data></Cell>`).join('')}</Row>`;
    }).join('');

    return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Worksheet ss:Name="Resumen_KPIs">
  <Table>
   <Row><Cell><Data ss:Type="String">Indicador</Data></Cell><Cell><Data ss:Type="String">${safeCohort}</Data></Cell></Row>
   ${kpiRows}
  </Table>
 </Worksheet>
 <Worksheet ss:Name="Pre_vs_Post_30_Alumnos">
  <Table>
   <Row>${stdHeader}</Row>
   ${stdRows}
  </Table>
 </Worksheet>
</Workbook>`;
  }

  /**
   * Anti-Runaway Billing Guard compliant SafePoller (min 60s, visibility-gated)
   */
  class SafePoller {
    constructor(pollFn, intervalMs = 60000, maxConsecutivePolls = 12) {
      this.pollFn = pollFn;
      this.intervalMs = Math.max(60000, Number(intervalMs) || 60000);
      this.maxConsecutivePolls = Math.max(1, Number(maxConsecutivePolls) || 12);
      this.pollCount = 0;
      this.timer = null;
    }

    start() {
      this.stop();
      this.scheduleNext();
    }

    scheduleNext() {
      if (this.pollCount >= this.maxConsecutivePolls) return;
      this.timer = setTimeout(async () => {
        const isVisible = typeof document === 'undefined' || document.visibilityState === 'visible';
        if (isVisible && typeof this.pollFn === 'function') {
          try {
            await this.pollFn();
            this.pollCount++;
          } catch (_) {}
        }
        this.scheduleNext();
      }, this.intervalMs);
    }

    stop() {
      if (this.timer) {
        clearTimeout(this.timer);
        this.timer = null;
      }
    }

    reset() {
      this.pollCount = 0;
      this.start();
    }
  }

  return {
    version: '1.0.0',
    CEFR_ORDER,
    SKILL_KEYS,
    SKILL_LABELS,
    cefrIndex,
    scoreToCefr,
    computeStudentRiskScore,
    generateDemoCohort30,
    computeCohortKPIs,
    simulateLiveEvent,
    renderPrePostSvgChart,
    buildWeeklyDigestSummary,
    buildPhase7ImpactWorkbookXml,
    SafePoller,
    escHtml
  };
}));
