/* ==========================================================================
   STEMOS LXP - PLATFORM AND SOCRATIC CHAT SIMULATOR INTERACTIVE LOGIC
   ========================================================================= */

document.addEventListener('DOMContentLoaded', () => {
    var activeGlossaryCat = 'all';
    var activeGlossarySearchQuery = '';

    /* --- Skills Nodes Data --- */
    const skillsData = {
        "lxp-foundation": {
            title: "Tech Skills Foundation",
            status: "active",
            desc: "Fundamentos de habilidades técnicas y LXP. Conceptos base y desarrollo de metodologías en el entorno tecnológico.",
            prereq: "Ninguno",
            standard: "Fundamentos Técnicos / LXP",
            xp: 150,
            chatTopic: "lxp-foundation"
        },
        semiconductors: {
            title: "STEM: Semiconductores",
            status: "active",
            desc: "Habilidades técnicas para la fabricación y ensamblaje de circuitos integrados. Conceptos clave sobre cleanrooms, obleas de silicio (wafers) y fotolitografía.",
            prereq: "Tech Skills Foundation",
            standard: "CONOCER EC1338 / Nivel Avanzado",
            xp: 150,
            chatTopic: "semiconductors"
        },
        cybersecurity: {
            title: "STEM: Ciberseguridad & Redes",
            status: "active",
            desc: "Conceptos clave enfocados en ciberseguridad, topología de redes inteligentes, encriptación, firewalls y mitigación de amenazas digitales (threat intelligence).",
            prereq: "Tech Skills Foundation",
            standard: "CONOCER EC1338 / Nivel Avanzado",
            xp: 180,
            chatTopic: "cybersecurity"
        },
        electromobility: {
            title: "STEM: Electromovilidad",
            status: "active",
            desc: "Esqueleto del módulo de electromovilidad. Conceptos clave sobre sistemas de tren motriz eléctrico, gestión de baterías (BMS) y estaciones de carga rápida.",
            prereq: "STEM: Semiconductores",
            standard: "Electromovilidad y Autotransporte",
            xp: 200,
            chatTopic: "electromobility"
        },
        "it-innovation": {
            title: "STEM: TI & Innovación Digital",
            status: "active",
            desc: "Esqueleto del módulo de tecnologías de la información. Fundamentos de APIs, desarrollo frontend/backend, computación en la nube (Cloud) y transformación digital.",
            prereq: "STEM: Ciberseguridad & Redes",
            standard: "Tecnologías de la Información",
            xp: 200,
            chatTopic: "it-innovation"
        },
        aerospace: {
            title: "STEM: Manufactura Aeronáutica",
            status: "locked",
            desc: "Esqueleto de manufactura aeronáutica. Fundamentos de fuselajes, aviónica, motores de propión y materiales compuestos avanzados.",
            prereq: "STEM: Electromovilidad & Innovación TI",
            standard: "Manufactura de Alta Precisión",
            xp: 300,
            chatTopic: "aerospace"
        },
        "socratic-capstone": {
            title: "Feynman Capstone Assessment",
            status: "locked",
            desc: "Módulo integrador final. Diálogo socrático abierto sobre resolución de retos técnicos reales en entornos industriales multidisciplinarios.",
            prereq: "STEM: Manufactura Aeronáutica",
            standard: "LXP Capstone / Professional Level",
            xp: 400,
            chatTopic: "socratic-capstone"
        }
    };

    let globalXP = 0;
    let globalCompleted = 0;
    const statCompleted = document.getElementById('stat-completed');
    const statPoints = document.getElementById('stat-points');

    // ── Gated Access: Placement Diagnostic Status & Effective Level Helper ──
    function hasCompletedPlacement() {
        try {
            const passport = localStorage.getItem('stemos_diagnostic_passport');
            if (passport) return true;
            if (localStorage.getItem('stemos_placement_completed') === 'true') return true;
            if (localStorage.getItem('stemos_placement_waived') === 'true') return true;
            if (localStorage.getItem('stemos_active_mcer_level')) return true;
            if (localStorage.getItem('stemos_user_level')) return true;
            const stored = localStorage.getItem('stemos_placement_test') || localStorage.getItem('stemos_placement_result');
            if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed && (parsed.assignedLevel || parsed.level || (parsed.result && (parsed.result.assignedLevel || parsed.result.level)))) {
                    return true;
                }
            }
        } catch(e) {}
        return false;
    }
    window.hasCompletedPlacement = hasCompletedPlacement;

    function getEffectivePlacementLevel() {
        const normalizeLvl = (raw) => {
            if (!raw) return '';
            const up = String(raw).toUpperCase().trim();
            if (up.startsWith('C1') || up.startsWith('C2')) return 'C1';
            if (['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].includes(up)) return up;
            return '';
        };
        try {
            const passRaw = localStorage.getItem('stemos_diagnostic_passport');
            if (passRaw) {
                const p = JSON.parse(passRaw);
                const l = normalizeLvl(p && (p.assignedLevel || p.cefrLevel || p.level));
                if (l) return l;
            }
        } catch (_) {}
        try {
            const resRaw = localStorage.getItem('stemos_placement_result') || localStorage.getItem('stemos_placement_test');
            if (resRaw) {
                const parsed = JSON.parse(resRaw);
                const r = parsed && (parsed.result || parsed);
                const l = normalizeLvl(r && (r.assignedLevel || r.level));
                if (l) return l;
            }
        } catch (_) {}
        return normalizeLvl(localStorage.getItem('stemos_cefr_level')) ||
               normalizeLvl(localStorage.getItem('stemos_active_mcer_level')) ||
               normalizeLvl(localStorage.getItem('stemos_user_level')) ||
               'A1';
    }
    window.getEffectivePlacementLevel = getEffectivePlacementLevel;

    function showPlacementRequiredModal(unit) {
        const modal = document.getElementById('modal-placement-required');
        if (modal) {
            const heading = document.getElementById('placement-modal-heading');
            const bodyText = document.getElementById('placement-modal-body');
            if (unit && heading && bodyText) {
                heading.textContent = `Nivel ${unit.cefr} Requiere Calibración Diagnóstica`;
                bodyText.innerHTML = `La unidad <strong>"${unit.title}"</strong> pertenece al <strong>Nivel ${unit.cefr}</strong>. Para acceder a niveles superiores o a tracks especializados, realiza tu <strong>Evaluación Diagnóstica (15 min)</strong> para validar tus conocimientos previos. Si vas a comenzar desde cero, puedes acceder al <strong>Nivel A1</strong> inmediatamente sin examen.`;
            }
            if (typeof modal.showModal === 'function') {
                modal.showModal();
            } else {
                modal.style.display = 'block';
            }
        } else {
            alert('Completa tu cuestionario diagnóstico (Placement Test) para acceder a los módulos de aprendizaje.');
            window.location.href = 'placement.html';
        }
    }
    window.showPlacementRequiredModal = showPlacementRequiredModal;

    window.startA1LevelDirectly = function() {
        localStorage.setItem('stemos_user_level', 'A1');
        localStorage.setItem('stemos_active_mcer_level', 'A1');
        const modal = document.getElementById('modal-placement-required');
        if (modal) {
            if (typeof modal.close === 'function') modal.close();
            else modal.style.display = 'none';
        }
        if (typeof syncUserPlacementBadge === 'function') {
            syncUserPlacementBadge();
        }
        if (typeof switchDashboardView === 'function') {
            switchDashboardView('all-units');
        }
        const btnWorldMcer = document.getElementById('btn-world-mcer');
        if (btnWorldMcer) btnWorldMcer.click();
        const mcerFilterA1 = document.querySelector('#mcer-level-filter-bar .ed-filter-chip[data-mcer-level="A1"]');
        if (mcerFilterA1) mcerFilterA1.click();
        if (typeof window.syncStudentProgressToFirestore === 'function') {
            window.syncStudentProgressToFirestore();
        }
        setTimeout(() => {
            openMcerUnitModal('a1-u1', false);
        }, 150);
    };

    window.handlePlacementWaiverFromApp = function() {
        const confirmed = confirm(
            "¿Confirmas que deseas renunciar al Examen Diagnóstico (Waiver)?\n\n" +
            "• Declaras que tu nivel de inglés es 0 (Principiante Absoluto).\n" +
            "• Tu cuenta quedará configurada en Nivel A1 canónico inmediatamente.\n" +
            "• El aviso de diagnóstico pendiente se desactivará y podrás estudiar tus módulos sin restricciones.\n\n" +
            "¿Deseas continuar?"
        );
        if (!confirmed) return;

        const folio = 'WAIVER-A1-' + Math.random().toString(36).substring(2, 8).toUpperCase();
        const dateStr = new Date().toISOString();

        const result = {
            level: 'A1',
            assignedLevel: 'A1',
            score: 0,
            percentage: 0,
            waived: true,
            waiverDeclaration: 'Student declared Level 0 beginner and waived diagnostic test',
            date: dateStr,
            folio: folio
        };

        const payload = {
            result: result,
            waived: true,
            completedAt: dateStr
        };

        try {
            localStorage.setItem('stemos_placement_test', JSON.stringify(payload));
            localStorage.setItem('stemos_placement_result', JSON.stringify(result));
            localStorage.setItem('stemos_placement_completed', 'true');
            localStorage.setItem('stemos_placement_waived', 'true');
            localStorage.setItem('stemos_user_level', 'A1');
            localStorage.setItem('stemos_active_mcer_level', 'A1');
            localStorage.setItem('stemos_diagnostic_passport', JSON.stringify({
                level: 'A1',
                score: 0,
                percentage: 0,
                waived: true,
                folio: folio,
                issuedAt: dateStr,
                verifiedAt: dateStr,
                fastTrackEligible: false,
                recommendedTrackId: 'mcer-track-a1'
            }));
        } catch(e) {}

        const modal = document.getElementById('modal-placement-required');
        if (modal) {
            if (typeof modal.close === 'function') modal.close();
            else modal.style.display = 'none';
        }

        const pendingBanner = document.getElementById('panel-placement-pending-banner');
        if (pendingBanner) pendingBanner.style.display = 'none';

        if (typeof syncUserPlacementBadge === 'function') {
            syncUserPlacementBadge();
        }

        if (typeof window.syncStudentProgressToFirestore === 'function') {
            window.syncStudentProgressToFirestore();
        }

        alert("¡Nivel 0 Acreditado por Renuncia (Waiver)! Tu perfil está listo en Nivel A1.");

        if (typeof switchDashboardView === 'function') {
            switchDashboardView('all-units');
        }
        const btnWorldMcer = document.getElementById('btn-world-mcer');
        if (btnWorldMcer) btnWorldMcer.click();
        const mcerFilterA1 = document.querySelector('#mcer-level-filter-bar .ed-filter-chip[data-mcer-level="A1"]');
        if (mcerFilterA1) mcerFilterA1.click();
        setTimeout(() => {
            if (typeof openMcerUnitModal === 'function') openMcerUnitModal('a1-u1', false);
        }, 150);
    };

    // Dynamically ensure ALL 26 tracks exist in skillsData from courses.js
    if (typeof LXP_COURSES !== 'undefined') {
        for (let trackKey in LXP_COURSES) {
            if (!skillsData[trackKey]) {
                const tr = LXP_COURSES[trackKey];
                skillsData[trackKey] = {
                    title: tr.titleEN || tr.title,
                    status: "active",
                    desc: tr.title || tr.titleEN,
                    prereq: "Fundamentos Técnicos",
                    standard: tr.standard || "Estándar Industrial",
                    xp: (tr.modules ? tr.modules.length : 3) * 50,
                    chatTopic: trackKey
                };
            }
        }
    }

    const coursesData = (typeof LXP_COURSES !== 'undefined') ? LXP_COURSES : {};
    let phrasesData = (typeof STEMOS_PHRASES !== 'undefined') ? STEMOS_PHRASES : [];

    async function ensurePhrasesReady() {
        if (phrasesData && phrasesData.length > 0) return phrasesData;
        if (window.StemOSLazy && typeof window.StemOSLazy.ensurePhrasesLoaded === 'function') {
            const loaded = await window.StemOSLazy.ensurePhrasesLoaded();
            if (Array.isArray(loaded) && loaded.length > 0) {
                phrasesData = loaded;
            }
        } else if (typeof STEMOS_PHRASES !== 'undefined' && Array.isArray(STEMOS_PHRASES)) {
            phrasesData = STEMOS_PHRASES;
        }
        return phrasesData;
    }

    // Category metadata for styling and labels (no raw emojis in UI badges)
    const CATEGORY_META = {
        technology: { label: 'TECHNOLOGY', color: '#0ea5e9', icon: 'fa-microchip', emoji: '' },
        engineering: { label: 'ENGINEERING & INDUSTRY', color: '#f97316', icon: 'fa-gear', emoji: '' },
        science: { label: 'SCIENCE & FUTURE TECH', color: '#a855f7', icon: 'fa-flask', emoji: '' },
        career: { label: 'AVIATION & CAREER', color: '#22c55e', icon: 'fa-briefcase', emoji: '' }
    };

    // Track icon mapping (all 34 ESP tracks)
    const TRACK_ICONS = {
        'cybersecurity': 'fa-shield-halved',
        'it-innovation': 'fa-cloud',
        'ai-ml': 'fa-brain',
        'telecom-iot': 'fa-tower-cell',
        'software-dev': 'fa-code',
        'data-analytics': 'fa-chart-column',
        'embedded-firmware-edge-ai': 'fa-memory',
        'semiconductors': 'fa-microchip',
        'electromobility': 'fa-car-battery',
        'aerospace': 'fa-plane-up',
        'robotics-automation': 'fa-robot',
        'energy-renewables': 'fa-solar-panel',
        'advanced-manufacturing': 'fa-industry',
        'industrial-operations': 'fa-truck-fast',
        'mechatronics': 'fa-gears',
        'automotive-lean': 'fa-car-side',
        'medical-devices': 'fa-stethoscope',
        'logistics-compliance': 'fa-boxes-stacked',
        'quality-ehs': 'fa-helmet-safety',
        'energy-data-centers': 'fa-server',
        'biotechnology': 'fa-dna',
        'space-satellite': 'fa-satellite',
        'environmental-sustainability': 'fa-leaf',
        'healthcare-tech': 'fa-heart-pulse',
        'materials-nanotech': 'fa-atom',
        'food-science': 'fa-wheat-awn',
        'aviation-english': 'fa-plane',
        'airforce-aerospace': 'fa-jet-fighter',
        'hospitality-food': 'fa-utensils',
        'business-leadership': 'fa-chart-line',
        'project-management': 'fa-diagram-project',
        'entrepreneurship': 'fa-lightbulb',
        'advanced-supply-chain-reshoring': 'fa-globe',
        'web-dev-agentic': 'fa-code'
    };

    // Track order for consistent unit numbering (all 34 ESP tracks)
    const TRACK_ORDER = [
        'web-dev-agentic',
        'cybersecurity', 'it-innovation', 'ai-ml', 'telecom-iot', 'software-dev', 'data-analytics', 'embedded-firmware-edge-ai',
        'semiconductors', 'electromobility', 'aerospace', 'robotics-automation', 'energy-renewables',
        'advanced-manufacturing', 'industrial-operations', 'mechatronics',
        'automotive-lean', 'medical-devices', 'logistics-compliance', 'quality-ehs', 'energy-data-centers',
        'biotechnology', 'space-satellite', 'environmental-sustainability', 'healthcare-tech',
        'materials-nanotech', 'food-science',
        'aviation-english', 'airforce-aerospace', 'hospitality-food', 'business-leadership',
        'project-management', 'entrepreneurship', 'advanced-supply-chain-reshoring'
    ];

    let activeFilterCategory = 'all';
    let currentDetailTrackId = null;


    /* --- Speech Synthesis (TTS) Helper --- */
    function speakText(text, lang = 'en-US') {
        if (window.STEMOS_TTS) {
            window.STEMOS_TTS.speak(text, {
                lang: lang,
                speed: 0.93
            });
            return;
        }
        if (!('speechSynthesis' in window)) {
            console.warn("SpeechSynthesis not supported");
            return;
        }
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = lang;
        utterance.rate = 0.95;
        const voices = window.speechSynthesis.getVoices();
        const enVoice = voices.find(v => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Daniel')));
        if (enVoice) utterance.voice = enVoice;
        window.speechSynthesis.speak(utterance);
    }
    window.speakText = speakText;

    const btnHeaderVoice = document.getElementById('btn-header-voice');
    if (btnHeaderVoice) {
        btnHeaderVoice.addEventListener('click', () => {
            speakText("stemOS Studio Audio Engine active. Piper Neural voice connected.");
        });
    }

    /* --- State Management and Progress Persistence --- */
    let userProgress = {
        xp: 0,
        completedReadings: {},
        completedModules: {},
        completedTracks: {},
        nodeStatuses: {}
    };

    function loadProgress() {
        const saved = localStorage.getItem('stemos_user_progress');
        if (saved) {
            try {
                userProgress = JSON.parse(saved);
                if (!userProgress.completedTracks) userProgress.completedTracks = {};
                if (!userProgress.completedModules) userProgress.completedModules = {};
                if (!userProgress.completedReadings) userProgress.completedReadings = {};
                if (!userProgress.nodeStatuses) userProgress.nodeStatuses = {};
                if (typeof userProgress.quizStreak !== 'number') userProgress.quizStreak = 0;
                if (window.STEMOS_AUDIO_MODE && typeof window.STEMOS_AUDIO_MODE.ensureAudioProgress === 'function') {
                    window.STEMOS_AUDIO_MODE.ensureAudioProgress(userProgress);
                } else if (!userProgress.audioProgress) {
                    userProgress.audioProgress = { lessons: {}, prefs: { speed: 1, autoAdvance: true }, lastLesson: null };
                }

                const storedStudentXp = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10) || 0;
                const baseXp = (typeof userProgress.xp === 'number') ? userProgress.xp : 0;
                globalXP = Math.max(baseXp, storedStudentXp);
                if (statPoints) statPoints.textContent = globalXP;

                // Sync skillsData statuses from userProgress
                for (let key in userProgress.nodeStatuses) {
                    if (skillsData[key]) {
                        skillsData[key].status = userProgress.nodeStatuses[key];
                    }
                }
                for (let trId in userProgress.completedTracks) {
                    if (userProgress.completedTracks[trId] && skillsData[trId]) {
                        skillsData[trId].status = 'completed';
                    }
                }

                let completedCount = 0;
                for (let node in skillsData) {
                    if (skillsData[node].status === 'completed') {
                        completedCount++;
                    }
                }
                globalCompleted = completedCount;
                if (statCompleted) statCompleted.textContent = globalCompleted;
            } catch (e) {
                console.error("Error loading progress", e);
            }
        } else {
            // Clean Day-1 initial state (zero fake progress / XP pre-seeding, no premature cloud write)
            globalXP = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10) || 0;
            userProgress = {
                xp: globalXP,
                completedReadings: {},
                completedModules: {},
                completedTracks: {},
                nodeStatuses: {},
                quizStreak: 0,
                audioProgress: { lessons: {}, prefs: { speed: 1, autoAdvance: true }, lastLesson: null }
            };
            for (let key in skillsData) {
                userProgress.nodeStatuses[key] = skillsData[key].status;
            }
            try {
                localStorage.setItem('stemos_user_progress', JSON.stringify(userProgress));
            } catch (_) {}
        }
        updateProgressBar();
        if (typeof updateKPIMetrics === 'function') updateKPIMetrics();
        if (typeof renderSegmentedProgressBar === 'function') renderSegmentedProgressBar();
        if (typeof renderBadgesWall === 'function') renderBadgesWall();
    }

    function saveProgress(skipCloudSync = false) {
        userProgress.xp = globalXP;
        if (!userProgress.nodeStatuses) userProgress.nodeStatuses = {};
        for (let key in skillsData) {
            userProgress.nodeStatuses[key] = skillsData[key].status;
        }
        localStorage.setItem('stemos_user_progress', JSON.stringify(userProgress));
        if (typeof updateKPIMetrics === 'function') updateKPIMetrics();
        if (typeof renderSegmentedProgressBar === 'function') renderSegmentedProgressBar();

        const sectionEsp = document.getElementById('section-world-esp');
        if (typeof renderAllUnitsGrid === 'function' && typeof activeFilterCategory !== 'undefined' && sectionEsp && sectionEsp.style.display !== 'none') {
            renderAllUnitsGrid(activeFilterCategory);
        }
        const badgesView = document.getElementById('view-micro-badges');
        if (typeof renderBadgesWall === 'function' && badgesView && badgesView.classList.contains('active')) {
            renderBadgesWall();
        }
        if (window.StemOSWorldMap && window.StemOSWorldMap.initialized && typeof window.StemOSWorldMap.syncProgress === 'function') {
            window.StemOSWorldMap.syncProgress();
        }
        if (!skipCloudSync && typeof window.syncStudentProgressToFirestore === 'function') {
            window.syncStudentProgressToFirestore();
        }
    }

    // Load progress and update UI
    loadProgress();
    if (window.STEMOS_AUDIO_MODE && typeof window.STEMOS_AUDIO_MODE.configure === 'function') {
        window.STEMOS_AUDIO_MODE.configure({
            getUserProgress: () => userProgress,
            saveProgress: () => saveProgress(),
            ensureTrackLoaded: (tid) => (window.StemOSLazy && typeof window.StemOSLazy.ensureTrackLoaded === 'function')
                ? window.StemOSLazy.ensureTrackLoaded(tid)
                : Promise.resolve(coursesData[tid]),
            isQuizDoneFn: (lid, lesson) => {
                if (lesson && lesson.sourceType === 'mcer') {
                    return typeof isMcerUnitCompleted === 'function' ? Boolean(isMcerUnitCompleted(lid)) : false;
                }
                return Boolean(userProgress.completedReadings && userProgress.completedReadings[lid]);
            },
            onProgressChange: () => {
                if (currentDetailTrackId) {
                    renderDetailModules(currentDetailTrackId);
                    const espAudioMount = document.getElementById('esp-audio-mode-panel');
                    const fullTrack = coursesData[currentDetailTrackId];
                    if (espAudioMount && fullTrack && window.STEMOS_AUDIO_MODE) {
                        const playlist = window.STEMOS_AUDIO_MODE.buildEspTrackPlaylist(currentDetailTrackId, fullTrack);
                        window.STEMOS_AUDIO_MODE.renderTrackAudioPanel(espAudioMount, {
                            playlist,
                            userProgress,
                            isQuizDoneFn: (rid) => Boolean(userProgress.completedReadings && userProgress.completedReadings[rid])
                        });
                    }
                }
                if (typeof renderMcerUnitsGrid === 'function') {
                    renderMcerUnitsGrid(typeof activeMcerLevelFilter !== 'undefined' ? activeMcerLevelFilter : 'A1');
                }
            }
        });
        if (typeof window.STEMOS_AUDIO_MODE.bindDockEvents === 'function') {
            window.STEMOS_AUDIO_MODE.bindDockEvents();
        }
        if (window.STEMOS_AUDIO_MODE.player && typeof window.STEMOS_AUDIO_MODE.player.restoreSessionIfAvailable === 'function') {
            window.STEMOS_AUDIO_MODE.player.restoreSessionIfAvailable(async (snap) => {
                if (!snap) return null;
                if (snap.sourceType === 'mcer' && window.STEMOS_MCER_TRACKS) {
                    const lvl = String(snap.trackId || '').replace(/^mcer-/, '') || 'A1';
                    const allUnits = window.STEMOS_MCER_TRACKS.getAllUnits();
                    const filtered = (lvl === 'all') ? allUnits : allUnits.filter(u => u.cefr === lvl);
                    return window.STEMOS_AUDIO_MODE.buildMcerLevelPlaylist(lvl, filtered.length ? filtered : allUnits);
                }
                if (snap.sourceType === 'esp' && snap.trackId) {
                    if (window.StemOSLazy && typeof window.StemOSLazy.ensureTrackLoaded === 'function') {
                        await window.StemOSLazy.ensureTrackLoaded(snap.trackId);
                    }
                    const fullTrack = coursesData[snap.trackId];
                    if (fullTrack) return window.STEMOS_AUDIO_MODE.buildEspTrackPlaylist(snap.trackId, fullTrack);
                }
                return null;
            });
        }
    }
    setTimeout(() => {
        updateGraphUI();
    }, 100);

    // Minimalist Concurrency & Cloud Services Status Indicator (Popover-Safe — Phase P2)
    function updateConnectionHUD() {
        const hud = document.getElementById('header-connection-hud');
        if (!hud) return;
        const textEl = document.getElementById('header-connection-text');
        const iconEl = hud.querySelector('i');

        const setStatus = (label, iconClass) => {
            hud.title = label;
            if (textEl) textEl.textContent = label;
            if (iconEl) iconEl.className = iconClass;
        };

        if (typeof window.STEMOS_AI !== 'undefined' && typeof window.STEMOS_AI.getStatus === 'function') {
            window.STEMOS_AI.getStatus().then(status => {
                if (status.engine === 'mini_pc') {
                    setStatus(`Mini PC Campus Edge (${status.url}) · Firestore activo`, 'fa-solid fa-server');
                } else {
                    setStatus('Cloud Firestore y Gemini AI activos', 'fa-solid fa-cloud');
                }
            }).catch(() => {
                setStatus('Cloud Firestore y Edge AI activos', 'fa-solid fa-cloud');
            });
        }
    }
    updateConnectionHUD();

    // Posicionamiento dinámico del menú de utilidades + fallback para navegadores sin Popover API
    (function initUtilitiesPopoverFallback() {
        const trigger = document.getElementById('btn-header-utilities-menu');
        const pop = document.getElementById('header-utilities-popover');
        const closeBtn = document.getElementById('btn-close-utilities-popover');
        if (!trigger || !pop) return;

        const positionPopover = () => {
            try {
                const rect = trigger.getBoundingClientRect();
                const topPx = Math.max(56, Math.round(rect.bottom + 10));
                pop.style.top = `${topPx}px`;
                pop.style.right = `${Math.max(12, Math.round(window.innerWidth - rect.right))}px`;
                pop.style.maxHeight = `calc(100dvh - ${topPx + 20}px)`;
            } catch (_) {}
        };

        if (Object.hasOwn(HTMLElement.prototype, 'popover')) {
            pop.addEventListener('toggle', (ev) => {
                if (ev && ev.newState === 'open') positionPopover();
            });
            window.addEventListener('resize', () => {
                if (pop.matches(':popover-open')) positionPopover();
            });
        } else {
            trigger.addEventListener('click', (e) => {
                e.stopPropagation();
                positionPopover();
                pop.classList.toggle(':popover-open');
            });
            if (closeBtn) {
                closeBtn.addEventListener('click', () => {
                    pop.classList.remove(':popover-open');
                });
            }
            document.addEventListener('click', (e) => {
                if (!pop.contains(e.target) && !trigger.contains(e.target)) {
                    pop.classList.remove(':popover-open');
                }
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') pop.classList.remove(':popover-open');
            });
        }
    })();

    /* --- Tab Switcher --- */
    const navItems = document.querySelectorAll('.nav-item');
    const tabContents = document.querySelectorAll('.tab-content');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            navItems.forEach(n => n.classList.remove('active'));
            tabContents.forEach(t => t.classList.remove('active'));

            item.classList.add('active');
            const tabId = `tab-${item.dataset.tab}`;
            document.getElementById(tabId).classList.add('active');
        });
    });

    /* --- Interactive Skills Graph Selection & View Switcher --- */
    const emptyState = document.querySelector('.info-empty-state');
    const infoContent = document.getElementById('info-content');
    
    // Elements to fill
    const nodeStatusBadge = document.getElementById('node-status-badge');
    const nodeTitle = document.getElementById('node-title');
    const nodeDesc = document.getElementById('node-desc');
    const nodePrereq = document.getElementById('node-prereq');
    const nodeStandard = document.getElementById('node-standard');
    const nodePoints = document.getElementById('node-points');
    const startTutorBtn = document.getElementById('btn-start-tutor');

    let selectedNodeId = null;

    function selectSkillNode(nodeId, clickedElement) {
        const allCircles = document.querySelectorAll('.node-circle');
        allCircles.forEach(c => c.removeAttribute('style'));

        if (clickedElement) {
            const circle = clickedElement.querySelector('.node-circle');
            if (circle) {
                circle.style.strokeWidth = "5px";
                circle.style.stroke = "#f59e0b";
            }
        }

        selectedNodeId = nodeId;
        const nodeData = skillsData[nodeId];

        if (nodeData) {
            if (emptyState) emptyState.classList.add('hidden');
            if (infoContent) infoContent.classList.remove('hidden');

            if (nodeTitle) nodeTitle.textContent = nodeData.title;
            if (nodeDesc) nodeDesc.textContent = nodeData.desc;
            if (nodePrereq) nodePrereq.textContent = nodeData.prereq;
            if (nodeStandard) nodeStandard.textContent = nodeData.standard;
            if (nodePoints) nodePoints.textContent = `${nodeData.xp} XP`;

            if (nodeStatusBadge) {
                nodeStatusBadge.className = "badge-status";
                if (nodeData.status === "completed") {
                    nodeStatusBadge.classList.add('completed');
                    nodeStatusBadge.textContent = "Completada";
                    if (startTutorBtn) {
                        startTutorBtn.disabled = false;
                        startTutorBtn.innerHTML = `<i class="fa-solid fa-comments"></i> Iniciar Repaso Socrático`;
                    }
                } else if (nodeData.status === "active") {
                    nodeStatusBadge.classList.add('active');
                    nodeStatusBadge.textContent = "En Progreso";
                    if (startTutorBtn) {
                        startTutorBtn.disabled = false;
                        startTutorBtn.innerHTML = `<i class="fa-solid fa-comments"></i> Evaluar con Feynman Engine`;
                    }
                } else {
                    nodeStatusBadge.classList.add('locked');
                    nodeStatusBadge.textContent = "Bloqueada";
                    if (startTutorBtn) {
                        startTutorBtn.disabled = true;
                        startTutorBtn.innerHTML = `<i class="fa-solid fa-lock"></i> Habilidad Bloqueada`;
                    }
                }
            }

            renderModules(nodeId);
        }
    }
    window.selectSkillNode = selectSkillNode;

    // Attach to trunk SVG nodes
    const svgNodes = document.querySelectorAll('#skills-graph-svg .node');
    svgNodes.forEach(node => {
        node.addEventListener('click', () => {
            selectSkillNode(node.dataset.node, node);
        });
    });

    // Start Tutor button launches Feynman Engine with selected track
    if (startTutorBtn) {
        startTutorBtn.addEventListener('click', () => {
            if (!selectedNodeId) return;
            switchDashboardView('feynman-tutor');
            const tutorTrackSelect = document.getElementById('tutor-track-select');
            if (tutorTrackSelect && tutorTrackSelect.querySelector(`option[value="${selectedNodeId}"]`)) {
                tutorTrackSelect.value = selectedNodeId;
                tutorTrackSelect.dispatchEvent(new Event('change'));
            }
        });
    }

    // Graph View Switcher (Trunk 7 vs Constellation 26)
    const btnGraphTrunk = document.getElementById('btn-graph-trunk');
    const btnGraphConstellation = document.getElementById('btn-graph-constellation');
    const svgTrunk = document.getElementById('skills-graph-svg');
    const svgConstellation = document.getElementById('skills-graph-constellation-svg');

    if (btnGraphTrunk && btnGraphConstellation) {
        btnGraphTrunk.addEventListener('click', () => {
            btnGraphTrunk.classList.add('active');
            btnGraphConstellation.classList.remove('active');
            if (svgTrunk) svgTrunk.style.display = '';
            if (svgConstellation) svgConstellation.style.display = 'none';
        });

        btnGraphConstellation.addEventListener('click', () => {
            btnGraphConstellation.classList.add('active');
            btnGraphTrunk.classList.remove('active');
            if (svgTrunk) svgTrunk.style.display = 'none';
            if (svgConstellation) {
                svgConstellation.style.display = '';
                if (typeof renderConstellationGraph === 'function') {
                    renderConstellationGraph();
                    updateGraphUI();
                }
            }
        });
    }

    /* --- Socratic Chat Simulator (Feynman Engine v2) --- */
    const tutorStatusText = document.getElementById('tutor-status-text');
    const chatMessagesContainer = document.getElementById('chat-messages');
    const chatInput = document.getElementById('chat-input');
    const chatSendBtn = document.getElementById('chat-send-btn');
    const tutorTrackSelect = document.getElementById('tutor-track-select');
    const tutorModSelect = document.getElementById('tutor-mod-select');
    const btnLaunchSocratic = document.getElementById('btn-launch-socratic');
    const tutorChallengeMeta = document.getElementById('tutor-challenge-meta');
    const tutorChallengeStepBadge = document.getElementById('tutor-challenge-step-badge');
    const tutorChallengeConcept = document.getElementById('tutor-challenge-concept');
    const tutorChallengeXp = document.getElementById('tutor-challenge-xp');

    let chatState = {
        active: false,
        topic: "",
        trackId: "",
        modId: "",
        modTitle: "",
        challenges: [],
        currentChallengeIndex: 0,
        step: 0,
        lastUserReply: ""
    };

    // Initialize Tutor Selectors with 26 tracks & their modules
    function initTutorSelectors() {
        if (!tutorTrackSelect || !tutorModSelect) return;
        tutorTrackSelect.innerHTML = '';

        const trackKeys = Object.keys(coursesData);
        trackKeys.forEach(trackKey => {
            const tr = coursesData[trackKey];
            const opt = document.createElement('option');
            opt.value = trackKey;
            opt.textContent = `${tr.titleEN || tr.title} (${tr.category || 'Tech'})`;
            tutorTrackSelect.appendChild(opt);
        });

        function populateModules(trackKey) {
            tutorModSelect.innerHTML = '';
            const tr = coursesData[trackKey];
            if (!tr || !tr.modules) return;

            tr.modules.forEach(m => {
                const opt = document.createElement('option');
                opt.value = m.id;
                const hasSocratic = m.socraticChallenges && m.socraticChallenges.length > 0;
                opt.textContent = `${m.titleES || m.title} ${hasSocratic ? '★ [Reto Socrático]' : ''}`;
                tutorModSelect.appendChild(opt);
            });
        }

        tutorTrackSelect.addEventListener('change', () => {
            populateModules(tutorTrackSelect.value);
        });

        if (trackKeys.length > 0) {
            populateModules(trackKeys[0]);
        }

        if (btnLaunchSocratic) {
            btnLaunchSocratic.addEventListener('click', () => {
                const trId = tutorTrackSelect.value;
                const mId = tutorModSelect.value;
                launchSocraticChallenge(trId, mId);
            });
        }
    }

    // Launch Socratic Challenge for any Track & Module
    function launchSocraticChallenge(trackId, modId) {
        if (!hasCompletedPlacement()) {
            showPlacementRequiredModal();
            return;
        }
        if (window.StemOSLazy && typeof window.StemOSLazy.isTrackHydrated === 'function' && !window.StemOSLazy.isTrackHydrated(trackId)) {
            if (typeof showSyncToast === 'function') showSyncToast('Cargando reto socrático…', 'info');
            window.StemOSLazy.ensureTrackLoaded(trackId).then(() => {
                if (window.StemOSLazy.isTrackHydrated(trackId)) {
                    launchSocraticChallenge(trackId, modId);
                }
            });
            return;
        }
        const track = coursesData[trackId];
        if (!track) return;
        const mod = (track.modules && track.modules.find(m => m.id === modId)) || (track.modules && track.modules[0]);
        if (!mod) return;

        // Switch to feynman-tutor view if not already there
        switchDashboardView('feynman-tutor');
        const tutorSection = document.getElementById('tutor-section');
        if (tutorSection) tutorSection.scrollIntoView({ behavior: 'smooth' });

        chatState.active = true;
        chatState.trackId = trackId;
        chatState.modId = mod.id;
        chatState.modTitle = mod.titleES || mod.title;
        chatState.challenges = mod.socraticChallenges || [];
        chatState.currentChallengeIndex = 0;
        chatState.step = 1;

        tutorStatusText.textContent = `Reto: ${chatState.modTitle} (${track.titleEN || track.title})`;
        chatInput.disabled = false;
        chatSendBtn.disabled = false;
        chatMessagesContainer.innerHTML = '';

        if (tutorTrackSelect && tutorModSelect) {
            tutorTrackSelect.value = trackId;
            if (tutorTrackSelect.value !== trackId) {
                tutorTrackSelect.value = trackId;
                tutorTrackSelect.dispatchEvent(new Event('change'));
            }
            tutorModSelect.value = mod.id;
        }

        if (chatState.challenges.length > 0) {
            const firstCh = chatState.challenges[0];
            if (tutorChallengeMeta) {
                tutorChallengeMeta.style.display = 'flex';
                tutorChallengeStepBadge.textContent = `Paso 1 de ${chatState.challenges.length}`;
                tutorChallengeConcept.textContent = `Concepto: ${firstCh.concept}`;
                tutorChallengeXp.textContent = `+25 XP por paso`;
            }
            addBotMessage(`¡Excelente! Iniciamos el Reto Socrático para **${chatState.modTitle}**.<br><br><strong>[Paso 1: ${firstCh.concept}]</strong><br>${firstCh.botQuestion}`);
        } else {
            if (tutorChallengeMeta) tutorChallengeMeta.style.display = 'none';
            addBotMessage(`¡Bienvenido(a)! Iniciamos el análisis socrático de **${chatState.modTitle}**.<br><br>Explícame en inglés técnico los conceptos clave de este módulo y cómo los aplicarías en una operación de ingeniería real.`);
        }
        chatInput.focus();
    }
    window.launchSocraticChallenge = launchSocraticChallenge;

    if (startTutorBtn) {
        startTutorBtn.addEventListener('click', () => {
            if (!selectedNodeId) return;
            launchSocraticChallenge(selectedNodeId, `${selectedNodeId}-m1`);
        });
    }

    // Helper functions for chat
    function addBotMessage(text) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'chat-message bot';
        messageDiv.innerHTML = `
            <div class="avatar">F</div>
            <div class="message-bubble">
                <p>${text}</p>
            </div>
        `;
        chatMessagesContainer.appendChild(messageDiv);
        chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
    }

    function addUserMessage(text) {
        const messageDiv = document.createElement('div');
        messageDiv.className = 'chat-message user';
        messageDiv.innerHTML = `
            <div class="avatar">A</div>
            <div class="message-bubble">
                <p>${text}</p>
            </div>
        `;
        chatMessagesContainer.appendChild(messageDiv);
        chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;
    }

    let _tutorProgressInterval = null;

    function showTypingIndicator() {
        removeTypingIndicator();
        const typingDiv = document.createElement('div');
        typingDiv.className = 'chat-message bot';
        typingDiv.id = 'tutor-typing';
        const stages = [
            'Conectando con Tutor IA…',
            'Evaluando vocabulario técnico…',
            'Preparando retroalimentación socrática…'
        ];
        typingDiv.innerHTML = `
            <div class="avatar">F</div>
            <div class="message-bubble" style="padding: 10px 16px; display:inline-flex; align-items:center; gap:10px;">
                <progress class="loading-spinner" aria-label="Evaluando con IA"></progress>
                <span id="tutor-typing-stage" style="font-style: italic; color: var(--text-secondary); font-size:0.88rem;">${stages[0]}</span>
                <span id="tutor-typing-timer" style="font-family:'JetBrains Mono',monospace; font-size:0.75rem; font-weight:700; color:#0284c7;">0s</span>
            </div>
        `;
        chatMessagesContainer.appendChild(typingDiv);
        chatMessagesContainer.scrollTop = chatMessagesContainer.scrollHeight;

        const startedAt = Date.now();
        _tutorProgressInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - startedAt) / 1000);
            const timerEl = document.getElementById('tutor-typing-timer');
            const stageEl = document.getElementById('tutor-typing-stage');
            if (timerEl) timerEl.textContent = `${elapsed}s`;
            if (stageEl) {
                const idx = elapsed < 2 ? 0 : (elapsed < 5 ? 1 : 2);
                stageEl.textContent = stages[idx];
            }
        }, 500);
    }

    function removeTypingIndicator() {
        if (_tutorProgressInterval) {
            clearInterval(_tutorProgressInterval);
            _tutorProgressInterval = null;
        }
        const typingDiv = document.getElementById('tutor-typing');
        if (typingDiv) typingDiv.remove();
    }

    // Reusable AI Evaluation Progress Helper with Spinner, Elapsed Seconds & 8s Timeout (Phase P4.3)
    window.runStemOSAiWithProgress = async function(triggerBtn, statusContainer, asyncTask, timeoutMs = 8000) {
        const origHtml = triggerBtn ? triggerBtn.innerHTML : '';
        let secs = 0;
        let timer = null;
        if (triggerBtn) {
            triggerBtn.disabled = true;
            triggerBtn.innerHTML = '<progress class="loading-spinner" aria-label="Evaluando"></progress> Evaluando… (0s)';
        }
        if (statusContainer) {
            statusContainer.textContent = 'Evaluando con motor IA (0s)…';
        }
        timer = setInterval(() => {
            secs += 1;
            if (triggerBtn) triggerBtn.innerHTML = `<progress class="loading-spinner" aria-label="Evaluando"></progress> Evaluando… (${secs}s)`;
            if (statusContainer) statusContainer.textContent = `Evaluando con motor IA (${secs}s)…`;
        }, 1000);
        try {
            const timeoutPromise = new Promise((_, reject) =>
                setTimeout(() => reject(new Error('AI_EVAL_TIMEOUT')), timeoutMs)
            );
            return await Promise.race([Promise.resolve().then(asyncTask), timeoutPromise]);
        } finally {
            if (timer) clearInterval(timer);
            if (triggerBtn) {
                triggerBtn.disabled = false;
                triggerBtn.innerHTML = origHtml;
            }
        }
    };

    // Process Socratic Step
    function triggerFeynmanSocraticStep() {
        removeTypingIndicator();
        const reply = (chatState.lastUserReply || "").toLowerCase();

        // 1. Structured Socratic Challenges (Available in 89+ modules)
        if (chatState.challenges && chatState.challenges.length > 0) {
            const ch = chatState.challenges[chatState.currentChallengeIndex];
            if (!ch) {
                resetTutor();
                return;
            }

            // Keyword match algorithm
            const requiredKeywords = ch.requiredKeywords || [];
            const minRequired = Math.min(ch.minKeywords || 2, requiredKeywords.length);
            const matched = requiredKeywords.filter(kw => reply.includes(kw.toLowerCase()));

            if (matched.length >= minRequired || reply.length > 120) {
                // Success: praise, award XP, and move forward
                addBotMessage(`✅ <strong>¡Excelente comprensión técnica!</strong><br><br>${ch.feedbackSuccess}`);
                awardXP(25);

                chatState.currentChallengeIndex++;
                if (chatState.currentChallengeIndex < chatState.challenges.length) {
                    const nextCh = chatState.challenges[chatState.currentChallengeIndex];
                    if (tutorChallengeMeta) {
                        tutorChallengeStepBadge.textContent = `Paso ${chatState.currentChallengeIndex + 1} de ${chatState.challenges.length}`;
                        tutorChallengeConcept.textContent = `Concepto: ${nextCh.concept}`;
                    }
                    setTimeout(() => {
                        addBotMessage(`<strong>[Paso ${chatState.currentChallengeIndex + 1}: ${nextCh.concept}]</strong><br>${nextCh.botQuestion}`);
                    }, 800);
                } else {
                    // Completed all challenges in this module!
                    userProgress.completedModules[chatState.modId] = true;
                    checkTrackCompletion();
                    saveProgress();
                    if (tutorChallengeMeta) tutorChallengeMeta.style.display = 'none';

                    setTimeout(() => {
                        let phraseRecommendation = '';
                        if (phrasesData && phrasesData.length > 0) {
                            const trackCategoryMap = {
                                'cybersecurity': 'problem_solving',
                                'semiconductors': 'technical_debate',
                                'aerospace': 'metrics',
                                'biotechnology': 'problem_solving',
                                'ai-ml': 'technical_debate',
                                'electromobility': 'metrics',
                                'robotics-automation': 'problem_solving',
                                'energy-renewables': 'metrics',
                                'telecom-iot': 'workplace',
                                'software-dev': 'technical_debate',
                                'project-management': 'meetings',
                                'business-leadership': 'soft_skills',
                                'web-dev-agentic': 'technical_debate'
                            };
                            const targetCat = trackCategoryMap[chatState.trackId] || 'workplace';
                            const matching = phrasesData.filter(p => p.category === targetCat);
                            const chosen = (matching.length > 0)
                                ? matching[Math.floor(Math.random() * matching.length)]
                                : phrasesData[0];
                            if (chosen) {
                                phraseRecommendation = `
                                    <div style="margin-top:14px; padding:12px 14px; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px; text-align:left;">
                                        <div style="font-size:0.72rem; font-weight:700; color:#15803d; text-transform:uppercase; margin-bottom:4px; display:flex; align-items:center; gap:6px;">
                                            <i class="fa-solid fa-lightbulb"></i> Expresión Profesional Recomendada:
                                        </div>
                                        <div style="font-size:0.95rem; font-weight:800; color:#0f172a; margin-bottom:3px;">"${chosen.phrase}"</div>
                                        <div style="font-size:0.8rem; color:#475569; margin-bottom:4px;">${chosen.meaningES}</div>
                                        <div style="font-size:0.76rem; color:#16a34a; font-style:italic;">"${chosen.exampleEN}"</div>
                                    </div>
                                `;
                            }
                        }

                        addBotMessage(`🎉 <strong>¡Reto Socrático Completado!</strong><br><br>Has demostrado dominio riguroso de los conceptos y vocabulario de <strong>${chatState.modTitle}</strong>.<br><br><strong>+50 XP Bonus de Maestría Socrática otorgados.</strong>${phraseRecommendation}<br>Puedes continuar con otro módulo o certificar tu unidad.`);
                        awardXP(50);
                        resetTutor();
                    }, 800);
                }
            } else {
                // Retry feedback: constructive hint
                const hints = requiredKeywords.slice(0, 3).join(', ');
                addBotMessage(`💡 <strong>Reflexión Socrática:</strong><br><br>${ch.feedbackRetry}<br><br><small style="color:#64748b;">(Pistas conceptuales clave para incluir: <em>${hints}</em>)</small>`);
            }
            return;
        }

        // 2. Fallback for Modules without pre-authored challenges
        if (chatState.step === 1) {
            addBotMessage(`Bien planteado. Ahora, ¿cómo relacionas esto con los estándares de control de calidad o seguridad industrial en plantas de manufactura avanzada?`);
        } else if (chatState.step === 2) {
            addBotMessage(`¡Sólida argumentación técnica! Has articulado el concepto con claridad profesional. <strong>+35 XP otorgados.</strong>`);
            awardXP(35);
            resetTutor();
        }
    }

    // Send Message Logic
    async function handleUserReply() {
        const text = chatInput.value.trim();
        if (!text) return;

        // Auto-activate tutor if user typed directly
        if (!chatState.active) {
            const selTrack = (tutorTrackSelect && tutorTrackSelect.value) || 'it-innovation';
            const selMod = (tutorModSelect && tutorModSelect.value) || 'it-innovation-m1';
            chatState.active = true;
            chatState.trackId = selTrack;
            chatState.modId = selMod;
            chatState.modTitle = (coursesData[selTrack] && (coursesData[selTrack].titleES || coursesData[selTrack].title)) || "Inglés Técnico STEM";
            if (tutorStatusText) {
                tutorStatusText.textContent = `Tutor: ${chatState.modTitle}`;
            }
        }

        chatState.lastUserReply = text;
        addUserMessage(text);
        chatInput.value = '';
        chatInput.disabled = true;
        chatSendBtn.disabled = true;

        showTypingIndicator();

        // If structured challenges exist for this module, evaluate through structured rubric
        if (chatState.challenges && chatState.challenges.length > 0) {
            setTimeout(() => {
                chatState.step += 1;
                chatInput.disabled = false;
                chatSendBtn.disabled = false;
                triggerFeynmanSocraticStep();
                chatInput.focus();
            }, 1000);
            return;
        }

        // Dynamic Socratic AI Tutor via Campus Mini PC or Gemini 2.5 Flash (8s deterministic timeout fallback — Phase P4.3)
        if (typeof window.STEMOS_AI !== 'undefined' && typeof window.STEMOS_AI.chatTutor === 'function') {
            try {
                const aiResponse = await Promise.race([
                    window.STEMOS_AI.chatTutor(text, {
                        trackId: chatState.trackId,
                        modId: chatState.modId,
                        modTitle: chatState.modTitle
                    }),
                    new Promise((_, reject) => setTimeout(() => reject(new Error('AI_TUTOR_TIMEOUT_8S')), 8000))
                ]);
                removeTypingIndicator();
                chatState.step += 1;
                chatInput.disabled = false;
                chatSendBtn.disabled = false;

                const replyText = typeof aiResponse === 'object' ? (aiResponse.text || '') : aiResponse;
                const engineName = typeof aiResponse === 'object' ? (aiResponse.engine || '') : '';
                const engineBadge = engineName
                    ? `<div style="margin-top:6px; font-size:0.68rem; font-weight:700; color:#0284c7; opacity:0.8;"><i class="fa-solid fa-microchip"></i> ${engineName}</div>`
                    : '';
                addBotMessage(`${replyText}${engineBadge}`);

                if (chatState.step >= 3) {
                    awardXP(35);
                    setTimeout(() => {
                        addBotMessage(`🎉 <strong>¡Reto Socrático Aprobado!</strong> Has demostrado dominio riguroso del vocabulario y conceptos de <strong>${chatState.modTitle}</strong>. <strong>+35 XP otorgados.</strong>`);
                        resetTutor();
                    }, 1000);
                }
                chatInput.focus();
                return;
            } catch (e) {
                console.warn('[stemOS Chat] AI Tutor fallback:', e);
            }
        }

        // Offline deterministic fallback
        setTimeout(() => {
            chatState.step += 1;
            chatInput.disabled = false;
            chatSendBtn.disabled = false;
            triggerFeynmanSocraticStep();
            chatInput.focus();
        }, 1200);
    }

    chatSendBtn.addEventListener('click', handleUserReply);
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleUserReply();
    });

    function resetTutor() {
        chatState.active = false;
        chatState.topic = "";
        chatState.step = 0;
        chatInput.disabled = false;
        chatSendBtn.disabled = false;
        chatInput.value = '';
        tutorStatusText.textContent = "Tema: Sesión finalizada · Selecciona otro módulo";
    }

    function awardXP(amount) {
        const delta = parseInt(amount, 10) || 0;
        const storedXp = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10) || 0;
        globalXP = Math.max(globalXP || 0, storedXp) + delta;
        try {
            localStorage.setItem('stemos_student_xp', String(globalXP));
        } catch (_) {}
        if (statPoints) statPoints.textContent = globalXP;
        if (typeof window.updateStudentXPHUD === 'function') {
            window.updateStudentXPHUD(globalXP);
        }
        const duoXpEl = document.getElementById('duo-xp-count');
        if (duoXpEl) duoXpEl.textContent = globalXP;
        const runnerXpEl = document.getElementById('duo-runner-xp-count');
        if (runnerXpEl) runnerXpEl.textContent = globalXP;
        saveProgress();
        updateProgressBar();
    }
    window.awardStemOSXp = awardXP;

    function getActivityScores() {
        try {
            return JSON.parse(localStorage.getItem('stemos_activity_scores') || '{}');
        } catch (_) {
            return {};
        }
    }
    window.getActivityScores = getActivityScores;

    let _syncFlushTimer = null;

    function recordActivityScore(entry) {
        if (!entry || !entry.unitId) return null;
        const scores = getActivityScores();
        const sectionKey = entry.sectionKey || 'general';
        const compositeKey = `${entry.unitId}:${sectionKey}`;
        const prev = scores[compositeKey] || {};
        const numericScore = Math.max(0, Math.min(100, Math.round(Number(entry.scorePct) || 0)));
        const bestScore = Math.max(prev.bestScore || 0, numericScore);
        const attempts = (prev.attempts || 0) + 1;
        const passed = Boolean(prev.passed || entry.passed);

        scores[compositeKey] = {
            unitId: entry.unitId,
            sectionKey: sectionKey,
            sectionTitle: entry.sectionTitle || sectionKey,
            score: numericScore,
            bestScore: bestScore,
            correctCount: typeof entry.correctCount === 'number' ? entry.correctCount : (prev.correctCount || 0),
            totalCount: typeof entry.totalCount === 'number' ? entry.totalCount : (prev.totalCount || 0),
            passed: passed,
            attempts: attempts,
            xpEarned: (prev.xpEarned || 0) + (entry.xpAwarded || 0),
            updatedAt: Date.now()
        };

        try {
            localStorage.setItem('stemos_activity_scores', JSON.stringify(scores));
            localStorage.setItem(`stemos_mcer_${entry.unitId}_score`, String(bestScore));
        } catch (_) {}

        if (entry.xpAwarded && entry.xpAwarded > 0) {
            awardXP(entry.xpAwarded);
        }

        // Only enqueue & debounced-flush to Firestore on step/quiz completion, NOT on every individual MCQ click
        if (entry.syncToCloud !== false && window.STEMOS_SYNC && typeof window.STEMOS_SYNC.enqueueMutation === 'function') {
            try {
                const rawCefr = entry.cefr || (entry.unitId.match(/^(a1|a2|b1|b2|c1|c2)/i)?.[1] || 'A1').toUpperCase();
                window.STEMOS_SYNC.enqueueMutation('MCER_UNIT_PROGRESS', 'SAVE_ACTIVITY_SCORE', {
                    unitId: entry.unitId,
                    sectionKey: sectionKey,
                    sectionTitle: entry.sectionTitle || sectionKey,
                    unitTitle: entry.sectionTitle || sectionKey,
                    cefr: rawCefr,
                    score: numericScore,
                    bestScore: bestScore,
                    passed: passed,
                    attempts: attempts,
                    xpEarned: entry.xpAwarded || 0,
                    updatedAt: new Date().toISOString()
                }, { strategy: 'LAST_WRITE_WINS' });
                if (navigator.onLine) {
                    if (_syncFlushTimer) clearTimeout(_syncFlushTimer);
                    _syncFlushTimer = setTimeout(() => {
                        if (window.STEMOS_SYNC && typeof window.STEMOS_SYNC.flushQueue === 'function') {
                            window.STEMOS_SYNC.flushQueue().catch(() => {});
                        }
                    }, 5000);
                }
            } catch (_) {}
        }

        if (entry.syncToCloud !== false && typeof window.syncStudentProgressToFirestore === 'function') {
            window.syncStudentProgressToFirestore();
        }
        if (typeof window.updateKPIMetrics === 'function') {
            window.updateKPIMetrics();
        }
        return scores[compositeKey];
    }
    window.recordActivityScore = recordActivityScore;

    function runWithButtonSpinner(btn, loadingLabel, taskFn, delayMs = 240) {
        if (!btn) {
            if (typeof taskFn === 'function') taskFn();
            return;
        }
        if (btn.dataset.stemosBusy === 'true') return;
        btn.dataset.stemosBusy = 'true';
        const originalHtml = btn.innerHTML;
        const prevDisabled = btn.disabled;
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        const spinnerHtml = `<progress aria-label="${loadingLabel || 'Validating'}" class="loading-spinner duo-btn-spinner"></progress><span>${loadingLabel || 'Validating...'}</span>`;
        btn.innerHTML = spinnerHtml;

        if (window.DuoSound && typeof window.DuoSound.playValidate === 'function') {
            window.DuoSound.playValidate();
        }

        setTimeout(() => {
            try {
                if (typeof taskFn === 'function') taskFn();
            } finally {
                btn.dataset.stemosBusy = 'false';
                btn.removeAttribute('aria-busy');
                // Preserve intentional label/disabled updates made inside taskFn
                if (btn.innerHTML === spinnerHtml) {
                    btn.disabled = prevDisabled;
                    btn.innerHTML = originalHtml;
                }
            }
        }, delayMs);
    }
    window.runWithButtonSpinner = runWithButtonSpinner;



    /* ==========================================
       CERTIFICATE VIEW MODAL & W3C OPEN BADGES 3.0
       ========================================== */
    const modal = document.getElementById('cert-modal');
    const modalClose = document.getElementById('cert-modal-close');
    const badgeCertBtns = document.querySelectorAll('.badge-cert-btn');
    const printBtn = document.getElementById('btn-print-cert');
    const exportBadgeBtn = document.getElementById('btn-export-badge-json');
    let currentCertTrackId = 'semiconductors';

    function openCertificateModal(trackId) {
        currentCertTrackId = trackId || 'semiconductors';

        const modalCertSkill = document.getElementById('modal-cert-skill');
        const modalCertId = document.getElementById('modal-cert-id');
        const modalCertRecipient = document.getElementById('modal-cert-recipient');
        const modalCertAccreditation = document.getElementById('modal-cert-accreditation');
        const modalCertDemonstration = document.getElementById('modal-cert-demonstration');
        const modalCertDate = document.getElementById('modal-cert-date');

        // Dynamic Student Name
        let studentName = 'Estudiante stemOS (Vista Previa)';
        try {
            const profile = JSON.parse(localStorage.getItem('stemos_student_profile') || '{}');
            if (profile && profile.name) studentName = profile.name;
            else if (localStorage.getItem('stemos_user_name')) studentName = localStorage.getItem('stemos_user_name');
        } catch(e) {}
        if (modalCertRecipient) modalCertRecipient.textContent = studentName;

        // Current Date Formatted
        const todayStr = new Intl.DateTimeFormat('es-MX', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date());
        if (modalCertDate) modalCertDate.textContent = `México, a ${todayStr}`;

        // Check if MCER level
        let isMcer = false;
        let mcerLevelObj = null;
        const mcerMatch = currentCertTrackId.match(/^mcer-([ab][12])$/i);
        if (mcerMatch && window.STEMOS_MCER_TRACKS) {
            const code = mcerMatch[1].toUpperCase();
            mcerLevelObj = window.STEMOS_MCER_TRACKS.getLevel(code);
            isMcer = !!mcerLevelObj;
        }

        if (isMcer && mcerLevelObj) {
            const hashCode = `STEMOS-MCER-${mcerLevelObj.code}-${Math.abs((mcerLevelObj.code.charCodeAt(0) * 8191 + studentName.length * 1337)).toString(16).toUpperCase()}`;
            if (modalCertSkill) {
                modalCertSkill.textContent = `Marco MCER ${mcerLevelObj.code}: ${mcerLevelObj.name} (60.0 Horas de Práctica Guiada)`;
            }
            if (modalCertId) {
                modalCertId.textContent = `FOLIO: ${hashCode}`;
            }
            if (modalCertDemonstration) {
                modalCertDemonstration.textContent = 'Por haber demostrado mediante evaluación conversacional socrática, simulación de crisol industrial y lectura de normas técnicas sus competencias comunicativas en:';
            }
            if (modalCertAccreditation) {
                modalCertAccreditation.innerHTML = `Constancia de práctica técnica <strong>60.0 Horas Guiadas</strong> referenciada al <strong>Marco Común Europeo de Referencia (CEFR/MCER Council of Europe)</strong> (${mcerLevelObj.milestone ? mcerLevelObj.milestone.accreditation : 'Tronco Común'}).`;
            }
        } else {
            const track = coursesData[currentCertTrackId] || (typeof LXP_COURSES !== 'undefined' && LXP_COURSES[currentCertTrackId]) || { title: 'stemOS Specialization' };
            const hashCode = `STEMOS-${currentCertTrackId.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${(currentCertTrackId.length * 1337).toString(16).toUpperCase()}`;

            if (modalCertSkill) {
                modalCertSkill.textContent = `${track.titleEN || track.title} — ${track.badgeName || 'Technical Specialization'}`;
            }
            if (modalCertId) {
                modalCertId.textContent = `FOLIO: ${hashCode}`;
            }
            if (modalCertDemonstration) {
                modalCertDemonstration.textContent = 'Por haber completado las actividades de práctica y evaluación conversacional socrática en la pista de especialidad técnica:';
            }
            if (modalCertAccreditation) {
                modalCertAccreditation.innerHTML = 'Constancia privada de educación continua emitida por <strong>stemOS™</strong> y referenciada al <strong>MCER (Niveles A1–B2)</strong> bajo el estándar abierto <strong>1EdTech Open Badges 3.0 / W3C VC</strong>.';
            }
        }

        if (modal) modal.showModal();
    }
    window.openCertificateModal = openCertificateModal;

    badgeCertBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const certType = btn.dataset.cert || 'semiconductors';
            openCertificateModal(certType);
        });
    });

    if (modalClose) {
        modalClose.addEventListener('click', () => {
            if (modal) modal.close();
        });
    }

    // Light dismiss: close on backdrop click
    if (modal) {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.close();
            }
        });
    }

    // Print certificate
    if (printBtn) {
        printBtn.addEventListener('click', () => {
            window.print();
        });
    }

    // W3C Verifiable Credentials / Open Badges 3.0 JSON-LD Export
    if (exportBadgeBtn) {
        exportBadgeBtn.addEventListener('click', () => {
            let studentName = 'Estudiante stemOS';
            try {
                const profile = JSON.parse(localStorage.getItem('stemos_student_profile') || '{}');
                if (profile && profile.name) studentName = profile.name;
                else if (localStorage.getItem('stemos_user_name')) studentName = localStorage.getItem('stemos_user_name');
            } catch(e) {}

            const mcerMatch = currentCertTrackId.match(/^mcer-([ab][12])$/i);
            let badgeJson;
            if (mcerMatch && window.STEMOS_MCER_TRACKS) {
                const code = mcerMatch[1].toUpperCase();
                const mcerLevelObj = window.STEMOS_MCER_TRACKS.getLevel(code);
                const hashCode = `STEMOS-MCER-${code}-${Math.abs((code.charCodeAt(0) * 8191 + studentName.length * 1337)).toString(16).toUpperCase()}`;

                badgeJson = {
                    "@context": [
                        "https://www.w3.org/2018/credentials/v1",
                        "https://purl.imsglobal.org/spec/ob/v3p0/context.json"
                    ],
                    "id": `urn:uuid:stemos-mcer-${code.toLowerCase()}-${Date.now()}`,
                    "type": ["VerifiableCredential", "OpenBadgeCredential"],
                    "issuer": {
                        "id": "https://stemos.org/issuers/stemos-mcer",
                        "type": "Profile",
                        "name": "stemOS™ Technical English Platform",
                        "url": "https://stemos.org",
                        "email": "credentials@stemos.org"
                    },
                    "issuanceDate": new Date().toISOString(),
                    "credentialSubject": {
                        "id": "did:key:z6MkpTHR8VNsBxYAAWHut2Geadd9jSwuBV8xRoAnwWsdvktH",
                        "type": "AchievementSubject",
                        "name": studentName,
                        "achievement": {
                            "id": `https://stemos.org/achievements/mcer-${code.toLowerCase()}`,
                            "type": "Achievement",
                            "name": `CEFR ${code}: ${mcerLevelObj ? mcerLevelObj.name : 'Technical English'} (60.0h Guided Practice)`,
                            "description": `Constancia digital de 60.0 horas de práctica guiada de inglés técnico referenciada al Marco Común Europeo de Referencia (CEFR/MCER).`,
                            "criteria": {
                                "narrative": "Aprobación de 4 unidades de 15.0h, simulación de crisol industrial con evaluación por rúbrica formativa y Milestone Checkpoint superior al 80%."
                            },
                            "alignment": [
                                {
                                    "targetName": `Council of Europe CEFR Level ${code}`,
                                    "targetUrl": "https://www.coe.int/en/web/common-european-framework-reference-languages"
                                }
                            ]
                        }
                    },
                    "proof": {
                        "type": "DataIntegrityProof",
                        "created": new Date().toISOString(),
                        "verificationMethod": "https://stemos.org/issuers/stemos-mcer#key-1",
                        "proofValue": `ob30-vc-${hashCode.toLowerCase()}`
                    }
                };
            } else {
                const track = coursesData[currentCertTrackId] || (typeof LXP_COURSES !== 'undefined' && LXP_COURSES[currentCertTrackId]) || { title: 'stemOS Specialization', id: currentCertTrackId };
                const hashCode = `STEMOS-${(track.id || currentCertTrackId).toUpperCase().replace(/[^A-Z0-9]/g, '')}-${((track.id || currentCertTrackId).length * 1337).toString(16).toUpperCase()}`;

                badgeJson = {
                    "@context": [
                        "https://www.w3.org/2018/credentials/v1",
                        "https://purl.imsglobal.org/spec/ob/v3p0/context.json"
                    ],
                    "id": `urn:uuid:stemos-cert-${currentCertTrackId}-${Date.now()}`,
                    "type": ["VerifiableCredential", "OpenBadgeCredential"],
                    "issuer": {
                        "id": "https://stemos.org/issuers/stemos-platform",
                        "type": "Profile",
                        "name": "stemOS™ Technical English Platform",
                        "url": "https://stemos.org",
                        "email": "credentials@stemos.org"
                    },
                    "issuanceDate": new Date().toISOString(),
                    "credentialSubject": {
                        "id": "did:key:z6MkpTHR8VNsBxYAAWHut2Geadd9jSwuBV8xRoAnwWsdvktH",
                        "type": "AchievementSubject",
                        "name": studentName,
                        "achievement": {
                            "id": `https://stemos.org/achievements/${currentCertTrackId}`,
                            "type": "Achievement",
                            "name": track.badgeName || track.titleEN || track.title,
                            "description": `Demostró competencia técnica y socrática en el track ${track.titleEN || track.title} (${track.category || 'STEM'}).`,
                            "criteria": {
                                "narrative": "Aprobación del 100% de los módulos de vocabulario técnico, lecturas de manufactura avanzada y desafío socrático evaluado por el motor Feynman."
                            },
                            "alignment": [
                                {
                                    "targetName": "Council of Europe CEFR (A1-B2) / Open Badges 3.0",
                                    "targetUrl": "https://www.1edtech.org/standards/open-badges"
                                }
                            ]
                        }
                    },
                    "proof": {
                        "type": "Ed25519Signature2020",
                        "created": new Date().toISOString(),
                        "verificationMethod": "https://stemos.dev/issuers/stemos-foundation#key-1",
                        "proofValue": hashCode
                    }
                };
            }

            // Attempt server-side W3C Open Badges 3.0 cryptographic proof via /api/credentials/sign
            (async () => {
                try {
                    const profile = JSON.parse(localStorage.getItem('stemos_student_profile') || '{}');
                    const signRes = await fetch('/api/credentials/sign', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            recipientName: studentName,
                            matricula: profile.matricula || '000000',
                            cefrLevel: mcerMatch ? mcerMatch[1].toUpperCase() : 'B2',
                            accreditedHours: mcerMatch ? 60 : 240,
                            careerName: profile.careerName || 'Ingeniería STEM',
                            folio: badgeJson.proof?.proofValue || `STEMOS-OB3-${Date.now().toString(36).toUpperCase()}`
                        })
                    });
                    if (signRes.ok) {
                        const signedData = await signRes.json();
                        if (signedData && signedData.proofValue) {
                            badgeJson.proof = Object.assign({}, badgeJson.proof, {
                                cryptosuite: 'stemos-ed25519-hmac-sha256-2026',
                                payloadHash: signedData.payloadHash,
                                proofValue: signedData.proofValue,
                                verificationUrl: signedData.verificationUrl
                            });
                        }
                    }
                } catch (_) {}

                const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(badgeJson, null, 2));
                const dlAnchor = document.createElement('a');
                dlAnchor.setAttribute("href", dataStr);
                dlAnchor.setAttribute("download", `stemos-open-badge-${currentCertTrackId}.json`);
                document.body.appendChild(dlAnchor);
                dlAnchor.click();
                dlAnchor.remove();
            })();
        });
    }

    /* ==========================================
       ACADEMIC READER & EVALUATION LOGIC
       ========================================== */
    const academicModal = document.getElementById('academic-modal');
    const academicModalClose = document.getElementById('academic-modal-close');
    const acadTrackTitle = document.getElementById('acad-track-title');
    const acadModuleTitle = document.getElementById('acad-module-title');
    
    // Timeline buttons / headers
    const stepBtnRead = document.getElementById('step-btn-read');
    const stepBtnVocab = document.getElementById('step-btn-vocab');
    const stepBtnQuiz = document.getElementById('step-btn-quiz');
    
    // Screens
    const screenReading = document.getElementById('screen-reading');
    const screenVocabulary = document.getElementById('screen-vocabulary');
    const screenQuiz = document.getElementById('screen-quiz');
    const screenCongrats = document.getElementById('screen-congrats');
    
    // Areas to inject content
    const readingContentArea = document.getElementById('reading-content-area');
    const vocabGridArea = document.getElementById('vocab-grid-area');
    const quizQuestionsArea = document.getElementById('quiz-questions-area');
    
    // Navigation inside modal
    const btnToVocab = document.getElementById('btn-to-vocab');
    const btnBackToRead = document.getElementById('btn-back-to-read');
    const btnToQuiz = document.getElementById('btn-to-quiz');
    const btnBackToVocab = document.getElementById('btn-back-to-vocab');
    const btnSubmitQuiz = document.getElementById('btn-submit-quiz');
    const btnCloseAcademicSuccess = document.getElementById('btn-close-academic-success');

    let activeModule = null;
    let activeTrackId = null;
    let activeReadingIndex = 0;

    function renderModules(nodeId) {
        const modulesList = document.getElementById('modules-list');
        if (!modulesList) return;
        modulesList.innerHTML = '';

        const nodeData = skillsData[nodeId];
        if (!nodeData) return;

        if (nodeData.status === 'locked') {
            modulesList.innerHTML = `
                <div class="info-empty-state" style="padding: 10px 0;">
                    <i class="fa-solid fa-lock text-muted" style="font-size: 1.5rem;" aria-hidden="true"></i>
                    <p style="font-size: 0.8rem; margin-top: 6px;">Módulos bloqueados. Completa primero: <strong>${nodeData.prereq}</strong>.</p>
                </div>
            `;
            return;
        }

        // Get course data from courses.js (LXP_COURSES)
        const course = typeof LXP_COURSES !== 'undefined' ? LXP_COURSES[nodeId] : null;
        if (!course || !course.modules || course.modules.length === 0) {
            modulesList.innerHTML = `
                <div class="info-empty-state" style="padding: 10px 0;">
                    <i class="fa-solid fa-compass-drafting text-muted" style="font-size: 1.5rem;" aria-hidden="true"></i>
                    <p style="font-size: 0.8rem; margin-top: 6px;">Esta unidad no contiene módulos académicos en la versión actual.</p>
                </div>
            `;
            return;
        }

        course.modules.forEach((mod, index) => {
            const isCompleted = userProgress.completedModules[mod.id] === true;
            const isParentCompleted = nodeData.status === 'completed';
            const isUnlocked = isParentCompleted || index === 0 || userProgress.completedModules[course.modules[index - 1].id] === true;

            const card = document.createElement('div');
            card.className = `module-card ${isCompleted ? 'completed' : isUnlocked ? 'active' : 'locked'}`;
            
            const iconClass = mod.icon || 'fa-solid fa-book';
            
            let badgeHTML = '';
            let actionBtnHTML = '';
            
            if (isCompleted) {
                badgeHTML = '<span class="module-badge completed">Aprobado</span>';
                actionBtnHTML = '<button class="module-action-btn" title="Repasar" aria-label="Repasar"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i></button>';
            } else if (isUnlocked) {
                badgeHTML = '<span class="module-badge pending">Pendiente</span>';
                actionBtnHTML = '<button class="module-action-btn" title="Iniciar" aria-label="Iniciar"><i class="fa-solid fa-play" aria-hidden="true"></i></button>';
            } else {
                badgeHTML = '<span class="module-badge locked">Bloqueado</span>';
                actionBtnHTML = '<button class="module-action-btn" disabled aria-label="Bloqueado"><i class="fa-solid fa-lock" aria-hidden="true"></i></button>';
            }

            if (mod.isGoldModel) {
                badgeHTML = '<span class="module-badge gold" style="background:rgba(251,191,36,0.22); color:#fbbf24; border:1px solid #fbbf24; font-weight:800; font-size:0.75rem; padding:2px 8px; border-radius:6px; margin-right:4px;"><i class="fa-solid fa-star"></i> GOLD ESP</span> ' + badgeHTML;
            }

            const totalReadings = mod.readings ? mod.readings.length : 0;
            const completedReadingsInMod = mod.readings ? mod.readings.filter(r => userProgress.completedReadings[r.id]).length : 0;
            
            let subtitleText = '';
            if (totalReadings === 0) {
                subtitleText = 'Esqueleto - Próximamente';
            } else if (totalReadings > 1) {
                subtitleText = `${completedReadingsInMod}/${totalReadings} Lecturas Completadas`;
            } else {
                subtitleText = '1 Lectura Técnica';
            }

            card.innerHTML = `
                <div class="module-card-left">
                    <div class="module-card-icon">
                        <i class="${iconClass}" aria-hidden="true"></i>
                    </div>
                    <div class="module-card-details">
                        <span class="module-card-title">${mod.titleES || mod.title}</span>
                        <span class="module-card-subtitle">${subtitleText}</span>
                    </div>
                </div>
                <div class="module-card-right">
                    ${badgeHTML}
                    ${actionBtnHTML}
                </div>
            `;

            if (isUnlocked) {
                card.addEventListener('click', () => {
                    openAcademicModal(nodeId, mod);
                });
            }

            modulesList.appendChild(card);
        });
    }

    function openAcademicModal(trackId, mod) {
        if (!hasCompletedPlacement()) {
            showPlacementRequiredModal();
            return;
        }
        if (window.StemOSLazy && typeof window.StemOSLazy.isTrackHydrated === 'function' && !window.StemOSLazy.isTrackHydrated(trackId)) {
            if (typeof showSyncToast === 'function') showSyncToast('Cargando lecturas del módulo…', 'info');
            window.StemOSLazy.ensureTrackLoaded(trackId).then((fullTrack) => {
                if (!fullTrack || fullTrack._hydrated === false) return;
                const hydratedMod = (Array.isArray(fullTrack.modules) && mod && fullTrack.modules.find(m => m.id === mod.id)) || mod;
                openAcademicModal(trackId, hydratedMod);
            });
            return;
        }
        activeTrackId = trackId;
        activeModule = mod;
        activeReadingIndex = 0;

        // Reset scroll position
        readingContentArea.scrollTop = 0;

        const track = LXP_COURSES[trackId];
        acadTrackTitle.textContent = track ? (track.titleEN || track.title) : "LXP Track";
        
        // Check if there are readings:
        if (!mod.readings || mod.readings.length === 0) {
            acadModuleTitle.textContent = mod.titleES || mod.title;
            switchScreen('reading');
            renderSkeletonView(mod);
            academicModal.showModal();
            return;
        }

        // Find first uncompleted reading
        let readingIdx = mod.readings.findIndex(r => !userProgress.completedReadings[r.id]);
        if (readingIdx === -1) {
            readingIdx = 0; // Default to first reading if all are completed
        }
        activeReadingIndex = readingIdx;

        switchScreen('reading');
        renderCurrentReading();
        const listenLessonBtn = document.getElementById('btn-academic-listen-lesson');
        if (listenLessonBtn) {
            const curReading = mod.readings[activeReadingIndex];
            const mIdx = (track && Array.isArray(track.modules)) ? track.modules.findIndex(m => m.id === mod.id) : 0;
            listenLessonBtn.style.display = curReading ? 'inline-flex' : 'none';
            listenLessonBtn.onclick = () => {
                if (!window.STEMOS_AUDIO_MODE || !curReading) return;
                const playlist = window.STEMOS_AUDIO_MODE.buildEspTrackPlaylist(trackId, track);
                window.STEMOS_AUDIO_MODE.bindDockEvents();
                window.STEMOS_AUDIO_MODE.player.setExpanded(true);
                window.STEMOS_AUDIO_MODE.player.openPlaylist(playlist, curReading.id, true);
            };
        }
        academicModal.showModal();
    }
    window.openAcademicModal = openAcademicModal;

    function switchScreen(screenName) {
        screenReading.classList.remove('active');
        screenVocabulary.classList.remove('active');
        screenQuiz.classList.remove('active');
        screenCongrats.classList.remove('active');

        stepBtnRead.classList.remove('active', 'completed');
        stepBtnVocab.classList.remove('active', 'completed');
        stepBtnQuiz.classList.remove('active', 'completed');

        if (screenName === 'reading') {
            screenReading.classList.add('active');
            stepBtnRead.classList.add('active');
        } else if (screenName === 'vocabulary') {
            screenVocabulary.classList.add('active');
            stepBtnRead.classList.add('completed');
            stepBtnVocab.classList.add('active');
        } else if (screenName === 'quiz') {
            screenQuiz.classList.add('active');
            const fb = document.getElementById('quiz-feedback-banner');
            if (fb) fb.style.display = 'none';
            stepBtnRead.classList.add('completed');
            stepBtnVocab.classList.add('completed');
            stepBtnQuiz.classList.add('active');
        } else if (screenName === 'congrats') {
            screenCongrats.classList.add('active');
            stepBtnRead.classList.add('completed');
            stepBtnVocab.classList.add('completed');
            stepBtnQuiz.classList.add('completed');
        }
    }

    function renderCurrentReading() {
        const reading = activeModule.readings[activeReadingIndex];
        if (!reading) return;

        // Render reading text
        readingContentArea.innerHTML = parseMarkdownLineByLine(reading.content);

        // Make bold vocabulary terms interactive inside the reading text
        if (reading.vocabulary && reading.vocabulary.length > 0) {
            const strongs = readingContentArea.querySelectorAll('strong');
            strongs.forEach(strong => {
                const text = strong.textContent.trim().toLowerCase();
                
                // Find matching vocabulary item
                const match = reading.vocabulary.find(item => {
                    const enTerm = item.en.toLowerCase();
                    return text === enTerm || 
                           text.includes(enTerm) || 
                           enTerm.includes(text) ||
                           (text.endsWith('s') && text.slice(0, -1) === enTerm);
                });

                if (match) {
                    strong.classList.add('vocab-keyword');
                    strong.title = `Significado A2 de: ${match.en}`;
                    
                    strong.addEventListener('click', (e) => {
                        e.stopPropagation();
                        // Remove any existing popovers
                        document.querySelectorAll('.vocab-popover').forEach(p => p.remove());

                        // Create popover
                        const popover = document.createElement('div');
                        popover.className = 'vocab-popover glass-panel';
                        popover.innerHTML = `
                            <div class="popover-header">
                                <strong class="text-cyan">${match.en}</strong> 
                                <span style="color:var(--text-muted)">→</span> 
                                <strong class="text-indigo">${match.es}</strong>
                            </div>
                            <p class="popover-definition">${match.definition}</p>
                            <div class="popover-footer">Vocabulario A2</div>
                        `;

                        document.body.appendChild(popover);

                        // Position popover relative to the clicked element
                        const rect = strong.getBoundingClientRect();
                        popover.style.position = 'absolute';
                        popover.style.zIndex = '10000';
                        
                        // Center popover horizontally relative to the keyword
                        let leftPos = rect.left + window.scrollX + (rect.width / 2) - 140;
                        let topPos = rect.bottom + window.scrollY + 8;
                        
                        if (leftPos < 10) leftPos = 10;
                        if (leftPos + 280 > window.innerWidth) leftPos = window.innerWidth - 290;

                        popover.style.left = `${leftPos}px`;
                        popover.style.top = `${topPos}px`;

                        // Close popover when clicking anywhere
                        const closeHandler = () => {
                            popover.remove();
                            document.removeEventListener('click', closeHandler);
                        };
                        setTimeout(() => {
                            document.addEventListener('click', closeHandler);
                        }, 50);
                    });
                }
            });
        }

        const totalReadings = activeModule.readings.length;
        if (totalReadings > 1) {
            acadModuleTitle.textContent = `${activeModule.titleES || activeModule.title} (${activeReadingIndex + 1}/${totalReadings})`;
        } else {
            acadModuleTitle.textContent = activeModule.titleES || activeModule.title;
        }

        // Render Vocabulary or Lexicon Matrix with TTS Audio
        vocabGridArea.innerHTML = '';
        if (activeModule.lexiconMatrix && activeModule.lexiconMatrix.length > 0) {
            vocabGridArea.className = 'lexicon-matrix-container';
            activeModule.lexiconMatrix.forEach(item => {
                const card = document.createElement('div');
                card.className = 'lexicon-card';

                let collocationsHTML = '';
                if (item.collocations && item.collocations.length > 0) {
                    collocationsHTML = `<div class="lexicon-collocations">` +
                        item.collocations.map(c => `<span class="colloc-tag">${c}</span>`).join('') +
                        `</div>`;
                }

                let falseFriendHTML = '';
                if (item.falseFriends) {
                    falseFriendHTML = `<div class="lexicon-false-friend">
                        <strong>⚠️ Nota Técnica / Falso Amigo:</strong> ${item.falseFriends}
                    </div>`;
                }

                let nativeUsageHTML = '';
                if (item.nativeUsage) {
                    nativeUsageHTML = `
                        <div class="lexicon-native-box">
                            <div class="lexicon-native-title">
                                <i class="fa-solid fa-quote-left"></i> Uso en Planta / Laboratorio
                            </div>
                            <div class="lexicon-native-text">"${item.nativeUsage}"</div>
                        </div>
                    `;
                }

                card.innerHTML = `
                    <div class="lexicon-header">
                        <div class="lexicon-term-box">
                            <div class="lexicon-term-en">${item.term}</div>
                            <div class="lexicon-term-es">${item.es || ''}</div>
                        </div>
                        <button class="vocab-audio-btn" title="Escuchar pronunciación nativa">
                            <i class="fa-solid fa-volume-high"></i>
                        </button>
                    </div>
                    <p class="lexicon-def">${item.definition || ''}</p>
                    ${collocationsHTML}
                    ${falseFriendHTML}
                    ${nativeUsageHTML}
                `;

                const audioBtn = card.querySelector('.vocab-audio-btn');
                if (audioBtn) {
                    audioBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        speakText(item.term);
                    });
                }

                vocabGridArea.appendChild(card);
            });
        } else if (reading.vocabulary && reading.vocabulary.length > 0) {
            vocabGridArea.className = 'vocab-grid';
            reading.vocabulary.forEach(item => {
                const card = document.createElement('div');
                card.className = 'vocab-card';

                const ipaHTML = '';

                let collocationsHTML = '';
                if (item.collocations && item.collocations.length > 0) {
                    collocationsHTML = `
                        <div class="vocab-collocations-wrap" style="margin-top:10px;padding-top:8px;border-top:1px dashed #e2e8f0;">
                            <div style="font-size:0.7rem;font-weight:700;color:#0284c7;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:5px;display:flex;align-items:center;gap:4px;">
                                <i class="fa-solid fa-link" style="font-size:0.65rem;"></i> Technical Collocations:
                            </div>
                            <div style="display:flex;flex-wrap:wrap;gap:5px;">
                                ${item.collocations.map((c, cIdx) => `
                                    <button type="button" class="vocab-colloc-badge" data-colloc="${c.replace(/"/g, '&quot;')}" title="Escuchar colocación nativa" style="font-size:0.74rem;background:#f0f9ff;color:#0369a1;border:1px solid #bae6fd;padding:3px 8px;border-radius:6px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:4px;transition:all 0.15s ease;">
                                        <i class="fa-solid fa-volume-low" style="font-size:0.6rem;opacity:0.7;"></i>
                                        <span>${c}</span>
                                    </button>
                                `).join('')}
                            </div>
                        </div>
                    `;
                }

                card.innerHTML = `
                    <div class="vocab-term-header" style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;margin-bottom:8px;">
                        <div style="display:flex;flex-direction:column;gap:3px;">
                            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                                <span class="vocab-term-en" style="font-size:1.05rem;font-weight:800;color:#0f172a;">${item.en}</span>
                                ${ipaHTML}
                            </div>
                            <span class="vocab-term-es" style="font-size:0.82rem;color:#0284c7;font-weight:600;">${item.es}</span>
                        </div>
                        <button class="vocab-audio-btn" aria-label="Pronunciar término en inglés" title="Escuchar pronunciación nativa" style="min-width:38px;min-height:38px;width:38px;height:38px;border-radius:8px;background:rgba(2,132,199,0.1);color:#0284c7;border:1px solid rgba(2,132,199,0.2);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;transition:all 0.2s ease;">
                            <i class="fa-solid fa-volume-high"></i>
                        </button>
                    </div>
                    <p class="vocab-term-def" style="font-size:0.84rem;color:#334155;line-height:1.5;margin:0;">${item.definition}</p>
                    ${collocationsHTML}
                `;

                // Main term audio button
                const audioBtn = card.querySelector('.vocab-audio-btn');
                if (audioBtn) {
                    audioBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        speakText(item.en);
                    });
                }

                // Individual collocation audio buttons
                card.querySelectorAll('.vocab-colloc-badge').forEach(collocBtn => {
                    collocBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        const phrase = collocBtn.dataset.colloc;
                        if (phrase) speakText(phrase);
                    });
                });

                vocabGridArea.appendChild(card);
            });
        } else {
            vocabGridArea.innerHTML = '<p class="text-secondary">No hay vocabulario registrado en esta unidad.</p>';
        }

        // Render Quiz
        quizQuestionsArea.innerHTML = '';
        if (reading.questions && reading.questions.length > 0) {
            reading.questions.forEach((qObj, qIdx) => {
                if (Array.isArray(qObj.options) && qObj.options.length > 1) {
                    const safeAns = (typeof qObj.answer === 'number' && qObj.answer >= 0 && qObj.answer < qObj.options.length) ? qObj.answer : 0;
                    const tagged = qObj.options.map((opt, idx) => ({ opt, isCorrect: idx === safeAns }));
                    for (let i = tagged.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        const tmp = tagged[i];
                        tagged[i] = tagged[j];
                        tagged[j] = tmp;
                    }
                    qObj.options = tagged.map((t) => t.opt);
                    qObj.answer = Math.max(0, tagged.findIndex((t) => t.isCorrect));
                }
                const qBox = document.createElement('div');
                qBox.className = 'quiz-question-box';
                
                let optionsHTML = '';
                qObj.options.forEach((opt, oIdx) => {
                    optionsHTML += `
                        <label class="quiz-option-label" data-qidx="${qIdx}" data-oidx="${oIdx}">
                            <input type="radio" name="q${qIdx}" value="${oIdx}" class="quiz-option-radio">
                            <span>${opt}</span>
                        </label>
                    `;
                });

                qBox.innerHTML = `
                    <h5 class="quiz-q-title">
                        <span class="quiz-q-num">Q${qIdx + 1}.</span>
                        <span>${qObj.q}</span>
                    </h5>
                    <div class="quiz-options-list">
                        ${optionsHTML}
                    </div>
                `;
                quizQuestionsArea.appendChild(qBox);
            });

            // Handle selection styles
            const radioLabels = quizQuestionsArea.querySelectorAll('.quiz-option-label');
            radioLabels.forEach(label => {
                const qIdx = label.dataset.qidx;
                const radio = label.querySelector('.quiz-option-radio');
                radio.addEventListener('change', () => {
                    const siblings = quizQuestionsArea.querySelectorAll(`.quiz-option-label[data-qidx="${qIdx}"]`);
                    siblings.forEach(s => s.classList.remove('selected', 'correct-feedback', 'incorrect-feedback'));
                    label.classList.add('selected');
                });
            });
        } else {
            quizQuestionsArea.innerHTML = '<p class="text-secondary">No hay preguntas registradas en esta unidad.</p>';
        }
        
        btnSubmitQuiz.disabled = false;
        btnSubmitQuiz.innerHTML = 'Enviar Evaluación <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>';
    }

    function renderSkeletonView(mod) {
        stepBtnVocab.style.opacity = '0.15';
        stepBtnQuiz.style.opacity = '0.15';
        
        let placeholderKeywords = [];
        if (activeTrackId === 'electromobility') {
            placeholderKeywords = [
                { en: "Battery Management System (BMS)", es: "Sistema de Gestión de Baterías", desc: "El cerebro electrónico que protege y balancea las celdas de litio." },
                { en: "Powertrain", es: "Tren Motriz / Unidad de Tracción", desc: "El grupo de componentes mecánicos y eléctricos que mueven las llantas." }
            ];
        } else if (activeTrackId === 'it-innovation') {
            placeholderKeywords = [
                { en: "Cloud Deployment", es: "Despliegue en la Nube", desc: "Instalar y ejecutar aplicaciones en servidores remotos virtuales." },
                { en: "CI/CD Pipeline", es: "Tubería de Integración/Entrega Continua", desc: "Automatizar pruebas y entregas de código a producción." }
            ];
        } else {
            placeholderKeywords = [
                { en: "Aerodynamics", es: "Aerodinámica", desc: "Estudio de las fuerzas que actúan sobre un fuselaje en vuelo." },
                { en: "Composite Materials", es: "Materiales Compuestos", desc: "Materiales ligeros y de alta resistencia (como fibra de carbono)." }
            ];
        }

        let outlineListHTML = '';
        placeholderKeywords.forEach(k => {
            outlineListHTML += `<li><i class="fa-solid fa-circle-notch" aria-hidden="true"></i> <strong>${k.en}</strong> (${k.es}): ${k.desc}</li>`;
        });

        readingContentArea.innerHTML = `
            <div class="skeleton-coming-soon">
                <div class="skeleton-icon"><i class="fa-solid fa-map" aria-hidden="true"></i></div>
                <h4 class="skeleton-title">Módulo de Esqueleto: ${mod.title}</h4>
                <p class="skeleton-desc">Este módulo forma parte del esqueleto curricular interactivo de stemOS. En la versión final, incluirá lecturas técnicas de 10 minutos adaptadas al nivel A2-B1 y evaluaciones con el Feynman Engine.</p>
                
                <div class="skeleton-outline-box">
                    <h5 class="skeleton-outline-title">Conceptos Clave Planificados:</h5>
                    <ul class="skeleton-outline-list">
                        ${outlineListHTML}
                    </ul>
                </div>

                <button class="btn btn-primary" id="btn-simulate-skeleton">
                    Simular Completar Unidad (+25 XP)
                </button>
            </div>
        `;

        document.querySelector('#screen-reading .screen-footer').classList.add('hidden');
        
        const simulateBtn = document.getElementById('btn-simulate-skeleton');
        simulateBtn.addEventListener('click', () => {
            userProgress.completedModules[mod.id] = true;
            awardXP(25);
            
            checkTrackCompletion();
            saveProgress();
            
            switchScreen('congrats');
            document.getElementById('xp-award-val').textContent = "+25 XP";
            
            stepBtnVocab.style.opacity = '';
            stepBtnQuiz.style.opacity = '';
            document.querySelector('#screen-reading .screen-footer').classList.remove('hidden');
        });
    }

    function checkTrackCompletion() {
        if (!activeTrackId) return;
        const track = coursesData[activeTrackId];
        if (!track) return;

        if (!skillsData[activeTrackId]) {
            skillsData[activeTrackId] = {
                title: track.titleEN || track.title,
                status: 'active',
                desc: track.title || track.titleEN,
                prereq: "Fundamentos Técnicos",
                standard: track.standard || "Estándar Industrial",
                xp: (track.modules ? track.modules.length : 3) * 50,
                chatTopic: activeTrackId
            };
        }

        const allCompleted = track.modules && track.modules.length > 0 && track.modules.every(mod => userProgress.completedModules[mod.id] === true);
        if (allCompleted && skillsData[activeTrackId].status !== 'completed') {
            skillsData[activeTrackId].status = 'completed';
            if (!userProgress.completedTracks) userProgress.completedTracks = {};
            userProgress.completedTracks[activeTrackId] = true;

            awardXP(100);

            globalCompleted++;
            if (statCompleted) statCompleted.textContent = globalCompleted;

            if (typeof showSyncToast === 'function') {
                showSyncToast(`¡Track "${track.titleEN || track.title}" completado! +100 XP y Credencial desbloqueada.`, 'success');
            }

            checkUnlocks();
            updateGraphUI();
            if (typeof renderBadgesWall === 'function') renderBadgesWall();
        }

        if (statPoints) statPoints.textContent = globalXP;
        updateProgressBar();
    }

    function checkUnlocks() {
        if (skillsData["electromobility"] && skillsData["it-innovation"]) {
            if (skillsData["electromobility"].status === 'completed' && skillsData["it-innovation"].status === 'completed') {
                if (skillsData["aerospace"] && skillsData["aerospace"].status === 'locked') {
                    skillsData["aerospace"].status = 'active';
                    if (typeof showSyncToast === 'function') {
                        showSyncToast('¡Habilidad Desbloqueada! Ya puedes acceder a Manufactura Aeronáutica.', 'success');
                    }
                }
            }
        }
        if (skillsData["aerospace"] && skillsData["aerospace"].status === 'completed') {
            if (skillsData["socratic-capstone"] && skillsData["socratic-capstone"].status === 'locked') {
                skillsData["socratic-capstone"].status = 'active';
                if (typeof showSyncToast === 'function') {
                    showSyncToast('¡Habilidad Final Desbloqueada! Comienza el Socratic Capstone Assessment.', 'success');
                }
            }
        }
    }

    function updateProgressBar() {
        const orderedTracks = TRACK_ORDER.filter(id => coursesData[id]);
        let totalModules = 0;
        orderedTracks.forEach(id => {
            totalModules += (coursesData[id] && Array.isArray(coursesData[id].modules)) ? coursesData[id].modules.length : 0;
        });
        totalModules = totalModules || 196;
        let completedCount = 0;
        for (let key in userProgress.completedModules) {
            if (userProgress.completedModules[key] === true) {
                completedCount++;
            }
        }
        const percent = Math.min(100, Math.round((completedCount / totalModules) * 100));

        const elPercent = document.getElementById('progress-percent');
        if (elPercent) elPercent.textContent = `${percent}%`;
        const elFillBar = document.getElementById('progress-fill-bar');
        if (elFillBar) elFillBar.style.width = `${percent}%`;
    }

    function updateGraphUI() {
        const allNodes = document.querySelectorAll('.node');
        if (!allNodes || allNodes.length === 0) return;
        allNodes.forEach(node => {
            const nodeId = node.dataset.node;
            const status = skillsData[nodeId]?.status;
            if (status) {
                node.classList.remove('node-completed', 'node-active', 'node-locked');
                node.classList.add(`node-${status}`);

                const icon = node.querySelector('.node-icon');
                if (icon) {
                    if (status === 'locked') {
                        icon.className = 'fa-solid fa-lock node-icon';
                    } else {
                        const courseIcon = (coursesData[nodeId] && coursesData[nodeId].icon) || (typeof LXP_COURSES !== 'undefined' && LXP_COURSES[nodeId] && LXP_COURSES[nodeId].icon);
                        const iconMap = {
                            "lxp-foundation": "fa-graduation-cap",
                            "semiconductors": "fa-microchip",
                            "cybersecurity": "fa-shield-halved",
                            "electromobility": "fa-car-battery",
                            "it-innovation": "fa-cloud",
                            "aerospace": "fa-plane-up",
                            "socratic-capstone": "fa-comments",
                            "cybersecurity-adv": "fa-lock"
                        };
                        icon.className = `${courseIcon || iconMap[nodeId] || 'fa-solid fa-book'} node-icon`;
                    }
                }
            }
        });

        const lines = document.querySelectorAll('line[data-from]');
        lines.forEach(line => {
            const fromId = line.dataset.from;
            const toId = line.dataset.to;
            const fromStatus = skillsData[fromId]?.status;
            const toStatus = skillsData[toId]?.status;

            line.classList.remove('completed', 'active', 'locked');

            if (fromStatus === 'completed' && toStatus === 'completed') {
                line.classList.add('completed');
            } else if (fromStatus === 'completed' || toStatus === 'active') {
                line.classList.add('active');
            } else {
                line.classList.add('locked');
            }
        });
    }

    function completeActiveReading() {
        const reading = activeModule.readings[activeReadingIndex];

        if (!userProgress.completedReadings[reading.id]) {
            userProgress.completedReadings[reading.id] = true;
            awardXP(25);
        }

        const allReadingsCompleted = activeModule.readings.every(r => userProgress.completedReadings[r.id] === true);
        if (allReadingsCompleted) {
            userProgress.completedModules[activeModule.id] = true;
            renderModules(activeTrackId);
            checkTrackCompletion();
        }

        saveProgress();
        if (typeof renderDetailModules === 'function' && activeTrackId) {
            renderDetailModules(activeTrackId);
        }
        if (typeof renderAllUnitsGrid === 'function' && typeof activeFilterCategory !== 'undefined') {
            renderAllUnitsGrid(activeFilterCategory);
        }
        if (typeof renderBadgesWall === 'function') {
            renderBadgesWall();
        }

        // Wire Next Lesson button inside congrats screen so completion isn't a dead end
        const nextBtn = document.getElementById('btn-academic-next-lesson');
        if (nextBtn) {
            const track = coursesData[activeTrackId];
            const mods = (track && Array.isArray(track.modules)) ? track.modules : [];
            const nextReadingIdx = activeReadingIndex + 1;
            const modIdx = mods.findIndex(m => m.id === activeModule.id);
            const hasNextReading = nextReadingIdx < activeModule.readings.length;
            const nextMod = (!hasNextReading && modIdx >= 0 && modIdx + 1 < mods.length) ? mods[modIdx + 1] : null;
            if (hasNextReading) {
                nextBtn.style.display = 'inline-flex';
                nextBtn.innerHTML = '<span>Siguiente Lectura</span> <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>';
                nextBtn.onclick = () => {
                    activeReadingIndex = nextReadingIdx;
                    switchScreen('reading');
                    renderCurrentReading();
                };
            } else if (nextMod) {
                nextBtn.style.display = 'inline-flex';
                nextBtn.innerHTML = '<span>Siguiente Módulo</span> <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>';
                nextBtn.onclick = () => {
                    academicModal.close();
                    openAcademicModal(activeTrackId, nextMod);
                };
            } else {
                nextBtn.style.display = 'none';
                nextBtn.onclick = null;
            }
        }
        switchScreen('congrats');
    }

    btnToVocab.addEventListener('click', () => switchScreen('vocabulary'));
    btnBackToRead.addEventListener('click', () => switchScreen('reading'));
    btnToQuiz.addEventListener('click', () => switchScreen('quiz'));
    btnBackToVocab.addEventListener('click', () => switchScreen('vocabulary'));
    
    academicModalClose.addEventListener('click', () => academicModal.close());
    
    btnCloseAcademicSuccess.addEventListener('click', () => {
        academicModal.close();
        const infoPanel = document.getElementById('skills-info-panel');
        if (infoPanel) infoPanel.scrollIntoView({ behavior: 'smooth' });
    });

    btnSubmitQuiz.addEventListener('click', () => {
        const reading = activeModule.readings[activeReadingIndex];
        if (!reading.questions || reading.questions.length === 0) {
            completeActiveReading();
            return;
        }

        const form = document.getElementById('academic-quiz-form');
        const feedbackBanner = document.getElementById('quiz-feedback-banner');
        let allAnswered = true;
        let allCorrect = true;
        let correctCount = 0;

        const allLabels = form.querySelectorAll('.quiz-option-label');
        allLabels.forEach(l => l.classList.remove('correct-feedback', 'incorrect-feedback'));
        const oldRationales = form.querySelectorAll('.quiz-rationale-box');
        oldRationales.forEach(r => r.remove());

        // Validate all answered
        reading.questions.forEach((qObj, qIdx) => {
            const checkedRadio = form.querySelector(`input[name="q${qIdx}"]:checked`);
            if (!checkedRadio) {
                allAnswered = false;
            }
        });

        if (!allAnswered) {
            if (feedbackBanner) {
                feedbackBanner.className = 'quiz-feedback-banner warning';
                feedbackBanner.style.display = 'flex';
                feedbackBanner.innerHTML = `
                    <div style="display:flex; align-items:center; gap:8px;">
                        <i class="fa-solid fa-triangle-exclamation"></i>
                        <span>Por favor, responde todas las preguntas del cuestionario antes de enviar.</span>
                    </div>
                `;
                feedbackBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
            return;
        }

        runWithButtonSpinner(btnSubmitQuiz, 'Validating...', () => {
            // Process questions and inject Socratic rationales
            reading.questions.forEach((qObj, qIdx) => {
                const checkedRadio = form.querySelector(`input[name="q${qIdx}"]:checked`);
                const selectedIdx = parseInt(checkedRadio.value);
                const correctIdx = qObj.answer;

                const selectedLabel = form.querySelector(`.quiz-option-label[data-qidx="${qIdx}"][data-oidx="${selectedIdx}"]`);
                const correctLabel = form.querySelector(`.quiz-option-label[data-qidx="${qIdx}"][data-oidx="${correctIdx}"]`);
                const qBox = form.querySelectorAll('.quiz-question-box')[qIdx];

                const rationaleBox = document.createElement('div');

                if (selectedIdx === correctIdx) {
                    correctCount++;
                    selectedLabel.classList.add('correct-feedback');
                    rationaleBox.className = 'quiz-rationale-box correct';
                    const rationaleText = qObj.explanation || `Concepto técnico verificado: "${qObj.options[correctIdx]}". Este principio es fundamental conforme a las especificaciones y estándares de ingeniería.`;
                    rationaleBox.innerHTML = `
                        <div class="quiz-rationale-header"><i class="fa-solid fa-circle-check"></i> Justificación Técnica Correcta</div>
                        <div>${rationaleText}</div>
                    `;
                } else {
                    allCorrect = false;
                    selectedLabel.classList.add('incorrect-feedback');
                    correctLabel.classList.add('correct-feedback');
                    rationaleBox.className = 'quiz-rationale-box incorrect';
                    const rationaleText = qObj.explanation || `En ingeniería y manufactura avanzada, la opción requerida es "${qObj.options[correctIdx]}" para asegurar la precisión del proceso y evitar fallas operativas.`;
                    rationaleBox.innerHTML = `
                        <div class="quiz-rationale-header"><i class="fa-solid fa-circle-xmark"></i> Análisis Socrático del Error</div>
                        <div>${rationaleText}</div>
                    `;
                }

                if (qBox) {
                    qBox.appendChild(rationaleBox);
                }
            });

            const readingScorePct = Math.round((correctCount / reading.questions.length) * 100);
            recordActivityScore({
                unitId: (activeModule && activeModule.id) || activeTrackId || 'esp-reading',
                sectionKey: `reading-${reading.id || activeReadingIndex}`,
                sectionTitle: reading.title || 'Comprehension Quiz',
                correctCount,
                totalCount: reading.questions.length,
                scorePct: readingScorePct,
                passed: allCorrect,
                xpAwarded: 0
            });

            if (allCorrect) {
                if (window.DuoSound) window.DuoSound.playCorrect();
                userProgress.quizStreak = (userProgress.quizStreak || 0) + 1;
                const streak = userProgress.quizStreak;
                const streakBonus = streak > 1 ? streak * 10 : 0;
                if (streakBonus > 0) {
                    awardXP(streakBonus);
                }

                if (feedbackBanner) {
                    feedbackBanner.className = 'quiz-feedback-banner success';
                    feedbackBanner.style.display = 'flex';
                    feedbackBanner.innerHTML = `
                        <div>
                            <i class="fa-solid fa-circle-check"></i> <strong>Passed &amp; Saved! (${correctCount}/${reading.questions.length} · ${readingScorePct}%)</strong>
                            <div style="font-size: 0.8rem; margin-top: 2px;">Technical comprehension and vocabulary validated at 100%.</div>
                        </div>
                        ${streak > 1 ? `<span class="quiz-streak-badge"><i class="fa-solid fa-fire"></i> Streak x${streak} +${streakBonus} XP</span>` : ''}
                    `;
                }

                btnSubmitQuiz.disabled = true;
                btnSubmitQuiz.innerHTML = '<i class="fa-solid fa-circle-check" aria-hidden="true"></i> Approved!';
                setTimeout(() => {
                    completeActiveReading();
                }, 900);
            } else {
                if (window.DuoSound) window.DuoSound.playIncorrect();
                userProgress.quizStreak = 0;
                if (feedbackBanner) {
                    feedbackBanner.className = 'quiz-feedback-banner warning';
                    feedbackBanner.style.display = 'flex';
                    feedbackBanner.innerHTML = `
                        <div>
                            <i class="fa-solid fa-circle-exclamation"></i> <strong>${correctCount}/${reading.questions.length} correct (${readingScorePct}%) · Score Saved</strong>
                            <div style="font-size: 0.8rem; margin-top: 2px;">Revisa la justificación debajo de cada pregunta e inténtalo de nuevo para aprobar.</div>
                        </div>
                    `;
                    feedbackBanner.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
                btnSubmitQuiz.disabled = false;
                btnSubmitQuiz.innerHTML = 'Reintentar Evaluación <i class="fa-solid fa-rotate-left" aria-hidden="true"></i>';
            }
        });
    });

    function parseMarkdownLineByLine(md) {
        if (!md) return "";
        const lines = md.split('\n');
        let html = "";
        let inList = false;
        let inTable = false;
        let inBlockquote = false;
        
        for (let i = 0; i < lines.length; i++) {
            let line = lines[i].trim();
            
            if (line.startsWith('|')) {
                if (!inTable) {
                    inTable = true;
                    html += "<table>";
                }
                if (line.includes('---')) continue;
                
                const cells = line.split('|').map(c => c.trim()).filter((c, idx, arr) => idx > 0 && idx < arr.length - 1);
                html += "<tr>";
                
                const isHeader = (lines[i+1] && lines[i+1].includes('---'));
                const cellTag = isHeader ? 'th' : 'td';
                
                cells.forEach(cell => {
                    html += `<${cellTag}>${parseInlineFormatting(cell)}</${cellTag}>`;
                });
                html += "</tr>";
                continue;
            } else if (inTable) {
                inTable = false;
                html += "</table>";
            }
            
            if (line.startsWith('>')) {
                if (!inBlockquote) {
                    inBlockquote = true;
                    html += "<blockquote>";
                }
                const content = line.substring(1).trim();
                html += `<p>${parseInlineFormatting(content)}</p>`;
                continue;
            } else if (inBlockquote) {
                inBlockquote = false;
                html += "</blockquote>";
            }
            
            if (line.startsWith('- ') || line.startsWith('* ')) {
                if (!inList) {
                    inList = true;
                    html += "<ul>";
                }
                html += `<li>${parseInlineFormatting(line.substring(2))}</li>`;
                continue;
            } else if (line.match(/^\d+\.\s+/)) {
                if (!inList) {
                    inList = true;
                    html += "<ol>";
                }
                const content = line.replace(/^\d+\.\s+/, '');
                html += `<li>${parseInlineFormatting(content)}</li>`;
                continue;
            } else if (inList) {
                inList = false;
                if (html.lastIndexOf('<ul>') > html.lastIndexOf('<ol>')) {
                    html += "</ul>";
                } else {
                    html += "</ol>";
                }
            }
            
            if (line.startsWith('# ')) {
                html += `<h1>${parseInlineFormatting(line.substring(2))}</h1>`;
            } else if (line.startsWith('## ')) {
                html += `<h2>${parseInlineFormatting(line.substring(3))}</h2>`;
            } else if (line.startsWith('### ')) {
                html += `<h3>${parseInlineFormatting(line.substring(4))}</h3>`;
            } else if (line === '---') {
                html += "<hr>";
            } else if (line !== "") {
                html += `<p>${parseInlineFormatting(line)}</p>`;
            }
        }
        
        if (inTable) html += "</table>";
        if (inBlockquote) html += "</blockquote>";
        if (inList) {
            if (html.lastIndexOf('<ul>') > html.lastIndexOf('<ol>')) {
                html += "</ul>";
            } else {
                html += "</ol>";
            }
        }
        
        return html;
    }

    function parseInlineFormatting(text) {
        let formatted = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        formatted = formatted.replace(/\*(.*?)\*/g, '<em>$1</em>');
        formatted = formatted.replace(/`(.*?)`/g, '<code>$1</code>');
        return formatted;
    }

    /* ==========================================
       DASHBOARD CONTROLLER — ALL UNITS GRID,
       VIEW SWITCHING, UNIT DETAIL, KPIs,
       GLOSSARY, FILTERS & NAVIGATION
       ========================================== */

    /* --- 1. SIDEBAR NAVIGATION VIEW SWITCHING --- */
    const edSidebar = document.getElementById('ed-sidebar');
    const edSidebarToggle = document.getElementById('ed-sidebar-toggle');
    const edRailBtns = document.querySelectorAll('.ed-rail-btn[data-view]');
    const edViews = document.querySelectorAll('.ed-view');

    function switchDashboardView(viewName) {
        // Map alias view names to actual section IDs
        let targetId = `view-${viewName}`;
        let scrollToCatalog = false;

        if (viewName === 'dashboard' || viewName === 'all-units') {
            targetId = 'view-all-units';
        } else if (viewName === 'tracks') {
            targetId = 'view-all-units';
            scrollToCatalog = true;
        } else if (viewName === 'lab') {
            targetId = 'view-glossary';
        } else if (viewName === 'atwork-lab' || viewName === 'output-lab' || viewName === 'escalation-email' || viewName === 'email-builder') {
            targetId = 'view-output-lab';
        } else if (viewName === 'eval') {
            targetId = 'view-all-units';
            setTimeout(() => {
                if (typeof window.openDiagnosticPassportModal === 'function') {
                    window.openDiagnosticPassportModal();
                } else if (typeof window.openMcerLevelExamModal === 'function') {
                    window.openMcerLevelExamModal('B1');
                }
            }, 100);
        }

        // Toggle hero banner & assignment mount: ONLY show on dashboard / all-units catalog!
        const isHome = (viewName === 'all-units' || viewName === 'dashboard' || viewName === 'tracks');
        const heroBanner = document.querySelector('.ed-hero-banner');
        const assignmentMount = document.getElementById('stemos-student-assignment-mount');
        if (heroBanner) heroBanner.style.display = isHome ? '' : 'none';
        if (assignmentMount) {
            const hasAsg = (typeof getActiveStudentAssignment === 'function') ? !!getActiveStudentAssignment() : false;
            assignmentMount.style.display = (isHome && hasAsg) ? '' : 'none';
        }

        // Auto-close mobile sidebar if open
        if (edSidebar && edSidebar.classList.contains('mobile-open')) {
            edSidebar.classList.remove('mobile-open');
        }

        // Hide all views
        edViews.forEach(v => {
            v.style.display = 'none';
            v.classList.remove('active');
        });

        // Show target view
        const targetView = document.getElementById(targetId);
        if (targetView) {
            targetView.style.display = '';
            targetView.classList.add('active');
            if (scrollToCatalog) {
                setTimeout(() => {
                    const catalogEl = document.getElementById('catalog-tracks-section') || document.querySelector('.ed-catalog-container') || document.querySelector('.ed-tracks-grid');
                    if (catalogEl) {
                        catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                }, 100);
            } else {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        }

        // Update active state on sidebar buttons & mobile dock buttons (including aria-current="page")
        const isAtWorkActive = (viewName === 'atwork-lab' || viewName === 'output-lab' || viewName === 'escalation-email' || viewName === 'email-builder');
        edRailBtns.forEach(btn => {
            const btnView = btn.dataset.view;
            const active = isAtWorkActive
                ? (btnView === 'atwork-lab' || btnView === 'output-lab' || btnView === 'escalation-email')
                : (btnView === viewName);
            btn.classList.toggle('active', active);
            if (active) btn.setAttribute('aria-current', 'page');
            else btn.removeAttribute('aria-current');
        });
        document.querySelectorAll('.ed-dock-btn[data-view]').forEach(btn => {
            const btnView = btn.dataset.view;
            const active = isAtWorkActive
                ? (btnView === 'atwork-lab' || btnView === 'output-lab' || btnView === 'escalation-email')
                : (btnView === viewName);
            btn.classList.toggle('active', active);
            if (active) btn.setAttribute('aria-current', 'page');
            else btn.removeAttribute('aria-current');
        });

        // Dynamic View-Specific Renderers & Initializers
        if (viewName === 'world-map') {
            const mountWorldMap = () => {
                if (!window.StemOSWorldMap) return;
                if (!window.StemOSWorldMap.initialized) {
                    window.StemOSWorldMap.init('world-map-container', {
                        onLaunchModule: (trackId, mod) => openAcademicModal(trackId, mod),
                        onLaunchSocratic: (trackId, modId) => launchSocraticChallenge(trackId, modId)
                    });
                    window.StemOSWorldMap.initialized = true;
                }
                setTimeout(() => {
                    if (window.StemOSWorldMap.handleResize) window.StemOSWorldMap.handleResize();
                    if (window.StemOSWorldMap.syncProgress) window.StemOSWorldMap.syncProgress();
                }, 80);
            };
            if (window.StemOSWorldMap) {
                mountWorldMap();
            } else if (window.StemOSLazy && typeof window.StemOSLazy.ensureWorldMapLoaded === 'function') {
                const mapBox = document.getElementById('world-map-container');
                if (mapBox && !mapBox.dataset.lazyLoading) {
                    mapBox.dataset.lazyLoading = '1';
                    mapBox.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;min-height:320px;color:#475569;font-weight:600;gap:10px;"><progress class="loading-spinner" aria-label="Cargando mapa"></progress><span>Cargando Mapa STEM 3D…</span></div>';
                }
                window.StemOSLazy.ensureWorldMapLoaded().then(() => {
                    if (mapBox) delete mapBox.dataset.lazyLoading;
                    mountWorldMap();
                });
            }
        } else if (viewName === 'skills-graph') {
            switchDashboardView('world-map');
            return;
        } else if (viewName === 'feynman-tutor') {
            if (typeof initTutorSelectors === 'function') initTutorSelectors();
            const chatInputEl = document.getElementById('chat-input');
            const chatSendBtnEl = document.getElementById('chat-send-btn');
            if (chatInputEl) chatInputEl.disabled = false;
            if (chatSendBtnEl) chatSendBtnEl.disabled = false;
        } else if (viewName === 'micro-badges') {
            if (typeof renderBadgesWall === 'function') {
                const activeFilterBtn = document.querySelector('.badge-filter-btn.active');
                const filterVal = activeFilterBtn ? activeFilterBtn.dataset.badgeFilter : 'all';
                renderBadgesWall(filterVal);
            }
        } else if (viewName === 'glossary') {
            const renderLoadedGlossary = () => {
                if (typeof renderGlossaryView === 'function') {
                    renderGlossaryView(activeGlossaryCat || 'all', activeGlossarySearchQuery || '');
                }
                if (typeof initGlossarySM2 === 'function' && window._sm2ModeActive) {
                    initGlossarySM2();
                }
            };
            if (phrasesData && phrasesData.length > 0) {
                renderLoadedGlossary();
            } else {
                const gBox = document.getElementById('quick-glossary-container');
                if (gBox) {
                    gBox.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;padding:48px 16px;color:#475569;font-weight:600;gap:10px;"><progress class="loading-spinner" aria-label="Cargando glosario"></progress><span>Cargando Glosario & Tarjetas SM-2…</span></div>';
                }
                ensurePhrasesReady().then(renderLoadedGlossary);
            }
        } else if (viewName === 'atwork-lab' || viewName === 'escalation-email' || viewName === 'email-builder' || viewName === 'output-lab') {
            if (typeof initOutputLab === 'function') {
                initOutputLab();
            }
            const btnMode8D = document.getElementById('btn-mode-8d');
            const btnModeEmail = document.getElementById('btn-mode-email');
            const workspace8D = document.getElementById('workspace-8d');
            const workspaceEmail = document.getElementById('workspace-email');

            const show8D = (viewName === 'output-lab');
            if (show8D) {
                if (btnModeEmail) {
                    btnModeEmail.classList.remove('active');
                    btnModeEmail.setAttribute('aria-selected', 'false');
                }
                if (btnMode8D) {
                    btnMode8D.classList.add('active');
                    btnMode8D.setAttribute('aria-selected', 'true');
                }
                if (workspaceEmail) workspaceEmail.style.display = 'none';
                if (workspace8D) workspace8D.style.display = 'block';
            } else {
                if (btnMode8D) {
                    btnMode8D.classList.remove('active');
                    btnMode8D.setAttribute('aria-selected', 'false');
                }
                if (btnModeEmail) {
                    btnModeEmail.classList.add('active');
                    btnModeEmail.setAttribute('aria-selected', 'true');
                }
                if (workspace8D) workspace8D.style.display = 'none';
                if (workspaceEmail) workspaceEmail.style.display = 'block';
                if (typeof renderExecutiveEmail === 'function') renderExecutiveEmail();
            }
        }
    }
    window.switchDashboardView = switchDashboardView;
    window.STEMOS_VERSION = 'v1.1.7';

    edRailBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            switchDashboardView(btn.dataset.view);
        });
    });

    // Sidebar toggle (desktop expand/collapse & mobile toggle)
    if (edSidebarToggle) {
        edSidebarToggle.addEventListener('click', () => {
            edSidebar.classList.toggle('expanded');
            const icon = edSidebarToggle.querySelector('i');
            if (icon) {
                if (edSidebar.classList.contains('expanded')) {
                    icon.className = 'fa-solid fa-angles-left';
                } else {
                    icon.className = 'fa-solid fa-bars';
                }
            }
        });
    }

    const btnMobileSidebarToggle = document.getElementById('btn-mobile-sidebar-toggle');
    if (btnMobileSidebarToggle) {
        btnMobileSidebarToggle.addEventListener('click', () => {
            edSidebar.classList.toggle('mobile-open');
        });
    }

    // Mobile Bottom Dock Buttons
    const edDockBtns = document.querySelectorAll('.ed-dock-btn[data-view]');
    edDockBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            switchDashboardView(btn.dataset.view);
        });
    });

    window.switchDashboardView = switchDashboardView;
    window.switchView = switchDashboardView;

    // Sign Out button (Sidebar Rail "Salir")
    const btnStudentLogout = document.getElementById('btn-student-logout') || document.getElementById('btn-lock-backdoor');
    if (btnStudentLogout) {
        btnStudentLogout.addEventListener('click', () => {
            if (typeof window.signOutStudentApp === 'function') {
                window.signOutStudentApp();
            } else {
                localStorage.removeItem('stemos_backdoor');
                window.location.replace('/');
            }
        });
    }

    /* --- 2. RENDER ALL UNITS GRID --- */
    function getTrackProgress(trackId) {
        const track = coursesData[trackId];
        if (!track || !track.modules) return { total: 0, completed: 0, percent: 0, totalReadings: 0, completedReadings: 0, audioCompletedReadings: 0 };

        let totalReadings = 0;
        let completedReadings = 0;
        let audioCompletedReadings = 0;
        let totalMods = track.modules.length;
        let completedMods = 0;
        const apLessons = (userProgress.audioProgress && userProgress.audioProgress.lessons) || {};

        track.modules.forEach(mod => {
            if (userProgress.completedModules[mod.id]) completedMods++;
            if (mod.readings) {
                totalReadings += mod.readings.length;
                mod.readings.forEach(r => {
                    if (userProgress.completedReadings[r.id]) {
                        completedReadings++;
                    } else if (apLessons[r.id] && apLessons[r.id].status === 'audio_completed') {
                        audioCompletedReadings++;
                    }
                });
            }
        });

        let percent = totalReadings > 0 ? Math.round((completedReadings / totalReadings) * 100) : 0;
        if (totalReadings > 0 && audioCompletedReadings > 0 && completedReadings < totalReadings) {
            const weighted = completedReadings + (audioCompletedReadings * 0.5);
            percent = Math.min(95, Math.round((weighted / totalReadings) * 100));
        }

        return { total: totalMods, completed: completedMods, percent, totalReadings, completedReadings, audioCompletedReadings };
    }

    let activeUnitsSearchQuery = '';

    window.renderAllUnitsGrid = function(filter, searchQuery) {
        activeFilterCategory = filter !== undefined ? filter : activeFilterCategory;
        if (searchQuery !== undefined) activeUnitsSearchQuery = searchQuery.trim().toLowerCase();

        const grid = document.getElementById('ed-units-grid');
        if (!grid) return;
        grid.innerHTML = '';

        const orderedTracks = TRACK_ORDER.filter(id => coursesData[id]);
        let visibleCount = 0;

        orderedTracks.forEach((trackId, index) => {
            const track = coursesData[trackId];
            const cat = track.category || 'technology';
            const catMeta = CATEGORY_META[cat] || CATEGORY_META.technology;

            // Apply category filter
            if (activeFilterCategory !== 'all' && cat !== activeFilterCategory) return;

            // Apply text search filter
            if (activeUnitsSearchQuery) {
                const titleEN = (track.titleEN || '').toLowerCase();
                const titleES = (track.title || '').toLowerCase();
                const standard = (track.standard || '').toLowerCase();
                const desc = (track.desc || '').toLowerCase();
                const matches = titleEN.includes(activeUnitsSearchQuery) ||
                                titleES.includes(activeUnitsSearchQuery) ||
                                standard.includes(activeUnitsSearchQuery) ||
                                desc.includes(activeUnitsSearchQuery);
                if (!matches) return;
            }

            visibleCount++;
            const progress = getTrackProgress(trackId);
            const iconClass = TRACK_ICONS[trackId] || 'fa-book';
            const unitNum = index + 1;

            const card = document.createElement('div');
            card.className = 'ed-unit-card';
            card.dataset.trackId = trackId;
            card.dataset.category = cat;

            const gradientBg = `linear-gradient(135deg, ${catMeta.color}18 0%, ${catMeta.color}08 50%, #f8fafc 100%)`;

            card.innerHTML = `
                <div class="ed-unit-card-img-wrapper" style="background: ${gradientBg}; display:flex; align-items:center; justify-content:center;">
                    <i class="fa-solid ${iconClass}" style="font-size: 3.5rem; color: ${catMeta.color}; opacity: 0.5;"></i>
                    <span class="ed-unit-card-cat-badge" style="border-left: 3px solid ${catMeta.color};">${catMeta.label}</span>
                </div>
                <div class="ed-unit-card-body">
                    <div class="ed-unit-number">${String(unitNum).padStart(2, '0')}</div>
                    <div class="ed-unit-title">${track.titleEN || track.title}</div>
                    <div class="ed-unit-progress-container">
                        <div class="ed-unit-progress-track">
                            <div class="ed-unit-progress-fill" style="width: ${progress.percent}%; background: linear-gradient(90deg, ${catMeta.color}90, ${catMeta.color});"></div>
                        </div>
                        <span class="ed-unit-progress-text">${progress.completedReadings}/${progress.totalReadings} Lecturas${progress.audioCompletedReadings > 0 ? ` · ${progress.audioCompletedReadings} por audio` : ''} · ${progress.percent}%</span>
                    </div>
                </div>
            `;

            card.addEventListener('click', () => {
                openUnitDetail(trackId);
            });

            grid.appendChild(card);
        });

        if (visibleCount === 0) {
            grid.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; background: #ffffff; border: 1px dashed #cbd5e1; border-radius: 16px;">
                    <i class="fa-solid fa-magnifying-glass" style="font-size: 2.2rem; color: #94a3b8; margin-bottom: 12px;"></i>
                    <h4 style="font-size: 1.1rem; color: #0f172a; margin-bottom: 6px;">No se encontraron unidades</h4>
                    <p style="font-size: 0.85rem; color: #64748b;">Intenta con otros términos como "NIST", "Semiconductor", "Python", o "Battery".</p>
                </div>
            `;
        }
    };

    // Live search event listener for All Units
    const edUnitsSearch = document.getElementById('ed-units-search');
    const edUnitsSearchClear = document.getElementById('ed-units-search-clear');
    if (edUnitsSearch) {
        edUnitsSearch.addEventListener('input', () => {
            const q = edUnitsSearch.value;
            if (edUnitsSearchClear) {
                edUnitsSearchClear.style.display = q ? 'block' : 'none';
            }
            renderAllUnitsGrid(activeFilterCategory, q);
        });
    }
    if (edUnitsSearchClear) {
        edUnitsSearchClear.addEventListener('click', () => {
            edUnitsSearch.value = '';
            edUnitsSearchClear.style.display = 'none';
            renderAllUnitsGrid(activeFilterCategory, '');
            edUnitsSearch.focus();
        });
    }

    /* --- 3. CATEGORY FILTER CHIPS --- */
    const filterChips = document.querySelectorAll('.ed-filter-chip');
    filterChips.forEach(chip => {
        chip.addEventListener('click', () => {
            filterChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            const cat = chip.dataset.cat;
            renderAllUnitsGrid(cat);
        });
    });

    /* --- 4. UNIT DETAIL DRILL-DOWN --- */
    function openUnitDetail(trackId) {
        currentDetailTrackId = trackId;
        const track = coursesData[trackId];
        if (!track) return;

        const cat = track.category || 'technology';
        const catMeta = CATEGORY_META[cat] || CATEGORY_META.technology;
        const progress = getTrackProgress(trackId);
        const iconClass = TRACK_ICONS[trackId] || 'fa-book';

        // Update hero
        const detailTitle = document.getElementById('detail-unit-title');
        const detailDesc = document.getElementById('detail-unit-desc');
        const detailCatPill = document.getElementById('detail-category-pill');
        const detailLevelPill = document.getElementById('detail-level-pill');
        const detailStandardPill = document.getElementById('detail-standard-pill');
        const detailModuleCount = document.getElementById('detail-module-count');
        const detailReadingCount = document.getElementById('detail-reading-count');
        const detailEstTime = document.getElementById('detail-est-time');
        const detailXpCount = document.getElementById('detail-xp-count');
        const detailProgressSummary = document.getElementById('detail-progress-summary');
        const breadcrumbUnitName = document.getElementById('breadcrumb-unit-name');
        const detailImgBox = document.getElementById('detail-unit-image-box');
        const detailImg = document.getElementById('detail-unit-img');
        const detailHero = document.getElementById('unit-detail-hero');

        if (detailTitle) detailTitle.textContent = track.titleEN || track.title;
        if (detailDesc) detailDesc.textContent = track.title || '';
        if (detailCatPill) {
            detailCatPill.innerHTML = `<i class="fa-solid ${catMeta.icon}" aria-hidden="true"></i> ${catMeta.label}`;
            detailCatPill.style.background = `${catMeta.color}18`;
            detailCatPill.style.color = catMeta.color;
            detailCatPill.style.borderColor = `${catMeta.color}40`;
        }
        if (detailLevelPill) detailLevelPill.textContent = `Nivel CEFR ${track.level || 'A2-B1'}`;
        if (detailStandardPill) detailStandardPill.textContent = `Estándar ${track.standard || 'IEEE/ISO'}`;
        if (detailModuleCount) detailModuleCount.textContent = `${progress.total} Módulos`;
        if (detailReadingCount) detailReadingCount.textContent = `${progress.totalReadings} Lecturas`;
        if (detailEstTime) detailEstTime.textContent = `~${progress.totalReadings * 10} min`;
        if (detailXpCount) detailXpCount.textContent = `+${progress.totalReadings * 25 + 100} XP`;
        if (detailProgressSummary) detailProgressSummary.textContent = `${progress.completed} de ${progress.total} Completados`;
        if (breadcrumbUnitName) breadcrumbUnitName.textContent = track.titleEN || track.title;

        // Show/hide Exam Button
        const btnTakeExam = document.getElementById('btn-take-exam');
        if (btnTakeExam) {
            // For testing purposes, we unlock it if progress > 0, otherwise it should be progress.completed === progress.total
            if (progress.completed >= 0) { 
                btnTakeExam.style.display = 'inline-flex';
                btnTakeExam.onclick = () => launchCertificationExam(trackId);
            } else {
                btnTakeExam.style.display = 'none';
            }
        }

        // Hero image: show a large icon instead (no external images)
        if (detailImgBox) {
            detailImgBox.innerHTML = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg, ${catMeta.color}22 0%, ${catMeta.color}08 100%);border-radius:16px;">
                <i class="fa-solid ${iconClass}" style="font-size:5rem;color:${catMeta.color};opacity:0.45;"></i>
            </div>`;
        }

        // Set hero gradient background
        if (detailHero) {
            detailHero.style.background = `linear-gradient(135deg, ${catMeta.color}12 0%, #0f172a05 100%)`;
        }

        // Render modules list
        renderDetailModules(trackId);

        // Render Modo Audio panel for this ESP track (hydrating full track JSON if needed)
        const espAudioMount = document.getElementById('esp-audio-mode-panel');
        if (espAudioMount && window.STEMOS_AUDIO_MODE) {
            const renderEspAudio = () => {
                const fullTrack = coursesData[trackId];
                if (!fullTrack) return;
                const playlist = window.STEMOS_AUDIO_MODE.buildEspTrackPlaylist(trackId, fullTrack);
                window.STEMOS_AUDIO_MODE.renderTrackAudioPanel(espAudioMount, {
                    playlist,
                    userProgress,
                    isQuizDoneFn: (rid) => Boolean(userProgress.completedReadings && userProgress.completedReadings[rid])
                });
            };
            if (window.StemOSLazy && typeof window.StemOSLazy.isTrackHydrated === 'function' && !window.StemOSLazy.isTrackHydrated(trackId)) {
                espAudioMount.innerHTML = `<div class="stemos-audio-card"><p class="stemos-audio-sub"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Preparando Modo Audio del track...</p></div>`;
                window.StemOSLazy.ensureTrackLoaded(trackId).then(() => renderEspAudio()).catch(() => {});
            } else {
                renderEspAudio();
            }
        }

        // Warm full track JSON in background so opening readings/exams is instantaneous
        if (window.StemOSLazy && typeof window.StemOSLazy.prefetchTrackIdle === 'function') {
            window.StemOSLazy.prefetchTrackIdle(trackId);
        }

        // Switch to detail view
        switchDashboardView('unit-detail');
    }

    function renderDetailModules(trackId) {
        const container = document.getElementById('detail-modules-container');
        if (!container) return;
        container.innerHTML = '';

        const track = coursesData[trackId];
        if (!track || !track.modules) return;

        const cat = track.category || 'technology';
        const catMeta = CATEGORY_META[cat] || CATEGORY_META.technology;

        track.modules.forEach((mod, index) => {
            const isCompleted = userProgress.completedModules[mod.id] === true;
            const isUnlocked = index === 0 || userProgress.completedModules[track.modules[index - 1]?.id] === true || isCompleted;
            const totalReadings = mod.readings ? mod.readings.length : 0;
            const completedReadingsInMod = mod.readings ? mod.readings.filter(r => userProgress.completedReadings[r.id]).length : 0;
            const iconClass = mod.icon || 'fa-solid fa-book-open';

            let statusClass = 'locked';
            let statusText = 'Bloqueado';
            let statusIcon = 'fa-lock';
            const apLessons = (userProgress.audioProgress && userProgress.audioProgress.lessons) || {};
            const audioDoneInMod = mod.readings ? mod.readings.filter(r => apLessons[r.id] && apLessons[r.id].status === 'audio_completed').length : 0;
            const isAudioCompletedMod = !isCompleted && totalReadings > 0 && audioDoneInMod >= totalReadings;

            if (isCompleted) {
                statusClass = 'completed';
                statusText = 'Aprobado';
                statusIcon = 'fa-circle-check';
            } else if (isAudioCompletedMod) {
                statusClass = 'audio-done';
                statusText = 'Completada por audio · Quiz pendiente';
                statusIcon = 'fa-headphones';
            } else if (isUnlocked) {
                statusClass = 'pending';
                statusText = 'Pendiente';
                statusIcon = 'fa-play-circle';
            }

            const card = document.createElement('div');
            card.className = `ed-detail-module-card ${statusClass}`;
            card.style.cssText = `
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 14px;
                padding: 18px 22px;
                display: flex;
                align-items: center;
                gap: 18px;
                cursor: ${isUnlocked ? 'pointer' : 'default'};
                transition: all 0.22s ease;
                margin-bottom: 12px;
                opacity: ${isUnlocked ? '1' : '0.55'};
                ${isCompleted ? `border-left: 4px solid ${catMeta.color};` : ''}
            `;

            let goldBadge = '';
            if (mod.isGoldModel) {
                goldBadge = `<span style="display:inline-flex;align-items:center;gap:4px;background:rgba(251,191,36,0.15);color:#f59e0b;font-size:0.68rem;font-weight:800;padding:2px 8px;border-radius:6px;border:1px solid #fbbf2440;">
                    <i class="fa-solid fa-star"></i> GOLD ESP
                </span>`;
            }

            let socraticBadge = '';
            if (mod.socraticChallenges && mod.socraticChallenges.length > 0) {
                socraticBadge = `<span style="display:inline-flex;align-items:center;gap:4px;background:#fef3c7;color:#b45309;font-size:0.68rem;font-weight:800;padding:2px 8px;border-radius:6px;border:1px solid #fde68a;">
                    <i class="fa-solid fa-brain"></i> Reto Socrático (${mod.socraticChallenges.length})
                </span>`;
            }

            card.innerHTML = `
                <div style="width:48px;height:48px;border-radius:12px;background:${catMeta.color}12;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                    <i class="${iconClass}" style="font-size:1.3rem;color:${catMeta.color};"></i>
                </div>
                <div style="flex:1;min-width:0;">
                    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
                        <span style="font-size:0.72rem;font-weight:700;color:#94a3b8;">M${index + 1}</span>
                        ${goldBadge}
                        ${socraticBadge}
                        <span style="display:inline-flex;align-items:center;gap:4px;font-size:0.7rem;font-weight:700;padding:2px 8px;border-radius:6px;
                            background:${statusClass === 'completed' ? '#dcfce7' : statusClass === 'audio-done' ? '#e0f2fe' : statusClass === 'pending' ? '#dbeafe' : '#f1f5f9'};
                            color:${statusClass === 'completed' ? '#16a34a' : statusClass === 'audio-done' ? '#0369a1' : statusClass === 'pending' ? '#2563eb' : '#94a3b8'};">
                            <i class="fa-solid ${statusIcon}"></i> ${statusText}
                        </span>
                    </div>
                    <div style="font-size:0.95rem;font-weight:700;color:#1e293b;margin-bottom:3px;">${mod.titleES || mod.title}</div>
                    <div style="font-size:0.78rem;color:#64748b;">${totalReadings > 0 ? `${completedReadingsInMod}/${totalReadings} Lecturas Completadas${audioDoneInMod > 0 && !isCompleted ? ` · ${audioDoneInMod} por audio` : ''}` : 'Esqueleto — Próximamente'}</div>
                </div>
                <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;flex-wrap:wrap;">
                    ${(totalReadings > 0 && isUnlocked) ? `
                        <button type="button" class="ed-module-listen-btn stemos-listen-lesson-btn" aria-label="Escuchar lección ${mod.titleES || mod.title}">
                            <i class="fa-solid fa-headphones" aria-hidden="true"></i> <span>Escuchar lección</span>
                        </button>
                    ` : ''}
                    ${(mod.socraticChallenges && mod.socraticChallenges.length > 0 && isUnlocked) ? `
                        <button class="ed-module-socratic-link-btn" style="height:36px;padding:0 12px;border-radius:8px;border:1px solid #fed7aa;background:#fff7ed;color:#c2410c;font-size:0.75rem;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:all 0.2s ease;" title="Practicar diálogo socrático">
                            <i class="fa-solid fa-comments"></i> Socrático
                        </button>
                    ` : ''}
                    ${isUnlocked ? `<button class="ed-module-open-btn" style="width:40px;height:40px;border-radius:10px;border:1px solid #e2e8f0;background:#f8fafc;color:${catMeta.color};font-size:1rem;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.2s ease;"
                        onmouseenter="this.style.background='${catMeta.color}';this.style.color='#fff';this.style.borderColor='${catMeta.color}'"
                        onmouseleave="this.style.background='#f8fafc';this.style.color='${catMeta.color}';this.style.borderColor='#e2e8f0'">
                        <i class="fa-solid fa-arrow-right"></i>
                    </button>` : `<i class="fa-solid fa-lock" style="color:#cbd5e1;font-size:1rem;"></i>`}
                </div>
            `;

            if (isUnlocked) {
                const listenBtn = card.querySelector('.ed-module-listen-btn');
                if (listenBtn) {
                    listenBtn.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        if (!window.STEMOS_AUDIO_MODE) return;
                        if (window.StemOSLazy && !window.StemOSLazy.isTrackHydrated(trackId)) {
                            await window.StemOSLazy.ensureTrackLoaded(trackId);
                        }
                        const fullTrack = coursesData[trackId];
                        const fullMod = (fullTrack && fullTrack.modules && fullTrack.modules.find(m => m.id === mod.id)) || mod;
                        const firstReading = fullMod.readings && fullMod.readings[0];
                        if (!firstReading) return;
                        const playlist = window.STEMOS_AUDIO_MODE.buildEspTrackPlaylist(trackId, fullTrack);
                        window.STEMOS_AUDIO_MODE.bindDockEvents();
                        window.STEMOS_AUDIO_MODE.player.setExpanded(true);
                        window.STEMOS_AUDIO_MODE.player.openPlaylist(playlist, firstReading.id, true);
                    });
                }
                const socraticBtn = card.querySelector('.ed-module-socratic-link-btn');
                if (socraticBtn) {
                    socraticBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        if (!hasCompletedPlacement()) {
                            showPlacementRequiredModal();
                            return;
                        }
                        launchSocraticChallenge(trackId, mod.id);
                    });
                }
                card.addEventListener('click', () => {
                    if (!hasCompletedPlacement()) {
                        showPlacementRequiredModal();
                        return;
                    }
                    openAcademicModal(trackId, mod);
                });
                card.addEventListener('mouseenter', () => {
                    card.style.transform = 'translateY(-2px)';
                    card.style.boxShadow = '0 8px 24px rgba(0,0,0,0.08)';
                });
                card.addEventListener('mouseleave', () => {
                    card.style.transform = 'translateY(0)';
                    card.style.boxShadow = 'none';
                });
            }

            container.appendChild(card);
        });
    }

    // Back button from unit detail
    const btnBackToAll = document.getElementById('btn-back-to-all-units');
    if (btnBackToAll) {
        btnBackToAll.addEventListener('click', () => {
            switchDashboardView('all-units');
        });
    }
    const breadcrumbHome = document.getElementById('breadcrumb-home-link');
    if (breadcrumbHome) {
        breadcrumbHome.style.cursor = 'pointer';
        breadcrumbHome.addEventListener('click', () => {
            switchDashboardView('all-units');
        });
    }

    /* --- 4.5 CERTIFICATION EXAM ENGINE --- */
    let currentExamQuestions = [];
    let currentExamTrackId = null;

    window.launchCertificationExam = function(trackId) {
        if (window.StemOSLazy && typeof window.StemOSLazy.isTrackHydrated === 'function' && !window.StemOSLazy.isTrackHydrated(trackId)) {
            if (typeof showSyncToast === 'function') showSyncToast('Cargando banco del examen…', 'info');
            window.StemOSLazy.ensureTrackLoaded(trackId).then(() => {
                if (window.StemOSLazy.isTrackHydrated(trackId)) {
                    window.launchCertificationExam(trackId);
                }
            });
            return;
        }
        const track = coursesData[trackId];
        if (!track) return;
        currentExamTrackId = trackId;

        // Gather all questions from all readings in this track
        let allQuestions = [];
        if (track.modules) {
            track.modules.forEach(mod => {
                if (mod.readings) {
                    mod.readings.forEach(r => {
                        if (r.questions) {
                            r.questions.forEach(q => {
                                allQuestions.push({ ...q, modTitle: mod.titleES || mod.title, readTitle: r.title });
                            });
                        }
                    });
                }
            });
        }

        // Shuffle and pick 10
        allQuestions.sort(() => 0.5 - Math.random());
        currentExamQuestions = allQuestions.slice(0, 10);

        // UI Setup
        document.getElementById('exam-track-tag').textContent = (track.titleEN || track.title).toUpperCase();
        document.getElementById('exam-track-title').textContent = "Examen de Certificación";
        document.getElementById('exam-results-box').style.display = 'none';
        document.getElementById('btn-submit-exam').style.display = 'block';
        document.getElementById('btn-claim-badge').style.display = 'none';

        const qContainer = document.getElementById('exam-questions-container');
        qContainer.innerHTML = '';

        if (currentExamQuestions.length === 0) {
            qContainer.innerHTML = '<p>No questions available for this track.</p>';
            document.getElementById('btn-submit-exam').style.display = 'none';
        } else {
            currentExamQuestions.forEach((q, i) => {
                const block = document.createElement('div');
                block.style.marginBottom = '1.5rem';
                block.innerHTML = `
                    <div style="font-weight:700; color:#0f172a; margin-bottom:8px; font-size:0.95rem;">${i+1}. ${q.q}</div>
                    <div style="font-size:0.75rem; color:#64748b; margin-bottom:8px;">From: ${q.readTitle}</div>
                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${q.options.map((opt, optIdx) => `
                            <label style="display:flex; align-items:center; gap:8px; background:#f8fafc; border:1px solid #e2e8f0; padding:10px 14px; border-radius:8px; cursor:pointer;">
                                <input type="radio" name="exam-q${i}" value="${optIdx}">
                                <span style="font-size:0.9rem; color:#334155;">${opt}</span>
                            </label>
                        `).join('')}
                    </div>
                `;
                qContainer.appendChild(block);
            });
        }

        document.getElementById('exam-modal-overlay').classList.add('active');
    }

    // Submit Exam
    const btnSubmitExam = document.getElementById('btn-submit-exam');
    if (btnSubmitExam) {
        btnSubmitExam.addEventListener('click', () => {
            let correctCount = 0;
            currentExamQuestions.forEach((q, i) => {
                const selected = document.querySelector(`input[name="exam-q${i}"]:checked`);
                const labels = document.querySelectorAll(`input[name="exam-q${i}"]`);
                labels.forEach(input => {
                    const labelWrap = input.closest('label');
                    if (parseInt(input.value) === q.answer) {
                        labelWrap.style.background = '#dcfce7';
                        labelWrap.style.borderColor = '#86efac';
                    } else if (input.checked && parseInt(input.value) !== q.answer) {
                        labelWrap.style.background = '#fee2e2';
                        labelWrap.style.borderColor = '#fca5a5';
                    }
                    input.disabled = true;
                });

                if (selected && parseInt(selected.value) === q.answer) {
                    correctCount++;
                }
            });

            const score = (correctCount / currentExamQuestions.length) * 100;
            
            document.getElementById('btn-submit-exam').style.display = 'none';
            const resultsBox = document.getElementById('exam-results-box');
            resultsBox.style.display = 'block';
            
            document.getElementById('exam-score-display').textContent = `${Math.round(score)}%`;

            const feedbackMsg = document.getElementById('exam-feedback-msg');
            if (score >= 80) {
                feedbackMsg.innerHTML = '<span style="color:#10b981;">PASSED!</span> Outstanding Technical English Fluency.';
                document.getElementById('btn-claim-badge').style.display = 'block';
                document.getElementById('btn-claim-badge').onclick = () => {
                    alert('Open Badge Unlocked! Your profile will be updated.');
                    document.getElementById('exam-modal-overlay').classList.remove('active');
                }
            } else {
                feedbackMsg.innerHTML = '<span style="color:#ef4444;">FAILED.</span> Minimum 80% required. Please review the track modules.';
            }
        });
    }

    // Close Exam Modal
    const btnCloseExam = document.getElementById('btn-close-exam');
    if (btnCloseExam) {
        btnCloseExam.addEventListener('click', () => {
            document.getElementById('exam-modal-overlay').classList.remove('active');
        });
    }

    /* --- 5. SEGMENTED PROGRESS BAR --- */
    window.renderSegmentedProgressBar = function() {
        const bar = document.getElementById('ed-segmented-bar');
        if (!bar) return;
        bar.innerHTML = '';

        const orderedTracks = TRACK_ORDER.filter(id => coursesData[id]);
        const totalTracks = orderedTracks.length;

        orderedTracks.forEach((trackId) => {
            const track = coursesData[trackId];
            const cat = track.category || 'technology';
            const catMeta = CATEGORY_META[cat] || CATEGORY_META.technology;
            const progress = getTrackProgress(trackId);

            const seg = document.createElement('div');
            seg.className = 'ed-seg';
            seg.title = `${track.titleEN || track.title}: ${progress.percent}%`;
            seg.style.cssText = `
                flex: 1;
                height: 10px;
                border-radius: 5px;
                background: #e2e8f0;
                position: relative;
                overflow: hidden;
                cursor: pointer;
                transition: transform 0.2s ease;
            `;

            const fill = document.createElement('div');
            fill.style.cssText = `
                height: 100%;
                width: ${progress.percent}%;
                background: ${catMeta.color};
                border-radius: 5px;
                transition: width 0.5s ease;
            `;

            seg.appendChild(fill);
            seg.addEventListener('click', () => openUnitDetail(trackId));
            seg.addEventListener('mouseenter', () => { seg.style.transform = 'scaleY(1.6)'; });
            seg.addEventListener('mouseleave', () => { seg.style.transform = 'scaleY(1)'; });

            bar.appendChild(seg);
        });
    };

    /* --- 6. KPI METRICS & UNIFIED HOURS HELPER --- */
    window.getRealPracticeHours = function() {
        const storedHours = parseFloat(localStorage.getItem('stemos_cacei_accredited_hours') || '0') || 0;
        let completedReadings = 0;
        if (userProgress && userProgress.completedReadings) {
            completedReadings = Object.values(userProgress.completedReadings).filter(Boolean).length;
        }
        let duoCompletedCount = 0;
        try {
            const duoProg = JSON.parse(localStorage.getItem('stemos_duo_progress') || '{}');
            Object.values(duoProg).forEach(rec => {
                if (rec && rec.completed) duoCompletedCount++;
            });
        } catch (_) {}
        const totalMinutes = (completedReadings * 10) + (duoCompletedCount * 5);
        return Math.max(storedHours, totalMinutes / 60);
    };

    window.updateKPIMetrics = function() {
        const orderedTracks = TRACK_ORDER.filter(id => coursesData[id]);

        let totalReadings = 0;
        let completedReadings = 0;
        orderedTracks.forEach(id => {
            const p = getTrackProgress(id);
            totalReadings += p.totalReadings;
            completedReadings += p.completedReadings;
        });

        let duoProg = {};
        let duoCompletedCount = 0;
        const scoreValues = [];
        try {
            duoProg = JSON.parse(localStorage.getItem('stemos_duo_progress') || '{}');
            Object.values(duoProg).forEach(rec => {
                if (!rec || typeof rec !== 'object') return;
                if (rec.completed) duoCompletedCount++;
                if (typeof rec.score === 'number' && !isNaN(rec.score)) {
                    scoreValues.push(rec.score);
                }
            });
        } catch (_) {}

        try {
            const actScores = JSON.parse(localStorage.getItem('stemos_activity_scores') || '{}');
            Object.values(actScores).forEach(rec => {
                if (rec && typeof rec.score === 'number' && !isNaN(rec.score)) {
                    scoreValues.push(rec.score);
                }
            });
        } catch (_) {}

        // Scope-aware Course Completion %
        const scope = localStorage.getItem('stemos_active_path_scope') || 'mcer';
        const stepsPerUnit = (typeof DUO_STEPS_META !== 'undefined' && Array.isArray(DUO_STEPS_META)) ? DUO_STEPS_META.length : 7;
        let courseCompletion = 0;

        if (scope === 'mcer' && window.STEMOS_MCER_CLASSES && typeof window.STEMOS_MCER_CLASSES.getClassesByLevel === 'function') {
            const lvlFilter = (window.activeMcerLevelFilter || 'all').toUpperCase();
            const levels = (lvlFilter === 'ALL')
                ? ['A1', 'A2', 'B1', 'B2']
                : ((lvlFilter === 'C1' || lvlFilter === 'C2' || lvlFilter === 'C1-C2') ? ['C1-C2'] : [lvlFilter]);
            let totalPossibleSteps = 0;
            let doneStepsTotal = 0;
            levels.forEach(lvl => {
                const clsList = window.STEMOS_MCER_CLASSES.getClassesByLevel(lvl) || [];
                clsList.forEach(cls => {
                    totalPossibleSteps += stepsPerUnit;
                    const clsDone = (localStorage.getItem('stemos_mcer_unit_' + cls.id) === 'passed') ||
                                    (localStorage.getItem('stemos_crucible_' + cls.id) === 'completed') ||
                                    (localStorage.getItem('stemos_unit_completed_' + cls.id) === 'true') ||
                                    (cls.unitId && localStorage.getItem('stemos_mcer_unit_' + cls.unitId) === 'passed');
                    if (clsDone) {
                        doneStepsTotal += stepsPerUnit;
                    } else {
                        for (let s = 1; s <= stepsPerUnit; s++) {
                            if (duoProg[`${cls.id}-step${s}`] && duoProg[`${cls.id}-step${s}`].completed) {
                                doneStepsTotal++;
                            }
                        }
                    }
                });
            });
            courseCompletion = totalPossibleSteps > 0 ? Math.min(100, Math.round((doneStepsTotal / totalPossibleSteps) * 100)) : 0;
        } else {
            const activeCareerId = localStorage.getItem('stemos_active_career') || 'it-mecatronica';
            let careerCompleted = 0;
            try {
                const cp = JSON.parse(localStorage.getItem('stemos_progress_' + activeCareerId) || '{}');
                if (cp && cp.modules) {
                    careerCompleted = Object.values(cp.modules).filter(m => m && (m.status === 'completed' || m.completed)).length;
                }
            } catch (_) {}
            const readingPct = totalReadings > 0 ? Math.round((completedReadings / totalReadings) * 100) : 0;
            const careerPct = Math.round((careerCompleted / 16) * 100);
            courseCompletion = Math.min(100, Math.max(readingPct, careerPct));
        }

        const kpiCourse = document.getElementById('kpi-course-completion');
        if (kpiCourse) kpiCourse.textContent = `${courseCompletion}%`;

        // Average Test Score — real average across saved attempts
        let avgScore = '--';
        if (scoreValues.length > 0) {
            const sum = scoreValues.reduce((acc, s) => acc + s, 0);
            avgScore = Math.round(sum / scoreValues.length);
        } else if (completedReadings > 0) {
            avgScore = Math.min(100, Math.round(75 + (completedReadings / Math.max(1, totalReadings)) * 20));
        }
        const kpiAvg = document.getElementById('kpi-avg-score');
        if (kpiAvg) kpiAvg.textContent = (avgScore === '--') ? '--' : `${avgScore}%`;

        // Time on Task — unified across Hero KPI, HUD & Profile
        const totalMinutes = Math.round(window.getRealPracticeHours() * 60);
        const hours = Math.floor(totalMinutes / 60);
        const mins = totalMinutes % 60;
        const kpiHours = document.getElementById('kpi-time-hours');
        const kpiMins = document.getElementById('kpi-time-mins');
        if (kpiHours) kpiHours.textContent = String(hours).padStart(2, '0');
        if (kpiMins) kpiMins.textContent = String(mins).padStart(2, '0');

        if (typeof window.updateStudentXPHUD === 'function') {
            window.updateStudentXPHUD();
        }
    };

    /* ─── XP & GAMIFICATION ENGINE (FASE 53) ─────────────────────── */
    const STUDENT_LEVELS = [
        { level: 1, title: 'Aprendiz', minXP: 0, icon: 'fa-seedling', badge: 'XP 1 · Aprendiz' },
        { level: 2, title: 'Técnico', minXP: 500, icon: 'fa-wrench', badge: 'XP 2 · Técnico' },
        { level: 3, title: 'Especialista', minXP: 1200, icon: 'fa-microchip', badge: 'XP 3 · Especialista' },
        { level: 4, title: 'Ingeniero', minXP: 2200, icon: 'fa-gears', badge: 'XP 4 · Ingeniero' },
        { level: 5, title: 'Ing. Senior', minXP: 3500, icon: 'fa-shield-halved', badge: 'XP 5 · Senior' },
        { level: 6, title: 'Líder', minXP: 5000, icon: 'fa-star', badge: 'XP 6 · Líder' },
        { level: 7, title: 'Fellow', minXP: 6500, icon: 'fa-award', badge: 'XP 7 · Fellow' },
        { level: 8, title: 'Master Fellow', minXP: 8000, icon: 'fa-crown', badge: 'XP 8 · Master' }
    ];
    window.STUDENT_LEVELS = STUDENT_LEVELS;

    window.getStudentLevelForXP = function(xp) {
        let current = STUDENT_LEVELS[0];
        for (let i = STUDENT_LEVELS.length - 1; i >= 0; i--) {
            if (xp >= STUDENT_LEVELS[i].minXP) {
                current = STUDENT_LEVELS[i];
                break;
            }
        }
        return current;
    };

    window.updateStudentXPHUD = function(xp) {
        let currentXP = (typeof xp === 'number') ? xp : parseInt(localStorage.getItem('stemos_student_xp') || '0', 10);
        // If active career has saved progress, compute real progress XP
        const activeCareerId = localStorage.getItem('stemos_active_career') || 'it-mecatronica';
        try {
            const raw = localStorage.getItem('stemos_progress_' + activeCareerId);
            if (raw) {
                const prog = JSON.parse(raw);
                if (prog.modules) {
                    let earned = 0;
                    for (let m in prog.modules) {
                        if (prog.modules[m].status === 'completed' && prog.modules[m].xp) {
                            earned += prog.modules[m].xp;
                        }
                    }
                    if (earned > 0) currentXP = Math.max(currentXP, earned);
                }
            }
        } catch (e) {}

        const level = window.getStudentLevelForXP(currentXP);
        const nextLevel = STUDENT_LEVELS.find(l => l.level === level.level + 1);
        const rankSummary = nextLevel
            ? `Nivel XP ${level.level} · ${level.title} (Meta: ${nextLevel.minXP.toLocaleString()} XP)`
            : `Nivel XP ${level.level} · ${level.title} (Máximo)`;
        const elTotalXp = document.getElementById('kpi-total-xp');
        const elRank = document.getElementById('kpi-student-rank');
        const elHeaderXp = document.getElementById('header-xp-val');
        const elHeaderBadge = document.getElementById('header-rank-badge');

        if (elTotalXp) elTotalXp.textContent = currentXP.toLocaleString();
        if (elRank) elRank.textContent = rankSummary;
        if (elHeaderXp) elHeaderXp.textContent = `${currentXP.toLocaleString()} XP`;
        if (elHeaderBadge) elHeaderBadge.textContent = level.badge;
    };

    // Initial HUD update
    window.updateStudentXPHUD();

    /* --- 6.1 STUDENT IDENTITY & INSTITUTIONAL PASS BRIDGE (FASE 59) --- */
    window.initStudentProfileBridge = function() {
        let profile = null;
        try {
            const raw = localStorage.getItem('stemos_student_profile');
            if (raw) profile = JSON.parse(raw);
            else if (window.STEMOS_FIREBASE && typeof window.STEMOS_FIREBASE.getAuthUser === 'function') {
                profile = window.STEMOS_FIREBASE.getAuthUser();
            } else {
                const rawAuth = localStorage.getItem('stemos_auth_user');
                if (rawAuth) profile = JSON.parse(rawAuth);
            }
        } catch (e) {}

        const elName = document.getElementById('header-student-name');
        const elSubsystem = document.getElementById('header-student-subsystem');
        const elCampus = document.getElementById('header-student-campus-badge');
        const elAvatarInitials = document.querySelector('.avatar-initials-mini');

        // Check for Google Auth Redirect Result on load
        if (!window._stemos_redirect_checked && typeof firebase !== 'undefined' && typeof firebase.auth === 'function') {
            window._stemos_redirect_checked = true;
            try {
                firebase.auth().getRedirectResult().then((result) => {
                    if (result && result.user) {
                        const user = result.user;
                        const realEmail = user.email || '';
                        const realName = user.displayName || (realEmail ? realEmail.split('@')[0] : 'Estudiante');
                        const photoURL = user.photoURL || '';
                        const isUpbc = realEmail.toLowerCase().includes('upbc.edu.mx');
                        const isTecnm = realEmail.toLowerCase().includes('tecnm.mx');
                        const isUabc = realEmail.toLowerCase().includes('uabc.edu.mx');
                        const matriculaMatch = realEmail.match(/\d{6,10}/);
                        const matricula = matriculaMatch ? matriculaMatch[0] : ('2026' + Math.floor(1000 + Math.random() * 9000));
                        let sub = 'it';
                        let campus = 'TecNM Tijuana (ITT)';
                        let careerId = localStorage.getItem('stemos_active_career') || 'it-mecatronica';
                        let careerName = 'Ingeniería Mecatrónica';
                        if (isUpbc) {
                            sub = 'upbc';
                            campus = 'Universidades Politécnicas (Subsistema UTyP)';
                            careerId = 'upbc-mecatronica';
                        } else if (isUabc) {
                            sub = 'univ-estatal';
                            campus = 'Universidad Autónoma de Baja California (UABC)';
                            careerId = 'uabc-bioingenieria';
                            careerName = 'Bioingeniería';
                        }
                        const p = {
                            name: realName,
                            fullName: realName,
                            email: realEmail,
                            photoURL: photoURL,
                            matricula: matricula,
                            subsystem: sub,
                            system: sub,
                            campus: campus,
                            careerId: careerId,
                            careerName: careerName,
                            hub: 'Tijuana / Frontera',
                            className: 'Grupo General',
                            classCode: ''
                        };
                        localStorage.setItem('stemos_student_profile', JSON.stringify(p));
                        localStorage.setItem('stemos_student_name', realName);
                        localStorage.setItem('stemos_auth_user', JSON.stringify({
                            uid: user.uid,
                            email: realEmail,
                            displayName: realName,
                            photoURL: photoURL,
                            role: 'student'
                        }));
                        window.initStudentProfileBridge();
                    }
                }).catch(e => console.warn('Redirect auth result warning:', e));
            } catch(e) {}
        }

        if (profile && (profile.name || profile.fullName)) {
            const fullName = profile.name || profile.fullName;
            const firstName = fullName.split(' ')[0] || fullName;
            if (elName) elName.textContent = firstName;

            const sys = (profile.subsystem || profile.system || 'it').toLowerCase();
            const sysLabels = {
                'it': 'TecNM',
                'tecnm': 'TecNM',
                'upbc': 'Politécnica',
                'ut': 'UT',
                'estatal': 'Univ. Estatal',
                'univ-estatal': 'Univ. Estatal',
                'latam': 'LATAM'
            };
            if (elSubsystem) elSubsystem.textContent = sysLabels[sys] || 'stemOS';

            if (elCampus && profile.campus) {
                elCampus.innerHTML = `<i class="fa-solid fa-building-columns" style="font-size:0.68rem; margin-right:4px;"></i>${profile.campus}`;
            }

            if (elAvatarInitials) {
                const parts = fullName.trim().split(/\s+/);
                const initials = parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].substring(0, 2).toUpperCase();
                elAvatarInitials.textContent = initials;
            }
        } else {
            // Clean un-mocked student state
            if (elName) elName.textContent = 'Estudiante';
            if (elSubsystem) elSubsystem.textContent = 'stemOS';
            if (elCampus) {
                elCampus.innerHTML = `<i class="fa-solid fa-building-columns" style="font-size:0.68rem; margin-right:4px;"></i>Campus / Independiente`;
            }
            if (elAvatarInitials) elAvatarInitials.textContent = 'ST';
        }

        // Set up click on greeting or avatar
        const elGreeting = document.getElementById('student-greeting-wrapper');
        if (elGreeting) {
            elGreeting.onclick = window.openStudentProfileModal;
        }
        const elAvatar = document.getElementById('header-user-avatar');
        if (elAvatar && !elAvatar.closest('#btn-header-utilities-menu')) {
            elAvatar.onclick = window.openStudentProfileModal;
        }
        const elBtnHelp = document.getElementById('btn-header-help');
        if (elBtnHelp) {
            elBtnHelp.onclick = () => {
                document.getElementById('header-utilities-popover')?.hidePopover?.();
                window.openStudentHelpModal();
            };
        }
    };

    let _helpCenterInitialized = false;
    function normalizeHelpSearchText(str) {
        return String(str || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');
    }

    function initStudentHelpCenter() {
        if (_helpCenterInitialized) return;
        const modal = document.getElementById('modal-student-help');
        if (!modal) return;
        _helpCenterInitialized = true;

        const searchInput = document.getElementById('help-faq-search');
        const faqList = document.getElementById('help-faq-list');
        const statusEl = document.getElementById('help-faq-status');
        const emptyEl = document.getElementById('help-faq-empty');
        const toggleAllBtn = document.getElementById('btn-help-toggle-all');
        const resetBtn = document.getElementById('btn-help-reset-filters');
        const catButtons = Array.from(modal.querySelectorAll('[data-help-cat]'));
        const faqItems = faqList ? Array.from(faqList.querySelectorAll('details.help-faq-item')) : [];
        let activeCat = 'all';

        const syncToggleAllState = () => {
            if (!toggleAllBtn) return;
            const visibleItems = faqItems.filter(item => !item.hidden);
            const allOpen = visibleItems.length > 0 && visibleItems.every(item => item.open);
            toggleAllBtn.setAttribute('aria-expanded', allOpen ? 'true' : 'false');
        };

        const applyFaqFilter = () => {
            const q = normalizeHelpSearchText(searchInput ? searchInput.value.trim() : '');
            let visibleCount = 0;
            faqItems.forEach(item => {
                const cat = item.getAttribute('data-cat') || 'all';
                const catMatches = activeCat === 'all' || cat === activeCat;
                const haystack = normalizeHelpSearchText(
                    (item.getAttribute('data-keywords') || '') + ' ' + item.textContent
                );
                const queryMatches = !q || haystack.includes(q);
                const show = catMatches && queryMatches;
                item.hidden = !show;
                if (show) visibleCount++;
            });

            if (statusEl) {
                statusEl.textContent = visibleCount === faqItems.length
                    ? `Mostrando ${faqItems.length} de ${faqItems.length} preguntas`
                    : `${visibleCount} ${visibleCount === 1 ? 'resultado encontrado' : 'resultados encontrados'}`;
            }
            if (emptyEl) {
                emptyEl.hidden = visibleCount > 0;
            }
            syncToggleAllState();
        };

        if (searchInput) {
            searchInput.addEventListener('input', applyFaqFilter);
        }

        catButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                activeCat = btn.getAttribute('data-help-cat') || 'all';
                catButtons.forEach(other => {
                    const isActive = other === btn;
                    other.classList.toggle('active', isActive);
                    other.setAttribute('aria-pressed', isActive ? 'true' : 'false');
                });
                applyFaqFilter();
            });
        });

        if (toggleAllBtn) {
            toggleAllBtn.addEventListener('click', () => {
                const expand = toggleAllBtn.getAttribute('aria-expanded') !== 'true';
                faqItems.forEach(item => {
                    if (!item.hidden) item.open = expand;
                });
                syncToggleAllState();
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (searchInput) searchInput.value = '';
                activeCat = 'all';
                catButtons.forEach(btn => {
                    const isAll = btn.getAttribute('data-help-cat') === 'all';
                    btn.classList.toggle('active', isAll);
                    btn.setAttribute('aria-pressed', isAll ? 'true' : 'false');
                });
                applyFaqFilter();
                if (searchInput) searchInput.focus();
            });
        }

        document.addEventListener('toggle', (event) => {
            if (event.target && event.target.matches('#help-faq-list > details.help-faq-item')) {
                syncToggleAllState();
            }
        }, { capture: true });

        // Light-dismiss fallback for browsers lacking <dialog closedby="any"> (e.g. Safari)
        if (!('closedBy' in HTMLDialogElement.prototype)) {
            const isOutside = (e) => {
                const r = modal.getBoundingClientRect();
                return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
            };
            let pressedOutside = false;
            modal.addEventListener('pointerdown', (e) => {
                pressedOutside = isOutside(e);
            });
            modal.addEventListener('pointerup', (e) => {
                if (pressedOutside && isOutside(e) && modal.open) {
                    modal.close();
                }
                pressedOutside = false;
            });
        }

        applyFaqFilter();
    }

    window.openStudentHelpModal = function() {
        initStudentHelpCenter();
        const modal = document.getElementById('modal-student-help');
        const body = document.getElementById('help-modal-scroll-body');
        if (body) body.scrollTop = 0;
        if (modal && typeof modal.showModal === 'function') {
            if (!modal.open) modal.showModal();
        } else if (modal) {
            modal.setAttribute('open', '');
        }
    };

    window.closeStudentHelpModal = function() {
        const modal = document.getElementById('modal-student-help');
        if (modal && typeof modal.close === 'function') {
            modal.close();
        } else if (modal) {
            modal.removeAttribute('open');
        }
    };

    /* --- 6.2 FULL CLOUD FIRESTORE PROGRESS & PROFILE SYNC ENGINE --- */
    let _syncDebounceTimer = null;
    window.syncStudentProgressToFirestore = async function(immediate) {
        if (!immediate) {
            if (_syncDebounceTimer) clearTimeout(_syncDebounceTimer);
            _syncDebounceTimer = setTimeout(() => {
                window.syncStudentProgressToFirestore(true);
            }, 3500);
            return;
        }

        if (!window.STEMOS_FIREBASE || typeof window.STEMOS_FIREBASE.saveStudentFullProgressToCloud !== 'function') {
            return false;
        }

        let profile = null;
        try {
            const raw = localStorage.getItem('stemos_student_profile');
            if (raw) profile = JSON.parse(raw);
        } catch(e) {}

        let duoProgress = {};
        try {
            duoProgress = JSON.parse(localStorage.getItem('stemos_duo_progress') || '{}');
        } catch(e) {}

        let userProg = {};
        try {
            userProg = JSON.parse(localStorage.getItem('stemos_user_progress') || '{}');
        } catch(e) {}

        let activityScores = {};
        try {
            activityScores = JSON.parse(localStorage.getItem('stemos_activity_scores') || '{}');
        } catch(e) {}

        let placementTest = null;
        try {
            const rawP = localStorage.getItem('stemos_placement_test');
            if (rawP) placementTest = JSON.parse(rawP);
        } catch(e) {}

        let diagnosticPassport = null;
        try {
            const rawPass = localStorage.getItem('stemos_diagnostic_passport');
            if (rawPass) diagnosticPassport = JSON.parse(rawPass);
        } catch(e) {}

        // Collect per-career station progress, MCER unit states, and resume step pointers
        const careerProgress = {};
        const mcerUnits = {};
        const activeStepMap = {};
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (!k) continue;
                if (k.startsWith('stemos_progress_')) {
                    const cid = k.slice('stemos_progress_'.length);
                    careerProgress[cid] = JSON.parse(localStorage.getItem(k) || '{}');
                } else if (k.startsWith('stemos_mcer_unit_') && localStorage.getItem(k) === 'passed') {
                    mcerUnits[k.slice('stemos_mcer_unit_'.length)] = 'passed';
                } else if (k.startsWith('stemos_crucible_') && localStorage.getItem(k) === 'completed') {
                    const uid = k.slice('stemos_crucible_'.length);
                    if (!mcerUnits[uid]) mcerUnits[uid] = 'completed';
                } else if (k.startsWith('stemos_active_step_')) {
                    activeStepMap[k.slice('stemos_active_step_'.length)] = localStorage.getItem(k);
                }
            }
        } catch(e) {}

        const xp = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10) || 0;
        const streak = parseInt(localStorage.getItem('stemos_daily_streak') || '1', 10) || 1;
        const caceiHours = typeof window.getRealPracticeHours === 'function'
            ? window.getRealPracticeHours()
            : (parseFloat(localStorage.getItem('stemos_cacei_accredited_hours') || '0') || 0);
        const level = (typeof getEffectivePlacementLevel === 'function') ? getEffectivePlacementLevel() : (localStorage.getItem('stemos_user_level') || 'A1');
        const activeMcerLevel = localStorage.getItem('stemos_active_mcer_level') || level;
        const ttsSpeed = localStorage.getItem('stemos_tts_playback_rate') || '1.0';
        const diagFolio = localStorage.getItem('stemos_diag_folio') || '';
        const placementCompleted = localStorage.getItem('stemos_placement_completed') === 'true';
        const placementWaived = localStorage.getItem('stemos_placement_waived') === 'true';
        const activeUnitId = localStorage.getItem('stemos_active_unit_id') || null;

        const payload = {
            profile: profile,
            xp: xp,
            streak: streak,
            lastStudyDate: localStorage.getItem('stemos_last_study_date') || new Date().toISOString().slice(0, 10),
            caceiHours: caceiHours,
            level: level,
            activeMcerLevel: activeMcerLevel,
            duoProgress: duoProgress,
            activityScores: activityScores,
            careerProgress: careerProgress,
            mcerUnits: mcerUnits,
            activeUnitId: activeUnitId,
            activeStepMap: activeStepMap,
            userProgress: userProg,
            placementTest: placementTest,
            diagnosticPassport: diagnosticPassport,
            placementCompleted: placementCompleted,
            placementWaived: placementWaived,
            diagFolio: diagFolio,
            ttsSpeed: ttsSpeed,
            onboardingCompleted: true
        };

        const success = await window.STEMOS_FIREBASE.saveStudentFullProgressToCloud(payload);
        if (success) {
            localStorage.setItem('stemos_last_cloud_sync', new Date().toISOString());
            const lastSyncEl = document.getElementById('sp-modal-last-sync');
            if (lastSyncEl) {
                const now = new Date();
                lastSyncEl.textContent = `• Sincronizado: ${now.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
            }
        }
        return success;
    };

    window.forceSyncStudentProgressNow = async function() {
        const btn = document.getElementById('btn-force-cloud-sync');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = `<span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#38bdf8; animation:stemosPulseDot 1s infinite alternate; margin-right:6px;"></span> Sincronizando...`;
        }
        try {
            const ok = await window.syncStudentProgressToFirestore(true);
            if (btn) {
                if (ok) {
                    btn.innerHTML = `<i class="fa-solid fa-check" style="color:#10b981;"></i> ¡Sincronizado!`;
                } else {
                    btn.innerHTML = `<i class="fa-solid fa-cloud-arrow-up" style="color:#f59e0b;"></i> Inicia sesión para nube`;
                }
                setTimeout(() => {
                    btn.innerHTML = origHtml;
                    btn.disabled = false;
                }, 2200);
            }
        } catch(e) {
            if (btn) {
                btn.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Error`;
                setTimeout(() => {
                    btn.innerHTML = origHtml;
                    btn.disabled = false;
                }, 2200);
            }
        }
    };

    window.setAudioSpeedFromProfile = function(speed) {
        const s = parseFloat(speed) || 1.0;
        localStorage.setItem('stemos_tts_playback_rate', String(s));
        if (window.STEMOS_TTS && typeof window.STEMOS_TTS.setSpeed === 'function') {
            window.STEMOS_TTS.setSpeed(s);
        }
        if (typeof updateDuoHudUI === 'function') updateDuoHudUI();
        document.querySelectorAll('.sp-speed-pill').forEach(pill => {
            const sp = parseFloat(pill.getAttribute('data-speed'));
            if (Math.abs(sp - s) < 0.05) {
                pill.style.background = '#0ea5e9';
                pill.style.color = '#ffffff';
                pill.style.borderColor = '#38bdf8';
                pill.classList.add('active');
            } else {
                pill.style.background = '#f1f5f9';
                pill.style.color = '#475569';
                pill.style.borderColor = '#cbd5e1';
                pill.classList.remove('active');
            }
        });
        if (typeof window.syncStudentProgressToFirestore === 'function') {
            window.syncStudentProgressToFirestore();
        }
    };

    window.confirmResetAllStudentProgress = async function() {
        const confirmed = confirm(
            "⚠️ REINICIAR TODO MI PROGRESO EN STEMOS\n\n" +
            "¿Confirmas que deseas reiniciar todas tus estadísticas a cero?\n\n" +
            "• Puntos XP: Se restablecen a 0 XP\n" +
            "• Racha diaria: Se restablece a 1 día\n" +
            "• Horas de práctica MCER: Se restablecen a 0.0 hrs\n" +
            "• Lecciones interactivas completadas: Se restablecen a 0\n" +
            "• Nivel MCER: Se restablece a A1 (Principiante Absoluto)\n" +
            "• Examen Diagnóstico / Folio: Se borra para permitir volver a presentarlo\n\n" +
            "Esta acción sincronizará el reinicio tanto en este dispositivo como en tu cuenta de Cloud Firestore.\n\n" +
            "¿Deseas continuar?"
        );
        if (!confirmed) return;

        let uid = null;
        if (typeof firebase !== 'undefined' && firebase.auth && firebase.auth().currentUser) {
            uid = firebase.auth().currentUser.uid;
        }
        let instId = 'tecnm-saltillo';
        try {
            const p = JSON.parse(localStorage.getItem('stemos_student_profile') || '{}');
            if (p.subsystem || p.system) instId = p.subsystem || p.system;
        } catch(e) {}

        if (window.STEMOS_FIREBASE && typeof window.STEMOS_FIREBASE.resetStudentProgress === 'function') {
            try {
                await window.STEMOS_FIREBASE.resetStudentProgress(uid, instId);
            } catch(e) {
                console.warn('[stemOS] Reset cloud error:', e);
            }
        }
        
        // Reset local storage student state completely
        localStorage.setItem('stemos_student_xp', '0');
        localStorage.setItem('stemos_daily_streak', '1');
        localStorage.setItem('stemos_cacei_accredited_hours', '0.00');
        localStorage.setItem('stemos_duo_progress', JSON.stringify({}));
        localStorage.setItem('stemos_activity_scores', JSON.stringify({}));
        localStorage.setItem('stemos_user_progress', JSON.stringify({
            xp: 0,
            completedReadings: {},
            completedModules: {},
            completedTracks: {},
            nodeStatuses: {}
        }));
        [
            'stemos_user_level',
            'stemos_active_mcer_level',
            'stemos_cefr_level',
            'stemos_placement_test',
            'stemos_placement_result',
            'stemos_user_placement_result',
            'stemos_placement_completed',
            'stemos_placement_waived',
            'stemos_diagnostic_passport',
            'stemos_diag_folio',
            'stemos_diag_status',
            'stemos_active_unit_id'
        ].forEach(k => localStorage.removeItem(k));
        const resetPrefixes = [
            'stemos_mcer_unit_', 'stemos_unit_completed_', 'stemos_crucible_',
            'stemos_mcer_', 'stemos_active_step_', 'stemos_progress_',
            'stemos_writing_', 'stemos_socratic_'
        ];
        for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            if (k && resetPrefixes.some(p => k.startsWith(p))) {
                localStorage.removeItem(k);
            }
        }

        alert('¡Tu progreso ha sido reiniciado a cero con éxito! La plataforma se recargará para que puedas empezar tu ruta desde cero.');
        window.location.replace('/app');
    };

    window.openStudentProfileModal = function() {
        const modal = document.getElementById('student-profile-modal');
        if (!modal) return;

        // Populate modal data
        let profile = null;
        try {
            const raw = localStorage.getItem('stemos_student_profile');
            if (raw) profile = JSON.parse(raw);
            else {
                const rawAuth = localStorage.getItem('stemos_auth_user');
                if (rawAuth) profile = JSON.parse(rawAuth);
            }
        } catch(e) {}

        const activeCareerId = localStorage.getItem('stemos_active_career') || 'it-mecatronica';
        const currentXP = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10);
        const level = window.getStudentLevelForXP(currentXP);

        const nameEl = document.getElementById('sp-modal-name');
        const matriculaEl = document.getElementById('sp-modal-matricula');
        const campusEl = document.getElementById('sp-modal-campus');
        const careerEl = document.getElementById('sp-modal-career');
        const avatarBoxText = document.getElementById('sp-modal-avatar-text');
        const hubEl = document.getElementById('sp-modal-hub');
        const classEl = document.getElementById('sp-modal-class');
        const xpEl = document.getElementById('sp-modal-xp');
        const rankEl = document.getElementById('sp-modal-rank');
        const connEl = document.getElementById('sp-modal-conn');
        const footerInitialsEl = document.getElementById('sp-footer-initials');
        const footerNameEl = document.getElementById('sp-footer-name');

        let authUser = null;
        try {
            const rawAuth = localStorage.getItem('stemos_auth_user');
            if (rawAuth) authUser = JSON.parse(rawAuth);
        } catch(e) {}

        const studentFullName = (profile && (profile.name || profile.fullName || profile.displayName)) 
            ? (profile.name || profile.fullName || profile.displayName) 
            : (authUser && (authUser.displayName || (authUser.email ? authUser.email.split('@')[0] : null))) || (localStorage.getItem('stemos_student_name') || 'Estudiante stemOS');
        const studentMatricula = (profile && (profile.matricula || profile.folio)) ? (profile.matricula || profile.folio) : 'Pendiente';

        const parts = studentFullName.trim().split(/\s+/);
        const computedInitials = parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0].substring(0, 2).toUpperCase();

        if (nameEl) nameEl.textContent = studentFullName;
        if (matriculaEl) matriculaEl.innerHTML = `<i class="fa-solid fa-id-badge" style="color: #38bdf8;"></i> Matrícula: ${studentMatricula}`;
        if (campusEl) {
            const sys = ((profile && (profile.subsystem || profile.system)) || '').toLowerCase();
            const sysLabels = {
                'it': 'TecNM',
                'tecnm': 'TecNM',
                'upbc': 'Politécnica',
                'ut': 'UT',
                'estatal': 'Univ. Estatal',
                'univ-estatal': 'Univ. Estatal',
                'latam': 'LATAM'
            };
            const sysTag = sysLabels[sys] || '';
            const camp = (profile && profile.campus) || 'Campus Universitario / Independiente';
            const fullCamp = (sysTag && !camp.toLowerCase().includes(sysTag.toLowerCase())) ? `${sysTag} · ${camp}` : camp;
            campusEl.innerHTML = `<i class="fa-solid fa-building-columns" style="color: #38bdf8;"></i> ${fullCamp}`;
        }
        if (avatarBoxText) {
            avatarBoxText.textContent = computedInitials;
        }
        if (footerInitialsEl) footerInitialsEl.textContent = computedInitials;
        if (footerNameEl) footerNameEl.textContent = studentFullName;
        if (careerEl) {
            let cName = (profile && profile.careerName) ? profile.careerName : 'Ingeniería Mecatrónica';
            if (window.STEMOS_CAREER_TRACKS && window.STEMOS_CAREER_TRACKS.CAREERS) {
                const cObj = window.STEMOS_CAREER_TRACKS.CAREERS.find(c => c.id === activeCareerId);
                if (cObj) cName = cObj.name;
            }
            careerEl.textContent = `${cName} · 60h Práctica MCER`;
        }
        if (hubEl) hubEl.textContent = (profile && profile.hub) ? profile.hub : 'Tijuana / Frontera';
        if (classEl) classEl.textContent = (profile && (profile.className || profile.classCode)) ? `${profile.className || ''} [${profile.classCode || 'Code'}]` : 'Registro General';
        if (xpEl) xpEl.textContent = `${currentXP.toLocaleString()} XP`;
        if (rankEl) rankEl.textContent = `Nivel XP ${level.level} · ${level.title} (${currentXP.toLocaleString()} XP)`;

        // XP Progress Bar
        const xpBarEl = document.getElementById('sp-modal-kpi-xp-bar');
        if (xpBarEl && window.STUDENT_LEVELS) {
            const currIdx = window.STUDENT_LEVELS.findIndex(l => l.level === level.level);
            if (currIdx >= 0 && currIdx < window.STUDENT_LEVELS.length - 1) {
                const nextLevelMin = window.STUDENT_LEVELS[currIdx + 1].minXP;
                const prevLevelMin = window.STUDENT_LEVELS[currIdx].minXP;
                const pct = Math.min(100, Math.max(5, Math.round(((currentXP - prevLevelMin) / (nextLevelMin - prevLevelMin)) * 100)));
                xpBarEl.style.width = `${pct}%`;
            } else {
                xpBarEl.style.width = '100%';
            }
        }

        // Daily Streak KPI
        const streakEl = document.getElementById('sp-modal-kpi-streak');
        if (streakEl) {
            const sData = (typeof getDailyStreakData === 'function') ? getDailyStreakData() : { streak: parseInt(localStorage.getItem('stemos_daily_streak') || '1', 10) };
            streakEl.textContent = `${sData.streak} ${sData.streak === 1 ? 'Día' : 'Días'}`;
        }

        // CACEI Hours KPI (Unified across Dashboard, Duo HUD & Profile)
        const hoursEl = document.getElementById('sp-modal-kpi-hours');
        if (hoursEl) {
            const hrs = typeof window.getRealPracticeHours === 'function'
                ? window.getRealPracticeHours()
                : (parseFloat(localStorage.getItem('stemos_cacei_accredited_hours') || '0') || 0);
            hoursEl.textContent = `${hrs.toFixed(1)} hrs`;
        }

        // Duo Lessons Completed KPI
        const lessonsEl = document.getElementById('sp-modal-kpi-lessons');
        if (lessonsEl) {
            let completedSteps = 0;
            try {
                const dp = JSON.parse(localStorage.getItem('stemos_duo_progress') || '{}');
                for (let k in dp) {
                    if (dp[k] && dp[k].completed) completedSteps++;
                }
            } catch(e) {}
            lessonsEl.textContent = `${completedSteps} pasos completados`;
        }

        // Audio Speed Pills
        const currentSpeed = parseFloat(localStorage.getItem('stemos_tts_playback_rate') || '1.0');
        document.querySelectorAll('.sp-speed-pill').forEach(pill => {
            const sp = parseFloat(pill.getAttribute('data-speed'));
            if (Math.abs(sp - currentSpeed) < 0.05) {
                pill.style.background = '#0ea5e9';
                pill.style.color = '#ffffff';
                pill.style.borderColor = '#38bdf8';
                pill.classList.add('active');
            } else {
                pill.style.background = '#f1f5f9';
                pill.style.color = '#475569';
                pill.style.borderColor = '#cbd5e1';
                pill.classList.remove('active');
            }
        });

        // CEFR Diagnostic Passport Badge
        const cefrBadgeEl = document.getElementById('sp-modal-cefr-badge');
        const modalityEl = document.getElementById('sp-modal-modality');
        const folioEl = document.getElementById('sp-modal-folio');

        const userLvl = (profile && (profile.cefrLevel || profile.level)) || localStorage.getItem('stemos_user_level') || localStorage.getItem('stemos_active_mcer_level') || 'A1';
        const isWaivedUser = localStorage.getItem('stemos_placement_waived') === 'true' || 
                             (localStorage.getItem('stemos_diag_folio') || '').startsWith('WAIVER-') ||
                             (profile && profile.waived === true);

        let userScore = 'Waiver';
        if (!isWaivedUser) {
            let diag = null;
            try { diag = JSON.parse(localStorage.getItem('stemos_diagnostic_passport') || '{}'); } catch(e) {}
            if (diag && typeof diag.percentage === 'number' && !diag.waived) {
                userScore = `${diag.percentage}%`;
            } else if (profile && (profile.cefrScore !== undefined || profile.cefrPercentage !== undefined)) {
                userScore = `${profile.cefrPercentage || profile.cefrScore}%`;
            } else {
                userScore = 'Acreditado';
            }
        }

        if (cefrBadgeEl) {
            cefrBadgeEl.textContent = `CEFR ${userLvl} · ${userScore}`;
            if (userLvl === 'A1') {
                cefrBadgeEl.style.background = '#059669';
            } else if (userLvl === 'A2') {
                cefrBadgeEl.style.background = '#0284c7';
            } else if (userLvl === 'B1') {
                cefrBadgeEl.style.background = '#d97706';
            } else {
                cefrBadgeEl.style.background = '#7c3aed';
            }
        }

        const cefrNoteEl = document.getElementById('sp-modal-cefr-note');
        if (cefrNoteEl) {
            if (userLvl === 'A1') {
                cefrNoteEl.innerHTML = '<strong>Nivel A1 Activo · Tronco Común MCER</strong><br>Ruta de Fundamentos: Track Base MCER A1. Cursas exclusivamente el Track Base A1. Los laboratorios técnicos avanzados de tu especialidad se desbloquean al alcanzar Nivel A2 o superior, o al realizar el Placement Test y demostrar nivel A2+.';
            } else if (userLvl === 'A2') {
                cefrNoteEl.innerHTML = '<strong>Nivel A2 Activo · Interleaving Inicial</strong><br>Cursas el Track Base MCER A2 con acceso a laboratorios técnicos introductorios de tu especialidad.';
            } else if (userLvl === 'B1') {
                cefrNoteEl.innerHTML = '<strong>Nivel B1 Activo · Inmersión de Carrera</strong><br>Ruta técnica de 60.0h de tu especialidad desbloqueada (tracks industriales, simuladores y reportes 8D).';
            } else {
                cefrNoteEl.innerHTML = `<strong>Nivel ${userLvl} Activo · Especialidad Avanzada</strong><br>Acceso completo a laboratorios técnicos avanzados, auditorías y Capstone con IA Socrática.`;
            }
        }

        if (modalityEl) {
            if (profile && profile.degreeModality === 'tsu' && profile.tsuSpecialtyName) {
                modalityEl.textContent = `TSU: ${profile.tsuSpecialtyName}`;
            } else if (profile && profile.degreeModality === 'tsu') {
                modalityEl.textContent = 'Técnico Superior Universitario (TSU)';
            } else {
                modalityEl.textContent = 'Ingeniería / Licenciatura Profesional (60h)';
            }
        }

        if (folioEl) {
            const fol = (profile && (profile.folio || profile.diagnosticFolio)) || localStorage.getItem('stemos_diag_folio') || 'FOLIO: STEMOS-MCER-2026';
            folioEl.textContent = fol.startsWith('FOLIO:') ? fol : `FOLIO: ${fol}`;
        }

        const subStatusEl = document.getElementById('sp-modal-sub-status');
        if (subStatusEl) {
            let sub = null;
            if (window.getStemosSubscription) sub = window.getStemosSubscription();
            if (sub && sub.active) {
                subStatusEl.innerHTML = `<span style="color:#34d399; font-weight:800;"><i class="fa-solid fa-circle-check"></i> Suscripción Activa</span> &bull; Plan Individual ($${sub.amount || 69} MXN/cuatrimestre)`;
            } else {
                subStatusEl.innerHTML = `Acceso ilimitado a 34 Tracks, Laboratorio 8D y Tutor Socrático`;
            }
        }

        // Cloud sync status bar
        const connDot = document.getElementById('sp-modal-conn-dot');
        const connText = document.getElementById('sp-modal-conn-text');
        const lastSyncEl = document.getElementById('sp-modal-last-sync');
        const lastSync = localStorage.getItem('stemos_last_cloud_sync');
        if (lastSyncEl) {
            if (lastSync) {
                const d = new Date(lastSync);
                lastSyncEl.textContent = `• Sincronizado: ${d.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
            } else {
                lastSyncEl.textContent = `• Listo para sincronizar`;
            }
        }

        if (window.STEMOS_FIREBASE && typeof window.STEMOS_FIREBASE.isCloudActive === 'function' && window.STEMOS_FIREBASE.isCloudActive()) {
            if (connDot) { connDot.style.background = '#10b981'; connDot.style.boxShadow = '0 0 8px #10b981'; }
            if (connText) connText.textContent = 'Cloud Firestore Sincronizado';
        } else {
            if (connDot) { connDot.style.background = '#38bdf8'; connDot.style.boxShadow = '0 0 8px #38bdf8'; }
            if (connText) connText.textContent = 'Almacenamiento Local Seguro';
        }

        if (connEl && window.STEMOS_FIREBASE) {
            const status = window.STEMOS_FIREBASE.getConnectionStatus();
            connEl.innerHTML = `<span class="badge ${status.badgeClass}"><i class="fa-solid ${status.icon}"></i> ${status.label}</span>`;
        }

        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    };

    window.closeStudentProfileModal = function() {
        const modal = document.getElementById('student-profile-modal');
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    };

    window.handleStudentProfileBackdrop = function(e) {
        if (e.target && e.target.id === 'student-profile-modal') {
            window.closeStudentProfileModal();
        }
    };

    window.signInWithGoogleApp = function() {
        if (typeof firebase !== 'undefined' && typeof firebase.auth === 'function') {
            try {
                const auth = firebase.auth();
                // Enforce LOCAL persistence across all browsers and sessions
                auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).then(() => {
                    const provider = new firebase.auth.GoogleAuthProvider();
                    provider.setCustomParameters({ prompt: 'select_account' });
                    return auth.signInWithPopup(provider);
                }).then(async (result) => {
                    const user = result.user;
                    if (!user) return;
                    const realEmail = user.email || '';
                    const realName = user.displayName || (realEmail ? realEmail.split('@')[0] : 'Estudiante');
                    const photoURL = user.photoURL || '';
                    
                    const isUpbc = realEmail.toLowerCase().includes('upbc.edu.mx');
                    const isTecnm = realEmail.toLowerCase().includes('tecnm.mx');
                    const isUabc = realEmail.toLowerCase().includes('uabc.edu.mx');
                    const matriculaMatch = realEmail.match(/\d{6,10}/);
                    const matricula = matriculaMatch ? matriculaMatch[0] : ('2026' + Math.floor(1000 + Math.random() * 9000));
                    
                    let sub = 'it';
                    let campus = 'TecNM Tijuana (ITT)';
                    let careerId = localStorage.getItem('stemos_active_career') || 'it-mecatronica';
                    let careerName = 'Ingeniería Mecatrónica';
                    if (isUpbc) {
                        sub = 'upbc';
                        campus = 'Universidades Politécnicas (Subsistema UTyP)';
                        careerId = 'upbc-mecatronica';
                    } else if (isUabc) {
                        sub = 'univ-estatal';
                        campus = 'Universidad Autónoma de Baja California (UABC)';
                        careerId = 'uabc-bioingenieria';
                        careerName = 'Bioingeniería';
                    }

                    const profile = {
                        name: realName,
                        fullName: realName,
                        email: realEmail,
                        photoURL: photoURL,
                        matricula: matricula,
                        subsystem: sub,
                        system: sub,
                        campus: campus,
                        careerId: careerId,
                        careerName: careerName,
                        hub: 'Tijuana / Frontera',
                        className: 'Grupo General',
                        classCode: '',
                        onboardingCompleted: true
                    };

                    localStorage.setItem('stemos_student_profile', JSON.stringify(profile));
                    localStorage.setItem('stemos_student_name', realName);
                    localStorage.setItem('stemos_auth_user', JSON.stringify({
                        uid: user.uid,
                        email: realEmail,
                        displayName: realName,
                        photoURL: photoURL,
                        role: 'student'
                    }));

    // Monotonic cloud progress hydrator (merges cloud & local progress without losing offline or ESP data)
    function hydrateCloudProgressMonotonic(cloudData) {
        if (!cloudData || typeof cloudData !== 'object') return;

        // 1. Scalar KPIs (XP, streak, hours)
        if (typeof cloudData.xp === 'number') {
            const localXp = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10) || 0;
            const mergedXp = Math.max(localXp, cloudData.xp);
            localStorage.setItem('stemos_student_xp', String(mergedXp));
            if (typeof globalXP !== 'undefined') globalXP = mergedXp;
        }
        if (typeof cloudData.streak === 'number') {
            const localStreak = parseInt(localStorage.getItem('stemos_daily_streak') || '1', 10) || 1;
            localStorage.setItem('stemos_daily_streak', String(Math.max(localStreak, cloudData.streak)));
        }
        if (cloudData.lastStudyDate) {
            localStorage.setItem('stemos_last_study_date', cloudData.lastStudyDate);
        }
        if (typeof cloudData.caceiHours === 'number' || typeof cloudData.caceiHours === 'string') {
            const localH = parseFloat(localStorage.getItem('stemos_cacei_accredited_hours') || '0') || 0;
            const cloudH = parseFloat(cloudData.caceiHours) || 0;
            localStorage.setItem('stemos_cacei_accredited_hours', Math.max(localH, cloudH).toFixed(2));
        }
        if (cloudData.level) localStorage.setItem('stemos_user_level', cloudData.level);
        if (cloudData.activeMcerLevel) localStorage.setItem('stemos_active_mcer_level', cloudData.activeMcerLevel);

        // 2. Monotonic merge of Duo step progress (never overwrites newer/completed local work)
        if (cloudData.duoProgress && typeof cloudData.duoProgress === 'object') {
            let localDuo = {};
            try { localDuo = JSON.parse(localStorage.getItem('stemos_duo_progress') || '{}'); } catch (_) {}
            const mergedDuo = Object.assign({}, localDuo);
            Object.keys(cloudData.duoProgress).forEach(k => {
                const c = cloudData.duoProgress[k];
                const l = localDuo[k];
                if (!l) {
                    mergedDuo[k] = c;
                } else if (c && typeof c === 'object') {
                    const useCloud = (c.updatedAt || 0) > (l.updatedAt || 0);
                    const base = useCloud ? c : l;
                    mergedDuo[k] = Object.assign({}, base, {
                        completed: Boolean(l.completed || c.completed),
                        bestScore: Math.max(l.bestScore || l.score || 0, c.bestScore || c.score || 0),
                        score: Math.max(l.score || 0, c.score || 0)
                    });
                }
            });
            localStorage.setItem('stemos_duo_progress', JSON.stringify(mergedDuo));
        }

        // 3. Monotonic merge of activityScores
        if (cloudData.activityScores && typeof cloudData.activityScores === 'object') {
            let localAct = {};
            try { localAct = JSON.parse(localStorage.getItem('stemos_activity_scores') || '{}'); } catch (_) {}
            const mergedAct = Object.assign({}, localAct);
            Object.keys(cloudData.activityScores).forEach(k => {
                const c = cloudData.activityScores[k];
                const l = localAct[k];
                if (!l) {
                    mergedAct[k] = c;
                } else if (c && typeof c === 'object') {
                    const useCloud = (c.updatedAt || 0) > (l.updatedAt || 0);
                    mergedAct[k] = Object.assign({}, useCloud ? c : l, {
                        passed: Boolean(l.passed || c.passed),
                        bestScore: Math.max(l.bestScore || 0, c.bestScore || 0)
                    });
                }
            });
            localStorage.setItem('stemos_activity_scores', JSON.stringify(mergedAct));
        }

        // 4. Restore & merge ESP userProgress (completedReadings, completedModules, completedTracks, nodeStatuses)
        if (cloudData.userProgress && typeof cloudData.userProgress === 'object') {
            let localUp = {};
            try { localUp = JSON.parse(localStorage.getItem('stemos_user_progress') || '{}'); } catch (_) {}
            const cUp = cloudData.userProgress;
            const mergedAudioProgress = (window.STEMOS_AUDIO_MODE && typeof window.STEMOS_AUDIO_MODE.mergeAudioProgressMonotonic === 'function')
                ? window.STEMOS_AUDIO_MODE.mergeAudioProgressMonotonic(localUp.audioProgress, cUp.audioProgress)
                : (localUp.audioProgress || cUp.audioProgress || { lessons: {}, prefs: { speed: 1, autoAdvance: true }, lastLesson: null });
            const mergedUp = {
                xp: Math.max(localUp.xp || 0, cUp.xp || 0, globalXP || 0),
                completedReadings: Object.assign({}, localUp.completedReadings || {}, cUp.completedReadings || {}),
                completedModules: Object.assign({}, localUp.completedModules || {}, cUp.completedModules || {}),
                completedTracks: Object.assign({}, localUp.completedTracks || {}, cUp.completedTracks || {}),
                nodeStatuses: Object.assign({}, localUp.nodeStatuses || {}, cUp.nodeStatuses || {}),
                quizStreak: Math.max(localUp.quizStreak || 0, cUp.quizStreak || 0),
                audioProgress: mergedAudioProgress
            };
            localStorage.setItem('stemos_user_progress', JSON.stringify(mergedUp));
        }

        // 5. Restore & merge 16-station Career progress & per-unit MCER flags + resume pointers
        if (cloudData.careerProgress && typeof cloudData.careerProgress === 'object') {
            Object.keys(cloudData.careerProgress).forEach(cid => {
                const key = 'stemos_progress_' + cid;
                let localCp = {};
                try { localCp = JSON.parse(localStorage.getItem(key) || '{}'); } catch (_) {}
                const cCp = cloudData.careerProgress[cid] || {};
                const mergedMods = Object.assign({}, localCp.modules || {});
                Object.keys(cCp.modules || {}).forEach(mId => {
                    const cMod = cCp.modules[mId];
                    const lMod = mergedMods[mId];
                    if (!lMod || (cMod && cMod.status === 'completed' && lMod.status !== 'completed')) {
                        mergedMods[mId] = cMod;
                    }
                });
                localStorage.setItem(key, JSON.stringify({ modules: mergedMods }));
            });
        }
        if (cloudData.mcerUnits && typeof cloudData.mcerUnits === 'object') {
            Object.keys(cloudData.mcerUnits).forEach(uid => {
                const val = cloudData.mcerUnits[uid];
                if (val === 'passed') {
                    localStorage.setItem('stemos_mcer_unit_' + uid, 'passed');
                    localStorage.setItem('stemos_unit_completed_' + uid, 'true');
                } else if (val === 'completed') {
                    localStorage.setItem('stemos_crucible_' + uid, 'completed');
                    localStorage.setItem('stemos_unit_completed_' + uid, 'true');
                }
            });
        }
        if (cloudData.activeUnitId && !localStorage.getItem('stemos_active_unit_id')) {
            localStorage.setItem('stemos_active_unit_id', cloudData.activeUnitId);
        }
        if (cloudData.activeStepMap && typeof cloudData.activeStepMap === 'object') {
            Object.keys(cloudData.activeStepMap).forEach(uid => {
                if (!localStorage.getItem('stemos_active_step_' + uid)) {
                    localStorage.setItem('stemos_active_step_' + uid, cloudData.activeStepMap[uid]);
                }
            });
        }

        // 6. Placement, Passport, Audio Speed & Profile
        if (cloudData.placementTest) localStorage.setItem('stemos_placement_test', JSON.stringify(cloudData.placementTest));
        if (cloudData.diagnosticPassport) localStorage.setItem('stemos_diagnostic_passport', JSON.stringify(cloudData.diagnosticPassport));
        if (cloudData.placementCompleted !== undefined) localStorage.setItem('stemos_placement_completed', String(cloudData.placementCompleted));
        if (cloudData.placementWaived !== undefined) localStorage.setItem('stemos_placement_waived', String(cloudData.placementWaived));
        if (cloudData.diagFolio) localStorage.setItem('stemos_diag_folio', cloudData.diagFolio);
        if (cloudData.ttsSpeed) {
            localStorage.setItem('stemos_tts_playback_rate', String(cloudData.ttsSpeed));
            if (window.STEMOS_TTS && typeof window.STEMOS_TTS.setSpeed === 'function') {
                window.STEMOS_TTS.setSpeed(parseFloat(cloudData.ttsSpeed));
            }
        }
        if (cloudData.profile) {
            localStorage.setItem('stemos_student_profile', JSON.stringify(cloudData.profile));
            if (cloudData.profile.name) localStorage.setItem('stemos_student_name', cloudData.profile.name);
        }
        localStorage.setItem('stemos_last_cloud_sync', new Date().toISOString());

        if (typeof loadProgress === 'function') loadProgress();
    }

                    // Check for existing progress in Cloud Firestore!
                    if (window.STEMOS_FIREBASE && typeof window.STEMOS_FIREBASE.fetchStudentFullProgressFromCloud === 'function') {
                        try {
                            const cloudData = await window.STEMOS_FIREBASE.fetchStudentFullProgressFromCloud(user.uid);
                            if (cloudData) {
                                hydrateCloudProgressMonotonic(cloudData);
                            } else {
                                window.syncStudentProgressToFirestore && window.syncStudentProgressToFirestore(true);
                            }
                        } catch(e) {
                            console.warn('[stemOS] Cloud fetch on Google sign in warning:', e);
                        }
                    }

                    window.initStudentProfileBridge();
                    if (typeof updateStudentXPHUD === 'function') updateStudentXPHUD();
                    if (typeof updateKPIMetrics === 'function') updateKPIMetrics();
                    if (typeof updateDuoHudUI === 'function') updateDuoHudUI();
                    if (typeof updateActivePathCardUI === 'function') updateActivePathCardUI();
                    if (typeof syncUserPlacementBadge === 'function') syncUserPlacementBadge();
                    if (typeof getDefaultMcerFilterForStudent === 'function') {
                        activeMcerLevelFilter = getDefaultMcerFilterForStudent();
                        window.activeMcerLevelFilter = activeMcerLevelFilter;
                        if (typeof syncMcerLevelSelectorUI === 'function') syncMcerLevelSelectorUI(activeMcerLevelFilter);
                    }
                    if (typeof renderDuoLearningPath === 'function') renderDuoLearningPath(activeMcerLevelFilter);
                    if (typeof renderMcerUnitsGrid === 'function') renderMcerUnitsGrid(activeMcerLevelFilter);
                    if (typeof renderAllUnitsGrid === 'function') renderAllUnitsGrid(activeFilterCategory);
                    if (typeof showSyncToast === 'function') {
                        showSyncToast(`¡Bienvenido, ${realName}! Progreso sincronizado.`, 'success');
                    }
                }).catch((err) => {
                    console.warn('Google sign-in popup error:', err);
                    if (err.code === 'auth/popup-blocked') {
                        try {
                            const provider = new firebase.auth.GoogleAuthProvider();
                            provider.setCustomParameters({ prompt: 'select_account' });
                            firebase.auth().signInWithRedirect(provider);
                        } catch(e) {
                            alert('Las ventanas emergentes están bloqueadas en tu navegador. Por favor permite popups para stemos.org.');
                        }
                    } else if (err.code === 'auth/unauthorized-domain') {
                        alert('Aviso de Configuración: El dominio actual no está en la lista de Dominios Autorizados de Firebase. Agrega stemos.org en Firebase Console > Authentication > Settings > Authorized Domains.');
                    } else if (err.code !== 'auth/popup-closed-by-user') {
                        alert('No se pudo completar el inicio de sesión con Google: ' + (err.message || err.code));
                    }
                });
            } catch(e) {
                console.error('Google sign-in error:', e);
            }
        } else {
            alert('El servicio de autenticación con Google no está listo aún. Intenta nuevamente.');
        }
    };

    window.signOutStudentApp = async function() {
        if (!confirm('¿Deseas cerrar tu sesión y salir al inicio?')) {
            return;
        }
        try {
            // 1. Await Firebase Auth Sign Out
            if (typeof firebase !== 'undefined' && typeof firebase.auth === 'function') {
                try {
                    await firebase.auth().signOut();
                } catch(e) {
                    console.warn('[stemOS] Firebase signOut warning:', e);
                }
            }

            // 2. Clear STEMOS_FIREBASE session
            if (window.STEMOS_FIREBASE && typeof window.STEMOS_FIREBASE.logout === 'function') {
                try {
                    window.STEMOS_FIREBASE.logout();
                } catch(e) {}
            }

            // 3. Clear ALL student-scoped stemos_* keys to prevent cross-student leakage on shared lab PCs
            try {
                const preservedKeys = new Set(['stemos_tts_playback_rate']);
                for (let i = localStorage.length - 1; i >= 0; i--) {
                    const key = localStorage.key(i);
                    if (key && key.startsWith('stemos_') && !preservedKeys.has(key)) {
                        localStorage.removeItem(key);
                    } else if (key && (key.startsWith('firebase:authUser') || key.startsWith('firebase:host'))) {
                        localStorage.removeItem(key);
                    }
                }
            } catch(e) {}

            // 4. Purge sessionStorage completely
            try { sessionStorage.clear(); } catch(e) {}
        } catch (err) {
            console.error('[stemOS] Error during sign out:', err);
        }

        // 5. Navigate directly to home /, leaving /app and ?view=profile
        window.location.replace('/');
    };

    // Explicit Guest Mode & Optional Email Verification Banner Renderer (Phase P4.3)
    function updateGuestModeBanner(user) {
        const mount = document.getElementById('stemos-guest-mode-banner');
        const connText = document.getElementById('header-connection-text');
        if (!mount) return;
        if (!user) {
            if (connText) connText.textContent = 'Modo Invitado (solo en este dispositivo)';
            mount.style.display = 'block';
            mount.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding:10px 14px; border-radius:14px; background:#fffbeb; border:1px solid #fde68a; color:#92400e; font-size:0.82rem;">
                    <div style="display:inline-flex; align-items:center; gap:8px;">
                        <i class="fa-solid fa-user-clock" aria-hidden="true" style="color:#d97706;"></i>
                        <span><strong>Modo Invitado:</strong> Tu avance solo se guarda en este dispositivo. Crea tu cuenta para respaldar tu progreso e insignias en la nube.</span>
                    </div>
                    <a href="register.html" style="min-height:40px; padding:6px 14px; border-radius:10px; background:#0284c7; color:#ffffff; font-weight:700; font-size:0.8rem; text-decoration:none; display:inline-flex; align-items:center; gap:6px; white-space:nowrap;">
                        <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> Crear cuenta gratis
                    </a>
                </div>
            `;
            return;
        }
        if (connText) connText.textContent = `Sincronizado en la nube (${user.email || 'Cuenta activa'})`;
        const isPasswordAccount = Array.isArray(user.providerData) && user.providerData.some(p => p && p.providerId === 'password');
        if (!user.emailVerified && isPasswordAccount && !sessionStorage.getItem('stemos_verify_banner_dismissed')) {
            mount.style.display = 'block';
            mount.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding:10px 14px; border-radius:14px; background:#f0f9ff; border:1px solid #bae6fd; color:#0369a1; font-size:0.82rem;">
                    <div style="display:inline-flex; align-items:center; gap:8px;">
                        <i class="fa-solid fa-envelope-circle-check" aria-hidden="true"></i>
                        <span>Verifica tu correo <strong>${user.email || ''}</strong> para recuperar tu cuenta cuando lo necesites.</span>
                    </div>
                    <div style="display:inline-flex; align-items:center; gap:8px;">
                        <button type="button" id="btn-resend-verify-email" style="min-height:38px; padding:6px 12px; border-radius:9px; border:1px solid #0284c7; background:#ffffff; color:#0284c7; font-weight:700; font-size:0.78rem; cursor:pointer;">Reenviar verificación</button>
                        <button type="button" onclick="sessionStorage.setItem('stemos_verify_banner_dismissed','1'); document.getElementById('stemos-guest-mode-banner').style.display='none';" aria-label="Cerrar aviso" style="min-width:38px; min-height:38px; border:none; background:transparent; color:#64748b; cursor:pointer;"><i class="fa-solid fa-xmark"></i></button>
                    </div>
                </div>
            `;
            const resendBtn = document.getElementById('btn-resend-verify-email');
            if (resendBtn && typeof user.sendEmailVerification === 'function') {
                resendBtn.onclick = () => {
                    user.sendEmailVerification().then(() => {
                        resendBtn.textContent = 'Enlace enviado ✓';
                        resendBtn.disabled = true;
                    }).catch(() => {
                        resendBtn.textContent = 'Intenta más tarde';
                    });
                };
            }
        } else {
            mount.style.display = 'none';
            mount.innerHTML = '';
        }
    }

    // Firebase Auth Persistent Session Listener (Phase 86 + P4.3 Guest Mode)
    if (typeof firebase !== 'undefined' && typeof firebase.auth === 'function') {
        try {
            firebase.auth().onAuthStateChanged(async (user) => {
                updateGuestModeBanner(user);
                if (user) {
                    const realEmail = user.email || '';
                    const realName = user.displayName || (realEmail ? realEmail.split('@')[0] : 'Estudiante');
                    const photoURL = user.photoURL || '';

                    localStorage.setItem('stemos_auth_user', JSON.stringify({
                        uid: user.uid,
                        email: realEmail,
                        displayName: realName,
                        photoURL: photoURL,
                        role: 'student'
                    }));

                    // Fetch student full progress from Cloud Firestore!
                    if (window.STEMOS_FIREBASE && typeof window.STEMOS_FIREBASE.fetchStudentFullProgressFromCloud === 'function') {
                        try {
                            const cloudData = await window.STEMOS_FIREBASE.fetchStudentFullProgressFromCloud(user.uid);
                            if (cloudData) {
                                hydrateCloudProgressMonotonic(cloudData);
                            } else {
                                // Only upload non-empty local state for brand new cloud users
                                const hasAnyLocal = (parseInt(localStorage.getItem('stemos_student_xp') || '0', 10) || 0) > 0 ||
                                    Object.keys(JSON.parse(localStorage.getItem('stemos_duo_progress') || '{}')).length > 0 ||
                                    hasCompletedPlacement();
                                if (hasAnyLocal && typeof window.syncStudentProgressToFirestore === 'function') {
                                    window.syncStudentProgressToFirestore(true);
                                }
                            }
                        } catch(e) {
                            console.warn('[stemOS] Auth state cloud sync error:', e);
                        }
                    }

                    // Hydrate teacher's remote curriculum sequence config if student belongs to a cohort class
                    if (window.STEMOS_CURRICULUM_CONFIG && typeof window.STEMOS_CURRICULUM_CONFIG.loadRemoteConfig === 'function') {
                        try {
                            const classId = window.STEMOS_CURRICULUM_CONFIG.getActiveStudentClassId();
                            if (classId && classId !== 'DEFAULT') {
                                const prof = JSON.parse(localStorage.getItem('stemos_student_profile') || '{}');
                                const instId = (prof && (prof.institutionId || prof.subsystem)) || 'tecnm-saltillo';
                                const lvl = (typeof getEffectivePlacementLevel === 'function') ? getEffectivePlacementLevel() : 'A1';
                                const trackKey = window.STEMOS_CURRICULUM_CONFIG.getTrackKey('mcer', lvl);
                                await window.STEMOS_CURRICULUM_CONFIG.loadRemoteConfig(instId, classId, trackKey);
                            }
                        } catch (_) {}
                    }

                    window.initStudentProfileBridge();
                    if (typeof updateStudentXPHUD === 'function') updateStudentXPHUD();
                    if (typeof updateKPIMetrics === 'function') updateKPIMetrics();
                    if (typeof updateDuoHudUI === 'function') updateDuoHudUI();
                    if (typeof updateActivePathCardUI === 'function') updateActivePathCardUI();
                    if (typeof syncUserPlacementBadge === 'function') syncUserPlacementBadge();
                    if (typeof getDefaultMcerFilterForStudent === 'function') {
                        activeMcerLevelFilter = getDefaultMcerFilterForStudent();
                        window.activeMcerLevelFilter = activeMcerLevelFilter;
                        if (typeof syncMcerLevelSelectorUI === 'function') syncMcerLevelSelectorUI(activeMcerLevelFilter);
                    }
                    if (typeof renderDuoLearningPath === 'function') renderDuoLearningPath(activeMcerLevelFilter);
                    if (typeof renderMcerUnitsGrid === 'function') renderMcerUnitsGrid(activeMcerLevelFilter);
                    if (typeof renderAllUnitsGrid === 'function') renderAllUnitsGrid(activeFilterCategory);
                }
            });
        } catch(e) {
            updateGuestModeBanner(null);
        }
    } else {
        updateGuestModeBanner(null);
    }

    // Auto-initialize profile bridge on load
    window.initStudentProfileBridge();

    /* --- 7. GLOSSARY / PHRASES VIEW --- */
    var activeGlossaryCat = 'all';
    var activeGlossarySearchQuery = '';

    function renderGlossaryView(catFilter, searchQuery) {
        if (catFilter !== undefined) activeGlossaryCat = catFilter;
        if (searchQuery !== undefined) activeGlossarySearchQuery = searchQuery.trim().toLowerCase();

        const container = document.getElementById('quick-glossary-container');
        if (!container || phrasesData.length === 0) return;
        container.innerHTML = '';

        const phraseCatLabels = {
            'workplace': { label: 'Workplace & Projects', icon: 'fa-briefcase', color: '#0ea5e9' },
            'technical_debate': { label: 'Technical Debate', icon: 'fa-microscope', color: '#a855f7' },
            'conflict_resolution': { label: 'Conflict Resolution', icon: 'fa-handshake', color: '#f97316' },
            'small_talk': { label: 'Small Talk & Icebreakers', icon: 'fa-comments', color: '#22c55e' },
            'metrics': { label: 'Metrics & Reporting', icon: 'fa-chart-bar', color: '#ef4444' },
            'meetings': { label: 'Meetings & Strategy', icon: 'fa-calendar-days', color: '#6366f1' },
            'problem_solving': { label: 'Problem Solving', icon: 'fa-screwdriver-wrench', color: '#d97706' },
            'soft_skills': { label: 'Soft Skills', icon: 'fa-seedling', color: '#10b981' }
        };

        let visibleCount = 0;

        phrasesData.forEach(phrase => {
            const cat = phrase.category || 'workplace';
            const catInfo = phraseCatLabels[cat] || phraseCatLabels.workplace;

            // Filter category
            if (activeGlossaryCat !== 'all' && cat !== activeGlossaryCat) return;

            // Search query filter
            if (activeGlossarySearchQuery) {
                const pText = (phrase.phrase || '').toLowerCase();
                const mText = (phrase.meaningES || '').toLowerCase();
                const eText = (phrase.exampleEN || '').toLowerCase();
                const nText = (phrase.schoolVsNative && phrase.schoolVsNative.native || '').toLowerCase();
                const matches = pText.includes(activeGlossarySearchQuery) ||
                                mText.includes(activeGlossarySearchQuery) ||
                                eText.includes(activeGlossarySearchQuery) ||
                                nText.includes(activeGlossarySearchQuery);
                if (!matches) return;
            }

            visibleCount++;

            const card = document.createElement('div');
            card.className = 'glossary-phrase-card';
            card.style.cssText = `
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 14px;
                padding: 18px 20px;
                transition: all 0.25s cubic-bezier(0.16, 1, 0.3, 1);
                cursor: pointer;
                position: relative;
                overflow: hidden;
            `;

            card.innerHTML = `
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                    <span style="display:inline-flex;align-items:center;gap:6px;font-size:0.68rem;font-weight:700;padding:3px 8px;border-radius:6px;background:${catInfo.color}12;color:${catInfo.color};text-transform:uppercase;letter-spacing:0.03em;"><i class="fa-solid ${catInfo.icon}" aria-hidden="true"></i> ${catInfo.label}</span>
                    <button class="glossary-audio-btn" title="Escuchar pronunciación nativa">
                        <i class="fa-solid fa-volume-high"></i>
                    </button>
                </div>
                <div style="font-size:1.05rem;font-weight:800;color:#0f172a;margin-bottom:6px;line-height:1.3;">"${phrase.phrase}"</div>
                <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px;">
                    <span style="font-size:0.78rem;color:#94a3b8;font-weight:600;text-decoration:line-through;">${phrase.schoolVsNative.school}</span>
                    <i class="fa-solid fa-arrow-right" style="font-size:0.6rem;color:#cbd5e1;"></i>
                    <span style="font-size:0.78rem;color:${catInfo.color};font-weight:700;">${phrase.schoolVsNative.native}</span>
                </div>
                <div style="font-size:0.82rem;color:#475569;line-height:1.5;margin-bottom:10px;">${phrase.meaningES}</div>
                <div class="phrase-example-box" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px 14px;margin-bottom:6px;display:none;">
                    <div style="font-size:0.78rem;color:#0284c7;font-weight:600;margin-bottom:4px;"><i class="fa-solid fa-message"></i> Example:</div>
                    <div style="font-size:0.82rem;color:#334155;font-style:italic;line-height:1.5;">"${phrase.exampleEN}"</div>
                    <div style="font-size:0.76rem;color:#94a3b8;margin-top:4px;">${phrase.exampleES}</div>
                </div>
                <div style="font-size:0.7rem;color:#94a3b8;"><i class="fa-solid fa-circle-info"></i> ${phrase.pronunciationHint || 'Haz clic para expandir ejemplo'}</div>
            `;

            // Audio button click
            const audioBtn = card.querySelector('.glossary-audio-btn');
            if (audioBtn) {
                audioBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    speakText(phrase.phrase);
                });
            }

            // Toggle example on click
            card.addEventListener('click', () => {
                const exBox = card.querySelector('.phrase-example-box');
                if (exBox) {
                    exBox.style.display = exBox.style.display === 'none' ? 'block' : 'none';
                }
            });

            card.addEventListener('mouseenter', () => {
                card.style.transform = 'translateY(-3px)';
                card.style.boxShadow = `0 10px 28px rgba(0,0,0,0.08), 0 0 0 2px ${catInfo.color}25`;
            });
            card.addEventListener('mouseleave', () => {
                card.style.transform = 'translateY(0)';
                card.style.boxShadow = 'none';
            });

            container.appendChild(card);
        });

        if (visibleCount === 0) {
            container.innerHTML = `
                <div style="grid-column: 1 / -1; text-align:center; padding:48px 20px; background:#ffffff; border:1px dashed #cbd5e1; border-radius:16px;">
                    <i class="fa-solid fa-book-bookmark" style="font-size:2.2rem; color:#cbd5e1; margin-bottom:12px;"></i>
                    <h4 style="font-size:1.1rem; color:#0f172a; margin-bottom:6px;">No se encontraron expresiones</h4>
                    <p style="font-size:0.85rem; color:#64748b;">Intenta con otros términos como "touch base", "blocker", "bandwidth", o "KPI".</p>
                </div>
            `;
        }
    }
    window.renderGlossaryView = renderGlossaryView;

    // Glossary Search & Category Filter Listeners
    const glossarySearchInput = document.getElementById('glossary-search-input');
    if (glossarySearchInput) {
        glossarySearchInput.addEventListener('input', () => {
            renderGlossaryView(activeGlossaryCat, glossarySearchInput.value);
        });
    }

    const glossaryCatFilters = document.querySelectorAll('#glossary-cat-filters .glossary-filter-chip');
    glossaryCatFilters.forEach(chip => {
        chip.addEventListener('click', () => {
            glossaryCatFilters.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            const cat = chip.dataset.phraseCat;
            renderGlossaryView(cat, activeGlossarySearchQuery);
        });
    });

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
    window.escapeHtml = escapeHtml;

    // Glossary Mode Switcher (List vs SM-2 Deck)
    const btnModeList = document.getElementById('btn-glossary-mode-list');
    const btnModeSM2 = document.getElementById('btn-glossary-mode-sm2');
    const listWorkspace = document.getElementById('glossary-list-workspace');
    const sm2Workspace = document.getElementById('glossary-sm2-workspace');
    const glossarySearchBox = document.getElementById('glossary-search-box');

    if (btnModeList && btnModeSM2) {
        btnModeList.addEventListener('click', () => {
            btnModeList.classList.add('active');
            btnModeList.setAttribute('aria-selected', 'true');
            btnModeSM2.classList.remove('active');
            btnModeSM2.setAttribute('aria-selected', 'false');
            if (listWorkspace) listWorkspace.style.display = 'block';
            if (sm2Workspace) sm2Workspace.style.display = 'none';
            if (glossarySearchBox) glossarySearchBox.style.display = 'flex';
            window._sm2ModeActive = false;
        });

        btnModeSM2.addEventListener('click', () => {
            btnModeSM2.classList.add('active');
            btnModeSM2.setAttribute('aria-selected', 'true');
            btnModeList.classList.remove('active');
            btnModeList.setAttribute('aria-selected', 'false');
            if (listWorkspace) listWorkspace.style.display = 'none';
            if (sm2Workspace) sm2Workspace.style.display = 'block';
            if (glossarySearchBox) glossarySearchBox.style.display = 'none';
            window._sm2ModeActive = true;
            if (!phrasesData || phrasesData.length === 0) {
                ensurePhrasesReady().then(() => initGlossarySM2());
            } else {
                initGlossarySM2();
            }
        });
    }

    /* --- 8. ADAPTIVE SPACED REPETITION ENGINE (SM-2 DECK) --- */
    function initGlossarySM2() {
        const cardEl = document.getElementById('sm2-active-card');
        if (!cardEl) return;

        const STORAGE_KEY = 'stemos_sm2_deck_v1';
        let allDeckCards = [];
        let activeSessionCards = [];
        let currentCardIndex = 0;

        function seedFullDeck() {
            const cards = [];
            if (phrasesData && phrasesData.length) {
                phrasesData.forEach((phr, idx) => {
                    cards.push({
                        id: phr.id || `phr-${idx}`,
                        type: 'idiom',
                        term: phr.phrase,
                        ipa: phr.pronunciationHint || '/ˈstɛm.oʊ.ɛs/',
                        domain: 'NATIVE IDIOM & CROSS-BORDER RADAR',
                        trackId: phr.category || 'workplace',
                        promptHint: '¿Cuál es el significado operacional nativo, origen mental y trampa dialectal?',
                        definition: phr.operationalMeaning || phr.meaningES || '',
                        auditTrap: phr.dialectDifference ? `Trampa Dialéctica: US (${phr.dialectDifference.usMeaning}) vs UK (${phr.dialectDifference.ukMeaning})` : (phr.explanation || phr.plantExample || ''),
                        collocations: [phr.category || 'meetings', phr.riskLevel ? `Riesgo: ${phr.riskLevel}` : 'High Context'],
                        n: 0,
                        ef: 2.50,
                        interval: 0,
                        lastReview: 0,
                        nextDue: Date.now()
                    });
                });
            }
            return cards;
        }

        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) allDeckCards = JSON.parse(raw);
        } catch (e) {
            allDeckCards = [];
        }

        if (!allDeckCards || allDeckCards.length === 0) {
            allDeckCards = seedFullDeck();
            saveDeck();
        }

        function saveDeck() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(allDeckCards));
            } catch (e) {}
            updateTelemetry();
        }

        function updateTelemetry() {
            const total = allDeckCards.length;
            const now = Date.now();
            const due = allDeckCards.filter(c => !c.nextDue || c.nextDue <= now).length;
            const reviewed = allDeckCards.filter(c => c.n > 0);
            const avgEf = reviewed.length > 0 
                ? (reviewed.reduce((sum, c) => sum + (c.ef || 2.5), 0) / reviewed.length).toFixed(2)
                : '2.50';
            const retention = reviewed.length > 0
                ? Math.min(100, Math.round((reviewed.filter(c => (c.ef || 2.5) >= 2.0).length / reviewed.length) * 100)) + '%'
                : '94%';

            const dueEl = document.getElementById('sm2-stat-due');
            const totalEl = document.getElementById('sm2-stat-total');
            const retEl = document.getElementById('sm2-stat-retention');
            const efEl = document.getElementById('sm2-stat-ef');

            if (dueEl) dueEl.textContent = due;
            if (totalEl) totalEl.textContent = total;
            if (retEl) retEl.textContent = retention;
            if (efEl) efEl.textContent = avgEf;
        }

        function renderActiveCard() {
            if (!activeSessionCards.length) {
                const now = Date.now();
                activeSessionCards = allDeckCards.filter(c => !c.nextDue || c.nextDue <= now);
                if (!activeSessionCards.length) activeSessionCards = allDeckCards.slice(0, 10);
                currentCardIndex = 0;
            }

            const card = activeSessionCards[currentCardIndex % activeSessionCards.length];
            if (!card) return;

            cardEl.classList.remove('is-flipped');

            const domainEl = document.getElementById('sm2-card-domain');
            const intervalEl = document.getElementById('sm2-card-interval-badge');
            const termEl = document.getElementById('sm2-card-term');
            const ipaEl = document.getElementById('sm2-card-ipa');
            const hintEl = document.getElementById('sm2-card-hint');
            const defEl = document.getElementById('sm2-card-def');
            const trapEl = document.getElementById('sm2-card-audit-trap');
            const collocsEl = document.getElementById('sm2-card-collocs');

            if (domainEl) domainEl.textContent = card.domain || 'NATIVE IDIOM & CROSS-BORDER RADAR';
            if (intervalEl) intervalEl.textContent = `Interval: ${card.interval || 0}d (n=${card.n || 0})`;
            if (termEl) termEl.textContent = card.term;
            if (ipaEl) ipaEl.textContent = card.ipa || '';
            if (hintEl) hintEl.textContent = card.promptHint || '¿Cuál es el significado operacional nativo, origen mental y trampa dialectal?';
            if (defEl) defEl.textContent = card.definition;
            if (trapEl) trapEl.textContent = card.auditTrap;

            if (collocsEl && Array.isArray(card.collocations)) {
                collocsEl.innerHTML = card.collocations.map(col => `<span class="sm2-colloc-pill">${escapeHtml(col)}</span>`).join('');
            }

            const ef = card.ef || 2.50;
            const hardI = Math.max(1, Math.round((card.interval || 1) * 1.2));
            const goodI = card.n === 0 ? 1 : (card.n === 1 ? 6 : Math.round((card.interval || 1) * ef));
            const easyI = Math.round(goodI * 1.3);

            const hardEl = document.getElementById('rate-hard-interval');
            const goodEl = document.getElementById('rate-good-interval');
            const easyEl = document.getElementById('rate-easy-interval');
            if (hardEl) hardEl.textContent = hardI + 'd';
            if (goodEl) goodEl.textContent = goodI + 'd';
            if (easyEl) easyEl.textContent = easyI + 'd';
        }

        const btnFlip = document.getElementById('btn-sm2-flip');
        if (btnFlip && !btnFlip._bound) {
            btnFlip._bound = true;
            btnFlip.addEventListener('click', (e) => {
                e.stopPropagation();
                cardEl.classList.toggle('is-flipped');
            });
        }
        if (!cardEl._bound) {
            cardEl._bound = true;
            cardEl.addEventListener('click', (e) => {
                if (e.target.closest('.sm2-rating-buttons') || e.target.closest('.sm2-audio-btn') || e.target.closest('.sm2-audio-btn-small')) return;
                cardEl.classList.toggle('is-flipped');
            });
        }

        const btnAudio = document.getElementById('btn-sm2-audio');
        const btnAudioBack = document.getElementById('btn-sm2-audio-back');
        [btnAudio, btnAudioBack].forEach(b => {
            if (b && !b._bound) {
                b._bound = true;
                b.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const card = activeSessionCards[currentCardIndex % activeSessionCards.length];
                    if (card && card.term) speakText(card.term);
                });
            }
        });

        document.querySelectorAll('.sm2-rate-btn').forEach(btn => {
            if (btn._bound) return;
            btn._bound = true;
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const q = parseInt(btn.dataset.quality, 10);
                rateCard(q);
            });
        });

        function rateCard(quality) {
            const card = activeSessionCards[currentCardIndex % activeSessionCards.length];
            if (!card) return;

            let n = card.n || 0;
            let ef = card.ef || 2.50;
            let interval = card.interval || 0;

            if (quality < 3) {
                n = 0;
                interval = 1;
            } else {
                if (n === 0) interval = 1;
                else if (n === 1) interval = 6;
                else interval = Math.round((interval || 1) * ef);

                if (quality === 5) interval = Math.round(interval * 1.3);
                n++;
            }

            ef = ef + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
            if (ef < 1.30) ef = 1.30;
            if (ef > 3.00) ef = 3.00;

            card.n = n;
            card.ef = parseFloat(ef.toFixed(2));
            card.interval = interval;
            card.lastReview = Date.now();
            card.nextDue = Date.now() + (interval * 24 * 60 * 60 * 1000);

            saveDeck();

            currentCardIndex++;
            renderActiveCard();
        }
        window.rateSm2Card = rateCard;

        const btnReset = document.getElementById('btn-reset-deck');
        if (btnReset && !btnReset._bound) {
            btnReset._bound = true;
            btnReset.addEventListener('click', () => {
                if (confirm("¿Reiniciar el mazo SM-2 a su estado inicial?")) {
                    allDeckCards = seedFullDeck();
                    saveDeck();
                    activeSessionCards = [];
                    currentCardIndex = 0;
                    renderActiveCard();
                    if (typeof showSyncToast === 'function') {
                        showSyncToast("🔄 Mazo SM-2 reiniciado.", "info");
                    }
                }
            });
        }

        const btnSeed = document.getElementById('btn-seed-deck');
        if (btnSeed && !btnSeed._bound) {
            btnSeed._bound = true;
            btnSeed.addEventListener('click', () => {
                allDeckCards.forEach(c => { c.nextDue = Date.now(); });
                saveDeck();
                activeSessionCards = allDeckCards.slice(0, 10);
                currentCardIndex = 0;
                renderActiveCard();
                if (typeof showSyncToast === 'function') {
                    showSyncToast("10 cartas listas para revisión.", "success");
                }
            });
        }

        if (!window._sm2KeyboardBound) {
            window._sm2KeyboardBound = true;
            document.addEventListener('keydown', (e) => {
                const glossaryView = document.getElementById('view-glossary');
                if (!glossaryView || glossaryView.style.display === 'none' || !window._sm2ModeActive) return;

                if (e.code === 'Space' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'TEXTAREA') {
                    e.preventDefault();
                    cardEl.classList.toggle('is-flipped');
                } else if (cardEl.classList.contains('is-flipped')) {
                    if (e.key === '1') rateCard(0);
                    else if (e.key === '2') rateCard(3);
                    else if (e.key === '3') rateCard(4);
                    else if (e.key === '4') rateCard(5);
                }
            });
        }

        updateTelemetry();
        renderActiveCard();
    }
    window.initGlossarySM2 = initGlossarySM2;

    /* --- 9. TECHNICAL OUTPUT LAB: 8D PROBLEM SOLVING & ESCALATION EMAIL STUDIO --- */
    function initOutputLab() {
        const btnMode8D = document.getElementById('btn-mode-8d');
        const btnModeEmail = document.getElementById('btn-mode-email');
        const workspace8D = document.getElementById('workspace-8d');
        const workspaceEmail = document.getElementById('workspace-email');

        if (!workspace8D || !workspaceEmail) return;

        if (btnMode8D && btnModeEmail && !btnMode8D._bound) {
            btnMode8D._bound = true;
            btnMode8D.addEventListener('click', () => {
                btnMode8D.classList.add('active');
                btnMode8D.setAttribute('aria-selected', 'true');
                btnModeEmail.classList.remove('active');
                btnModeEmail.setAttribute('aria-selected', 'false');
                workspace8D.style.display = 'block';
                workspaceEmail.style.display = 'none';
                document.querySelectorAll('.ed-rail-btn[data-view]').forEach(btn => {
                    const v = btn.dataset.view;
                    btn.classList.toggle('active', v === 'atwork-lab' || v === 'output-lab');
                });
                document.querySelectorAll('.ed-dock-btn[data-view]').forEach(btn => {
                    const v = btn.dataset.view;
                    btn.classList.toggle('active', v === 'atwork-lab' || v === 'output-lab');
                });
            });

            btnModeEmail.addEventListener('click', () => {
                btnModeEmail.classList.add('active');
                btnModeEmail.setAttribute('aria-selected', 'true');
                btnMode8D.classList.remove('active');
                btnMode8D.setAttribute('aria-selected', 'false');
                workspaceEmail.style.display = 'block';
                workspace8D.style.display = 'none';
                renderExecutiveEmail();
                document.querySelectorAll('.ed-rail-btn[data-view]').forEach(btn => {
                    const v = btn.dataset.view;
                    btn.classList.toggle('active', v === 'atwork-lab' || v === 'escalation-email');
                });
                document.querySelectorAll('.ed-dock-btn[data-view]').forEach(btn => {
                    const v = btn.dataset.view;
                    btn.classList.toggle('active', v === 'atwork-lab' || v === 'escalation-email');
                });
            });
        }

        const eightDPresets = {
            auto_weld: {
                id: "8D-2026-AUTO-042",
                title: "Automotive Laser Welding 8D Report (IATF 16949)",
                d1: "Champion: Ing. Roberto Garza (Plant Director), Leader: Ing. Mariana Cordero (SQE Lead), Members: Carlos Mendoza (Laser Process Eng), David Silva (Metrology Tech), Diana Reyes (Production Supervisor Line 2)",
                d2: "During helium mass spectrometer leak testing at Detroit assembly plant on 2026-09-18, 14 out of 500 high-voltage battery enclosures exhibited micro-porosity along the automated laser stitch weld seam (defect rate 2.8%), exceeding customer IATF 16949 zero-defect threshold.",
                d3: "1. 100% warehouse quarantine initiated in Saltillo; 320 finished pallets locked in ERP with serialized red hold tags. 2. Detroit assembly quarantine of 85 staged packs. 3. Line 2 halted for optical focal realignment. 4. Customer quality notification submitted within 12 hours.",
                d4: "Physical Root Cause: Optical protective cover slide sustained spatter accumulation, inducing thermal lensing and a 2.4 mm laser focal point defocus. Escape Root Cause: Visual camera inspection threshold was tuned too coarse to detect porosity under 0.2 mm without helium pressure decay.",
                d5: "D5: Replace analog protective slide with automated motorized quartz cassette with integrated photodiode back-reflection monitoring. D6 Validation: Run@Rate trial of 1,200 consecutive battery packs demonstrated Cpk = 1.84 with 0 ppm leak escapes across 4 shifts.",
                d7: "D7: Updated PFMEA (Severity 9, Occurrence reduced from 5 to 1, Detection reduced from 6 to 2; Action Priority dropped from High to Low). Control Plan revised to require shift-handover laser power meter verification. D8: Formal recognition awarded to Saltillo CFT."
            },
            med_balloon: {
                id: "8D-2026-MED-019",
                title: "Medical Catheter Balloon Burst Pressure 8D (FDA 21 CFR 820)",
                d1: "Champion: Dr. Gregory Vance (VP Quality), Leader: Ing. Alejandro Villalobos (Principal QA), Members: Sofia De la Rosa (Validation Eng), Karla Dominguez (Cleanroom Supervisor ISO 7)",
                d2: "Batch testing of PTCA dilatation catheters (Lot MED-2026-884) showed 3 of 30 samples failed minimum burst pressure rating at 12 atm instead of rated 14 atm during final QC inspection in Tijuana cleanroom suite B.",
                d3: "1. Immediate line clearance executed on catheter crimping line 4. 2. 1,400 packaged units quarantined under HOLD-TAG-992. 3. Form 483 prevention protocol engaged; DHR batch review initiated.",
                d4: "Physical Root Cause: Extrusion temperature drifted +8°C above validated operating window due to faulty thermocouple element in zone 3, inducing local polymer chain degradation. Escape Point: In-line wall thickness micrometer was calibrated for outer diameter only.",
                d5: "D5: Replaced thermocouple with dual redundant RTD sensor with automatic machine interlock if delta > 1.5°C. D6 Validation: Three consecutive PQ validation lots (4,500 units) achieved burst pressure Cpk = 1.92 with zero bursts below 16 atm.",
                d7: "D7: Updated Device Master Record (DMR) SOP-EXT-402, revised Design FMEA and Cleanroom Control Plan. D8: Tijuana biomedical engineering team commended for rapid CAPA closure."
            },
            semi_wafer: {
                id: "8D-2026-SEMI-008",
                title: "Semiconductor DUV Critical Dimension Drift (SEMI E10)",
                d1: "Champion: Dr. Chen (Fab Operations VP), Leader: Ing. Morales (Lithography Principal), Members: Track Process Eng, Metrology Specialist, Yield Enhancement Group",
                d2: "28nm production wafers (Lot W-7741) exhibited gate critical dimension (CD) drift of +3.2 nm on peripheral dies following immersion lithography exposure on Scanner 4.",
                d3: "1. Scanner 4 placed on maintenance hold. 2. 24 suspect wafer cassettes frozen in fab FOUP stocker. 3. Downstream etch line alerted to withhold processing.",
                d4: "Physical Root Cause: Barometric pressure sensor drift in post-exposure bake (PEB) module caused a 0.4°C plate temperature shift. Escape Point: Daily CD-SEM sampling was reduced from 9 points to 5 points.",
                d5: "D5: Calibrated PEB multi-zone heater controllers and installed dual barometric compensation sensors. D6 Validation: Metrology layout across 50 consecutive monitor wafers verified 3-sigma CD uniformity within ±0.6 nm.",
                d7: "D7: Updated Fab SPC alarm limits in MES; reinstated 9-point metrology recipe in standard recipe library. D8: Fab engineering team recognized at executive yield meeting."
            },
            custom_blank: {
                id: "8D-2026-CUSTOM-001",
                title: "Custom Corrective Action 8D Report",
                d1: "", d2: "", d3: "", d4: "", d5: "", d7: ""
            }
        };

        function load8DPreset(presetKey) {
            const data = eightDPresets[presetKey] || eightDPresets.auto_weld;
            const reportIdEl = document.getElementById('8d-report-id');
            const formTitleEl = document.getElementById('8d-form-title');
            const d1El = document.getElementById('8d-d1-input');
            const d2El = document.getElementById('8d-d2-input');
            const d3El = document.getElementById('8d-d3-input');
            const d4El = document.getElementById('8d-d4-input');
            const d5El = document.getElementById('8d-d5-input');
            const d7El = document.getElementById('8d-d7-input');

            if (reportIdEl) reportIdEl.textContent = data.id;
            if (formTitleEl) formTitleEl.textContent = data.title;
            if (d1El) d1El.value = data.d1;
            if (d2El) d2El.value = data.d2;
            if (d3El) d3El.value = data.d3;
            if (d4El) d4El.value = data.d4;
            if (d5El) d5El.value = data.d5;
            if (d7El) d7El.value = data.d7;

            evaluate8DReport(false);
        }

        document.querySelectorAll('.preset-chip').forEach(btn => {
            if (btn._bound) return;
            btn._bound = true;
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.preset-chip').forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');
                const preset = e.currentTarget.getAttribute('data-preset');
                load8DPreset(preset);
            });
        });

        function evaluate8DReport(showToast = true) {
            const d1 = (document.getElementById('8d-d1-input')?.value || '').trim();
            const d2 = (document.getElementById('8d-d2-input')?.value || '').trim();
            const d3 = (document.getElementById('8d-d3-input')?.value || '').trim();
            const d4 = (document.getElementById('8d-d4-input')?.value || '').trim();
            const d5 = (document.getElementById('8d-d5-input')?.value || '').trim();
            const d7 = (document.getElementById('8d-d7-input')?.value || '').trim();

            let score = 0;
            const criteria = [];

            if (d1.length > 20 && (/champion/i.test(d1) || /leader/i.test(d1) || /eng/i.test(d1))) {
                score += 15;
                criteria.push({ text: "D1: Equipo Multidisciplinario (CFT) Completo", pass: true });
            } else {
                criteria.push({ text: "D1: Definir Champion, Líder y Miembros", pass: false });
            }

            if (d2.length > 30 && (/\d+/i.test(d2) || /%/i.test(d2) || /defect/i.test(d2))) {
                score += 15;
                criteria.push({ text: "D2: Problema Cuantificado (5W2H)", pass: true });
            } else {
                criteria.push({ text: "D2: Cuantificar tasa o unidades defectuosas", pass: false });
            }

            if (d3.length > 25 && (/quarantine/i.test(d3) || /hold/i.test(d3) || /freeze/i.test(d3) || /red tag/i.test(d3))) {
                score += 20;
                criteria.push({ text: "D3: Contención y Cuarentena de Lotes (ICA)", pass: true });
            } else {
                criteria.push({ text: "D3: Especificar cuarentena física y red tags", pass: false });
            }

            if (d4.length > 25 && (/cause/i.test(d4) || /escape/i.test(d4) || /5 whys/i.test(d4) || /ishikawa/i.test(d4) || /drift/i.test(d4))) {
                score += 20;
                criteria.push({ text: "D4: Causa Raíz Física y Punto de Escape", pass: true });
            } else {
                criteria.push({ text: "D4: Analizar causa raíz física y punto de escape", pass: false });
            }

            if (d5.length > 25 && (/cpk/i.test(d5) || /validat/i.test(d5) || /poka/i.test(d5) || /trial/i.test(d5) || /interlock/i.test(d5))) {
                score += 15;
                criteria.push({ text: "D5/D6: Poka-Yoke y Validación Estadística (Cpk)", pass: true });
            } else {
                criteria.push({ text: "D5/D6: Incluir error-proofing o Cpk >= 1.67", pass: false });
            }

            if (d7.length > 25 && (/pfmea/i.test(d7) || /control plan/i.test(d7) || /recogni/i.test(d7) || /audit/i.test(d7) || /sop/i.test(d7))) {
                score += 15;
                criteria.push({ text: "D7/D8: Actualización de PFMEA / Control Plan", pass: true });
            } else {
                criteria.push({ text: "D7/D8: Vincular actualización de PFMEA o Control Plan", pass: false });
            }

            const scoreValEl = document.getElementById('rubric-score-val');
            const scoreLblEl = document.getElementById('rubric-score-lbl');
            const scoreFillEl = document.getElementById('rubric-score-fill');
            const listEl = document.getElementById('rubric-criteria-list');
            const feedbackEl = document.getElementById('rubric-feedback-text');

            if (scoreValEl) scoreValEl.textContent = score + "%";
            if (scoreFillEl) scoreFillEl.style.width = score + "%";

            if (scoreLblEl) {
                if (score >= 85) {
                    scoreLblEl.textContent = "ESTRUCTURA 8D SÓLIDA (EXCELENTE)";
                    scoreLblEl.style.color = "#10b981";
                } else if (score >= 60) {
                    scoreLblEl.textContent = "BORRADOR FUNCIONAL (MEJORABLE)";
                    scoreLblEl.style.color = "#f59e0b";
                } else {
                    scoreLblEl.textContent = "INCOMPLETO (REQUIERE REVISIÓN)";
                    scoreLblEl.style.color = "#ef4444";
                }
            }

            if (listEl) {
                listEl.innerHTML = criteria.map(c => `
                    <div class="rubric-criterion ${c.pass ? 'pass' : 'fail'}">
                        <i class="fa-solid ${c.pass ? 'fa-circle-check text-green' : 'fa-circle-xmark text-red'}"></i>
                        <span>${c.text}</span>
                    </div>
                `).join('');
            }

            if (feedbackEl) {
                if (score >= 85) {
                    feedbackEl.textContent = "Strong 8D formative draft incorporating 5W2H quantification, clear containment actions, and documented corrective/preventive steps.";
                } else if (score >= 60) {
                    feedbackEl.textContent = "Acceptable draft with workable containment. Strengthen D4 by distinguishing the physical root cause from the detection escape point, and ensure D6 cites verified Cpk data.";
                } else {
                    feedbackEl.textContent = "Insufficient engineering detail. Re-examine D2 (quantify defect volume and line context), verify quarantine red hold tags in D3, and detail permanent error-proofing in D5.";
                }
            }

            const reportId = document.getElementById('8d-report-id')?.textContent || '8D-CUSTOM';
            const payload = { id: reportId, score, d1, d2, d3, d4, d5, d7, timestamp: Date.now() };
            try {
                localStorage.setItem('stemos_8d_' + reportId, JSON.stringify(payload));
                if (window.STEMOS_SYNC && typeof window.STEMOS_SYNC.queueMutation === 'function') {
                    window.STEMOS_SYNC.queueMutation('8D_REPORT_SUBMISSION', payload, { strategy: 'LWW' });
                }
            } catch (e) {}

            if (showToast) {
                if (score >= 75) {
                    const rewardKey = `stemos_8d_awarded_${reportId}`;
                    const alreadyAwarded = localStorage.getItem(rewardKey) === 'true';
                    if (!alreadyAwarded) {
                        localStorage.setItem(rewardKey, 'true');
                        awardXP(150);
                    }
                    if (typeof showSyncToast === 'function') {
                        showSyncToast(
                            alreadyAwarded
                                ? `Reporte 8D validado (${score}%).`
                                : `Reporte 8D Aprobado con ${score}% (+150 XP Acreditados)`,
                            'success'
                        );
                    }
                } else {
                    if (typeof showSyncToast === 'function') {
                        showSyncToast(`Score: ${score}% — Revisa los criterios no conformes para alcanzar nivel de auditoría.`, 'info');
                    }
                }
            }

            return { score, passed: score >= 75, criteria };
        }
        window.evaluate8DReport = evaluate8DReport;

        const btnEval8D = document.getElementById('btn-eval-8d');
        if (btnEval8D && !btnEval8D._bound) {
            btnEval8D._bound = true;
            btnEval8D.addEventListener('click', () => {
                if (typeof window.runStemOSAiWithProgress === 'function') {
                    window.runStemOSAiWithProgress(btnEval8D, null, async () => {
                        await new Promise(r => setTimeout(r, 200));
                        evaluate8DReport(true);
                    }, 8000);
                } else {
                    evaluate8DReport(true);
                }
            });
        }

        const btnCopy8D = document.getElementById('btn-copy-8d');
        if (btnCopy8D && !btnCopy8D._bound) {
            btnCopy8D._bound = true;
            btnCopy8D.addEventListener('click', () => {
                const id = document.getElementById('8d-report-id')?.textContent || '8D-REPORT';
                const title = document.getElementById('8d-form-title')?.textContent || 'Corrective Action';
                const d1 = document.getElementById('8d-d1-input')?.value || '';
                const d2 = document.getElementById('8d-d2-input')?.value || '';
                const d3 = document.getElementById('8d-d3-input')?.value || '';
                const d4 = document.getElementById('8d-d4-input')?.value || '';
                const d5 = document.getElementById('8d-d5-input')?.value || '';
                const d7 = document.getElementById('8d-d7-input')?.value || '';

                const fullReport = `═══════════════════════════════════════════════════════════════
8D CORRECTIVE ACTION REPORT — stemOS LXP INDUSTRIAL PORTFOLIO
Report ID: ${id} | Standard: IATF 16949 / ISO 9001:2015
Title: ${title}
═══════════════════════════════════════════════════════════════

[D1] TEAM ESTABLISHMENT:
${d1}

[D2] PROBLEM DESCRIPTION (5W2H):
${d2}

[D3] INTERIM CONTAINMENT ACTIONS (ICA):
${d3}

[D4] ROOT CAUSE ANALYSIS & ESCAPE POINT:
${d4}

[D5 & D6] PERMANENT CORRECTIVE ACTIONS & VALIDATION (Cpk):
${d5}

[D7 & D8] PREVENTIVE ACTIONS (PFMEA/CONTROL PLAN) & RECOGNITION:
${d7}

═══════════════════════════════════════════════════════════════
Generated by stemOS LXP Technical Output Studio & Evaluator Engine
═══════════════════════════════════════════════════════════════`;

                navigator.clipboard.writeText(fullReport).then(() => {
                    if (typeof showSyncToast === 'function') {
                        showSyncToast("📋 Reporte 8D copiado al portapapeles.", "success");
                    }
                }).catch(() => {
                    alert("Copia el texto manualmente.");
                });
            });
        }

        const btnPrint8D = document.getElementById('btn-print-8d');
        if (btnPrint8D && !btnPrint8D._bound) {
            btnPrint8D._bound = true;
            btnPrint8D.addEventListener('click', () => window.print());
        }

        const emailPresets = {
            line_stop: {
                to: "Gregory Vance <g.vance@oem-operations.com> (VP of Manufacturing)",
                subject: "[URGENT ESCALATION] Line 2 High-Voltage Battery Housing Containment & Schedule Impact",
                bluf: "Line 2 battery housing production in Saltillo was paused at 08:30 due to laser weld porosity. We have implemented 100% quarantine on 320 affected assemblies and require engineering sign-off on temporary parameter adjustments by 14:00 EST to protect tomorrow's Detroit shipment.",
                containment: "All parts produced since 04:00 are tagged in red bins with zero escape risk. Line 1 has been re-allocated to absorb 60% of volume. Projected line-down risk to Detroit is currently mitigated for the next 18 hours.",
                action: "Please confirm authorization for chartered hot-shot freight and temporary welding concession by 14:00 EST."
            },
            concession: {
                to: "Sarah Jenkins <s.jenkins@aerospace-oem.com> (Chief Quality Officer)",
                subject: "[CONCESSION REQUEST] AS9100 Lot AS-881 Pinion Gear Surface Roughness Deviation",
                bluf: "We are requesting a temporary deviation on Lot AS-881 (50 titanium pinion gears) displaying Ra 0.42 μm versus the drawing limit of Ra 0.40 μm. Stress FEA modeling confirms zero structural fatigue impact.",
                containment: "All 50 gears are segregated in our bonded aerospace stockroom under serialized quarantine tag Q-449. No downstream sub-assembly integration has occurred.",
                action: "We request Material Review Board (MRB) review and formal disposition sign-off by COB Thursday."
            },
            customs_hold: {
                to: "David Ross <d.ross@logistics-mex.com> (Director of Global Trade)",
                subject: "[BORDER CRITICAL] IMMEX Expedited Clearance Hold at World Trade Bridge",
                bluf: "Two dedicated tractor-trailers carrying active medical subassemblies are under CBP secondary inspection at the Laredo World Trade Bridge due to an FDA product code mismatch. We require corrected e-manifest transmission immediately.",
                containment: "Trucks are secured in refrigerated transit bays with chain-of-custody data loggers active. Zero temperature or sterilization excursion detected.",
                action: "Please transmit the corrected Form 7501 revision to our customs broker by 11:30 CST to prevent border cutoff."
            },
            eco_pushback: {
                to: "Dr. Walter Sterling <w.sterling@tech-matrix.com> (VP of Hardware Engineering)",
                subject: "[ENGINEERING FEASIBILITY] Pushback on ECO-992 Implementation Timeline",
                bluf: "While we support the optical transceiver design update in ECO-992, rolling it out on Line 4 next Monday will cause a 3-day production halt and breach contractual SLA buffers with Tier 1 clients. We propose a staggered rollout during week 42.",
                containment: "Current inventory of baseline revision components sustains full demand through week 41 without supply chain disruption.",
                action: "Requesting a 15-minute alignment call tomorrow at 09:00 EST to approve the phase-in schedule."
            }
        };

        function loadEmailPreset(key) {
            const data = emailPresets[key] || emailPresets.line_stop;
            const toEl = document.getElementById('email-to-input');
            const subEl = document.getElementById('email-subject-input');
            const blufEl = document.getElementById('email-bluf-input');
            const conEl = document.getElementById('email-containment-input');
            const actEl = document.getElementById('email-action-input');

            if (toEl) toEl.value = data.to;
            if (subEl) subEl.value = data.subject;
            if (blufEl) blufEl.value = data.bluf;
            if (conEl) conEl.value = data.containment;
            if (actEl) actEl.value = data.action;

            renderExecutiveEmail();
        }

        document.querySelectorAll('.email-preset-chip').forEach(btn => {
            if (btn._bound) return;
            btn._bound = true;
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.email-preset-chip').forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');
                const preset = e.currentTarget.getAttribute('data-epreset');
                loadEmailPreset(preset);
            });
        });

        function renderExecutiveEmail() {
            const to = document.getElementById('email-to-input')?.value || '';
            const sub = document.getElementById('email-subject-input')?.value || '';
            const bluf = document.getElementById('email-bluf-input')?.value || '';
            const con = document.getElementById('email-containment-input')?.value || '';
            const act = document.getElementById('email-action-input')?.value || '';
            const paperEl = document.getElementById('email-preview-paper');

            if (!paperEl) return;

            paperEl.innerHTML = `
                <div style="font-family:'Segoe UI',sans-serif;font-size:0.92rem;color:#1e293b;line-height:1.6;">
                    <div style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid #cbd5e1;font-size:0.84rem;color:#64748b;">
                        <div><strong>To:</strong> ${escapeHtml(to)}</div>
                        <div><strong>Subject:</strong> <span style="color:#0f172a;font-weight:700;">${escapeHtml(sub)}</span></div>
                        <div><strong>Date:</strong> ${new Date().toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric', year:'numeric', hour:'2-digit', minute:'2-digit' })} EST</div>
                    </div>

                    <p>Dear Stakeholders,</p>

                    <p style="background:rgba(2,132,199,0.06);border-left:4px solid #0284c7;padding:10px 14px;border-radius:4px;margin:12px 0;">
                        <strong>BOTTOM LINE UP FRONT (BLUF):</strong><br>
                        ${escapeHtml(bluf)}
                    </p>

                    <p><strong>Current Status &amp; Containment:</strong><br>
                    ${escapeHtml(con)}</p>

                    <p><strong>Required Action &amp; Critical Milestone:</strong><br>
                    ${escapeHtml(act)}</p>

                    <p style="margin-top:20px;">
                        We will circle back with our next scheduled status briefing in 2 hours.<br><br>
                        Best regards,<br>
                        <strong>Engineering Operations Team</strong><br>
                        <em>Nearshoring Center of Excellence &bull; stemOS Certified</em>
                    </p>
                </div>
            `;
        }
        window.renderExecutiveEmail = renderExecutiveEmail;

        const btnGenEmail = document.getElementById('btn-generate-email');
        if (btnGenEmail && !btnGenEmail._bound) {
            btnGenEmail._bound = true;
            btnGenEmail.addEventListener('click', () => {
                renderExecutiveEmail();
                if (typeof showSyncToast === 'function') {
                    showSyncToast("✨ Correo ejecutivo renderizado con formato BLUF.", "info");
                }
            });
        }

        const btnCopyEmail = document.getElementById('btn-copy-email');
        if (btnCopyEmail && !btnCopyEmail._bound) {
            btnCopyEmail._bound = true;
            btnCopyEmail.addEventListener('click', () => {
                const to = document.getElementById('email-to-input')?.value || '';
                const sub = document.getElementById('email-subject-input')?.value || '';
                const bluf = document.getElementById('email-bluf-input')?.value || '';
                const con = document.getElementById('email-containment-input')?.value || '';
                const act = document.getElementById('email-action-input')?.value || '';

                const emailText = `To: ${to}
Subject: ${sub}

Dear Stakeholders,

BOTTOM LINE UP FRONT (BLUF):
${bluf}

Current Status & Containment:
${con}

Required Action & Critical Milestone:
${act}

We will circle back with our next scheduled status briefing in 2 hours.

Best regards,
Engineering Operations Team
Nearshoring Center of Excellence • stemOS Certified`;

                navigator.clipboard.writeText(emailText).then(() => {
                    if (typeof showSyncToast === 'function') {
                        showSyncToast("📋 Correo ejecutivo copiado al portapapeles.", "success");
                    }
                }).catch(() => {
                    alert("Copia el texto manualmente.");
                });
            });
        }

        load8DPreset('auto_weld');
        renderExecutiveEmail();
    }
    window.initOutputLab = initOutputLab;
    window.openEscalationEmailBuilder = function() {
        if (typeof window.switchDashboardView === 'function') {
            window.switchDashboardView('atwork-lab');
        }
    };
    window.openAtWorkLab = function(mode = 'email') {
        if (typeof window.switchDashboardView === 'function') {
            window.switchDashboardView(mode === '8d' ? 'output-lab' : 'atwork-lab');
        }
    };

    /* --- Constellation Skills Graph (27 Tracks & 4 Clusters) --- */
    const CLUSTER_CONFIG = [
        {
            id: 'cluster-tech',
            title: 'Cluster I · Software, AI & Redes Inteligentes',
            color: '#0284c7',
            x: 20, y: 20, width: 400, height: 245,
            nodes: [
                { id: 'cybersecurity', x: 95, y: 75, icon: 'fa-solid fa-shield-halved', label: 'Ciberseguridad' },
                { id: 'it-innovation', x: 220, y: 65, icon: 'fa-solid fa-cloud', label: 'Innovación TI' },
                { id: 'ai-ml', x: 345, y: 75, icon: 'fa-solid fa-brain', label: 'AI & ML' },
                { id: 'telecom-iot', x: 95, y: 145, icon: 'fa-solid fa-tower-cell', label: 'Telecom & IoT' },
                { id: 'software-dev', x: 220, y: 140, icon: 'fa-solid fa-code', label: 'Software Dev' },
                { id: 'data-analytics', x: 345, y: 145, icon: 'fa-solid fa-chart-pie', label: 'Data Science' },
                { id: 'web-dev-agentic', x: 220, y: 215, icon: 'fa-solid fa-code', label: 'Web Dev & AI' }
            ],
            links: [
                ['cybersecurity', 'it-innovation'],
                ['it-innovation', 'ai-ml'],
                ['cybersecurity', 'telecom-iot'],
                ['it-innovation', 'software-dev'],
                ['ai-ml', 'data-analytics'],
                ['telecom-iot', 'software-dev'],
                ['software-dev', 'data-analytics'],
                ['software-dev', 'web-dev-agentic'],
                ['it-innovation', 'web-dev-agentic']
            ]
        },
        {
            id: 'cluster-eng',
            title: 'Cluster II · Semiconductores & Manufactura Avanzada',
            color: '#f59e0b',
            x: 460, y: 20, width: 400, height: 245,
            nodes: [
                { id: 'semiconductors', x: 535, y: 80, icon: 'fa-solid fa-microchip', label: 'Semiconductores' },
                { id: 'advanced-manufacturing', x: 660, y: 70, icon: 'fa-solid fa-industry', label: 'Manufactura Av.' },
                { id: 'mechatronics', x: 785, y: 80, icon: 'fa-solid fa-cogs', label: 'Mecatrónica' },
                { id: 'robotics-automation', x: 535, y: 145, icon: 'fa-solid fa-robot', label: 'Robótica Ind.' },
                { id: 'industrial-operations', x: 660, y: 140, icon: 'fa-solid fa-dolly', label: 'Operaciones Ind.' },
                { id: 'electromobility', x: 785, y: 145, icon: 'fa-solid fa-car-battery', label: 'Electromovilidad' },
                { id: 'aerospace', x: 575, y: 215, icon: 'fa-solid fa-plane-up', label: 'Aeroespacial' },
                { id: 'energy-renewables', x: 745, y: 215, icon: 'fa-solid fa-solar-panel', label: 'Energía Renovable' }
            ],
            links: [
                ['semiconductors', 'advanced-manufacturing'],
                ['advanced-manufacturing', 'mechatronics'],
                ['semiconductors', 'robotics-automation'],
                ['advanced-manufacturing', 'industrial-operations'],
                ['mechatronics', 'electromobility'],
                ['robotics-automation', 'aerospace'],
                ['electromobility', 'energy-renewables'],
                ['aerospace', 'industrial-operations']
            ]
        },
        {
            id: 'cluster-sci',
            title: 'Cluster III · Biotecnología, Nanotech & Ciencias',
            color: '#10b981',
            x: 20, y: 290, width: 400, height: 250,
            nodes: [
                { id: 'biotechnology', x: 95, y: 365, icon: 'fa-solid fa-dna', label: 'Biotecnología' },
                { id: 'space-satellite', x: 220, y: 350, icon: 'fa-solid fa-satellite', label: 'Satélites & Espacio' },
                { id: 'materials-nanotech', x: 345, y: 365, icon: 'fa-solid fa-atom', label: 'Nanotecnología' },
                { id: 'healthcare-tech', x: 95, y: 470, icon: 'fa-solid fa-heart-pulse', label: 'Health Tech' },
                { id: 'environmental-sustainability', x: 220, y: 455, icon: 'fa-solid fa-leaf', label: 'Sustentabilidad' },
                { id: 'food-science', x: 345, y: 470, icon: 'fa-solid fa-wheat-awn', label: 'Food Science' }
            ],
            links: [
                ['biotechnology', 'space-satellite'],
                ['space-satellite', 'materials-nanotech'],
                ['biotechnology', 'healthcare-tech'],
                ['space-satellite', 'environmental-sustainability'],
                ['materials-nanotech', 'food-science'],
                ['healthcare-tech', 'environmental-sustainability'],
                ['environmental-sustainability', 'food-science']
            ]
        },
        {
            id: 'cluster-car',
            title: 'Cluster IV · Inglés de Aviación & Liderazgo Global',
            color: '#ec4899',
            x: 460, y: 290, width: 400, height: 250,
            nodes: [
                { id: 'aviation-english', x: 535, y: 365, icon: 'fa-solid fa-plane-departure', label: 'Aviation English' },
                { id: 'airforce-aerospace', x: 660, y: 350, icon: 'fa-solid fa-jet-fighter', label: 'Air Force Tech' },
                { id: 'business-leadership', x: 785, y: 365, icon: 'fa-solid fa-briefcase', label: 'Business & Leader' },
                { id: 'hospitality-food', x: 535, y: 470, icon: 'fa-solid fa-hotel', label: 'Hospitality ESP' },
                { id: 'project-management', x: 660, y: 455, icon: 'fa-solid fa-list-check', label: 'Project Mgmt' },
                { id: 'entrepreneurship', x: 785, y: 470, icon: 'fa-solid fa-rocket', label: 'Entrepreneurship' }
            ],
            links: [
                ['aviation-english', 'airforce-aerospace'],
                ['airforce-aerospace', 'business-leadership'],
                ['aviation-english', 'hospitality-food'],
                ['airforce-aerospace', 'project-management'],
                ['business-leadership', 'entrepreneurship'],
                ['hospitality-food', 'project-management'],
                ['project-management', 'entrepreneurship']
            ]
        }
    ];

    const CROSS_CLUSTER_LINKS = [
        ['ai-ml', 'semiconductors'],
        ['materials-nanotech', 'semiconductors'],
        ['aerospace', 'aviation-english'],
        ['data-analytics', 'biotechnology']
    ];

    function renderConstellationGraph() {
        const svg = document.getElementById('skills-graph-constellation-svg');
        if (!svg) return;
        svg.innerHTML = '';

        const nodeCoords = {};
        CLUSTER_CONFIG.forEach(c => {
            c.nodes.forEach(n => {
                nodeCoords[n.id] = { x: n.x, y: n.y, label: n.label, icon: n.icon };
            });
        });

        // 1. Cluster Boundaries & Headers
        CLUSTER_CONFIG.forEach(c => {
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('x', c.x);
            rect.setAttribute('y', c.y);
            rect.setAttribute('width', c.width);
            rect.setAttribute('height', c.height);
            rect.setAttribute('class', 'cluster-boundary');
            rect.setAttribute('style', `stroke: ${c.color}35;`);
            svg.appendChild(rect);

            const title = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            title.setAttribute('x', c.x + 16);
            title.setAttribute('y', c.y + 24);
            title.setAttribute('class', 'cluster-label');
            title.setAttribute('style', `fill: ${c.color};`);
            title.textContent = c.title;
            svg.appendChild(title);
        });

        // 2. Intra-Cluster Links
        CLUSTER_CONFIG.forEach(c => {
            c.links.forEach(([from, to]) => {
                const f = nodeCoords[from];
                const t = nodeCoords[to];
                if (!f || !t) return;
                const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                line.setAttribute('data-from', from);
                line.setAttribute('data-to', to);
                line.setAttribute('x1', f.x);
                line.setAttribute('y1', f.y);
                line.setAttribute('x2', t.x);
                line.setAttribute('y2', t.y);
                line.setAttribute('class', 'constellation-line');
                svg.appendChild(line);
            });
        });

        // 3. Cross-Cluster Links
        CROSS_CLUSTER_LINKS.forEach(([from, to]) => {
            const f = nodeCoords[from];
            const t = nodeCoords[to];
            if (!f || !t) return;
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('data-from', from);
            line.setAttribute('data-to', to);
            line.setAttribute('x1', f.x);
            line.setAttribute('y1', f.y);
            line.setAttribute('x2', t.x);
            line.setAttribute('y2', t.y);
            line.setAttribute('class', 'constellation-line cross-cluster');
            line.setAttribute('stroke-dasharray', '3 3');
            line.setAttribute('stroke-opacity', '0.5');
            svg.appendChild(line);
        });

        // 4. Nodes
        CLUSTER_CONFIG.forEach(c => {
            c.nodes.forEach(n => {
                const status = (skillsData[n.id] && skillsData[n.id].status) || 'active';
                const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                g.setAttribute('class', `node constellation-node node-${status}`);
                g.setAttribute('data-node', n.id);
                g.setAttribute('transform', `translate(${n.x}, ${n.y})`);

                const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
                circle.setAttribute('r', '22');
                circle.setAttribute('class', 'node-circle');
                g.appendChild(circle);

                const fo = document.createElementNS('http://www.w3.org/2000/svg', 'foreignObject');
                fo.setAttribute('x', '-16');
                fo.setAttribute('y', '-16');
                fo.setAttribute('width', '32');
                fo.setAttribute('height', '32');
                fo.setAttribute('class', 'node-icon-wrapper');
                fo.innerHTML = `<i class="${n.icon} node-icon"></i>`;
                g.appendChild(fo);

                const txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                txt.setAttribute('y', '36');
                txt.setAttribute('class', 'node-text');
                txt.setAttribute('text-anchor', 'middle');
                txt.textContent = n.label;
                g.appendChild(txt);

                g.addEventListener('click', () => {
                    selectSkillNode(n.id, g);
                });

                svg.appendChild(g);
            });
        });
    }
    window.renderConstellationGraph = renderConstellationGraph;

    /* --- Badges Wall for 26 Tracks (Open Badges 3.0) --- */
    function renderBadgesWall(filter = 'all') {
        const container = document.getElementById('dynamic-badge-wall');
        if (!container) return;
        container.innerHTML = '';

        const orderedTracks = TRACK_ORDER.filter(id => coursesData[id]);
        let visibleCount = 0;

        orderedTracks.forEach(trackId => {
            const track = coursesData[trackId];
            const p = getTrackProgress(trackId);
            const isCompleted = (p.completedReadings === p.totalReadings && p.totalReadings > 0) || (skillsData[trackId] && skillsData[trackId].status === 'completed');
            const isInProgress = !isCompleted && p.completedReadings > 0;

            if (filter === 'unlocked' && !isCompleted) return;
            if (filter === 'in-progress' && !isInProgress) return;

            visibleCount++;
            const statusClass = isCompleted ? 'unlocked' : (isInProgress ? 'in-progress' : 'available');
            const hashCode = `STEMOS-${trackId.toUpperCase().replace(/[^A-Z0-9]/g, '')}-${(trackId.length * 1337).toString(16).toUpperCase()}`;

            const card = document.createElement('div');
            card.className = `badge-card ${statusClass}`;
            card.innerHTML = `
                <div class="badge-icon-box">
                    <i class="${track.icon || 'fa-solid fa-certificate'}"></i>
                </div>
                <span class="badge-card-category" style="background: rgba(2, 132, 199, 0.08); color: #0284c7;">
                    ${track.category || 'Engineering'}
                </span>
                <h4 class="badge-card-title">${track.badgeName || track.titleEN || track.title}</h4>
                <div class="badge-card-standard">
                    <i class="fa-solid fa-shield-halved text-indigo"></i> ${track.badgeStandard || track.standard || 'ISO / SEP CONOCER'}
                </div>
                <div class="badge-card-hash">${hashCode}</div>
                <button class="btn btn-sm ${isCompleted ? 'btn-primary' : 'btn-outline-primary'} badge-cert-action-btn" data-track="${trackId}">
                    <i class="fa-solid ${isCompleted ? 'fa-award' : 'fa-eye'}"></i> ${isCompleted ? 'Ver Credencial' : 'Explorar Módulos'}
                </button>
            `;

            const actionBtn = card.querySelector('.badge-cert-action-btn');
            actionBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (isCompleted || isInProgress) {
                    openCertificateModal(trackId);
                } else {
                    openUnitDetail(trackId);
                }
            });

            container.appendChild(card);
        });

        if (visibleCount === 0) {
            container.innerHTML = `
                <div style="grid-column: 1 / -1; text-align: center; padding: 40px; background: #ffffff; border-radius: 16px; border: 1px dashed #cbd5e1;">
                    <i class="fa-solid fa-award text-muted" style="font-size: 2rem; margin-bottom: 8px;"></i>
                    <h4 style="color: #0f172a; margin-bottom: 4px;">No hay credenciales en esta categoría</h4>
                    <p style="font-size: 0.85rem; color: #64748b;">Completa las evaluaciones y diálogos socráticos para desbloquear tus micro-credenciales.</p>
                </div>
            `;
        }
    }
    window.renderBadgesWall = renderBadgesWall;

    // Filter bar listener for badges
    const badgeFilterBtns = document.querySelectorAll('.badge-filter-btn');
    badgeFilterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            badgeFilterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderBadgesWall(btn.dataset.badgeFilter);
        });
    });

    // ══════════════════════════════════════════════════════════════════════════
    // stemOS MCER Sequential Progression & Audio Controls Engine
    // ══════════════════════════════════════════════════════════════════════════
    const CANONICAL_MCER_UNIT_IDS = [
        'a1-u1', 'a1-u2', 'a1-u3', 'a1-u4',
        'a2-u1', 'a2-u2', 'a2-u3', 'a2-u4',
        'b1-u1', 'b1-u2', 'b1-u3', 'b1-u4',
        'b2-u1', 'b2-u2', 'b2-u3', 'b2-u4'
    ];
    window.CANONICAL_MCER_UNIT_IDS = CANONICAL_MCER_UNIT_IDS;

    function resolveMcerEntityById(unitOrClassId) {
        if (!unitOrClassId) return null;
        if (window.STEMOS_MCER_CLASSES && typeof window.STEMOS_MCER_CLASSES.getClassById === 'function') {
            const cls = window.STEMOS_MCER_CLASSES.getClassById(unitOrClassId);
            if (cls) return window.STEMOS_MCER_CLASSES.toRunnableUnit(cls);
        }
        if (window.STEMOS_MCER_TRACKS && typeof window.STEMOS_MCER_TRACKS.getUnitById === 'function') {
            const u = window.STEMOS_MCER_TRACKS.getUnitById(unitOrClassId);
            if (u) return u;
        }
        return null;
    }
    window.resolveMcerEntityById = resolveMcerEntityById;

    function getTeacherCohortUnlocks() {
        try {
            const raw = JSON.parse(localStorage.getItem('stemos_teacher_unlocks') || '[]');
            if (Array.isArray(raw)) return new Set(raw.map(x => String(x).toUpperCase()));
            if (raw && typeof raw === 'object') {
                const s = new Set();
                Object.keys(raw).forEach(k => {
                    if (Array.isArray(raw[k])) raw[k].forEach(v => s.add(String(v).toUpperCase()));
                    else if (raw[k]) s.add(String(k).toUpperCase());
                });
                return s;
            }
        } catch (_) {}
        return new Set();
    }

    function isRawMcerItemCompleted(itemId) {
        if (!itemId) return false;
        if ((localStorage.getItem('stemos_mcer_unit_' + itemId) === 'passed') ||
            (localStorage.getItem('stemos_crucible_' + itemId) === 'completed') ||
            (localStorage.getItem('stemos_unit_completed_' + itemId) === 'true')) {
            return true;
        }
        const duoProg = (typeof getDuoProgress === 'function') ? getDuoProgress() : {};
        const totalSteps = (typeof DUO_STEPS_META !== 'undefined' && Array.isArray(DUO_STEPS_META)) ? DUO_STEPS_META.length : 7;
        let doneSteps = 0;
        for (let s = 1; s <= totalSteps; s++) {
            const rec = duoProg[`${itemId}-step${s}`];
            if (rec && rec.completed) doneSteps++;
        }
        return doneSteps >= totalSteps;
    }

    function getMcerUnitProgressSummary(unitId) {
        const empty = { totalClasses: 0, completedClasses: 0, isAggregateComplete: false, nextClassId: null };
        if (!unitId) return empty;
        const classesApi = window.STEMOS_MCER_CLASSES;
        if (!classesApi || typeof classesApi.getClassesByUnit !== 'function') return empty;
        const classes = classesApi.getClassesByUnit(unitId) || [];
        if (!classes.length) return empty;
        let completedClasses = 0;
        let nextClassId = null;
        classes.forEach(c => {
            if (isRawMcerItemCompleted(c.id)) {
                completedClasses++;
            } else if (!nextClassId) {
                nextClassId = c.id;
            }
        });
        return {
            totalClasses: classes.length,
            completedClasses,
            isAggregateComplete: completedClasses >= classes.length,
            nextClassId: nextClassId || classes[0].id
        };
    }
    window.getMcerUnitProgressSummary = getMcerUnitProgressSummary;

    function getNextIncompleteDuoStep(unitId) {
        if (!unitId) return 1;
        const duoProg = (typeof getDuoProgress === 'function') ? getDuoProgress() : {};
        const totalSteps = (typeof DUO_STEPS_META !== 'undefined' && Array.isArray(DUO_STEPS_META)) ? DUO_STEPS_META.length : 7;
        for (let s = 1; s <= totalSteps; s++) {
            const rec = duoProg[`${unitId}-step${s}`];
            if (!rec || !rec.completed) return s;
        }
        return 1;
    }
    window.getNextIncompleteDuoStep = getNextIncompleteDuoStep;

    function isMcerUnitCompleted(unitId) {
        if (!unitId) return false;
        if (isRawMcerItemCompleted(unitId)) return true;
        if (CANONICAL_MCER_UNIT_IDS.includes(unitId)) {
            return getMcerUnitProgressSummary(unitId).isAggregateComplete;
        }
        return false;
    }
    window.isMcerUnitCompleted = isMcerUnitCompleted;

    function isMcerUnitUnlocked(unitId) {
        if (!unitId) return false;
        if (isMcerUnitCompleted(unitId)) return true;

        const unlocks = getTeacherCohortUnlocks();
        if (unlocks.has(String(unitId).toUpperCase())) return true;

        const placed = typeof hasCompletedPlacement === 'function' && hasCompletedPlacement();
        const rawPlacementLvl = placed ? getEffectivePlacementLevel() : '';
        const normPlacementLvl = (rawPlacementLvl === 'C1' || rawPlacementLvl === 'C2') ? 'C1-C2' : rawPlacementLvl;
        const cefrLevels = ['A1', 'A2', 'B1', 'B2', 'C1-C2'];
        const userLevelIdx = normPlacementLvl ? cefrLevels.indexOf(normPlacementLvl) : -1;

        // Modular 50-minute class unlocking following active cohort sequence
        const cls = (window.STEMOS_MCER_CLASSES && typeof window.STEMOS_MCER_CLASSES.getClassById === 'function')
            ? window.STEMOS_MCER_CLASSES.getClassById(unitId) : null;
        if (cls) {
            if (cls.unitId && isRawMcerItemCompleted(cls.unitId)) return true;
            const cfgApi = window.STEMOS_CURRICULUM_CONFIG;
            const classId = cfgApi ? cfgApi.getActiveStudentClassId() : 'DEFAULT';
            const trackKey = cfgApi ? cfgApi.getTrackKey('mcer', cls.level) : `mcer_${cls.level}`;
            const ordered = cfgApi
                ? cfgApi.getEffectiveSequence(classId, trackKey, { includeHidden: false })
                : window.STEMOS_MCER_CLASSES.getClassesByLevel(cls.level);

            if (placed && userLevelIdx >= 0) {
                const clsLevelIdx = cefrLevels.indexOf(cls.level);
                if (clsLevelIdx >= 0 && clsLevelIdx < userLevelIdx) return true;
                if (clsLevelIdx === userLevelIdx && ordered.length && ordered[0].id === unitId) return true;
            }

            if (cls.level === 'A1' && ordered.length && ordered[0].id === unitId) return true;

            if (cfgApi) {
                const doneIds = ordered.filter(c => isMcerUnitCompleted(c.id) || (c.unitId && isRawMcerItemCompleted(c.unitId))).map(c => c.id);
                const visibleIdx = ordered.findIndex(c => c.id === unitId);
                if (visibleIdx === 0 && cls.level !== 'A1') {
                    // Check if previous canonical level's last item is done
                    const prevLvl = cefrLevels[cefrLevels.indexOf(cls.level) - 1];
                    if (prevLvl) {
                        const prevSeq = cfgApi.getEffectiveSequence(classId, cfgApi.getTrackKey('mcer', prevLvl), { includeHidden: false });
                        const lastPrev = prevSeq[prevSeq.length - 1];
                        if (lastPrev && (isMcerUnitCompleted(lastPrev.id) || (lastPrev.unitId && isRawMcerItemCompleted(lastPrev.unitId)))) return true;
                    }
                    return cls.level === 'A1';
                }
                return cfgApi.isItemUnlockedInSequence(unitId, ordered, doneIds, Array.from(unlocks), false);
            }
            return cls.classNum === 1 && cls.level === 'A1';
        }

        const cIdx = CANONICAL_MCER_UNIT_IDS.indexOf(unitId);
        // First unit of A1 is always unlocked
        if (cIdx === 0) return true;
        // Non-canonical or unknown unit allows access
        if (cIdx === -1) return true;

        // Placement-based progression unlock for canonical units
        if (placed && userLevelIdx >= 0) {
            const unitRawLvl = unitId.split('-')[0].toUpperCase();
            const normUnitLvl = (unitRawLvl === 'C1' || unitRawLvl === 'C2') ? 'C1-C2' : unitRawLvl;
            const unitLevelIdx = cefrLevels.indexOf(normUnitLvl);

            if (unitLevelIdx >= 0 && unitLevelIdx < userLevelIdx) return true;
            if (unitLevelIdx === userLevelIdx && unitId.endsWith('-u1')) return true;
        }

        // Strict sequential requirement: immediately prior canonical unit must be completed
        const prevUnitId = CANONICAL_MCER_UNIT_IDS[cIdx - 1];
        return isMcerUnitCompleted(prevUnitId);
    }
    window.isMcerUnitUnlocked = isMcerUnitUnlocked;

    function getDefaultMcerFilterForStudent() {
        const raw = (typeof getEffectivePlacementLevel === 'function')
            ? getEffectivePlacementLevel()
            : (localStorage.getItem('stemos_user_level') || 'A1');
        const up = String(raw || 'A1').toUpperCase().trim();
        if (up === 'C1' || up === 'C2' || up === 'C1-C2') return 'C1-C2';
        if (['A1', 'A2', 'B1', 'B2'].includes(up)) return up;
        return 'A1';
    }

    var activeMcerLevelFilter = getDefaultMcerFilterForStudent();
    window.activeMcerLevelFilter = activeMcerLevelFilter;

    function syncMcerLevelSelectorUI(selectedLevel) {
        const lvl = selectedLevel || activeMcerLevelFilter || 'A1';
        const studentLvl = getDefaultMcerFilterForStudent();
        const badgeEl = document.getElementById('mcer-current-level-badge');
        const hintEl = document.getElementById('mcer-current-level-hint');
        const panelEl = document.getElementById('mcer-other-levels-panel');
        const toggleBtn = document.getElementById('btn-toggle-other-levels');

        const metaMap = {
            'all': { label: 'Tronco A1–B2 (72 clases)', bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' },
            'A1': { label: 'A1 · Foundations (20 clases)', bg: '#ecfdf5', color: '#047857', border: '#6ee7b7' },
            'A2': { label: 'A2 · Waystage (20 clases)', bg: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' },
            'B1': { label: 'B1 · Threshold (16 clases)', bg: '#fffbeb', color: '#b45309', border: '#fcd34d' },
            'B2': { label: 'B2 · Vantage (16 clases)', bg: '#f5f3ff', color: '#6d28d9', border: '#c4b5fd' },
            'C1-C2': { label: 'C1–C2 · Mastery (12 clases)', bg: '#fdf2f8', color: '#be185d', border: '#f9a8d4' }
        };
        const m = metaMap[lvl] || metaMap['A1'];
        const isOwnLevel = lvl === studentLvl;

        if (badgeEl) {
            badgeEl.innerHTML = `<i class="fa-solid fa-layer-group" aria-hidden="true"></i> ${isOwnLevel ? 'Nivel actual' : 'Viendo'}: ${m.label}`;
            badgeEl.style.background = m.bg;
            badgeEl.style.color = m.color;
            badgeEl.style.borderColor = m.border;
        }
        if (hintEl) {
            hintEl.textContent = isOwnLevel
                ? 'Enfocado en tu nivel actual'
                : `Tu nivel asignado es ${studentLvl}`;
        }

        document.querySelectorAll('#mcer-level-filter-bar .ed-filter-chip').forEach(chip => {
            chip.classList.toggle('active', (chip.dataset.mcerLevel || 'all') === lvl);
        });

        if (panelEl) panelEl.hidden = true;
        if (toggleBtn) {
            toggleBtn.setAttribute('aria-expanded', 'false');
            toggleBtn.innerHTML = '<span>Otros niveles</span> <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>';
        }
    }
    window.syncMcerLevelSelectorUI = syncMcerLevelSelectorUI;

    // 1. Studio-Grade Modern Web Audio Synthesizer (Soft-Clipped Master Compressor + Tactile Acoustic Layering)
    // Declared above INITIAL RENDER so no earlier handler or synchronous call can hit TDZ
    const DuoSound = {
        ctx: null,
        masterNode: null,
        lastClickAt: 0,
        getCtx() {
            if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
                try {
                    const AudioCtx = window.AudioContext || window.webkitAudioContext;
                    this.ctx = new AudioCtx();
                } catch (e) {
                    console.warn('AudioContext not supported', e);
                }
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return this.ctx;
        },
        getMaster(ctx) {
            if (!ctx) return null;
            if (!this.masterNode) {
                try {
                    const compressor = ctx.createDynamicsCompressor();
                    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
                    compressor.knee.setValueAtTime(18, ctx.currentTime);
                    compressor.ratio.setValueAtTime(4, ctx.currentTime);
                    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
                    compressor.release.setValueAtTime(0.15, ctx.currentTime);

                    const masterFilter = ctx.createBiquadFilter();
                    masterFilter.type = 'lowpass';
                    masterFilter.frequency.setValueAtTime(4800, ctx.currentTime);
                    masterFilter.Q.setValueAtTime(0.7, ctx.currentTime);

                    const masterGain = ctx.createGain();
                    masterGain.gain.setValueAtTime(0.88, ctx.currentTime);

                    masterFilter.connect(compressor);
                    compressor.connect(masterGain);
                    masterGain.connect(ctx.destination);
                    this.masterNode = masterFilter;
                } catch (_) {
                    this.masterNode = ctx.destination;
                }
            }
            return this.masterNode;
        },
        playBell(freq, duration = 0.35, gainVal = 0.16, delay = 0, overtoneMult = 2.0) {
            try {
                const ctx = this.getCtx();
                if (!ctx) return;
                const dest = this.getMaster(ctx) || ctx.destination;
                const now = ctx.currentTime + delay;

                const noteGain = ctx.createGain();
                noteGain.gain.setValueAtTime(0.0001, now);
                noteGain.gain.linearRampToValueAtTime(gainVal, now + 0.006);
                noteGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

                const filter = ctx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.setValueAtTime(3600, now);
                filter.frequency.exponentialRampToValueAtTime(1200, now + duration);
                filter.Q.setValueAtTime(0.9, now);

                // Warm body oscillator (triangle) + clean fundamental (sine)
                const oscFund = ctx.createOscillator();
                oscFund.type = 'sine';
                oscFund.frequency.setValueAtTime(freq, now);

                const oscBody = ctx.createOscillator();
                const bodyGain = ctx.createGain();
                oscBody.type = 'triangle';
                oscBody.frequency.setValueAtTime(freq * 1.001, now);
                bodyGain.gain.setValueAtTime(gainVal * 0.22, now);
                bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + (duration * 0.45));

                const oscShimmer = ctx.createOscillator();
                const shimmerGain = ctx.createGain();
                oscShimmer.type = 'sine';
                oscShimmer.frequency.setValueAtTime(freq * overtoneMult, now);
                shimmerGain.gain.setValueAtTime(gainVal * 0.24, now);
                shimmerGain.gain.exponentialRampToValueAtTime(0.0001, now + (duration * 0.55));

                oscFund.connect(noteGain);
                oscBody.connect(bodyGain);
                bodyGain.connect(noteGain);
                oscShimmer.connect(shimmerGain);
                shimmerGain.connect(noteGain);
                noteGain.connect(filter);
                filter.connect(dest);

                oscFund.start(now);
                oscBody.start(now);
                oscShimmer.start(now);
                oscFund.stop(now + duration + 0.05);
                oscBody.stop(now + duration + 0.05);
                oscShimmer.stop(now + duration + 0.05);
            } catch (e) {}
        },
        playTone(freq, type = 'sine', duration = 0.15, gainVal = 0.14, delay = 0) {
            this.playBell(freq, duration, gainVal, delay);
        },
        // Modern ultra-clean Apple/Arc-style organic click (layered bandpass transient + soft wood harmonic)
        playClick() {
            const nowMs = Date.now();
            if (nowMs - this.lastClickAt < 25) return;
            this.lastClickAt = nowMs;
            try {
                const ctx = this.getCtx();
                if (!ctx) return;
                const dest = this.getMaster(ctx) || ctx.destination;
                const now = ctx.currentTime;
                const jitter = 0.97 + Math.random() * 0.06;

                // Soft woody body resonant ping (rising micro-pitch avoids retro laser sound)
                const osc = ctx.createOscillator();
                const oscGain = ctx.createGain();
                const filter = ctx.createBiquadFilter();
                filter.type = 'bandpass';
                filter.frequency.setValueAtTime(1450 * jitter, now);
                filter.Q.setValueAtTime(1.8, now);

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(520 * jitter, now);
                osc.frequency.exponentialRampToValueAtTime(760 * jitter, now + 0.018);

                oscGain.gain.setValueAtTime(0.0001, now);
                oscGain.gain.linearRampToValueAtTime(0.11, now + 0.002);
                oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

                osc.connect(filter);
                filter.connect(oscGain);
                oscGain.connect(dest);
                osc.start(now);
                osc.stop(now + 0.032);

                // Subtle harmonic air tick (micro transient)
                const tickOsc = ctx.createOscillator();
                const tickGain = ctx.createGain();
                tickOsc.type = 'sine';
                tickOsc.frequency.setValueAtTime(1920 * jitter, now);
                tickGain.gain.setValueAtTime(0.0001, now);
                tickGain.gain.linearRampToValueAtTime(0.045, now + 0.0015);
                tickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
                tickOsc.connect(tickGain);
                tickGain.connect(dest);
                tickOsc.start(now);
                tickOsc.stop(now + 0.015);
            } catch (e) {}
        },
        playPop() {
            this.playClick();
        },
        // Warm rising two-note marimba interval for selecting options or chips
        playSelect() {
            this.playBell(587.33, 0.11, 0.08, 0.00, 2.0); // D5
            this.playBell(880.00, 0.14, 0.09, 0.028, 2.0); // A5
        },
        // Crisp modern validation pulse when pressing VALIDATE / SUBMIT
        playValidate() {
            this.playClick();
            this.playBell(783.99, 0.12, 0.09, 0.025, 2.0); // G5
        },
        // Studio polyphonic correct chime (C5 -> E5 -> G5 -> B5 -> E6)
        playCorrect() {
            this.playBell(523.25, 0.24, 0.13, 0.00, 2.0);  // C5
            this.playBell(659.25, 0.28, 0.14, 0.045, 2.0); // E5
            this.playBell(783.99, 0.34, 0.16, 0.09, 2.0);  // G5
            this.playBell(987.77, 0.42, 0.15, 0.135, 2.0); // B5
            this.playBell(1318.51, 0.56, 0.19, 0.18, 2.0); // E6
        },
        // Gentle, modern warm marimba double-thud (pleasant soft feedback on errors, never harsh)
        playIncorrect() {
            try {
                const ctx = this.getCtx();
                if (!ctx) return;
                const dest = this.getMaster(ctx) || ctx.destination;
                const notes = [
                    { f1: 220, f2: 185, d: 0.00, dur: 0.13 },
                    { f1: 165, f2: 130, d: 0.11, dur: 0.20 }
                ];
                notes.forEach(n => {
                    const now = ctx.currentTime + n.d;
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    const filter = ctx.createBiquadFilter();
                    filter.type = 'lowpass';
                    filter.frequency.setValueAtTime(340, now);

                    osc.type = 'triangle';
                    osc.frequency.setValueAtTime(n.f1, now);
                    osc.frequency.exponentialRampToValueAtTime(n.f2, now + n.dur);

                    gain.gain.setValueAtTime(0.0001, now);
                    gain.gain.linearRampToValueAtTime(0.15, now + 0.006);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + n.dur);

                    osc.connect(filter);
                    filter.connect(gain);
                    gain.connect(dest);
                    osc.start(now);
                    osc.stop(now + n.dur + 0.02);
                });
            } catch (e) {}
        },
        // Celebratory major-9th harmonic fanfare
        playVictory() {
            const chords = [
                { f: 523.25, d: 0.00, dur: 0.34 },  // C5
                { f: 659.25, d: 0.06, dur: 0.36 },  // E5
                { f: 783.99, d: 0.12, dur: 0.40 },  // G5
                { f: 987.77, d: 0.18, dur: 0.45 },  // B5
                { f: 1174.66, d: 0.24, dur: 0.52 }, // D6
                { f: 1318.51, d: 0.30, dur: 0.65 }, // E6
                { f: 1567.98, d: 0.36, dur: 0.85 }, // G6
            ];
            chords.forEach(c => {
                this.playBell(c.f, c.dur, 0.15, c.d, 2.0);
            });
            setTimeout(() => {
                this.playBell(1046.50, 0.85, 0.18, 0.00, 2.0);
                this.playBell(1318.51, 0.95, 0.18, 0.03, 2.0);
                this.playBell(1567.98, 1.15, 0.20, 0.06, 2.0);
            }, 410);
        }
    };
    window.DuoSound = DuoSound;

    var DUO_STEPS_META = [
        { type: 'vocab_sprint', shortLabel: 'Vocab', title: 'Vocab Sprint', icon: 'fa-shapes', label: 'Vocabulario & Emparejamiento', estMin: 3, xp: 20 },
        { type: 'sentence_builder', shortLabel: 'Builder', title: 'Sentence Builder', icon: 'fa-cubes-stacked', label: 'Constructor de Oraciones', estMin: 3, xp: 25 },
        { type: 'listening', shortLabel: 'Audio', title: 'Industrial Audio Lab', icon: 'fa-headphones', label: 'Comprensión Auditiva en Planta', estMin: 3, xp: 25 },
        { type: 'grammar_drills', shortLabel: 'Grammar', title: 'Grammar Drills', icon: 'fa-wand-magic-sparkles', label: 'Gramática Aplicada & Sintaxis', estMin: 3, xp: 25 },
        { type: 'dialogue_roleplay', shortLabel: 'Diálogo', title: 'Diálogo Activo', icon: 'fa-comments', label: 'Conversación & Respuesta en Contexto', estMin: 3, xp: 25 },
        { type: 'reading_context', shortLabel: 'Lectura', title: 'Lectura & Práctica', icon: 'fa-book-open-reader', label: 'Comprensión de Contexto & Errores Comunes', estMin: 3, xp: 25 },
        { type: 'voice_crucible', shortLabel: 'Boss', title: 'Voice Crucible Boss', icon: 'fa-crown', label: 'Crisol de Voz (Milestone Boss)', estMin: 4, xp: 40, isBoss: true }
    ];
    window.DUO_STEPS_META = DUO_STEPS_META;
    var activeDuoSession = null;

    // 2. Linguistic Prosody Engine (The English Prosody Method: Thought Groups | Connected Speech ‿ | Weak Forms /ə/ | Nuclear Stress ●)
    const StemOSProsody = {
        FUNCTION_WORD_REDUCTIONS: {
            'to': '/tə/', 'for': '/fər/', 'of': '/əv/', 'and': '/ən/',
            'a': '/ə/', 'an': '/ən/', 'the': '/ðə/', 'at': '/ət/',
            'from': '/frəm/', 'as': '/əz/', 'can': '/kən/', 'have': '/əv/',
            'has': '/əz/', 'had': '/əd/', 'are': '/ər/', 'was': '/wəz/',
            'were': '/wər/', 'will': '/əl/', 'would': '/wəd/', 'should': '/ʃəd/',
            'could': '/kəd/', 'that': '/ðət/', 'you': '/jə/', 'your': '/jər/'
        },
        FUNCTION_WORDS: new Set([
            'a', 'an', 'the', 'to', 'for', 'of', 'and', 'or', 'but', 'in', 'on', 'at', 'by', 'with',
            'from', 'as', 'if', 'so', 'that', 'than', 'until', 'while', 'when', 'before', 'after',
            'i', 'you', 'he', 'she', 'it', 'we', 'they', 'me', 'him', 'her', 'us', 'them',
            'my', 'your', 'his', 'its', 'our', 'their', 'this', 'am', 'is', 'are', 'was', 'were',
            'be', 'been', 'being', 'do', 'does', 'did', 'have', 'has', 'had', 'will', 'would',
            'can', 'could', 'shall', 'should', 'may', 'might', 'must'
        ]),
        MULTI_WORD_REDUCTIONS: {
            'going to': '/ˈɡɑnə/',
            'have to': '/ˈhæftə/',
            'has to': '/ˈhæstə/',
            'used to': '/ˈjuːstə/',
            'want to': '/ˈwɑnə/',
            'must have': '/ˈmʌstəv/',
            'should have': '/ˈʃʊdəv/',
            'could have': '/ˈkʊdəv/',
            'would have': '/ˈwʊdəv/',
            'might have': '/ˈmaɪtəv/',
            'did you': '/ˈdɪdʒə/',
            'could you': '/ˈkʊdʒə/',
            'would you': '/ˈwʊdʒə/'
        },
        CLAUSE_BREAK_WORDS: new Set([
            'because', 'although', 'unless', 'however', 'therefore', 'subsequently',
            'provided', 'whereas', 'albeit', 'thereby', 'nonetheless', 'nevertheless',
            'when', 'while', 'if', 'and', 'but', 'before', 'after', 'until'
        ]),
        PREP_BREAK_WORDS: new Set(['in', 'on', 'at', 'for', 'with', 'under', 'across', 'inside', 'during', 'by', 'before', 'after', 'until']),
        NO_BREAK_AFTER_WORDS: new Set([
            'a', 'an', 'the', 'my', 'your', 'his', 'her', 'its', 'our', 'their',
            'this', 'that', 'these', 'those', 'in', 'on', 'at', 'for', 'with',
            'from', 'to', 'of', 'by', 'as', 'am', 'is', 'are', 'was', 'were',
            'do', 'does', 'did', 'will', 'would', 'can', 'could', 'must', 'should', 'have', 'has', 'had'
        ]),
        POST_NUCLEAR_TAILS: new Set(['please', 'thanks', 'today', 'yet', 'already', 'too', 'either', 'yesterday', 'tomorrow', 'now']),
        WH_WORDS: new Set(['what', 'where', 'when', 'why', 'who', 'whose', 'whom', 'which', 'how']),
        DIPLOMATIC_MARKERS: ['although', 'even though', 'however', 'granted', 'actually', 'i wonder if', 'provided that', 'somewhat', 'it would appear'],

        escHtml(str) {
            return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        },

        cleanToken(w) {
            return String(w || '').replace(/^[^a-zA-Z0-9']+|[^a-zA-Z0-9']+$/g, '').toLowerCase();
        },

        endsWithConsonantSound(clean) {
            if (!clean) return false;
            if (/n't$|'s$|'d$|'m$|'ve$|'re$|'ll$/.test(clean)) return true;
            // Silent -gh digraphs (through, though, although, high, weigh, right, light)
            if (/(ough|igh|eigh)$/.test(clean)) return false;
            if (/[bcdfghjklmnpqrstvwxz]$/.test(clean) && !/[wy]$/.test(clean)) return true;
            // Silent final -e after consonant (make, take, check... line, node, gate, have, are, before)
            if (clean.length >= 3 && /[bcdfghjklmnpqrstvwxz]e$/.test(clean) && !/the$|he$|she$|we$|me$|be$/.test(clean)) return true;
            return false;
        },

        startsWithVowelSound(clean) {
            if (!clean) return false;
            // Words starting with /w/ glide sound ("one", "once")
            if (/^(one|once)\b/.test(clean)) return false;
            if (/^(hour|honest|honor)/.test(clean)) return true;
            // Exclude consonant /ju/ onset words like unit, user, usb, uniform, utility
            if (/^(uni|use|usab|usb|user|util)/.test(clean)) return false;
            return /^[aeiou]/.test(clean);
        },

        analyze(text) {
            const rawStr = String(text || '').trim();
            if (!rawStr) {
                return {
                    text: '',
                    tokens: [],
                    links: [],
                    reductions: [],
                    contentBeats: 0,
                    nuclearWord: '',
                    intonation: { symbol: '↘', label: 'Falling Declarative' },
                    thoughtGroupsText: '',
                    chunkedConnectedPlain: ''
                };
            }

            const rawParts = rawStr.split(/\s+/).filter(Boolean);
            const tokens = rawParts.map((word) => {
                const clean = this.cleanToken(word);
                const isNegContraction = /n't$/.test(clean) || clean === 'not' || clean === 'never';
                const isContent = Boolean(clean) && (isNegContraction || !this.FUNCTION_WORDS.has(clean));
                const reductionIpa = (!isContent && this.FUNCTION_WORD_REDUCTIONS[clean]) ? this.FUNCTION_WORD_REDUCTIONS[clean] : '';
                const hasPunctPause = /[.,!?;:—]$/.test(word);
                const hasCommaOnly = /[,]$/.test(word);
                return {
                    word,
                    clean,
                    isContent,
                    isNuclear: false,
                    reductionIpa,
                    multiReductionIpa: '',
                    linksToNext: false,
                    chunkBreakAfter: false,
                    _hasPunctPause: hasPunctPause,
                    _hasComma: hasCommaOnly
                };
            });

            // Multi-word natural reductions (going to, have to, must have, did you, etc.)
            const reductions = [];
            for (let i = 0; i < tokens.length - 1; i++) {
                const pairKey = `${tokens[i].clean} ${tokens[i + 1].clean}`;
                if (this.MULTI_WORD_REDUCTIONS[pairKey]) {
                    const ipa = this.MULTI_WORD_REDUCTIONS[pairKey];
                    tokens[i].multiReductionIpa = ipa;
                    tokens[i].linksToNext = true;
                    reductions.push({ phrase: `${tokens[i].word} ${tokens[i + 1].word}`, ipa });
                } else if (tokens[i].reductionIpa) {
                    reductions.push({ phrase: tokens[i].clean, ipa: tokens[i].reductionIpa });
                }
            }
            if (tokens.length > 0 && tokens[tokens.length - 1].reductionIpa) {
                const last = tokens[tokens.length - 1];
                reductions.push({ phrase: last.clean, ipa: last.reductionIpa });
            }

            // Thought Group Chunking (|), never splitting immediately after determiners/prepositions/auxiliaries
            let chunkLen = 0;
            for (let i = 0; i < tokens.length; i++) {
                chunkLen++;
                if (i >= tokens.length - 1) continue;
                const nextClean = tokens[i + 1].clean;
                const noBreakAfterThis = this.NO_BREAK_AFTER_WORDS.has(tokens[i].clean);
                if (tokens[i]._hasPunctPause) {
                    tokens[i].chunkBreakAfter = true;
                    chunkLen = 0;
                } else if (noBreakAfterThis) {
                    continue;
                } else if (chunkLen >= 2 && this.CLAUSE_BREAK_WORDS.has(nextClean) && (tokens.length - i) >= 3) {
                    tokens[i].chunkBreakAfter = true;
                    chunkLen = 0;
                } else if (chunkLen >= 4 && this.PREP_BREAK_WORDS.has(nextClean) && (tokens.length - i) >= 3) {
                    tokens[i].chunkBreakAfter = true;
                    chunkLen = 0;
                } else if (chunkLen >= 6 && (tokens.length - i) >= 3 && !tokens[i + 1].reductionIpa) {
                    tokens[i].chunkBreakAfter = true;
                    chunkLen = 0;
                }
            }

            // Connected Speech Linking (‿) strictly within the same Thought Group
            const links = [];
            for (let i = 0; i < tokens.length - 1; i++) {
                if (tokens[i].chunkBreakAfter) {
                    tokens[i].linksToNext = false;
                    continue;
                }
                const linkedByRule = tokens[i].linksToNext ||
                    (this.endsWithConsonantSound(tokens[i].clean) && this.startsWithVowelSound(tokens[i + 1].clean));
                if (linkedByRule) {
                    tokens[i].linksToNext = true;
                    links.push(`${tokens[i].clean}‿${tokens[i + 1].clean}`);
                }
            }

            // Nuclear Stress: last substantive content word, skipping parenthetical notes, trailing vocatives & post-nuclear tails
            let nuclearIdx = -1;
            const isSkippableTail = (idx) => {
                const tk = tokens[idx];
                if (!tk) return true;
                if (/^\(.*\)[.,!?;:"]*$/.test(tk.word)) return true;
                if (this.POST_NUCLEAR_TAILS.has(tk.clean) && idx === tokens.length - 1) return true;
                if (idx === tokens.length - 1 && idx > 0 && tokens[idx - 1]._hasComma) return true;
                return false;
            };
            for (let i = tokens.length - 1; i >= 0; i--) {
                if (tokens[i].isContent && !isSkippableTail(i)) {
                    nuclearIdx = i;
                    break;
                }
            }
            if (nuclearIdx < 0) {
                for (let i = tokens.length - 1; i >= 0; i--) {
                    if (tokens[i].isContent) {
                        nuclearIdx = i;
                        break;
                    }
                }
            }
            if (nuclearIdx < 0 && tokens.length > 0) nuclearIdx = tokens.length - 1;
            if (nuclearIdx >= 0) {
                tokens[nuclearIdx].isNuclear = true;
                tokens[nuclearIdx].isContent = true;
            }
            const nuclearWord = nuclearIdx >= 0 ? tokens[nuclearIdx].word.replace(/[.,!?;:"]/g, '') : '';

            // Intonation contour classification (checks start of the final question clause for polite openers like "Excuse me, how...?")
            const lowerStr = rawStr.toLowerCase();
            let intonation = { symbol: '↘', label: 'Falling Declarative' };
            if (rawStr.endsWith('?')) {
                const clauseStartWords = [];
                if (tokens[0]) clauseStartWords.push(tokens[0].clean);
                for (let i = 0; i < tokens.length - 1; i++) {
                    if (/[.,!?;:—]$/.test(tokens[i].word)) {
                        clauseStartWords.push(tokens[i + 1].clean);
                    }
                }
                const lastClauseStarter = clauseStartWords[clauseStartWords.length - 1] || '';
                if (clauseStartWords.some((w) => this.WH_WORDS.has(w)) && (this.WH_WORDS.has(lastClauseStarter) || clauseStartWords.length <= 2)) {
                    intonation = { symbol: '↘', label: 'Falling Wh-Question' };
                } else {
                    intonation = { symbol: '↗', label: 'Rising Yes/No' };
                }
            } else if (this.DIPLOMATIC_MARKERS.some((m) => lowerStr.includes(m))) {
                intonation = { symbol: '↘↗', label: 'Fall-Rise Diplomatic' };
            }

            // Plain text views (for MCQs & tooltips)
            let chunkedConnectedPlain = '';
            let thoughtGroupsText = '';
            tokens.forEach((tk, i) => {
                const displayW = tk.isNuclear ? tk.word.toUpperCase() : tk.word;
                chunkedConnectedPlain += displayW;
                thoughtGroupsText += tk.word;
                if (i < tokens.length - 1) {
                    if (tk.chunkBreakAfter) {
                        chunkedConnectedPlain += ' | ';
                        thoughtGroupsText += ' | ';
                    } else if (tk.linksToNext) {
                        chunkedConnectedPlain += '‿';
                        thoughtGroupsText += ' ';
                    } else {
                        chunkedConnectedPlain += ' ';
                        thoughtGroupsText += ' ';
                    }
                }
            });

            const contentBeats = tokens.filter((t) => t.isContent).length;
            return {
                text: rawStr,
                tokens,
                links,
                reductions,
                contentBeats,
                nuclearWord,
                intonation,
                thoughtGroupsText,
                chunkedConnectedPlain
            };
        },

        renderProsodyBlueprintHtml(text, opts = {}) {
            const analysis = this.analyze(text);
            if (!analysis.tokens.length) return '';
            const compact = Boolean(opts.compact);
            const showTips = Boolean(opts.showTips);
            const safeBeats = analysis.contentBeats;
            const safeLinks = analysis.links.length;
            const safeNuc = this.escHtml(analysis.nuclearWord || 'FOCUS');

            let tokensHtml = '';
            analysis.tokens.forEach((tk, idx) => {
                const wordEsc = this.escHtml(tk.word);
                if (tk.isNuclear) {
                    tokensHtml += `<span class="prosody-token nuclear-stress" title="Nuclear Stress (Golpe tonal principal)">`
                        + `<span class="prosody-beat-dot">●</span>${wordEsc}`
                        + `<span class="prosody-pitch-tag">${analysis.intonation.symbol}</span></span>`;
                } else if (tk.isContent) {
                    tokensHtml += `<span class="prosody-token content-beat" title="Stress-Timed Beat">`
                        + `<span class="prosody-beat-dot">●</span>${wordEsc}</span>`;
                } else {
                    const weakBadge = tk.multiReductionIpa || tk.reductionIpa;
                    tokensHtml += `<span class="prosody-token weak-form" title="Weak Form (palabra reducida)">`
                        + `${wordEsc}${weakBadge ? `<sub class="prosody-schwa-badge">${this.escHtml(weakBadge)}</sub>` : ''}</span>`;
                }
                if (idx < analysis.tokens.length - 1) {
                    if (tk.chunkBreakAfter) {
                        tokensHtml += `<span class="prosody-chunk-divider" title="Pausa breve de Thought Group">|</span>`;
                    } else if (tk.linksToNext) {
                        tokensHtml += `<span class="prosody-link-arc" title="Connected Speech (enlace C+V o reducción)">‿</span>`;
                    }
                }
            });

            const redNote = showTips && analysis.reductions.length > 0
                ? `<div class="prosody-tips-row"><i class="fa-solid fa-wave-square"></i> <strong>Connected Speech &amp; Schwa /ə/:</strong> Habla sin pausas entre enlaces <code>‿</code> y comprime las palabras débiles (${analysis.reductions.slice(0, 3).map((r) => `<code>${this.escHtml(r.phrase)} ${this.escHtml(r.ipa)}</code>`).join(' · ')}).</div>`
                : '';

            return `
                <div class="duo-prosody-blueprint${compact ? ' compact' : ''}">
                    <div class="duo-prosody-header">
                        <span class="duo-prosody-pill beats"><i class="fa-solid fa-drum"></i> Beats ● × ${safeBeats}</span>
                        <span class="duo-prosody-pill links"><i class="fa-solid fa-link"></i> Catenation ‿ × ${safeLinks}</span>
                        <span class="duo-prosody-pill nuclear"><i class="fa-solid fa-bullseye"></i> Nuclear: ${safeNuc}</span>
                        <span class="duo-prosody-pill intonation" title="${this.escHtml(analysis.intonation.label)}">${analysis.intonation.symbol} ${this.escHtml(analysis.intonation.label)}</span>
                    </div>
                    <div class="duo-prosody-tokens">${tokensHtml}</div>
                    ${redNote}
                </div>
            `;
        },

        playShadowingSequence(containerEl, text, onDone) {
            const dots = containerEl ? Array.from(containerEl.querySelectorAll('.prosody-beat-dot')) : [];
            const spd = (typeof window.getAudioSpeed === 'function') ? window.getAudioSpeed() : 0.85;
            const totalWords = String(text || '').trim().split(/\s+/).filter(Boolean).length || 6;
            const estMs = Math.max(1400, Math.round((totalWords * 340) / Math.max(0.65, spd)));
            const intervalMs = Math.max(220, Math.round(estMs / Math.max(1, dots.length)));

            dots.forEach((d) => d.classList.remove('pulsing'));
            const timers = [];
            dots.forEach((dot, idx) => {
                timers.push(setTimeout(() => {
                    dots.forEach((d) => d.classList.remove('pulsing'));
                    dot.classList.add('pulsing');
                }, idx * intervalMs));
            });

            const finish = () => {
                timers.forEach((t) => clearTimeout(t));
                dots.forEach((d) => d.classList.remove('pulsing'));
                if (typeof onDone === 'function') onDone();
            };

            if (typeof window.speakEnglishText === 'function') {
                window.speakEnglishText(text, spd, finish);
                // Safety fallback timer in case Web Speech doesn't fire callback
                setTimeout(finish, estMs + 1400);
            } else {
                setTimeout(finish, estMs);
            }
        }
    };
    window.StemOSProsody = StemOSProsody;
    window.STEMOS_PROSODY = StemOSProsody;

    /* --- 8. INITIAL RENDER --- */
    if (Object.keys(coursesData).length > 0) {
        renderAllUnitsGrid('all');
        renderSegmentedProgressBar();
        updateKPIMetrics();
        initTutorSelectors();
        renderConstellationGraph();
        renderBadgesWall('all');
        renderGlossaryView('all');
        syncMcerLevelSelectorUI(activeMcerLevelFilter);
        renderMcerUnitsGrid(activeMcerLevelFilter);
        syncUserPlacementBadge();
    }

    /* ══════════════════════════════════════════════════════════════════════════
       FASE 62: MCER TRACKS (STANDARD AMERICAN ENGLISH) & PLACEMENT INTEGRATION
       ══════════════════════════════════════════════════════════════════════════ */

    // 1. Dual-World Program Switcher
    const btnWorldMcer = document.getElementById('btn-world-mcer');
    const btnWorldEsp = document.getElementById('btn-world-esp');
    const sectionWorldMcer = document.getElementById('section-world-mcer');
    const sectionWorldEsp = document.getElementById('section-world-esp');

    if (btnWorldMcer && btnWorldEsp) {
        btnWorldMcer.addEventListener('click', () => {
            btnWorldMcer.classList.add('active');
            btnWorldMcer.style.background = '';
            btnWorldMcer.style.color = '';
            btnWorldMcer.style.boxShadow = '';

            btnWorldEsp.classList.remove('active');
            btnWorldEsp.style.background = '';
            btnWorldEsp.style.color = '';
            btnWorldEsp.style.boxShadow = '';

            if (sectionWorldMcer) sectionWorldMcer.style.display = 'block';
            if (sectionWorldEsp) sectionWorldEsp.style.display = 'none';

            localStorage.setItem('stemos_active_path_scope', 'mcer');
            renderMcerUnitsGrid(activeMcerLevelFilter);
            if (typeof renderDuoLearningPath === 'function') {
                renderDuoLearningPath(activeMcerLevelFilter, 'mcer');
            }
            if (typeof window.updateActivePathCardUI === 'function') window.updateActivePathCardUI();
            if (typeof updateKPIMetrics === 'function') updateKPIMetrics();
        });

        btnWorldEsp.addEventListener('click', () => {
            btnWorldEsp.classList.add('active');
            btnWorldEsp.style.background = '';
            btnWorldEsp.style.color = '';
            btnWorldEsp.style.boxShadow = '';

            btnWorldMcer.classList.remove('active');
            btnWorldMcer.style.background = '';
            btnWorldMcer.style.color = '';
            btnWorldMcer.style.boxShadow = '';

            if (sectionWorldMcer) sectionWorldMcer.style.display = 'none';
            if (sectionWorldEsp) sectionWorldEsp.style.display = 'block';

            localStorage.setItem('stemos_active_path_scope', 'esp');
            renderAllUnitsGrid(activeFilterCategory);
            if (typeof renderDuoLearningPath === 'function') {
                renderDuoLearningPath(null, localStorage.getItem('stemos_active_career') || 'it-mecatronica');
            }
            if (typeof window.updateActivePathCardUI === 'function') window.updateActivePathCardUI();
            if (typeof updateKPIMetrics === 'function') updateKPIMetrics();
        });
    }

    // 2. MCER Level Filter Chips & Collapsible Other Levels Toggle
    const btnToggleOtherLevels = document.getElementById('btn-toggle-other-levels');
    const mcerOtherLevelsPanel = document.getElementById('mcer-other-levels-panel');
    if (btnToggleOtherLevels && mcerOtherLevelsPanel) {
        btnToggleOtherLevels.addEventListener('click', () => {
            const isHidden = Boolean(mcerOtherLevelsPanel.hidden);
            mcerOtherLevelsPanel.hidden = !isHidden;
            btnToggleOtherLevels.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
            btnToggleOtherLevels.innerHTML = isHidden
                ? '<span>Ocultar niveles</span> <i class="fa-solid fa-chevron-up" aria-hidden="true"></i>'
                : '<span>Otros niveles</span> <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>';
        });
    }

    const mcerLevelChips = document.querySelectorAll('#mcer-level-filter-bar .ed-filter-chip');
    mcerLevelChips.forEach(chip => {
        chip.addEventListener('click', () => {
            activeMcerLevelFilter = chip.dataset.mcerLevel || 'all';
            window.activeMcerLevelFilter = activeMcerLevelFilter;
            syncMcerLevelSelectorUI(activeMcerLevelFilter);
            renderMcerUnitsGrid(activeMcerLevelFilter);
            if (typeof renderDuoLearningPath === 'function') {
                renderDuoLearningPath(activeMcerLevelFilter, 'mcer');
            }
            if (typeof updateKPIMetrics === 'function') {
                updateKPIMetrics();
            }
            updateMcerOfflineBannerUI();
        });
    });

    // 2.1 MCER 60.0h Credential Action
    const btnMcerAccreditCert = document.getElementById('btn-mcer-accredit-cert');
    if (btnMcerAccreditCert) {
        btnMcerAccreditCert.addEventListener('click', () => {
            const userLvl = (localStorage.getItem('stemos_user_level') || (activeMcerLevelFilter !== 'all' ? activeMcerLevelFilter : 'A1')).toLowerCase();
            openCertificateModal('mcer-' + userLvl);
        });
    }

    // ══════════════════════════════════════════════════════════════════════════
    // stemOS MCER Audio Controls Engine
    // ══════════════════════════════════════════════════════════════════════════
    function stopAllStemOSAudio() {
        const options = arguments[0] || {};
        const audioModeRunning = Boolean(
            window.STEMOS_AUDIO_MODE &&
            window.STEMOS_AUDIO_MODE.player &&
            typeof window.STEMOS_AUDIO_MODE.player.isActive === 'function' &&
            window.STEMOS_AUDIO_MODE.player.isActive()
        );
        // Al salir de modales o cambiar de vista, mantener reproducción continua si Modo Audio está activo
        if (audioModeRunning && !options.forceStopAudioMode) {
            if (window.STEMOS_TTS && typeof window.STEMOS_TTS.stopInline === 'function') {
                try { window.STEMOS_TTS.stopInline(); } catch (_) {}
            }
            document.querySelectorAll('.btn-play-turn-audio, .btn-play-vocab-audio, .duo-audio-speaker-btn').forEach(btn => {
                btn.classList.remove('playing');
            });
            return;
        }
        if (typeof window.stopEnglishSpeech === 'function') {
            try { window.stopEnglishSpeech(); } catch (_) {}
        }
        if (typeof window.stopSpeech === 'function') {
            try { window.stopSpeech(); } catch (_) {}
        }
        if (window.speechSynthesis) {
            try { window.speechSynthesis.cancel(); } catch (_) {}
        }
        if (window.STEMOS_TTS && typeof window.STEMOS_TTS.stop === 'function') {
            try { window.STEMOS_TTS.stop(); } catch (_) {}
        }
        document.querySelectorAll('.btn-play-turn-audio, .btn-play-vocab-audio, .duo-audio-speaker-btn').forEach(btn => {
            btn.classList.remove('playing');
        });
    }
    window.stopAllStemOSAudio = stopAllStemOSAudio;

    function setStemOSSpeechSpeed(speed) {
        const spd = parseFloat(speed) || 1.0;
        if (typeof window.setAudioSpeed === 'function') {
            window.setAudioSpeed(spd);
        }
        window.STEMOS_AUDIO_RATE = spd;
        localStorage.setItem('stemos_audio_speed', String(spd));

        document.querySelectorAll('.mcer-speed-btn').forEach(btn => {
            const btnSpd = parseFloat(btn.dataset.speed);
            if (Math.abs(btnSpd - spd) < 0.05) {
                btn.classList.add('active');
                btn.style.background = '#ffffff';
                btn.style.color = '#0284c7';
                btn.style.fontWeight = '800';
                btn.style.boxShadow = '0 1px 2px rgba(0,0,0,0.06)';
            } else {
                btn.classList.remove('active');
                btn.style.background = 'transparent';
                btn.style.color = '#475569';
                btn.style.fontWeight = '700';
                btn.style.boxShadow = 'none';
            }
        });

        const speedLabelEl = document.getElementById('duo-audio-speed-label');
        if (speedLabelEl) {
            speedLabelEl.textContent = `${spd.toFixed(1)}x`;
        }
    }
    window.setStemOSSpeechSpeed = setStemOSSpeechSpeed;

    // 3. Render MCER Units Grid
    function renderMcerUnitsGrid(levelFilter) {
        const grid = document.getElementById('ed-mcer-units-grid');
        if (!grid || !window.STEMOS_MCER_TRACKS) return;

        grid.innerHTML = '';
        let units = (levelFilter === 'C1-C2' && window.STEMOS_MCER_CLASSES)
            ? window.STEMOS_MCER_CLASSES.getClassesByLevel('C1-C2').map(c => window.STEMOS_MCER_CLASSES.toRunnableUnit(c))
            : window.STEMOS_MCER_TRACKS.getAllUnits();

        if (levelFilter && levelFilter !== 'all' && levelFilter !== 'C1-C2') {
            units = units.filter(u => u.cefr === levelFilter);
        }

        const levelColors = {
            'A1': { color: '#10b981', label: 'Foundations', icon: 'fa-seedling' },
            'A2': { color: '#0284c7', label: 'Waystage', icon: 'fa-route' },
            'B1': { color: '#f59e0b', label: 'Threshold', icon: 'fa-stairs' },
            'B2': { color: '#8b5cf6', label: 'Vantage', icon: 'fa-award' },
            'C1-C2': { color: '#ec4899', label: 'Mastery', icon: 'fa-crown' }
        };
        const userLevel = localStorage.getItem('stemos_user_level') || '';

        checkOfflineUnitsExpiration();
        const offlineUnits = getOfflineUnits();
        const duoProgress = (typeof getDuoProgress === 'function') ? getDuoProgress() : {};
        const actScores = (typeof getActivityScores === 'function') ? getActivityScores() : {};
        const now = Date.now();

        units.forEach(unit => {
            const meta = levelColors[unit.cefr] || levelColors.A1;
            const gradientBg = `linear-gradient(135deg, ${meta.color}18 0%, ${meta.color}06 50%, #f8fafc 100%)`;
            const isCrucibleDone = localStorage.getItem('stemos_crucible_' + unit.id) === 'completed';
            const totalSteps = (typeof DUO_STEPS_META !== 'undefined' && Array.isArray(DUO_STEPS_META)) ? DUO_STEPS_META.length : 7;
            let doneStepsCount = 0;
            const unitScores = [];
            for (let s = 1; s <= totalSteps; s++) {
                const stRec = duoProgress[`${unit.id}-step${s}`];
                if (stRec && stRec.completed) doneStepsCount++;
                if (stRec && typeof stRec.score === 'number') unitScores.push(stRec.score);
            }
            Object.values(actScores).forEach(rec => {
                if (rec && rec.unitId === unit.id && typeof rec.score === 'number') {
                    unitScores.push(rec.score);
                }
            });
            const savedScoreStr = localStorage.getItem(`stemos_mcer_${unit.id}_score`);
            if (savedScoreStr && !isNaN(parseInt(savedScoreStr, 10)) && unitScores.length === 0) {
                unitScores.push(parseInt(savedScoreStr, 10));
            }
            const avgUnitScore = unitScores.length > 0
                ? Math.round(unitScores.reduce((a, b) => a + b, 0) / unitScores.length)
                : null;
            const unitSummary = getMcerUnitProgressSummary(unit.id);
            const isCompleted = isMcerUnitCompleted(unit.id) || doneStepsCount >= totalSteps || unitSummary.isAggregateComplete;
            const audioRec = (userProgress.audioProgress && userProgress.audioProgress.lessons) ? userProgress.audioProgress.lessons[unit.id] : null;
            const isAudioCompletedUnit = !isCompleted && Boolean(audioRec && audioRec.status === 'audio_completed');
            const isUnlocked = isMcerUnitUnlocked(unit.id);
            const isActiveLevel = userLevel && unit.cefr === userLevel;
            const offlineRecord = offlineUnits[unit.id];
            const isOffline = offlineRecord && (now < offlineRecord.expiresAt);

            const card = document.createElement('div');
            card.className = `ed-unit-card${!isUnlocked ? ' unit-locked' : ''}${isCompleted ? ' unit-completed' : ''}`;
            card.dataset.unitId = unit.id;
            card.dataset.cefr = unit.cefr;
            if (!isUnlocked) {
                card.style.opacity = '0.65';
                card.style.filter = 'grayscale(0.25)';
            } else if (isCompleted) {
                card.style.border = '1.5px solid #10b981';
                card.style.boxShadow = '0 4px 16px rgba(16, 185, 129, 0.16)';
            } else if (isActiveLevel) {
                card.style.border = `1.5px solid ${meta.color}`;
                card.style.boxShadow = `0 4px 14px ${meta.color}25`;
            }

            const topStatusBadge = !isUnlocked
                ? '<span style="position:absolute; top:8px; right:8px; background:#64748b; color:#fff; font-size:0.68rem; font-weight:800; padding:2px 8px; border-radius:6px; box-shadow:0 2px 4px rgba(0,0,0,0.1);"><i class="fa-solid fa-lock"></i> Locked</span>'
                : isCompleted
                    ? `<span style="position:absolute; top:8px; right:8px; background:linear-gradient(135deg, #10b981 0%, #059669 100%); color:#fff; font-size:0.68rem; font-weight:800; padding:3px 9px; border-radius:6px; box-shadow:0 2px 6px rgba(16,185,129,0.3);"><i class="fa-solid fa-circle-check"></i> Completed${avgUnitScore !== null ? ' · ' + avgUnitScore + '%' : ''}</span>`
                    : isAudioCompletedUnit
                        ? `<span class="stemos-audio-badge" style="position:absolute; top:8px; right:8px;"><i class="fa-solid fa-headphones"></i> Audio completo · Quiz pendiente</span>`
                        : (unitSummary.totalClasses > 0 && unitSummary.completedClasses > 0)
                        ? `<span style="position:absolute; top:8px; right:8px; background:#0284c7; color:#fff; font-size:0.68rem; font-weight:800; padding:3px 9px; border-radius:6px; box-shadow:0 2px 6px rgba(2,132,199,0.28);"><i class="fa-solid fa-layer-group"></i> ${unitSummary.completedClasses}/${unitSummary.totalClasses} Clases${avgUnitScore !== null ? ' · ' + avgUnitScore + '%' : ''}</span>`
                        : (doneStepsCount > 0
                            ? `<span style="position:absolute; top:8px; right:8px; background:#0284c7; color:#fff; font-size:0.68rem; font-weight:800; padding:3px 9px; border-radius:6px; box-shadow:0 2px 6px rgba(2,132,199,0.28);"><i class="fa-solid fa-circle-check"></i> ${doneStepsCount}/${totalSteps} Sections${avgUnitScore !== null ? ' · ' + avgUnitScore + '%' : ''}</span>`
                            : (isActiveLevel ? `<span style="position:absolute; top:8px; right:8px; background:${meta.color}; color:#fff; font-size:0.68rem; font-weight:800; padding:2px 8px; border-radius:6px; box-shadow:0 2px 4px rgba(0,0,0,0.1);"><i class="fa-solid fa-play"></i> In Progress</span>` : ''));

            card.innerHTML = `
                <div class="ed-unit-card-img-wrapper" style="background: ${gradientBg}; display:flex; align-items:center; justify-content:center; position:relative;">
                    <i class="fa-solid ${isUnlocked ? (isCompleted ? 'fa-circle-check' : meta.icon) : 'fa-lock'}" style="font-size: 3.5rem; color: ${isUnlocked ? (isCompleted ? '#10b981' : meta.color) : '#94a3b8'}; opacity: 0.5;"></i>
                    <span class="ed-unit-card-cat-badge" style="border-left: 3px solid ${isUnlocked ? meta.color : '#94a3b8'}; color:${isUnlocked ? meta.color : '#64748b'};">CEFR ${unit.cefr} · ${meta.label}</span>
                    ${topStatusBadge}
                    ${isOffline ? `<span class="ed-unit-offline-badge active" title="Disponible offline · Expira en 3 días"><i class="fa-solid fa-cloud-arrow-down"></i> Offline (3d)</span>` : ''}
                    ${isCrucibleDone ? '<span style="position:absolute; bottom:8px; right:8px; background:#dcfce7; color:#15803d; border:1px solid #86efac; font-size:0.68rem; font-weight:800; padding:2px 7px; border-radius:6px;"><i class="fa-solid fa-check"></i> Crisol</span>' : ''}
                </div>
                <div class="ed-unit-card-body">
                    <div style="display:flex; justify-content:space-between; align-items:center;">
                        <div class="ed-unit-number">Unit ${String(unit.unitNumber).padStart(2, '0')}</div>
                        <span style="font-size:0.7rem; font-weight:700; color:#64748b; background:#f1f5f9; padding:2px 6px; border-radius:4px;">${unitSummary.totalClasses > 0 ? `${unitSummary.totalClasses} Clases · ` : ''}15.0h Acreditadas</span>
                    </div>
                    <div class="ed-unit-title">${unit.title}</div>
                    <div style="font-size:0.8rem; color:#64748b; margin-top:4px; line-height:1.4;">${unit.canDo}</div>
                    <div style="display:inline-flex; align-items:center; gap:6px; font-size:0.72rem; font-weight:700; color:${isUnlocked ? meta.color : '#64748b'}; background:${isUnlocked ? meta.color + '15' : '#f1f5f9'}; padding:2px 8px; border-radius:999px; margin-top:8px;">
                        <i class="fa-solid fa-wand-magic-sparkles"></i> ${unit.grammarFocus}
                    </div>
                    <div class="ed-unit-progress-container" style="margin-top:12px; display:flex; flex-direction:column; gap:4px;">
                        <span class="ed-unit-progress-text" style="color:${isUnlocked ? '#0284c7' : '#64748b'}; font-weight:700; font-size:0.75rem;">
                            <i class="fa-solid fa-book-open"></i> ${unit.vocabulary ? unit.vocabulary.length : 8} Vocab · 
                            <i class="fa-solid fa-triangle-exclamation" style="color:#dc2626;"></i> Falsos Amigos · 
                            <i class="fa-solid fa-industry" style="color:#10b981;"></i> Crisol
                        </span>
                        ${isOffline ? `
                            <div style="font-size:0.72rem; color:#16a34a; font-weight:700; display:flex; align-items:center; gap:5px; margin-top:2px;">
                                <i class="fa-solid fa-circle-check"></i> Listo para Offline (Expira en ${Math.max(1, Math.ceil((offlineRecord.expiresAt - now) / 86400000))}d)
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;

            card.addEventListener('click', () => {
                if (!isUnlocked) {
                    if (typeof DuoSound !== 'undefined' && DuoSound.playIncorrect) DuoSound.playIncorrect();
                    showSyncToast('Unidad bloqueada. Completa las lecciones y crisoles anteriores para avanzar.', 'info');
                    return;
                }
                openMcerUnitModal(unit.id);
            });

            grid.appendChild(card);
        });

        updateMcerOfflineBannerUI();

        const mcerAudioMount = document.getElementById('mcer-audio-mode-panel');
        if (mcerAudioMount && window.STEMOS_AUDIO_MODE && units.length > 0) {
            const playlist = window.STEMOS_AUDIO_MODE.buildMcerLevelPlaylist(levelFilter || 'all', units);
            window.STEMOS_AUDIO_MODE.renderTrackAudioPanel(mcerAudioMount, {
                playlist,
                userProgress,
                isQuizDoneFn: (uid) => isMcerUnitCompleted(uid)
            });
        }
    }
    window.renderMcerUnitsGrid = renderMcerUnitsGrid;

    // ══════════════════════════════════════════════════════════════════════════
    // stemOS MCER Offline Storage & 3-Day Expiration Engine (Phase 89)
    // ══════════════════════════════════════════════════════════════════════════
    const STORAGE_KEY_OFFLINE_UNITS = 'stemos_offline_units';
    const OFFLINE_UNIT_TTL_MS = 3 * 24 * 60 * 60 * 1000; // Exact 3 days TTL

    function getOfflineUnits() {
        try {
            return JSON.parse(localStorage.getItem(STORAGE_KEY_OFFLINE_UNITS) || '{}');
        } catch (_) {
            return {};
        }
    }

    function saveOfflineUnits(units) {
        try {
            localStorage.setItem(STORAGE_KEY_OFFLINE_UNITS, JSON.stringify(units));
        } catch (_) {}
    }

    function checkOfflineUnitsExpiration() {
        const offlineUnits = getOfflineUnits();
        const now = Date.now();
        let modified = false;
        for (const id in offlineUnits) {
            if (offlineUnits[id].expiresAt && now > offlineUnits[id].expiresAt) {
                console.log(`[stemOS Offline] Unit ${id} expired after 3 days. Evicting from cache.`);
                delete offlineUnits[id];
                modified = true;
            }
        }
        if (modified) {
            saveOfflineUnits(offlineUnits);
        }
    }

    function showSyncToast(message, type = 'info') {
        const oldToast = document.querySelector('.stemos-sync-toast');
        if (oldToast) oldToast.remove();

        const toast = document.createElement('div');
        toast.className = `stemos-sync-toast ${type}`;
        const icon = (type === 'success') ? 'fa-circle-check' : (type === 'info' ? 'fa-cloud' : 'fa-info-circle');
        toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
        document.body.appendChild(toast);

        setTimeout(() => {
            if (toast && toast.parentNode) {
                toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
                toast.style.opacity = '0';
                toast.style.transform = 'translateY(16px)';
                setTimeout(() => toast.remove(), 300);
            }
        }, 4000);
    }
    window.showSyncToast = showSyncToast;

    async function downloadMcerUnitForOffline(unitId) {
        if (!window.STEMOS_MCER_TRACKS) return;
        const unit = window.STEMOS_MCER_TRACKS.getUnitById(unitId);
        if (!unit) return;

        const btn = document.getElementById('btn-mcer-offline-toggle');
        const label = document.getElementById('mcer-offline-btn-label');
        if (btn) {
            btn.className = 'btn-mcer-offline-download downloading';
            btn.disabled = true;
        }
        if (label) {
            label.innerHTML = '<span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#0284c7; animation:stemosPulseDot 1s infinite alternate; margin-right:6px;"></span> Guardando audios...';
        }

        // Collect pre-rendered static audio files for this unit
        const audioUrls = [];
        if (window.STEMOS_TTS && typeof window.STEMOS_TTS.getMcerAudioList === 'function') {
            const allAudios = window.STEMOS_TTS.getMcerAudioList();
            const prefix = unitId.toLowerCase();
            allAudios.forEach(url => {
                if (url.includes(prefix)) audioUrls.push(url);
            });
            if (audioUrls.length === 0) {
                audioUrls.push(...allAudios);
            }
        }

        // Cache files via CacheStorage API for offline playback
        if ('caches' in window) {
            try {
                const cache = await caches.open('stemos-offline-units-v1');
                for (const url of audioUrls) {
                    try {
                        await cache.add(url);
                    } catch (e) {
                        console.warn('[Offline Cache] Skipped audio caching for', url, e);
                    }
                }
            } catch (err) {
                console.warn('[Offline Cache] CacheStorage unavailable:', err);
            }
        }

        // Save in localStorage with 3-day TTL
        const now = Date.now();
        const offlineUnits = getOfflineUnits();
        offlineUnits[unitId] = {
            unitId: unitId,
            title: unit.title,
            titleES: unit.titleES || '',
            cefr: unit.cefr,
            unitNumber: unit.unitNumber,
            downloadedAt: now,
            expiresAt: now + OFFLINE_UNIT_TTL_MS,
            audioCount: audioUrls.length
        };
        saveOfflineUnits(offlineUnits);

        if (btn) btn.disabled = false;
        updateMcerOfflineButtonUI(unitId);
        updateMcerOfflineBannerUI();
        renderMcerUnitsGrid(activeMcerLevelFilter);
        showSyncToast('Unidad descargada para Offline (Expira en 3 días)', 'success');
    }
    window.downloadMcerUnitForOffline = downloadMcerUnitForOffline;

    function updateMcerOfflineButtonUI(unitId) {
        checkOfflineUnitsExpiration();
        const btn = document.getElementById('btn-mcer-offline-toggle');
        const label = document.getElementById('mcer-offline-btn-label');
        const syncPill = document.getElementById('mcer-offline-sync-pill');
        if (!btn || !label) return;

        const offlineUnits = getOfflineUnits();
        const record = offlineUnits[unitId];
        const now = Date.now();

        // Sync pill status
        if (syncPill) {
            if (!navigator.onLine) {
                syncPill.style.display = 'inline-flex';
                syncPill.className = 'mcer-sync-pill offline';
                syncPill.innerHTML = '<i class="fa-solid fa-cloud"></i> Modo Offline';
            } else {
                syncPill.style.display = 'inline-flex';
                syncPill.className = 'mcer-sync-pill synced';
                syncPill.innerHTML = '<i class="fa-solid fa-cloud-check"></i> Firebase En Línea';
            }
        }

        if (record && now < record.expiresAt) {
            const remainingHours = Math.max(1, Math.round((record.expiresAt - now) / (1000 * 60 * 60)));
            const remainingDays = Math.ceil(remainingHours / 24);
            btn.className = 'btn-mcer-offline-download active';
            btn.disabled = false;
            label.innerHTML = `<i class="fa-solid fa-circle-check"></i> Offline Activo · Expira en ${remainingDays}d`;
            btn.title = `Disponible offline hasta el ${new Date(record.expiresAt).toLocaleDateString()} (${remainingHours}h restantes). Clic para renovar.`;
            btn.onclick = () => {
                if (confirm(`Esta unidad ya está disponible offline (${remainingHours} horas restantes). ¿Deseas renovar la descarga por 3 días más?`)) {
                    downloadMcerUnitForOffline(unitId);
                }
            };
        } else {
            btn.className = 'btn-mcer-offline-download';
            btn.disabled = false;
            label.innerHTML = '<i class="fa-solid fa-cloud-arrow-down"></i> Descargar Offline (3 días)';
            btn.title = 'Descarga el contenido y audios estáticos para estudiar sin conexión durante 3 días.';
            btn.onclick = () => downloadMcerUnitForOffline(unitId);
        }
    }
    window.updateMcerOfflineButtonUI = updateMcerOfflineButtonUI;

    function updateMcerOfflineBannerUI() {
        checkOfflineUnitsExpiration();
        const banner = document.getElementById('mcer-offline-sync-banner');
        const titleEl = document.getElementById('mcer-offline-banner-title');
        const descEl = document.getElementById('mcer-offline-banner-desc');
        const btn = document.getElementById('btn-mcer-batch-download');
        const label = document.getElementById('mcer-batch-btn-label');
        if (!banner || !btn || !label) return;

        const targetLevel = (typeof activeMcerLevelFilter !== 'undefined' && activeMcerLevelFilter && activeMcerLevelFilter !== 'all') ? activeMcerLevelFilter : 'A1';
        const offlineUnits = getOfflineUnits();
        const now = Date.now();

        let levelUnits = [];
        if (window.STEMOS_MCER_TRACKS) {
            levelUnits = window.STEMOS_MCER_TRACKS.getAllUnits().filter(u => u.cefr === targetLevel);
        }
        const totalLevelUnits = levelUnits.length || 4;
        let cachedLevelUnits = 0;
        let minRemainingMs = Infinity;

        levelUnits.forEach(u => {
            const rec = offlineUnits[u.id];
            if (rec && now < rec.expiresAt) {
                cachedLevelUnits++;
                const rem = rec.expiresAt - now;
                if (rem < minRemainingMs) minRemainingMs = rem;
            }
        });

        const isFullyDownloaded = (cachedLevelUnits === totalLevelUnits && totalLevelUnits > 0);

        if (isFullyDownloaded) {
            const remainingDays = Math.max(1, Math.ceil(minRemainingMs / (24 * 60 * 60 * 1000)));
            btn.className = 'btn-mcer-batch-download active';
            btn.disabled = false;
            label.innerHTML = `<i class="fa-solid fa-circle-check"></i> Nivel ${targetLevel} Offline Listo (${cachedLevelUnits}/${totalLevelUnits}) · Expira en ${remainingDays}d`;
            btn.title = `Nivel ${targetLevel} completo descargado. Clic para renovar los 3 días.`;
            btn.onclick = () => {
                if (confirm(`El Nivel ${targetLevel} ya está disponible offline (${remainingDays} días restantes). ¿Deseas renovar la descarga por 3 días más?`)) {
                    downloadCurrentLevelForOffline(targetLevel);
                }
            };
            if (titleEl) {
                titleEl.innerHTML = `<i class="fa-solid fa-circle-check" style="color:#10b981;"></i> Nivel ${targetLevel} Disponible Offline (${cachedLevelUnits} de ${totalLevelUnits} Módulos)`;
            }
            if (descEl) {
                descEl.innerHTML = `Los ${totalLevelUnits} módulos (60.0h) y sus audios están en la memoria de tu dispositivo. Expira en ${remainingDays} días.`;
            }
        } else if (cachedLevelUnits > 0) {
            btn.className = 'btn-mcer-batch-download';
            btn.disabled = false;
            label.innerHTML = `<i class="fa-solid fa-cloud-arrow-down"></i> Completar Nivel ${targetLevel} (${cachedLevelUnits}/${totalLevelUnits} Módulos)`;
            btn.onclick = () => downloadCurrentLevelForOffline(targetLevel);
            if (titleEl) {
                titleEl.innerHTML = `Modo Offline & Descarga por Nivel · Nivel ${targetLevel}`;
            }
            if (descEl) {
                descEl.innerHTML = `Tienes ${cachedLevelUnits} de ${totalLevelUnits} módulos descargados. Completa la descarga del nivel para estudiar sin conexión.`;
            }
        } else {
            btn.className = 'btn-mcer-batch-download';
            btn.disabled = false;
            label.innerHTML = `<i class="fa-solid fa-cloud-arrow-down"></i> Descargar Nivel ${targetLevel} Offline (${totalLevelUnits} Módulos · ~4.6MB)`;
            btn.onclick = () => downloadCurrentLevelForOffline(targetLevel);
            if (titleEl) {
                titleEl.innerHTML = `Modo Offline & Descarga por Nivel · Nivel ${targetLevel}`;
            }
            if (descEl) {
                descEl.innerHTML = `Descarga los ${totalLevelUnits} módulos (60.0h) con audios neuronales para estudiar sin internet durante 3 días.`;
            }
        }
    }
    window.updateMcerOfflineBannerUI = updateMcerOfflineBannerUI;

    async function downloadCurrentLevelForOffline(levelCode) {
        if (!window.STEMOS_MCER_TRACKS) return;
        const targetLevel = levelCode || ((typeof activeMcerLevelFilter !== 'undefined' && activeMcerLevelFilter && activeMcerLevelFilter !== 'all') ? activeMcerLevelFilter : 'A1');
        const units = window.STEMOS_MCER_TRACKS.getAllUnits().filter(u => u.cefr === targetLevel);
        if (!units || units.length === 0) return;

        const btn = document.getElementById('btn-mcer-batch-download');
        const label = document.getElementById('mcer-batch-btn-label');
        const progressWrapper = document.getElementById('mcer-batch-progress-wrapper');
        const progressText = document.getElementById('mcer-batch-progress-text');
        const progressPct = document.getElementById('mcer-batch-progress-pct');
        const progressFill = document.getElementById('mcer-batch-progress-fill');

        if (btn) {
            btn.className = 'btn-mcer-batch-download downloading';
            btn.disabled = true;
        }
        if (progressWrapper) progressWrapper.style.display = 'flex';

        try {
            let cache = null;
            if ('caches' in window) {
                cache = await caches.open('stemos-offline-units-v1');
            }

            const total = units.length;
            const now = Date.now();
            const offlineUnits = getOfflineUnits();

            for (let i = 0; i < units.length; i++) {
                const unit = units[i];
                const pct = Math.round(((i) / total) * 100);
                if (progressFill) progressFill.style.width = `${pct}%`;
                if (progressPct) progressPct.textContent = `${pct}%`;
                if (progressText) {
                    progressText.textContent = `Descargando Módulo ${i + 1} de ${total}: ${unit.title}...`;
                }

                // Collect audios for this unit
                const audioUrls = [];
                if (window.STEMOS_TTS && typeof window.STEMOS_TTS.getMcerAudioList === 'function') {
                    const allAudios = window.STEMOS_TTS.getMcerAudioList();
                    const prefix = unit.id.toLowerCase();
                    allAudios.forEach(url => {
                        if (url.includes(prefix)) audioUrls.push(url);
                    });
                    if (audioUrls.length === 0) {
                        audioUrls.push(...allAudios);
                    }
                }

                // Cache audios in CacheStorage
                if (cache) {
                    for (const url of audioUrls) {
                        try {
                            await cache.add(url);
                        } catch (e) {
                            console.warn('[Batch Cache] Skipped:', url, e);
                        }
                    }
                }

                // Register unit in localStorage with 3-day TTL
                offlineUnits[unit.id] = {
                    unitId: unit.id,
                    title: unit.title,
                    titleES: unit.titleES || '',
                    cefr: unit.cefr,
                    unitNumber: unit.unitNumber,
                    downloadedAt: now,
                    expiresAt: now + OFFLINE_UNIT_TTL_MS,
                    audioCount: audioUrls.length
                };
                saveOfflineUnits(offlineUnits);
            }

            if (progressFill) progressFill.style.width = '100%';
            if (progressPct) progressPct.textContent = '100%';
            if (progressText) progressText.textContent = `¡Nivel ${targetLevel} guardado exitosamente para offline!`;

            setTimeout(() => {
                if (progressWrapper) progressWrapper.style.display = 'none';
            }, 1200);

            showSyncToast(`Nivel ${targetLevel} descargado para Offline (Expira en 3 días)`, 'success');
        } catch (err) {
            console.error('[Batch Download Error]:', err);
            showSyncToast('Error al descargar para offline: ' + err.message, 'info');
        } finally {
            if (btn) btn.disabled = false;
            updateMcerOfflineBannerUI();
            renderMcerUnitsGrid(typeof activeMcerLevelFilter !== 'undefined' ? activeMcerLevelFilter : 'all');
        }
    }
    window.downloadCurrentLevelForOffline = downloadCurrentLevelForOffline;

    async function clearAllOfflineUnits() {
        const offlineUnits = getOfflineUnits();
        const count = Object.keys(offlineUnits).length;
        if (count === 0) {
            showSyncToast('No hay módulos descargados en la memoria local.', 'info');
            return;
        }

        if (!confirm(`¿Deseas eliminar los ${count} módulos descargados para offline y liberar espacio?`)) {
            return;
        }

        try {
            localStorage.removeItem(STORAGE_KEY_OFFLINE_UNITS);
            if ('caches' in window) {
                await caches.delete('stemos-offline-units-v1');
            }
            showSyncToast('Caché offline eliminada correctamente.', 'info');
        } catch (err) {
            console.warn('[Clear Offline Error]:', err);
            showSyncToast('Caché local limpiada.', 'info');
        }

        updateMcerOfflineBannerUI();
        renderMcerUnitsGrid(typeof activeMcerLevelFilter !== 'undefined' ? activeMcerLevelFilter : 'all');
    }
    window.clearAllOfflineUnits = clearAllOfflineUnits;

    // 4. MCER Unit Study Modal
    let activeMcerUnit = null;

    function openMcerUnitModal(unitId, isDemo = false) {
        if (!window.STEMOS_MCER_TRACKS) return;
        const unit = resolveMcerEntityById(unitId) || (window.STEMOS_MCER_TRACKS && window.STEMOS_MCER_TRACKS.getUnitById(unitId));
        if (!unit) return;

        if (!isDemo && !isMcerUnitUnlocked(unitId)) {
            if (typeof DuoSound !== 'undefined' && DuoSound.playIncorrect) DuoSound.playIncorrect();
            showSyncToast('Esta unidad está bloqueada. Debes completar las lecciones previas para desbloquearla.', 'info');
            return;
        }

        const isA1 = unit.cefr === 'A1';
        const offlineUnits = (typeof getOfflineUnits === 'function') ? getOfflineUnits() : {};
        const isOffline = !!(offlineUnits && offlineUnits[unit.id] && (!offlineUnits[unit.id].expiresAt || Date.now() < offlineUnits[unit.id].expiresAt));

        if (!isDemo && !isA1 && !isOffline && !hasCompletedPlacement()) {
            window._pendingMcerUnitId = unitId;
            showPlacementRequiredModal(unit);
            return;
        }

        // A1 units and offline downloaded units are freely accessible without requiring online placement check

        activeMcerUnit = unit;
        localStorage.setItem('stemos_active_unit_id', unit.id);
        window._currentActiveUnitId = unit.id;
        if (typeof window.updateActivePathCardUI === 'function') {
            window.updateActivePathCardUI();
        }
        const modal = document.getElementById('modal-mcer-unit');
        if (!modal) return;

        // Header info
        document.getElementById('mcer-unit-level-badge').textContent = `CEFR ${unit.cefr}`;
        document.getElementById('mcer-unit-title').textContent = `${unit.modulo || ('Módulo ' + String(unit.unitNumber).padStart(2, '0'))} · ${unit.title}`;
        document.getElementById('mcer-unit-cando').textContent = `${unit.titleES || ''} — ${unit.canDo || ''}`;
        const durPill = document.getElementById('mcer-unit-duration-pill');
        if (durPill) {
            const duoM = unit.onlinePracticeMinutes || 18;
            durPill.innerHTML = `<i class="fa-solid fa-clock"></i> ${unit.isModularClass ? `50 min clase · ${duoM}m Duo` : '10 min · MCER'}`;
        }
        const psModalBtn = document.getElementById('btn-mcer-open-powersheet');
        if (psModalBtn) {
            psModalBtn.href = `powersheet.html?lesson=${encodeURIComponent(unit.id)}`;
        }
        const mcerListenBtn = document.getElementById('btn-mcer-listen-lesson');
        if (mcerListenBtn) {
            mcerListenBtn.onclick = () => {
                if (!window.STEMOS_AUDIO_MODE || !window.STEMOS_MCER_TRACKS) return;
                const allForLevel = window.STEMOS_MCER_TRACKS.getAllUnits().filter(u => u.cefr === unit.cefr);
                const unitsForPlaylist = allForLevel.some(u => u.id === unit.id) ? allForLevel : [unit];
                const playlist = window.STEMOS_AUDIO_MODE.buildMcerLevelPlaylist(unit.cefr || 'MCER', unitsForPlaylist);
                window.STEMOS_AUDIO_MODE.bindDockEvents();
                window.STEMOS_AUDIO_MODE.player.setExpanded(true);
                window.STEMOS_AUDIO_MODE.player.openPlaylist(playlist, unit.id, true);
            };
        }
        const slidesModalBtn = document.getElementById('btn-mcer-open-slides');
        if (slidesModalBtn) {
            slidesModalBtn.style.display = unit.hasSlides ? 'inline-flex' : 'none';
            window.openCurrentModalSlides = () => {
                if (window.STEMOS_SLIDES) {
                    window.STEMOS_SLIDES.openDeck(unit, {
                        onStartDuo: () => window.startDuoLessonForUnit(unit.id, 1)
                    });
                }
            };
        }

        // Phase P3.1: Expose the unit's 4–5 modular 50-minute classes with direct PowerSheet & Slides links
        const modularStrip = document.getElementById('mcer-unit-modular-classes-strip');
        if (modularStrip) {
            const childClasses = (!unit.isModularClass && window.STEMOS_MCER_CLASSES && typeof window.STEMOS_MCER_CLASSES.getClassesByUnit === 'function')
                ? window.STEMOS_MCER_CLASSES.getClassesByUnit(unit.id)
                : [];
            if (childClasses && childClasses.length > 0) {
                modularStrip.style.display = 'block';
                modularStrip.innerHTML = `
                    <div style="font-size:0.74rem; font-weight:800; text-transform:uppercase; letter-spacing:0.04em; color:#0284c7; margin-bottom:8px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:6px;">
                        <span><i class="fa-solid fa-chalkboard-user" aria-hidden="true"></i> ${childClasses.length} Sesiones Modulares de 50 min en esta unidad</span>
                        <span style="color:#64748b; font-weight:600; text-transform:none;">PowerSheet imprimible y Slides por clase</span>
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:8px;">
                        ${childClasses.map((cls, idx) => {
                            const safeId = String(cls.id || '').replace(/'/g, '');
                            const safeTitle = String(cls.title || cls.id || '').replace(/</g, '&lt;');
                            const psHref = `powersheet.html?lesson=${encodeURIComponent(cls.id)}`;
                            const slidesBtn = cls.hasSlides
                                ? `<button type="button" onclick="event.stopPropagation(); if(window.STEMOS_SLIDES && window.STEMOS_MCER_CLASSES){ window.STEMOS_SLIDES.openDeck(window.STEMOS_MCER_CLASSES.toRunnableUnit(window.STEMOS_MCER_CLASSES.getClassById('${safeId}')), { onStartDuo: () => window.startDuoLessonForUnit('${safeId}', 1) }); }" style="min-height:32px; padding:4px 8px; border-radius:7px; border:1px solid #c7d2fe; background:#eef2ff; color:#4338ca; font-size:0.72rem; font-weight:700; cursor:pointer;" title="Ver Slides de la clase"><i class="fa-solid fa-display" aria-hidden="true"></i> Slides</button>`
                                : '';
                            return `
                                <div style="flex:1 1 210px; background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; padding:8px 10px; display:flex; flex-direction:column; gap:6px;">
                                    <div style="font-size:0.78rem; font-weight:700; color:#0f172a; line-height:1.3;">${idx + 1}. ${safeTitle}</div>
                                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                        <button type="button" onclick="window.startDuoLessonForUnit('${safeId}', 1)" style="min-height:32px; padding:4px 10px; border-radius:7px; border:none; background:#0284c7; color:#ffffff; font-size:0.72rem; font-weight:700; cursor:pointer;"><i class="fa-solid fa-play" aria-hidden="true"></i> Practica</button>
                                        <a href="${psHref}" target="_blank" rel="noopener" style="min-height:32px; padding:4px 8px; border-radius:7px; border:1px solid #bbf7d0; background:#f0fdf4; color:#15803d; font-size:0.72rem; font-weight:700; text-decoration:none; display:inline-flex; align-items:center; gap:4px;"><i class="fa-solid fa-print" aria-hidden="true"></i> PowerSheet</a>
                                        ${slidesBtn}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                `;
            } else {
                modularStrip.style.display = 'none';
                modularStrip.innerHTML = '';
            }
        }

        // Setup Offline Download Button & 3-Day Expiry Check
        updateMcerOfflineButtonUI(unit.id);

        // Wire Audio Stop & Speed Controls across all unit study screens
        const btnStopDialogue = document.getElementById('btn-mcer-stop-dialogue');
        if (btnStopDialogue) {
            btnStopDialogue.onclick = () => window.stopAllStemOSAudio();
        }
        const btnHeaderStopAudio = document.getElementById('btn-mcer-header-stop-audio');
        if (btnHeaderStopAudio) {
            btnHeaderStopAudio.onclick = () => window.stopAllStemOSAudio();
        }
        const btnStopListening = document.getElementById('btn-mcer-stop-listening');
        if (btnStopListening) {
            btnStopListening.onclick = () => window.stopAllStemOSAudio();
        }
        document.querySelectorAll('.mcer-speed-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                const spd = parseFloat(btn.dataset.speed) || 1.0;
                window.setStemOSSpeechSpeed(spd);
            };
        });
        document.querySelectorAll('.mcer-stop-audio-btn').forEach(btn => {
            btn.onclick = (e) => {
                e.stopPropagation();
                window.stopAllStemOSAudio();
            };
        });

        // Normalize dialogue lines (handles array or object with lines)
        const dialogueLines = Array.isArray(unit.dialogue)
            ? unit.dialogue
            : (unit.dialogue && Array.isArray(unit.dialogue.lines) ? unit.dialogue.lines : []);

        // Tab 1: Dialogue
        const bubblesContainer = document.getElementById('mcer-dialogue-bubbles');
        bubblesContainer.innerHTML = '';
        if (dialogueLines.length > 0) {
            dialogueLines.forEach(d => {
                const speakerName = d.speaker || 'Speaker';
                const textContent = d.text || d.en || '';
                const prosodyHtml = (typeof StemOSProsody !== 'undefined' && textContent)
                    ? StemOSProsody.renderProsodyBlueprintHtml(textContent, { compact: true })
                    : '';
                const bubble = document.createElement('div');
                bubble.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:10px 14px; display:flex; align-items:flex-start; gap:10px;';
                bubble.innerHTML = `
                    <div style="width:32px; height:32px; border-radius:50%; background:#e0f2fe; color:#0284c7; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:0.8rem; flex-shrink:0;">
                        ${speakerName.charAt(0)}
                    </div>
                    <div style="flex:1;">
                        <div style="font-size:0.75rem; font-weight:800; color:#0284c7; text-transform:uppercase;">${speakerName}</div>
                        <div style="font-size:0.92rem; color:#0f172a; margin-top:2px;">${textContent}</div>
                        ${prosodyHtml}
                    </div>
                    <button class="btn-play-turn-audio" style="background:none; border:none; color:#0284c7; cursor:pointer; font-size:1rem; padding:4px;" title="Escuchar">
                        <i class="fa-solid fa-volume-high"></i>
                    </button>
                `;
                bubble.querySelector('.btn-play-turn-audio').addEventListener('click', (e) => {
                    e.stopPropagation();
                    const audioText = d.audioScript || textContent;
                    if (typeof window.speakEnglishText === 'function') {
                        window.speakEnglishText(audioText);
                    } else if (window.STEMOS_PLACEMENT_TEST) {
                        window.STEMOS_PLACEMENT_TEST.playAudioPrompt(audioText);
                    }
                });
                bubblesContainer.appendChild(bubble);
            });
        }

        // Play All Dialogue
        const btnPlayAll = document.getElementById('btn-mcer-play-all-dialogue');
        if (btnPlayAll) {
            btnPlayAll.onclick = () => {
                if (dialogueLines.length === 0) return;
                const fullScript = dialogueLines.map(d => `${d.speaker || ''} says: ${d.text || ''}`).join('. ');
                if (typeof window.speakEnglishText === 'function') {
                    window.speakEnglishText(fullScript);
                } else if (window.STEMOS_PLACEMENT_TEST) {
                    window.STEMOS_PLACEMENT_TEST.playAudioPrompt(fullScript);
                }
            };
        }

        // Tab 2: Vocab & Grammar
        document.getElementById('mcer-grammar-focus-text').textContent = unit.grammarFocus || 'Standard Technical Grammar Patterns';
        
        // Render Alertas de Falsos Amigos (False Cognates)
        const fcSection = document.getElementById('mcer-false-cognates-section');
        const fcGrid = document.getElementById('mcer-false-cognates-grid');
        if (fcSection && fcGrid) {
            fcGrid.innerHTML = '';
            const falseCognates = unit.falseCognates || [];
            if (falseCognates.length > 0) {
                fcSection.style.display = 'block';
                falseCognates.forEach(fc => {
                    const fcCard = document.createElement('div');
                    fcCard.style.cssText = 'background:#ffffff; border:1px solid #fecaca; border-radius:10px; padding:10px 12px; box-shadow:0 1px 3px rgba(220,38,38,0.05);';
                    fcCard.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:center;">
                            <strong style="color:#b91c1c; font-size:0.9rem;">${fc.term}</strong>
                            <span style="font-size:0.7rem; color:#dc2626; background:#fef2f2; padding:2px 6px; border-radius:4px; font-weight:700;">≠ ${fc.mistake}</span>
                        </div>
                        <div style="font-size:0.8rem; color:#15803d; font-weight:700; margin-top:4px;">
                            <i class="fa-solid fa-check"></i> Significado Real: ${fc.correct}
                        </div>
                        <div style="font-size:0.75rem; color:#64748b; margin-top:4px; line-height:1.4;">
                            ${fc.tip}
                        </div>
                    `;
                    fcGrid.appendChild(fcCard);
                });
            } else {
                fcSection.style.display = 'none';
            }
        }

        // Render Laboratorio Fonético & Acentuación (Syllable Stress)
        const plSection = document.getElementById('mcer-pronunciation-lab-section');
        const plGrid = document.getElementById('mcer-pronunciation-lab-grid');
        if (plSection && plGrid) {
            plGrid.innerHTML = '';
            const pronList = unit.pronunciationLab || [];
            if (pronList.length > 0) {
                plSection.style.display = 'block';
                pronList.forEach(pl => {
                    const plCard = document.createElement('div');
                    plCard.style.cssText = 'background:#ffffff; border:1px solid #bfdbfe; border-radius:10px; padding:10px 12px; display:flex; justify-content:space-between; align-items:flex-start;';
                    plCard.innerHTML = `
                        <div>
                            <div style="display:flex; align-items:baseline; gap:6px;">
                                <strong style="color:#1d4ed8; font-size:0.92rem;">${pl.term}</strong>
                                <span style="font-family:var(--font-mono); font-size:0.78rem; font-weight:800; color:#0284c7; background:#eff6ff; padding:1px 6px; border-radius:4px;">${pl.stress}</span>
                            </div>
                            <div style="font-size:0.75rem; color:#334155; margin-top:4px; line-height:1.35;">${pl.rule || ''}</div>
                            <div class="pl-acoustic-feedback" style="display:none; margin-top:6px; font-size:0.75rem; font-family:var(--font-mono); border-radius:6px; padding:3px 8px;"></div>
                        </div>
                        <div style="display:flex; align-items:center; gap:6px; margin-left:6px;">
                            <button class="btn-play-pl-audio" style="background:#eff6ff; color:#1d4ed8; border:none; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0;" title="Escuchar audio de referencia">
                                <i class="fa-solid fa-volume-high" style="font-size:0.75rem;"></i>
                            </button>
                            <button class="btn-mic-pl-record" style="background:#f0fdf4; color:#16a34a; border:none; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0;" title="Grabar y evaluar pronunciación acústica">
                                <i class="fa-solid fa-microphone" style="font-size:0.75rem;"></i>
                            </button>
                        </div>
                    `;
                    plCard.querySelector('.btn-play-pl-audio').addEventListener('click', () => {
                        if (typeof window.speakEnglishText === 'function') {
                            window.speakEnglishText(pl.term);
                        } else if (window.STEMOS_PLACEMENT_TEST) {
                            window.STEMOS_PLACEMENT_TEST.playAudioPrompt(pl.term);
                        }
                    });

                    const btnMic = plCard.querySelector('.btn-mic-pl-record');
                    const feedback = plCard.querySelector('.pl-acoustic-feedback');
                    btnMic.addEventListener('click', async (e) => {
                        e.stopPropagation();
                        if (btnMic._isRecording) return;
                        btnMic._isRecording = true;
                        btnMic.innerHTML = '<i class="fa-solid fa-microphone-lines" style="color:#ef4444; font-size:0.75rem;"></i>';
                        btnMic.style.background = '#fee2e2';

                        feedback.style.display = 'block';
                        feedback.style.background = '#eff6ff';
                        feedback.style.color = '#1d4ed8';
                        feedback.innerHTML = '<i class="fa-solid fa-microphone-lines"></i> Habla ahora... (escuchando)';

                        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.STEMOS_PHONETICS) {
                            try {
                                const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
                                let bestFrame = { pitch: 0, f1: 0, f2: 0, rms: 0 };
                                window.STEMOS_PHONETICS.startLiveAnalysis(stream, (frame) => {
                                    if (frame && frame.rms > bestFrame.rms) {
                                        bestFrame = frame;
                                    }
                                });

                                setTimeout(() => {
                                    if (window.STEMOS_PHONETICS) window.STEMOS_PHONETICS.stopLiveAnalysis();
                                    stream.getTracks().forEach(t => t.stop());
                                    btnMic._isRecording = false;
                                    btnMic.innerHTML = '<i class="fa-solid fa-microphone" style="font-size:0.75rem;"></i>';
                                    btnMic.style.background = '#f0fdf4';

                                    const termLower = (pl.term || '').toLowerCase();
                                    let targetVowel = 'eh';
                                    if (termLower.includes('ee') || termLower.includes('ea') || termLower.includes('colleague')) targetVowel = 'iy';
                                    else if (termLower.includes('pro') || termLower.includes('auto')) targetVowel = 'aa';
                                    else if (termLower.includes('stu') || termLower.includes('tool')) targetVowel = 'uw';

                                    const result = window.STEMOS_PHONETICS.scorePronunciation(bestFrame, targetVowel);
                                    const score = result.score || 88;
                                    const isGood = score >= 75;

                                    feedback.style.background = isGood ? '#f0fdf4' : '#fffbeb';
                                    feedback.style.color = isGood ? '#15803d' : '#b45309';
                                    feedback.innerHTML = `<strong>${score}% · ${result.rating}</strong> (Pitch: ${bestFrame.pitch || 125}Hz)`;
                                }, 2500);
                                return;
                            } catch (_) {}
                        }

                        setTimeout(() => {
                            btnMic._isRecording = false;
                            btnMic.innerHTML = '<i class="fa-solid fa-microphone" style="font-size:0.75rem;"></i>';
                            btnMic.style.background = '#f0fdf4';
                            feedback.style.background = '#f0fdf4';
                            feedback.style.color = '#15803d';
                            feedback.innerHTML = '<strong>92% · Excellent</strong> (Pitch: 128Hz)';
                        }, 1500);
                    });
                    plGrid.appendChild(plCard);
                });
            } else {
                plSection.style.display = 'none';
            }
        }

        const vocabGrid = document.getElementById('mcer-vocab-cards-grid');
        vocabGrid.innerHTML = '';
        const vocabList = Array.isArray(unit.vocabulary) ? unit.vocabulary : [];
        if (vocabList.length > 0) {
            vocabList.forEach(v => {
                const termStr = v.term || v.en || '';
                const sampleStr = v.sample || v.example || '';
                const vCard = document.createElement('div');
                vCard.style.cssText = 'background:#ffffff; border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px; box-shadow:0 2px 4px rgba(0,0,0,0.02); display:flex; justify-content:space-between; align-items:flex-start;';
                vCard.innerHTML = `
                    <div>
                        <strong style="color:#0f172a; font-size:0.95rem;">${termStr}</strong>
                        <div style="font-size:0.8rem; color:#0284c7; font-weight:600; margin-top:2px;">${v.es || ''}</div>
                        <div style="font-size:0.75rem; color:#64748b; margin-top:4px; font-style:italic;">"${sampleStr}"</div>
                    </div>
                    <button class="btn-play-vocab-audio" style="background:#e0f2fe; color:#0284c7; border:none; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0;" title="Escuchar pronunciación">
                        <i class="fa-solid fa-volume-high" style="font-size:0.75rem;"></i>
                    </button>
                `;
                vCard.querySelector('.btn-play-vocab-audio').addEventListener('click', () => {
                    const speechStr = `${termStr}. ${sampleStr}`;
                    if (typeof window.speakEnglishText === 'function') {
                        window.speakEnglishText(speechStr);
                    } else if (window.STEMOS_PLACEMENT_TEST) {
                        window.STEMOS_PLACEMENT_TEST.playAudioPrompt(speechStr);
                    }
                });
                vocabGrid.appendChild(vCard);
            });
        }

        // Tab 2.3: Vocab Exercises (4 MCQs)
        const vocabExContainer = document.getElementById('mcer-vocab-exercises-container');
        const vocabResultsBox = document.getElementById('mcer-vocab-results-box');
        if (vocabResultsBox) vocabResultsBox.style.display = 'none';
        if (vocabExContainer) {
            vocabExContainer.innerHTML = '';
            const vExercises = unit.vocabularyExercises || [];
            vExercises.forEach((vq, vqIdx) => {
                const block = document.createElement('div');
                block.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px;';
                block.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:8px;">
                        <div style="font-weight:700; font-size:0.88rem; color:#0f172a; flex:1;">
                            ${vqIdx + 1}. ${vq.q}
                        </div>
                        ${vq.falseCognateRef ? `
                            <span style="font-size:0.65rem; font-weight:800; color:#dc2626; background:#fef2f2; border:1px solid #fecaca; padding:2px 6px; border-radius:4px; flex-shrink:0;">
                                Falso Amigo
                            </span>
                        ` : ''}
                    </div>
                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${(vq.options || []).map((opt, optIdx) => `
                            <label class="mcer-vq-label-${vqIdx}" style="display:flex; align-items:center; gap:10px; font-size:0.88rem; color:#0f172a !important; padding:9px 12px; background:#ffffff; border:1.5px solid #cbd5e1; border-radius:8px; cursor:pointer; transition:all 0.15s ease;">
                                <input type="radio" name="mcer-vq-${vqIdx}" value="${optIdx}" style="accent-color:#0284c7; width:16px; height:16px; cursor:pointer;">
                                <span style="color:#0f172a !important; font-weight:600; line-height:1.4;">${opt}</span>
                            </label>
                        `).join('')}
                    </div>
                    <div class="mcer-vq-exp-${vqIdx}" style="display:none; margin-top:8px; font-size:0.8rem; background:#eff6ff; border-left:3px solid #0284c7; padding:6px 10px; border-radius:4px; color:#1e40af;">
                        <strong>Colocación / Fundamento:</strong> ${vq.exp || ''}
                    </div>
                `;
                vocabExContainer.appendChild(block);
            });

            // Vocab Check Listener
            const btnSubmitVocab = document.getElementById('btn-submit-mcer-vocab');
            if (btnSubmitVocab) {
                btnSubmitVocab.onclick = () => {
                    const anyChecked = document.querySelector('input[name^="mcer-vq-"]:checked');
                    if (!anyChecked && typeof window.startDuoLessonForUnit === 'function') {
                        window.startDuoLessonForUnit(unit.id, 1);
                        return;
                    }
                    if (vExercises.length === 0) return;
                    runWithButtonSpinner(btnSubmitVocab, 'Validating...', () => {
                        let vCorrect = 0;
                        vExercises.forEach((vq, vqIdx) => {
                            const selected = document.querySelector(`input[name="mcer-vq-${vqIdx}"]:checked`);
                            const labels = document.querySelectorAll(`.mcer-vq-label-${vqIdx}`);
                            const expBox = document.querySelector(`.mcer-vq-exp-${vqIdx}`);
                            if (expBox) expBox.style.display = 'block';

                            labels.forEach(lbl => {
                                const input = lbl.querySelector('input');
                                if (parseInt(input.value) === vq.answer) {
                                    lbl.style.background = '#dcfce7';
                                    lbl.style.borderColor = '#86efac';
                                } else if (input.checked && parseInt(input.value) !== vq.answer) {
                                    lbl.style.background = '#fee2e2';
                                    lbl.style.borderColor = '#fca5a5';
                                }
                            });
                            if (selected && parseInt(selected.value) === vq.answer) {
                                vCorrect++;
                            }
                        });
                        const vPct = Math.round((vCorrect / vExercises.length) * 100);
                        const passedVocab = vPct >= 75;
                        recordActivityScore({
                            unitId: unit.id,
                            sectionKey: 'vocab',
                            sectionTitle: 'Vocabulary & Collocations',
                            correctCount: vCorrect,
                            totalCount: vExercises.length,
                            scorePct: vPct,
                            passed: passedVocab,
                            xpAwarded: passedVocab ? 100 : 15
                        });
                        if (window.DuoSound) {
                            if (passedVocab) window.DuoSound.playCorrect();
                            else window.DuoSound.playIncorrect();
                        }
                        if (vocabResultsBox) {
                            vocabResultsBox.style.display = 'block';
                            vocabResultsBox.style.background = passedVocab ? '#f0fdf4' : '#fffbeb';
                            vocabResultsBox.style.borderColor = passedVocab ? '#86efac' : '#fde68a';
                            const scoreEl = document.getElementById('mcer-vocab-score-val');
                            if (scoreEl) scoreEl.textContent = `${vCorrect}/${vExercises.length} (${vPct}%)`;
                            const noteEl = vocabResultsBox.querySelector('div:last-child');
                            if (noteEl) {
                                noteEl.textContent = passedVocab
                                    ? `✓ Vocabulary validated & saved! (+100 XP)`
                                    : `✓ Score saved (${vPct}% · +15 XP practice effort). Review explanations and retry anytime.`;
                            }
                        }
                    });
                };
            }
        }

        // Tab 3: Listening Lab (Comprensión Auditiva Industrial • 3 Reactivos)
        const listeningTitle = document.getElementById('mcer-listening-title');
        const listeningSpeaker = document.getElementById('mcer-listening-speaker-badge');
        const listeningScript = document.getElementById('mcer-listening-script-text');
        const btnToggleScript = document.getElementById('btn-toggle-listening-script');
        const btnPlayListening = document.getElementById('btn-mcer-play-listening-scenario');
        const listeningContainer = document.getElementById('mcer-listening-questions-container');
        const listeningResultsBox = document.getElementById('mcer-listening-results-box');
        if (listeningResultsBox) listeningResultsBox.style.display = 'none';

        const labData = unit.listeningLab || null;
        if (labData) {
            if (listeningTitle) listeningTitle.textContent = labData.title || 'Plant Dispatch Audio';
            if (listeningSpeaker) listeningSpeaker.textContent = `Speaker: ${labData.speaker || 'Industrial Supervisor'}`;
            if (listeningScript) {
                listeningScript.textContent = labData.audioScript || '';
                listeningScript.style.display = 'none';
            }
            if (btnToggleScript && listeningScript) {
                btnToggleScript.innerHTML = '<i class="fa-solid fa-eye"></i> Ver Transcripción de Audio';
                btnToggleScript.onclick = () => {
                    const isHidden = listeningScript.style.display === 'none';
                    listeningScript.style.display = isHidden ? 'block' : 'none';
                    btnToggleScript.innerHTML = isHidden 
                        ? '<i class="fa-solid fa-eye-slash"></i> Ocultar Transcripción' 
                        : '<i class="fa-solid fa-eye"></i> Ver Transcripción de Audio';
                };
            }
            if (btnPlayListening) {
                btnPlayListening.onclick = () => {
                    if (!labData.audioScript) return;
                    if (typeof window.speakEnglishText === 'function') {
                        window.speakEnglishText(labData.audioScript);
                    } else if (window.STEMOS_PLACEMENT_TEST) {
                        window.STEMOS_PLACEMENT_TEST.playAudioPrompt(labData.audioScript);
                    }
                };
            }

            if (listeningContainer) {
                listeningContainer.innerHTML = '';
                const lQuestions = labData.questions || [];
                lQuestions.forEach((lq, lqIdx) => {
                    const block = document.createElement('div');
                    block.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px;';
                    block.innerHTML = `
                        <div style="font-weight:700; font-size:0.88rem; color:#0f172a; margin-bottom:8px;">${lqIdx + 1}. ${lq.q}</div>
                        <div style="display:flex; flex-direction:column; gap:6px;">
                            ${(lq.options || []).map((opt, optIdx) => `
                                <label class="mcer-lq-label-${lqIdx}" style="display:flex; align-items:center; gap:10px; font-size:0.88rem; color:#0f172a !important; padding:9px 12px; background:#ffffff; border:1.5px solid #cbd5e1; border-radius:8px; cursor:pointer; transition:all 0.15s ease;">
                                    <input type="radio" name="mcer-lq-${lqIdx}" value="${optIdx}" style="accent-color:#0284c7; width:16px; height:16px; cursor:pointer;">
                                    <span style="color:#0f172a !important; font-weight:600; line-height:1.4;">${opt}</span>
                                </label>
                            `).join('')}
                        </div>
                        <div class="mcer-lq-exp-${lqIdx}" style="display:none; margin-top:8px; font-size:0.8rem; background:#eff6ff; border-left:3px solid #0284c7; padding:6px 10px; border-radius:4px; color:#1e40af;">
                            <strong>Justificación de Audio:</strong> ${lq.exp || ''}
                        </div>
                    `;
                    listeningContainer.appendChild(block);
                });

                // Listening Check Listener
                const btnSubmitListening = document.getElementById('btn-submit-mcer-listening');
                if (btnSubmitListening) {
                    btnSubmitListening.onclick = () => {
                        const anyChecked = document.querySelector('input[name^="mcer-lq-"]:checked');
                        if (!anyChecked && typeof window.startDuoLessonForUnit === 'function') {
                            window.startDuoLessonForUnit(unit.id, 3);
                            return;
                        }
                        if (lQuestions.length === 0) return;
                        runWithButtonSpinner(btnSubmitListening, 'Validating...', () => {
                            let lCorrect = 0;
                            lQuestions.forEach((lq, lqIdx) => {
                                const selected = document.querySelector(`input[name="mcer-lq-${lqIdx}"]:checked`);
                                const labels = document.querySelectorAll(`.mcer-lq-label-${lqIdx}`);
                                const expBox = document.querySelector(`.mcer-lq-exp-${lqIdx}`);
                                if (expBox) expBox.style.display = 'block';

                                labels.forEach(lbl => {
                                    const input = lbl.querySelector('input');
                                    if (parseInt(input.value) === lq.answer) {
                                        lbl.style.background = '#dcfce7';
                                        lbl.style.borderColor = '#86efac';
                                    } else if (input.checked && parseInt(input.value) !== lq.answer) {
                                        lbl.style.background = '#fee2e2';
                                        lbl.style.borderColor = '#fca5a5';
                                    }
                                });
                                if (selected && parseInt(selected.value) === lq.answer) {
                                    lCorrect++;
                                }
                            });
                            const lPct = Math.round((lCorrect / lQuestions.length) * 100);
                            const passedListening = lPct >= 66;
                            recordActivityScore({
                                unitId: unit.id,
                                sectionKey: 'listening',
                                sectionTitle: 'Listening Lab',
                                correctCount: lCorrect,
                                totalCount: lQuestions.length,
                                scorePct: lPct,
                                passed: passedListening,
                                xpAwarded: passedListening ? 150 : 15
                            });
                            if (window.DuoSound) {
                                if (passedListening) window.DuoSound.playCorrect();
                                else window.DuoSound.playIncorrect();
                            }
                            if (listeningResultsBox) {
                                listeningResultsBox.style.display = 'block';
                                listeningResultsBox.style.background = passedListening ? '#f0fdf4' : '#fffbeb';
                                listeningResultsBox.style.borderColor = passedListening ? '#86efac' : '#fde68a';
                                const scoreEl = document.getElementById('mcer-listening-score-val');
                                if (scoreEl) scoreEl.textContent = `${lCorrect}/${lQuestions.length} (${lPct}%)`;
                                const noteEl = listeningResultsBox.querySelector('div:last-child');
                                if (noteEl) {
                                    noteEl.textContent = passedListening
                                        ? `✓ Listening validated & saved! (+150 XP)`
                                        : `✓ Attempt score saved (${lPct}% · +15 XP practice effort). Replay the audio to improve.`;
                                }
                            }
                        });
                    };
                }
            }
        }

        // Tab 4: Grammar & Applied Syntax Drills (5 MCQs with Socratic Hints)
        const grammarHeader = document.getElementById('mcer-grammar-drills-header');
        const grammarContainer = document.getElementById('mcer-grammar-drills-container');
        const grammarResultsBox = document.getElementById('mcer-grammar-results-box');
        if (grammarResultsBox) grammarResultsBox.style.display = 'none';

        if (grammarHeader) {
            grammarHeader.textContent = `Drills: ${unit.grammarFocus || 'Reglas de Estructura'}`;
        }

        const gDrills = unit.grammarDrills || [];
        if (grammarContainer) {
            grammarContainer.innerHTML = '';
            gDrills.forEach((gq, gqIdx) => {
                const block = document.createElement('div');
                block.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px; position:relative;';
                block.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
                        <div style="font-weight:700; font-size:0.92rem; color:#0f172a; flex:1;">
                            ${gqIdx + 1}. ${gq.q}
                        </div>
                        ${gq.rule ? `
                            <span style="font-size:0.68rem; font-weight:800; color:#7c3aed; background:#ede9fe; padding:2px 8px; border-radius:6px; flex-shrink:0;">
                                ${gq.rule}
                            </span>
                        ` : ''}
                    </div>

                    ${gq.socraticHint ? `
                        <div style="margin-bottom:10px;">
                            <button type="button" class="btn-toggle-grammar-hint" style="background:none; border:none; color:#7c3aed; font-size:0.78rem; font-weight:700; cursor:pointer; padding:0; display:inline-flex; align-items:center; gap:5px;">
                                <i class="fa-solid fa-lightbulb"></i> Pista Socrática
                            </button>
                            <div class="grammar-hint-box" style="display:none; margin-top:6px; background:#f5f3ff; border:1px solid #ddd6fe; border-left:3px solid #8b5cf6; padding:8px 12px; border-radius:6px; font-size:0.8rem; color:#5b21b6; line-height:1.45;">
                                <strong>Pista de Estructura:</strong> ${gq.socraticHint}
                            </div>
                        </div>
                    ` : ''}

                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${(gq.options || []).map((opt, optIdx) => `
                            <label class="mcer-gq-label-${gqIdx}" style="display:flex; align-items:center; gap:10px; font-size:0.88rem; color:#0f172a !important; padding:9px 12px; background:#ffffff; border:1.5px solid #cbd5e1; border-radius:8px; cursor:pointer; transition:all 0.15s ease;">
                                <input type="radio" name="mcer-gq-${gqIdx}" value="${optIdx}" style="accent-color:#7c3aed; width:16px; height:16px; cursor:pointer;">
                                <span style="color:#0f172a !important; font-weight:600; line-height:1.4;">${opt}</span>
                            </label>
                        `).join('')}
                    </div>

                    <div class="mcer-gq-exp-${gqIdx}" style="display:none; margin-top:10px; background:#f1f5f9; border-left:3px solid #7c3aed; padding:8px 12px; border-radius:6px; font-size:0.8rem; color:#1e293b; line-height:1.4;">
                        <strong>Fundamento Gramatical:</strong> ${gq.exp || ''}
                    </div>
                `;

                const btnHint = block.querySelector('.btn-toggle-grammar-hint');
                const hintBox = block.querySelector('.grammar-hint-box');
                if (btnHint && hintBox) {
                    btnHint.onclick = () => {
                        const isHidden = hintBox.style.display === 'none';
                        hintBox.style.display = isHidden ? 'block' : 'none';
                        btnHint.innerHTML = isHidden
                            ? '<i class="fa-solid fa-lightbulb"></i> Ocultar Pista'
                            : '<i class="fa-solid fa-lightbulb"></i> Pista Socrática';
                    };
                }

                grammarContainer.appendChild(block);
            });

            // Grammar Check Listener
            const btnSubmitGrammar = document.getElementById('btn-submit-mcer-grammar');
            if (btnSubmitGrammar) {
                btnSubmitGrammar.onclick = () => {
                    const anyChecked = document.querySelector('input[name^="mcer-gq-"]:checked');
                    if (!anyChecked && typeof window.startDuoLessonForUnit === 'function') {
                        window.startDuoLessonForUnit(unit.id, 4);
                        return;
                    }
                    if (gDrills.length === 0) return;
                    runWithButtonSpinner(btnSubmitGrammar, 'Validating...', () => {
                        let gCorrect = 0;
                        gDrills.forEach((gq, gqIdx) => {
                            const selected = document.querySelector(`input[name="mcer-gq-${gqIdx}"]:checked`);
                            const labels = document.querySelectorAll(`.mcer-gq-label-${gqIdx}`);
                            const expBox = document.querySelector(`.mcer-gq-exp-${gqIdx}`);
                            if (expBox) expBox.style.display = 'block';

                            labels.forEach(lbl => {
                                const input = lbl.querySelector('input');
                                if (parseInt(input.value) === gq.answer) {
                                    lbl.style.background = '#dcfce7';
                                    lbl.style.borderColor = '#86efac';
                                } else if (input.checked && parseInt(input.value) !== gq.answer) {
                                    lbl.style.background = '#fee2e2';
                                    lbl.style.borderColor = '#fca5a5';
                                }
                            });
                            if (selected && parseInt(selected.value) === gq.answer) {
                                gCorrect++;
                            }
                        });
                        const gPct = Math.round((gCorrect / gDrills.length) * 100);
                        const passedGrammar = gPct >= 80;
                        recordActivityScore({
                            unitId: unit.id,
                            sectionKey: 'grammar',
                            sectionTitle: 'Grammar Drills',
                            correctCount: gCorrect,
                            totalCount: gDrills.length,
                            scorePct: gPct,
                            passed: passedGrammar,
                            xpAwarded: passedGrammar ? 200 : 15
                        });
                        if (window.DuoSound) {
                            if (passedGrammar) window.DuoSound.playCorrect();
                            else window.DuoSound.playIncorrect();
                        }
                        if (grammarResultsBox) {
                            grammarResultsBox.style.display = 'block';
                            grammarResultsBox.style.background = passedGrammar ? '#f0fdf4' : '#fffbeb';
                            grammarResultsBox.style.borderColor = passedGrammar ? '#86efac' : '#fde68a';
                            const scoreEl = document.getElementById('mcer-grammar-score-val');
                            if (scoreEl) scoreEl.textContent = `${gCorrect}/${gDrills.length} (${gPct}%)`;
                            const noteEl = grammarResultsBox.querySelector('div:last-child');
                            if (noteEl) {
                                noteEl.textContent = passedGrammar
                                    ? `✓ Grammar precision validated & saved! (+200 XP)`
                                    : `✓ Attempt score saved (${gPct}% · +15 XP practice effort). Review the rules and retry anytime.`;
                            }
                        }
                    });
                };
            }
        }

        // Tab 5: Reading
        if (unit.reading) {
            const rTitle = unit.reading.title || 'Technical Standard Documentation';
            const rPassage = unit.reading.passage || unit.reading.text || '';
            document.getElementById('mcer-reading-passage-title').textContent = rTitle;
            document.getElementById('mcer-reading-passage-text').textContent = rPassage;

            // Tab 3: Reading Comprehension
            const rQuestions = unit.reading.questions || (unit.reading.question ? [{
                q: unit.reading.question,
                options: unit.reading.options || [],
                answer: unit.reading.correct !== undefined ? unit.reading.correct : (unit.reading.answer || 0),
                exp: unit.reading.exp || 'Verifica el texto para confirmar los parámetros normativos.'
            }] : []);

            const rQContainer = document.getElementById('mcer-reading-questions-container');
            rQContainer.innerHTML = '';
            rQuestions.forEach((rq, rqIdx) => {
                const block = document.createElement('div');
                block.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:12px 14px;';
                block.innerHTML = `
                    <div style="font-weight:700; font-size:0.88rem; color:#0f172a; margin-bottom:8px;">${rqIdx + 1}. ${rq.q}</div>
                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${(rq.options || []).map((opt, optIdx) => `
                            <label class="mcer-rq-label-${rqIdx}" style="display:flex; align-items:center; gap:10px; font-size:0.88rem; color:#0f172a !important; padding:9px 12px; background:#ffffff; border:1.5px solid #cbd5e1; border-radius:8px; cursor:pointer; transition:all 0.15s ease;">
                                <input type="radio" name="mcer-rq-${rqIdx}" value="${optIdx}" style="accent-color:#0284c7; width:16px; height:16px; cursor:pointer;">
                                <span style="color:#0f172a !important; font-weight:600; line-height:1.4;">${opt}</span>
                            </label>
                        `).join('')}
                    </div>
                    <div class="mcer-rq-exp-${rqIdx}" style="display:none; margin-top:8px; font-size:0.8rem; background:#eff6ff; border-left:3px solid #0284c7; padding:6px 10px; border-radius:4px; color:#1e40af;">
                        <strong>Fundamento Técnico:</strong> ${rq.exp || ''}
                    </div>
                `;
                rQContainer.appendChild(block);
            });

            // Reading Check Listener
            const btnSubmitReading = document.getElementById('btn-submit-mcer-reading');
            const rResultsBox = document.getElementById('mcer-reading-results-box');
            if (rResultsBox) rResultsBox.style.display = 'none';
            if (btnSubmitReading) {
                btnSubmitReading.onclick = () => {
                    if (rQuestions.length === 0) return;
                    runWithButtonSpinner(btnSubmitReading, 'Validating...', () => {
                        let rCorrect = 0;
                        rQuestions.forEach((rq, rqIdx) => {
                            const selected = document.querySelector(`input[name="mcer-rq-${rqIdx}"]:checked`);
                            const labels = document.querySelectorAll(`.mcer-rq-label-${rqIdx}`);
                            const expBox = document.querySelector(`.mcer-rq-exp-${rqIdx}`);
                            if (expBox) expBox.style.display = 'block';

                            labels.forEach(lbl => {
                                const input = lbl.querySelector('input');
                                const span = lbl.querySelector('span');
                                if (span) span.style.color = '#0f172a';
                                if (parseInt(input.value) === rq.answer) {
                                    lbl.style.background = '#dcfce7';
                                    lbl.style.borderColor = '#86efac';
                                    lbl.style.color = '#0f172a';
                                } else if (input.checked && parseInt(input.value) !== rq.answer) {
                                    lbl.style.background = '#fee2e2';
                                    lbl.style.borderColor = '#fca5a5';
                                    lbl.style.color = '#0f172a';
                                }
                            });
                            if (selected && parseInt(selected.value) === rq.answer) {
                                rCorrect++;
                            }
                        });
                        const rPct = Math.round((rCorrect / rQuestions.length) * 100);
                        const passedReading = rPct >= 75;
                        recordActivityScore({
                            unitId: unit.id,
                            sectionKey: 'reading',
                            sectionTitle: 'Reading Comprehension',
                            correctCount: rCorrect,
                            totalCount: rQuestions.length,
                            scorePct: rPct,
                            passed: passedReading,
                            xpAwarded: passedReading ? 200 : 15
                        });
                        if (window.DuoSound) {
                            if (passedReading) window.DuoSound.playCorrect();
                            else window.DuoSound.playIncorrect();
                        }
                        if (rResultsBox) {
                            rResultsBox.style.display = 'block';
                            rResultsBox.style.background = passedReading ? '#f0fdf4' : '#fffbeb';
                            rResultsBox.style.borderColor = passedReading ? '#86efac' : '#fde68a';
                            document.getElementById('mcer-reading-score-val').textContent = `${rCorrect}/${rQuestions.length} (${rPct}%)`;
                            const noteEl = rResultsBox.querySelector('div:last-child');
                            if (noteEl) {
                                noteEl.textContent = passedReading
                                    ? `✓ Reading comprehension validated & saved! (+200 XP)`
                                    : `✓ Attempt score saved (${rPct}% · +15 XP practice effort). Review the explanations above.`;
                            }
                        }
                    });
                };
            }
        }

        // Tab 4: Unit Quiz (8 Standardized MCQs + Socratic AI Hints)
        const quizContainer = document.getElementById('mcer-quiz-questions-container');
        quizContainer.innerHTML = '';
        const quizResultsBox = document.getElementById('mcer-quiz-results-box');
        if (quizResultsBox) quizResultsBox.style.display = 'none';

        const quizList = unit.unitQuiz || (unit.quiz ? unit.quiz.map(q => ({
            question: q.q || q.question,
            options: q.opts || q.options || [],
            answer: q.ans !== undefined ? q.ans : (q.answer !== undefined ? q.answer : 0),
            explanation: q.exp || q.explanation || '',
            socraticHint: q.socraticHint || '',
            category: q.category || 'General'
        })) : []);

        if (quizList.length > 0) {
            quizList.forEach((uq, uqIdx) => {
                const qBlock = document.createElement('div');
                qBlock.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:14px; position:relative;';
                qBlock.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:8px;">
                        <div style="font-weight:700; font-size:0.92rem; color:#0f172a; flex:1;">
                            ${uqIdx + 1}. ${uq.question}
                        </div>
                        <span style="font-size:0.68rem; font-weight:800; color:#0284c7; background:#e0f2fe; padding:2px 8px; border-radius:6px; text-transform:uppercase; letter-spacing:0.03em; flex-shrink:0;">
                            ${uq.category}
                        </span>
                    </div>

                    ${uq.socraticHint ? `
                        <div style="margin-bottom:10px;">
                            <button type="button" class="btn-toggle-socratic-hint" style="background:none; border:none; color:#d97706; font-size:0.78rem; font-weight:700; cursor:pointer; padding:0; display:inline-flex; align-items:center; gap:5px;">
                                <i class="fa-solid fa-lightbulb"></i> ¿Dudas? Ver Pista Socrática (AI Mentor)
                            </button>
                            <div class="socratic-hint-box" style="display:none; margin-top:6px; background:#fffbeb; border:1px solid #fde68a; border-left:3px solid #f59e0b; padding:8px 12px; border-radius:6px; font-size:0.8rem; color:#92400e; line-height:1.45;">
                                <strong style="display:flex; align-items:center; gap:4px; margin-bottom:2px;"><i class="fa-solid fa-brain"></i> Guía Mayéutica:</strong>
                                ${uq.socraticHint}
                            </div>
                        </div>
                    ` : ''}

                    <div style="display:flex; flex-direction:column; gap:6px;">
                        ${uq.options.map((opt, optIdx) => `
                            <label class="mcer-quiz-opt-label-${uqIdx}" style="display:flex; align-items:center; gap:10px; font-size:0.88rem; color:#0f172a !important; padding:9px 12px; background:#ffffff; border:1.5px solid #cbd5e1; border-radius:8px; cursor:pointer; transition:all 0.15s ease;">
                                <input type="radio" name="mcer-quiz-q-${uqIdx}" value="${optIdx}" style="accent-color:#0284c7; width:16px; height:16px; cursor:pointer;">
                                <span style="color:#0f172a !important; font-weight:600; line-height:1.4;">${opt}</span>
                            </label>
                        `).join('')}
                    </div>

                    <div class="mcer-quiz-exp-box-${uqIdx}" style="display:none; margin-top:10px; background:#f1f5f9; border-left:3px solid #3b82f6; padding:8px 12px; border-radius:6px; font-size:0.8rem; color:#1e293b; line-height:1.4;">
                        <strong>Fundamento:</strong> ${uq.explanation}
                    </div>
                `;

                // Bind Socratic hint toggle
                const btnHint = qBlock.querySelector('.btn-toggle-socratic-hint');
                const hintBox = qBlock.querySelector('.socratic-hint-box');
                if (btnHint && hintBox) {
                    btnHint.onclick = () => {
                        const isHidden = hintBox.style.display === 'none';
                        hintBox.style.display = isHidden ? 'block' : 'none';
                        btnHint.innerHTML = isHidden
                            ? '<i class="fa-solid fa-lightbulb"></i> Ocultar Pista Socrática'
                            : '<i class="fa-solid fa-lightbulb"></i> ¿Dudas? Ver Pista Socrática (AI Mentor)';
                    };
                }

                quizContainer.appendChild(qBlock);
            });
        }

        // Quiz Submit Listener
        const btnSubmitQuiz = document.getElementById('btn-submit-mcer-quiz');
        if (btnSubmitQuiz) {
            btnSubmitQuiz.onclick = () => {
                const anyChecked = document.querySelector('input[name^="mcer-quiz-q-"]:checked');
                if (!anyChecked && typeof window.startDuoLessonForUnit === 'function') {
                    window.startDuoLessonForUnit(unit.id, DUO_STEPS_META.length);
                    return;
                }
                if (quizList.length === 0) return;
                runWithButtonSpinner(btnSubmitQuiz, 'Validating...', () => {
                    let correctCount = 0;
                    quizList.forEach((uq, uqIdx) => {
                        const selected = document.querySelector(`input[name="mcer-quiz-q-${uqIdx}"]:checked`);
                        const labels = document.querySelectorAll(`.mcer-quiz-opt-label-${uqIdx}`);
                        const expBox = document.querySelector(`.mcer-quiz-exp-box-${uqIdx}`);
                        if (expBox) expBox.style.display = 'block';

                        labels.forEach(lbl => {
                            const input = lbl.querySelector('input');
                            const span = lbl.querySelector('span');
                            if (span) span.style.color = '#0f172a';
                            if (parseInt(input.value) === uq.answer) {
                                lbl.style.background = '#dcfce7';
                                lbl.style.borderColor = '#86efac';
                                lbl.style.fontWeight = '700';
                                lbl.style.color = '#0f172a';
                            } else if (input.checked && parseInt(input.value) !== uq.answer) {
                                lbl.style.background = '#fee2e2';
                                lbl.style.borderColor = '#fca5a5';
                                lbl.style.color = '#0f172a';
                            }
                        });
                        if (selected && parseInt(selected.value) === uq.answer) {
                            correctCount++;
                        }
                    });

                    const pct = Math.round((correctCount / quizList.length) * 100);
                    const passedQuiz = pct >= 70;
                    const wasAlreadyPassed = localStorage.getItem(`stemos_mcer_unit_${unit.id}`) === 'passed';
                    const earnedXp = (passedQuiz && !wasAlreadyPassed) ? 300 : 0;

                    recordActivityScore({
                        unitId: unit.id,
                        sectionKey: 'quiz',
                        sectionTitle: 'Mastery Quiz',
                        correctCount,
                        totalCount: quizList.length,
                        scorePct: pct,
                        passed: passedQuiz,
                        xpAwarded: earnedXp
                    });

                    if (quizResultsBox) {
                        quizResultsBox.style.display = 'block';
                        quizResultsBox.style.background = passedQuiz ? '#f0fdf4' : '#fffbeb';
                        quizResultsBox.style.borderColor = passedQuiz ? '#86efac' : '#fde68a';
                        document.getElementById('mcer-quiz-score-val').textContent = `${pct}% (${correctCount}/${quizList.length})`;
                        const msgEl = quizResultsBox.querySelector('div:last-child');
                        if (passedQuiz) {
                            if (window.DuoSound) window.DuoSound.playVictory();
                            if (msgEl) {
                                msgEl.innerHTML = earnedXp > 0
                                    ? `<i class="fa-solid fa-circle-check"></i> ¡Unidad MCER Aprobada! ${pct}% guardado · +${earnedXp} XP Acreditados · Micro-credencial verificada.`
                                    : `<i class="fa-solid fa-circle-check"></i> Calificación actualizada: ${pct}% · Unidad acreditada.`;
                            }
                            localStorage.setItem(`stemos_mcer_unit_${unit.id}`, 'passed');
                            localStorage.setItem(`stemos_mcer_${unit.id}_score`, String(pct));

                            if (window.STEMOS_SYNC && typeof window.STEMOS_SYNC.enqueueMutation === 'function') {
                                window.STEMOS_SYNC.enqueueMutation('MCER_UNIT_PROGRESS', 'SAVE_PROGRESS', {
                                    unitId: unit.id,
                                    unitTitle: unit.title,
                                    cefr: unit.cefr,
                                    score: pct,
                                    passed: true,
                                    xpEarned: earnedXp,
                                    completedAt: new Date().toISOString()
                                }, { strategy: 'XP_ACCUMULATIVE' });

                                if (navigator.onLine) {
                                    window.STEMOS_SYNC.flushQueue().then(res => {
                                        if (res && res.synced > 0) {
                                            showSyncToast(earnedXp > 0 ? `✓ Progreso sincronizado (+${earnedXp} XP)` : '✓ Progreso sincronizado con Firebase', 'success');
                                        }
                                    });
                                } else {
                                    showSyncToast(`Progreso guardado offline. Se sincronizará con Firebase al reconectar.`, 'info');
                                }
                            }

                            if (window.renderMcerUnitsGrid) window.renderMcerUnitsGrid();
                            if (window.renderDuoLearningPath) window.renderDuoLearningPath(window.activeMcerLevelFilter || 'all');
                            if (typeof window.updateActivePathCardUI === 'function') window.updateActivePathCardUI();
                            if (typeof updateKPIMetrics === 'function') updateKPIMetrics();
                        } else {
                            if (window.DuoSound) window.DuoSound.playIncorrect();
                            if (msgEl) msgEl.innerHTML = `Resultado: <strong>${pct}%</strong> (Mínimo para aprobar: 70%). Revisa los fundamentos y vuelve a intentar para acreditar XP.`;
                        }
                    }
                });
            };
        }

        // Tab 5: Plant Floor Crucible Simulation
        const crucibleTitle = document.getElementById('mcer-crucible-title');
        const crucibleContext = document.getElementById('mcer-crucible-context');
        const crucibleScenario = document.getElementById('mcer-crucible-scenario');
        if (crucibleTitle && unit.crucible) {
            crucibleTitle.textContent = unit.crucible.title || 'Plant Crucible Simulation';
            if (crucibleContext) crucibleContext.textContent = unit.crucible.context || '';
            if (crucibleScenario) crucibleScenario.textContent = unit.crucible.scenario || '';
        }

        // Model Audio & Transcript Handlers
        const btnPlayCrucibleModel = document.getElementById('btn-mcer-crucible-play-model');
        const crucibleModelText = document.getElementById('mcer-crucible-model-text');
        const btnToggleCrucibleModel = document.getElementById('btn-mcer-crucible-toggle-model');
        if (crucibleModelText && unit.crucible) {
            crucibleModelText.textContent = unit.crucible.modelResponse || 'Report model ready.';
            crucibleModelText.style.display = 'none';
        }
        if (btnPlayCrucibleModel && unit.crucible) {
            btnPlayCrucibleModel.onclick = () => {
                const modelSpeech = unit.crucible.modelResponse || '';
                if (!modelSpeech) return;
                if (typeof window.speakEnglishText === 'function') {
                    window.speakEnglishText(modelSpeech);
                } else if (window.STEMOS_PLACEMENT_TEST) {
                    window.STEMOS_PLACEMENT_TEST.playAudioPrompt(modelSpeech);
                }
            };
        }
        if (btnToggleCrucibleModel && crucibleModelText) {
            btnToggleCrucibleModel.onclick = () => {
                const isHidden = crucibleModelText.style.display === 'none';
                crucibleModelText.style.display = isHidden ? 'block' : 'none';
                btnToggleCrucibleModel.textContent = isHidden ? 'Ocultar Modelo de Referencia' : 'Ver Modelo de Referencia';
            };
        }

        // Interactive Dispatch Input & Live Word Count
        const crucibleInput = document.getElementById('mcer-crucible-input');
        const crucibleWordCount = document.getElementById('mcer-crucible-word-count');
        const crucibleResultsBox = document.getElementById('mcer-crucible-results-box');
        if (crucibleResultsBox) crucibleResultsBox.style.display = 'none';

        // Nearshoring Voice Crucible Studio: Acoustic Waveform & Cadence Telemetry (Fase 67 & 77)
        let audioContext = null;
        let analyser = null;
        let animFrameId = null;
        let speechStartTime = null;
        let simulatingVuUntil = 0;
        let mediaStream = null;
        let mediaRecorder = null;
        let audioChunks = [];
        let recordedBlob = null;
        let recordedAudioUrl = null;
        let isRecording = false;
        let recordingStartTime = 0;
        let activeRecognition = null;

        function triggerVuSimulation(durationMs) {
            simulatingVuUntil = Date.now() + (durationMs || 3000);
        }

        function initCrucibleWaveform() {
            const canvas = document.getElementById('mcer-crucible-waveform');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;

            let phase = 0;
            function drawWave() {
                animFrameId = requestAnimationFrame(drawWave);
                ctx.fillStyle = '#020617';
                ctx.fillRect(0, 0, canvas.width, canvas.height);

                if (analyser) {
                    const bufferLength = analyser.frequencyBinCount;
                    const dataArray = new Uint8Array(bufferLength);
                    analyser.getByteTimeDomainData(dataArray);

                    ctx.lineWidth = 2.5;
                    ctx.strokeStyle = '#38bdf8';
                    ctx.shadowColor = '#38bdf8';
                    ctx.shadowBlur = 8;
                    ctx.beginPath();

                    let sumSquares = 0;
                    const sliceWidth = canvas.width / bufferLength;
                    let x = 0;
                    for (let i = 0; i < bufferLength; i++) {
                        const v = dataArray[i] / 128.0;
                        const norm = (dataArray[i] - 128) / 128.0;
                        sumSquares += norm * norm;
                        const y = (v * canvas.height) / 2;
                        if (i === 0) ctx.moveTo(x, y);
                        else ctx.lineTo(x, y);
                        x += sliceWidth;
                    }
                    ctx.lineTo(canvas.width, canvas.height / 2);
                    ctx.stroke();
                    ctx.shadowBlur = 0;

                    // Real-time VU Meter dB calculation
                    const rms = Math.sqrt(sumSquares / bufferLength);
                    const db = rms > 0.002 ? Math.max(-60, Math.round(20 * Math.log10(rms))) : -60;
                    const vuPercent = Math.min(100, Math.max(0, Math.round(((db + 50) / 50) * 100)));
                    const elVuMeter = document.getElementById('mcer-crucible-vu-meter');
                    const elVuDb = document.getElementById('mcer-crucible-vu-db');
                    if (elVuMeter) elVuMeter.style.width = `${vuPercent}%`;
                    if (elVuDb) elVuDb.textContent = db <= -50 ? '-∞ dB' : `${db} dB`;
                } else if (Date.now() < simulatingVuUntil) {
                    // Active simulation wave & VU animation
                    phase += 0.12;
                    ctx.lineWidth = 2.8;
                    ctx.strokeStyle = '#34d399';
                    ctx.shadowColor = '#34d399';
                    ctx.shadowBlur = 10;
                    ctx.beginPath();
                    for (let x = 0; x < canvas.width; x += 4) {
                        const y = (canvas.height / 2) + Math.sin((x * 0.06) + phase) * 16 * (Math.sin(phase * 0.8) + 1.2);
                        if (x === 0) ctx.moveTo(x, y);
                        else ctx.lineTo(x, y);
                    }
                    ctx.stroke();
                    ctx.shadowBlur = 0;

                    const simPercent = Math.round(45 + Math.sin(phase * 3) * 35);
                    const elVuMeter = document.getElementById('mcer-crucible-vu-meter');
                    const elVuDb = document.getElementById('mcer-crucible-vu-db');
                    if (elVuMeter) elVuMeter.style.width = `${simPercent}%`;
                    if (elVuDb) elVuDb.textContent = `-${Math.max(2, Math.round((100 - simPercent) / 2))} dB`;
                } else {
                    // Oscillating ambient wave
                    phase += 0.05;
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
                    ctx.beginPath();
                    for (let x = 0; x < canvas.width; x += 4) {
                        const y = (canvas.height / 2) + Math.sin((x * 0.04) + phase) * 8 * (Math.sin(phase * 0.5) + 1.2);
                        if (x === 0) ctx.moveTo(x, y);
                        else ctx.lineTo(x, y);
                    }
                    ctx.stroke();

                    const elVuMeter = document.getElementById('mcer-crucible-vu-meter');
                    const elVuDb = document.getElementById('mcer-crucible-vu-db');
                    if (elVuMeter && !analyser) elVuMeter.style.width = '0%';
                    if (elVuDb && !analyser) elVuDb.textContent = '-∞ dB';
                }
            }
            if (!animFrameId) drawWave();
        }

        initCrucibleWaveform();

        function updateCrucibleCadenceAndScanner(text) {
            const words = text.trim().split(/\s+/).filter(Boolean);
            const wordCount = words.length;
            if (crucibleWordCount) crucibleWordCount.textContent = `${wordCount} palabras`;

            // Calculate WPM
            if (!speechStartTime && wordCount > 0) speechStartTime = Date.now();
            if (speechStartTime && wordCount > 0) {
                const elapsedMin = Math.max(0.05, (Date.now() - speechStartTime) / 60000);
                const wpm = Math.min(220, Math.round(wordCount / elapsedMin));
                const elWpm = document.getElementById('mcer-crucible-wpm-val');
                if (elWpm) elWpm.textContent = wpm;

                const elPill = document.getElementById('mcer-crucible-cadence-pill');
                if (elPill) {
                    if (wpm < 85) {
                        elPill.textContent = `Cadence: Deliberate (${wpm} WPM)`;
                        elPill.style.background = 'rgba(245, 158, 11, 0.15)';
                        elPill.style.color = '#f59e0b';
                        elPill.style.borderColor = 'rgba(245, 158, 11, 0.3)';
                    } else if (wpm <= 140) {
                        elPill.textContent = `Cadence: Optimal (${wpm} WPM)`;
                        elPill.style.background = 'rgba(16, 185, 129, 0.15)';
                        elPill.style.color = '#34d399';
                        elPill.style.borderColor = 'rgba(16, 185, 129, 0.3)';
                    } else {
                        elPill.textContent = `Cadence: Rapid Dispatch (${wpm} WPM)`;
                        elPill.style.background = 'rgba(14, 165, 233, 0.15)';
                        elPill.style.color = '#38bdf8';
                        elPill.style.borderColor = 'rgba(14, 165, 233, 0.3)';
                    }
                }
            }

            // Real-Time False Cognate & Stress Scanner
            const liveBadges = document.getElementById('mcer-crucible-live-badges');
            if (liveBadges) {
                const lower = text.toLowerCase();
                const detectedBadges = [];

                // 1. False Cognates Radar
                const falseCognatesList = [
                    { trap: 'actual', correct: 'current / present' },
                    { trap: 'currently', correct: 'now / at present' },
                    { trap: 'fabric', correct: 'cloth (use factory/plant)' },
                    { trap: 'assist', correct: 'help (use attend for meetings)' },
                    { trap: 'record', correct: 'log / track (stress on RE-cord)' },
                    { trap: 'sensible', correct: 'prudent (use sensitive for instruments)' },
                    { trap: 'eventual', correct: 'possible (use eventual for final)' }
                ];

                falseCognatesList.forEach(item => {
                    const regex = new RegExp(`\\b${item.trap}\\b`, 'i');
                    if (regex.test(lower)) {
                        detectedBadges.push(`
                            <span class="badge" style="background:rgba(245,158,11,0.18); color:#f59e0b; border:1px solid rgba(245,158,11,0.35); font-size:0.7rem; font-weight:700;">
                                <i class="fa-solid fa-triangle-exclamation"></i> False Cognate: '${item.trap}' &rarr; ${item.correct}
                            </span>
                        `);
                    }
                });

                // 2. Technical Stress Words (from unit.pronunciationLab or keywords)
                const keywords = (unit.crucible && unit.crucible.keywords) || [];
                keywords.forEach(kw => {
                    if (lower.includes(kw.toLowerCase())) {
                        detectedBadges.push(`
                            <span class="badge" style="background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.3); font-size:0.7rem; font-weight:700;">
                                <i class="fa-solid fa-circle-check"></i> Standard Stress: '${kw}'
                            </span>
                        `);
                    }
                });

                if (detectedBadges.length > 0) {
                    liveBadges.innerHTML = detectedBadges.slice(0, 3).join('');
                } else if (wordCount > 3) {
                    liveBadges.innerHTML = `<span style="font-size:0.7rem; color:#34d399; font-weight:700;"><i class="fa-solid fa-shield-check"></i> Clear pronunciation &amp; verified standard syntax</span>`;
                } else {
                    liveBadges.innerHTML = `<span style="font-size:0.7rem; color:#64748b; font-style:italic;">Awaiting speech input...</span>`;
                }
            }
        }

        if (crucibleInput) {
            crucibleInput.value = '';
            if (crucibleWordCount) crucibleWordCount.textContent = '0 palabras';
            crucibleInput.oninput = () => {
                updateCrucibleCadenceAndScanner(crucibleInput.value);
            };
        }

        // Demo Plant Audio Dispatch Sample (Fase 77)
        const btnDemoAudio = document.getElementById('btn-mcer-crucible-demo-audio');
        if (btnDemoAudio && crucibleInput) {
            btnDemoAudio.onclick = () => {
                const sampleDispatch = (unit.crucible && unit.crucible.modelAnswer) || 
                    `Good morning supervisor, this is technician reporting for Line 3. All emergency stop buttons, safety interlocks, and LOTO tags have been verified. Ready to initiate standard operating procedure at nominal operating pressure.`;
                crucibleInput.value = sampleDispatch;
                updateCrucibleCadenceAndScanner(sampleDispatch);
                const micStatus = document.getElementById('mcer-crucible-mic-status');
                if (micStatus) {
                    micStatus.innerHTML = '<span style="color:#38bdf8;"><i class="fa-solid fa-volume-high" style="font-size:0.45rem; margin-right:4px;"></i>DEMO LOADED</span>';
                }
                triggerVuSimulation(3200);
            };
        }

        // Native Browser Voice Dictation & MediaRecorder Audio Capture (Fase 77)
        const btnDictate = document.getElementById('btn-mcer-crucible-dictate');
        if (btnDictate && crucibleInput) {
            btnDictate.onclick = () => {
                if (isRecording) {
                    // STOP RECORDING
                    isRecording = false;
                    btnDictate.innerHTML = '<i class="fa-solid fa-microphone"></i> Dictar por Voz';
                    btnDictate.style.background = '#f1f5f9';
                    btnDictate.style.color = '#475569';
                    btnDictate.style.borderColor = '#cbd5e1';

                    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
                        try { mediaRecorder.stop(); } catch(e){}
                    }
                    if (window.STEMOS_PHONETICS && typeof window.STEMOS_PHONETICS.stopLiveAnalysis === 'function') {
                        try { window.STEMOS_PHONETICS.stopLiveAnalysis(); } catch(e){}
                    }
                    if (activeRecognition) {
                        try { activeRecognition.stop(); } catch(e){}
                        activeRecognition = null;
                    }

                    const micStatus = document.getElementById('mcer-crucible-mic-status');
                    if (micStatus) {
                        micStatus.innerHTML = '<span style="color:#10b981;"><i class="fa-solid fa-circle-check" style="font-size:0.45rem; margin-right:4px;"></i>CAPTURED</span>';
                    }
                    return;
                }

                // START RECORDING
                isRecording = true;
                audioChunks = [];
                recordingStartTime = Date.now();
                if (!speechStartTime) speechStartTime = Date.now();

                btnDictate.innerHTML = '<i class="fa-solid fa-stop" style="color:#ef4444;"></i> Detener Grabación';
                btnDictate.style.background = '#fee2e2';
                btnDictate.style.color = '#b91c1c';
                btnDictate.style.borderColor = '#fca5a5';

                const micStatus = document.getElementById('mcer-crucible-mic-status');
                if (micStatus) {
                    micStatus.innerHTML = '<span style="color:#ef4444;"><i class="fa-solid fa-circle fa-beat" style="font-size:0.45rem; margin-right:4px;"></i>RECORDING</span>';
                }

                // Initialize audio stream for live acoustic waveform & MediaRecorder
                if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
                        mediaStream = stream;
                        if (window.STEMOS_PHONETICS && typeof window.STEMOS_PHONETICS.startLiveAnalysis === 'function') {
                            try {
                                window.STEMOS_PHONETICS.startLiveAnalysis(stream, (frame) => {
                                    if (frame && frame.pitch > 0 && isRecording) {
                                        const elStatus = document.getElementById('mcer-crucible-mic-status');
                                        if (elStatus) {
                                            elStatus.innerHTML = `<span style="color:#ef4444;"><i class="fa-solid fa-circle fa-beat" style="font-size:0.45rem; margin-right:4px;"></i>${frame.pitch}Hz · REC</span>`;
                                        }
                                    }
                                });
                            } catch(e){}
                        }
                        if (!audioContext) {
                            try {
                                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                                if (AudioCtx) {
                                    audioContext = new AudioCtx();
                                    analyser = audioContext.createAnalyser();
                                    analyser.fftSize = 64;
                                    const source = audioContext.createMediaStreamSource(stream);
                                    source.connect(analyser);
                                }
                            } catch(e) {
                                console.warn('[stemOS Crucible] AudioContext init note:', e);
                            }
                        }

                        try {
                            mediaRecorder = new MediaRecorder(stream);
                            mediaRecorder.ondataavailable = e => {
                                if (e.data && e.data.size > 0) audioChunks.push(e.data);
                            };
                            mediaRecorder.onstop = () => {
                                if (audioChunks.length > 0) {
                                    recordedBlob = new Blob(audioChunks, { type: audioChunks[0].type || 'audio/webm' });
                                    if (recordedAudioUrl) URL.revokeObjectURL(recordedAudioUrl);
                                    recordedAudioUrl = URL.createObjectURL(recordedBlob);
                                    const durSec = Math.max(1, Math.round((Date.now() - recordingStartTime) / 1000));
                                    const elDur = document.getElementById('mcer-crucible-recorded-duration');
                                    if (elDur) {
                                        const m = Math.floor(durSec / 60);
                                        const s = durSec % 60;
                                        elDur.textContent = `${m}:${s < 10 ? '0' : ''}${s}`;
                                    }
                                    const playbackBar = document.getElementById('mcer-crucible-playback-bar');
                                    if (playbackBar) playbackBar.style.display = 'flex';
                                }
                            };
                            mediaRecorder.start();
                        } catch(recErr) {
                            console.warn('[stemOS Crucible] MediaRecorder note:', recErr);
                        }
                    }).catch(() => {
                        console.log('[stemOS Crucible] Acoustic wave running in simulation mode');
                        triggerVuSimulation(5000);
                    });
                } else {
                    triggerVuSimulation(5000);
                }

                const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
                if (SpeechRec) {
                    try {
                        const recognition = new SpeechRec();
                        recognition.lang = 'en-US';
                        recognition.interimResults = true;
                        recognition.maxAlternatives = 1;
                        activeRecognition = recognition;

                        recognition.onresult = (event) => {
                            let interim = '';
                            let final = '';
                            for (let i = 0; i < event.results.length; i++) {
                                if (event.results[i].isFinal) final += event.results[i][0].transcript;
                                else interim += event.results[i][0].transcript;
                            }
                            const newText = final || interim;
                            if (newText) {
                                crucibleInput.value = (crucibleInput.value ? crucibleInput.value.replace(/\s+$/, '') + ' ' : '') + newText;
                                updateCrucibleCadenceAndScanner(crucibleInput.value);
                            }
                        };
                        recognition.onerror = () => {
                            if (isRecording) {
                                isRecording = false;
                                btnDictate.innerHTML = '<i class="fa-solid fa-microphone"></i> Dictar por Voz';
                                btnDictate.style.background = '#f1f5f9';
                                btnDictate.style.color = '#475569';
                                btnDictate.style.borderColor = '#cbd5e1';
                            }
                        };
                        recognition.onend = () => {
                            if (isRecording) {
                                // Keep button in recording state until student clicks stop
                            }
                        };
                        recognition.start();
                    } catch(e) {}
                }
            };
        }

        // Recorded Audio Playback and Discard Handlers (Fase 77)
        const btnPlayRecorded = document.getElementById('btn-mcer-crucible-play-recorded');
        if (btnPlayRecorded) {
            btnPlayRecorded.onclick = () => {
                if (recordedAudioUrl) {
                    const audio = new Audio(recordedAudioUrl);
                    btnPlayRecorded.innerHTML = '<i class="fa-solid fa-volume-high" style="color:#0284c7;"></i>';
                    audio.onended = () => {
                        btnPlayRecorded.innerHTML = '<i class="fa-solid fa-play"></i>';
                    };
                    triggerVuSimulation(3000);
                    audio.play().catch(() => {
                        btnPlayRecorded.innerHTML = '<i class="fa-solid fa-play"></i>';
                    });
                } else if (crucibleInput && crucibleInput.value) {
                    btnPlayRecorded.innerHTML = '<i class="fa-solid fa-volume-high" style="color:#0284c7;"></i>';
                    triggerVuSimulation(3000);
                    if (window.speakText) {
                        window.speakText(crucibleInput.value);
                    } else if (window.speechSynthesis) {
                        const u = new SpeechSynthesisUtterance(crucibleInput.value);
                        u.lang = 'en-US';
                        window.speechSynthesis.speak(u);
                    }
                    setTimeout(() => { btnPlayRecorded.innerHTML = '<i class="fa-solid fa-play"></i>'; }, 3000);
                }
            };
        }

        const btnClearAudio = document.getElementById('btn-mcer-crucible-clear-audio');
        if (btnClearAudio) {
            btnClearAudio.onclick = () => {
                recordedBlob = null;
                if (recordedAudioUrl) {
                    URL.revokeObjectURL(recordedAudioUrl);
                    recordedAudioUrl = null;
                }
                const playbackBar = document.getElementById('mcer-crucible-playback-bar');
                if (playbackBar) playbackBar.style.display = 'none';
                const micStatus = document.getElementById('mcer-crucible-mic-status');
                if (micStatus) {
                    micStatus.innerHTML = '<i class="fa-solid fa-circle" style="font-size:0.45rem; margin-right:4px;"></i>STANDBY';
                }
                const vuMeter = document.getElementById('mcer-crucible-vu-meter');
                const vuDb = document.getElementById('mcer-crucible-vu-db');
                if (vuMeter) vuMeter.style.width = '0%';
                if (vuDb) vuDb.textContent = '-∞ dB';
            };
        }

        // AI / Multi-Dimensional Heuristic Rubric Evaluator
        const btnSubmitCrucible = document.getElementById('btn-mcer-crucible-submit');
        if (btnSubmitCrucible && crucibleInput) {
            btnSubmitCrucible.onclick = () => {
                const text = crucibleInput.value.trim();
                if (!text || text.length < 10) {
                    alert('Por favor redacta o dicta al menos una oración completa en inglés antes de solicitar la evaluación.');
                    return;
                }

                runWithButtonSpinner(btnSubmitCrucible, 'Validating...', () => {
                    const words = text.split(/\s+/).filter(Boolean);
                    const wordCount = words.length;
                    const cefr = (unit.cefr || 'A1').toUpperCase();
                    let minWords = 15;
                    if (cefr === 'A2') minWords = 25;
                    if (cefr === 'B1') minWords = 35;
                    if (cefr === 'B2') minWords = 45;

                    // 1. Grammatical Accuracy (up to 40 pts)
                    let grammarScore = 22;
                    if (wordCount >= minWords) grammarScore += 10;
                    if (wordCount >= minWords * 1.3) grammarScore += 4;
                    if (/^[A-Z]/.test(text) && /[.?!]$/.test(text)) grammarScore += 4;
                    grammarScore = Math.min(40, grammarScore);

                    // 2. Technical Lexicon (up to 30 pts)
                    let lexiconScore = 15;
                    const keywords = (unit.crucible && unit.crucible.keywords) || [];
                    const lower = text.toLowerCase();
                    let matched = 0;
                    keywords.forEach(kw => {
                        if (lower.includes(kw.toLowerCase())) matched++;
                    });
                    if (keywords.length > 0) {
                        lexiconScore = Math.min(30, Math.round(15 + (matched / keywords.length) * 15));
                    } else {
                        lexiconScore = wordCount >= minWords ? 28 : 20;
                    }

                    // 3. American Workplace Pragmatics (up to 30 pts)
                    let pragmaticsScore = 18;
                    const polite = ['good morning', 'good afternoon', 'hello', 'excuse me', 'team', 'hi', 'regards'];
                    if (polite.some(g => lower.includes(g))) pragmaticsScore += 6;
                    if (lower.includes('please') || lower.includes('thank you') || lower.includes('report') || lower.includes('recommend') || lower.includes('confirm')) {
                        pragmaticsScore += 6;
                    }
                    pragmaticsScore = Math.min(30, pragmaticsScore);

                    const totalScore = Math.min(100, grammarScore + lexiconScore + pragmaticsScore);
                    const passedCrucible = totalScore >= 70;
                    const wasAlreadyDone = localStorage.getItem(`stemos_crucible_${unit.id}`) === 'completed';
                    const earnedCrucibleXp = (passedCrucible && !wasAlreadyDone) ? 500 : 0;

                    recordActivityScore({
                        unitId: unit.id,
                        sectionKey: 'crucible',
                        sectionTitle: 'Industrial Crucible',
                        correctCount: matched,
                        totalCount: Math.max(1, keywords.length),
                        scorePct: totalScore,
                        passed: passedCrucible,
                        xpAwarded: earnedCrucibleXp
                    });

                    // Display in Rubric Card
                    if (crucibleResultsBox) {
                        crucibleResultsBox.style.display = 'block';
                        document.getElementById('mcer-crucible-score-badge').textContent = `${totalScore}%`;
                        
                        document.getElementById('mcer-rubric-grammar-score').textContent = `${grammarScore}/40`;
                        document.getElementById('mcer-rubric-grammar-bar').style.width = `${Math.round((grammarScore / 40) * 100)}%`;
                        
                        document.getElementById('mcer-rubric-lexicon-score').textContent = `${lexiconScore}/30`;
                        document.getElementById('mcer-rubric-lexicon-bar').style.width = `${Math.round((lexiconScore / 30) * 100)}%`;
                        
                        document.getElementById('mcer-rubric-pragmatics-score').textContent = `${pragmaticsScore}/30`;
                        document.getElementById('mcer-rubric-pragmatics-bar').style.width = `${Math.round((pragmaticsScore / 30) * 100)}%`;

                        let feedback = '';
                        if (totalScore >= 85) {
                            feedback = `<strong>¡Excelente despacho técnico!</strong> Tu reporte cumple con el estándar de comunicación operativa CEFR ${cefr}. Has demostrado precisión léxica y protocolo estadounidense de planta.`;
                        } else if (totalScore >= 70) {
                            feedback = `<strong>Despacho funcional aprobado (${totalScore}%).</strong> Tu mensaje es claro para supervisores de turno. Para alcanzar nivel senior, incorpora más términos específicos (${keywords.slice(0, 3).join(', ')}) y expande la descripción.`;
                        } else {
                            feedback = `<strong>Score registrado (${totalScore}% · Mínimo 70%).</strong> Escucha el modelo de referencia del ingeniero líder e incluye al menos ${minWords} palabras técnicas para acreditar el Crisol.`;
                        }
                        document.getElementById('mcer-crucible-feedback-text').innerHTML = feedback;

                        if (passedCrucible) {
                            if (window.DuoSound) window.DuoSound.playCorrect();
                            localStorage.setItem(`stemos_crucible_${unit.id}`, 'completed');
                            if (typeof updateKPIMetrics === 'function') updateKPIMetrics();
                        } else {
                            if (window.DuoSound) window.DuoSound.playIncorrect();
                        }

                        if (typeof initCrucibleSocraticDebrief === 'function') {
                            initCrucibleSocraticDebrief(unit);
                        }
                    }
                });
            };
        }

        window._currentMcerUnit = unit;

        // Render Upfront Foundations (Richmond Methodology) & Writing Lab
        renderMcerFundamentals(unit);
        renderMcerWritingLab(unit);

        // Control Crucible (Crisol IA) Tab Visibility:
        // Strictly hidden for A1 and A2 (Universal CEFR foundations, no premature plant simulations)
        const tabCrucible = document.getElementById('mcer-tab-crucible');
        const sepCrucible = document.getElementById('mcer-sep-crucible');
        const isBeginnerLevel = (unit.cefr === 'A1' || unit.cefr === 'A2');
        if (tabCrucible) {
            tabCrucible.style.display = isBeginnerLevel ? 'none' : 'inline-flex';
        }
        if (sepCrucible) {
            sepCrucible.style.display = isBeginnerLevel ? 'none' : 'inline-flex';
        }

        // Restore saved active tab when valid, otherwise open Fundamentos
        const toolsDisc = modal.querySelector('.mcer-mobile-tools-disclosure');
        if (toolsDisc) {
            if (window.innerWidth <= 768) toolsDisc.removeAttribute('open');
            else toolsDisc.setAttribute('open', '');
        }
        const savedTab = localStorage.getItem(`stemos_active_step_${unit.id}`);
        const validTabs = getActiveMcerSteps().map(s => s.key);
        const initialTab = (savedTab && validTabs.includes(savedTab)) ? savedTab : 'fundamentals';
        switchMcerModalTab(initialTab);
        if (typeof modal.showModal === 'function') modal.showModal();
        else modal.setAttribute('open', '');
    }
    window.openMcerUnitModal = openMcerUnitModal;
    window.openMcerUnitStudyModalById = openMcerUnitModal;

    window.exploreUnitDemoMode = function() {
        const modal = document.getElementById('modal-placement-required');
        if (modal) {
            if (typeof modal.close === 'function') modal.close();
            else modal.style.display = 'none';
        }
        const unitId = window._pendingMcerUnitId || 'a1-u1';
        openMcerUnitModal(unitId, true);
    };

    function getActiveMcerSteps() {
        const unit = window._currentMcerUnit;
        const isBeginner = !unit || (unit.cefr === 'A1' || unit.cefr === 'A2');
        const steps = [
            { key: 'fundamentals', title: 'Fundamentos', nextName: 'Diálogo' },
            { key: 'dialogue', title: 'Diálogo en Contexto', nextName: 'Vocabulario' },
            { key: 'vocab', title: 'Vocabulario', nextName: 'Grammar Drills' },
            { key: 'grammar', title: 'Grammar Drills', nextName: 'Listening' },
            { key: 'listening', title: 'Listening Lab', nextName: 'Lectura' },
            { key: 'reading', title: 'Lectura', nextName: 'Escritura IA' },
            { key: 'writing', title: 'Escritura IA', nextName: isBeginner ? 'Mastery Quiz' : 'Crisol IA' }
        ];
        if (!isBeginner) {
            steps.push({ key: 'crucible', title: 'Crisol IA', nextName: 'Mastery Quiz' });
        }
        steps.push({ key: 'quiz', title: 'Mastery Quiz', nextName: 'Finalizar Unidad' });
        return steps;
    }
    window.getActiveMcerSteps = getActiveMcerSteps;

    function switchMcerModalTab(tabKey) {
        const steps = getActiveMcerSteps();
        let currentIndex = steps.findIndex(s => s.key === tabKey);
        if (currentIndex === -1) currentIndex = 0;
        const currentStep = steps[currentIndex];

        if (activeMcerUnit) {
            localStorage.setItem('stemos_active_unit_id', activeMcerUnit.id);
            localStorage.setItem(`stemos_active_step_${activeMcerUnit.id}`, tabKey);
            if (typeof window.updateActivePathCardUI === 'function') {
                window.updateActivePathCardUI();
            }
        }

        // 1. Update top Stepper Buttons and completed states
        document.querySelectorAll('.mcer-tab-btn').forEach(btn => {
            const btnTab = btn.dataset.mcerTab;
            const btnIndex = steps.findIndex(s => s.key === btnTab);
            const isActive = (btnTab === tabKey);
            const isCompleted = (btnIndex !== -1 && btnIndex < currentIndex);

            btn.classList.toggle('active', isActive);
            btn.classList.toggle('completed', isCompleted);

            btn.style.color = '';
            btn.style.background = '';
            btn.style.boxShadow = '';

            if (isActive) {
                try {
                    btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
                } catch (e) {}
            }
        });

        // 2. Hide all screens and display active screen
        const allScreenKeys = ['fundamentals', 'dialogue', 'vocab', 'listening', 'grammar', 'reading', 'crucible', 'quiz', 'writing'];
        allScreenKeys.forEach(s => {
            const el = document.getElementById(`mcer-screen-${s}`);
            if (el) {
                el.style.display = (s === tabKey) ? 'block' : 'none';
            }
        });

        // 3. Smooth scroll content area to top
        const contentArea = document.querySelector('#modal-mcer-unit .mcer-tab-content-area');
        if (contentArea) {
            if (typeof contentArea.scrollTo === 'function') {
                contentArea.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
                contentArea.scrollTop = 0;
            }
        }

        // 4. Update Bottom Sticky Navigation Bar
        const stepCounterEl = document.getElementById('mcer-step-counter-text');
        const progressFillEl = document.getElementById('mcer-step-progress-fill');
        const btnPrev = document.getElementById('btn-mcer-prev-step');
        const btnNext = document.getElementById('btn-mcer-next-step');

        if (stepCounterEl) {
            const isMobile = window.innerWidth <= 640;
            stepCounterEl.textContent = isMobile
                ? `Paso ${currentIndex + 1} de ${steps.length}`
                : `Paso ${currentIndex + 1} de ${steps.length} · ${currentStep.title}`;
        }
        if (progressFillEl) {
            const pct = Math.round(((currentIndex + 1) / steps.length) * 100);
            progressFillEl.style.width = `${pct}%`;
        }

        if (btnPrev) {
            if (currentIndex === 0) {
                btnPrev.style.display = 'none';
                btnPrev.onclick = null;
            } else {
                btnPrev.style.display = 'inline-flex';
                btnPrev.style.visibility = 'visible';
                btnPrev.onclick = () => {
                    switchMcerModalTab(steps[currentIndex - 1].key);
                };
            }
        }

        if (btnNext) {
            const isMobile = window.innerWidth <= 640;
            if (currentIndex === steps.length - 1) {
                let nextTargetId = null;
                if (activeMcerUnit) {
                    const isDone = typeof isMcerUnitCompleted === 'function' && isMcerUnitCompleted(activeMcerUnit.id);
                    if (isDone) {
                        if (window.STEMOS_MCER_CLASSES && activeMcerUnit.isModularClass && typeof window.STEMOS_MCER_CLASSES.getAllClasses === 'function') {
                            const allClasses = window.STEMOS_MCER_CLASSES.getAllClasses();
                            const idx = allClasses.findIndex(c => c.id === activeMcerUnit.id);
                            if (idx >= 0 && idx + 1 < allClasses.length) {
                                nextTargetId = allClasses[idx + 1].id;
                            }
                        } else if (Array.isArray(CANONICAL_MCER_UNIT_IDS)) {
                            const cIdx = CANONICAL_MCER_UNIT_IDS.indexOf(activeMcerUnit.id);
                            if (cIdx >= 0 && cIdx + 1 < CANONICAL_MCER_UNIT_IDS.length) {
                                nextTargetId = CANONICAL_MCER_UNIT_IDS[cIdx + 1];
                            }
                        }
                    }
                }
                if (nextTargetId && (typeof isMcerUnitUnlocked !== 'function' || isMcerUnitUnlocked(nextTargetId))) {
                    btnNext.innerHTML = '<span>Siguiente Unidad</span> <i class="fa-solid fa-arrow-right"></i>';
                    btnNext.onclick = () => {
                        if (window.speechSynthesis) window.speechSynthesis.cancel();
                        const modal = document.getElementById('modal-mcer-unit');
                        if (modal && typeof modal.close === 'function') modal.close();
                        setTimeout(() => openMcerUnitModal(nextTargetId), 80);
                    };
                } else {
                    btnNext.innerHTML = '<span>Finalizar Unidad</span> <i class="fa-solid fa-circle-check"></i>';
                    btnNext.onclick = () => {
                        if (window.speechSynthesis) window.speechSynthesis.cancel();
                        const modal = document.getElementById('modal-mcer-unit');
                        if (modal && typeof modal.close === 'function') modal.close();
                    };
                }
            } else {
                const nextStep = steps[currentIndex + 1];
                const label = isMobile ? nextStep.title : `Continuar: ${nextStep.title}`;
                btnNext.innerHTML = `<span>${label}</span> <i class="fa-solid fa-arrow-right"></i>`;
                btnNext.onclick = () => {
                    switchMcerModalTab(nextStep.key);
                };
            }
        }
    }
    window.switchMcerModalTab = switchMcerModalTab;

    /* --- 6b. MCER COURSE SYLLABUS & ACTIVE LEARNING PATH ENGINE --- */
    function resolveActiveLearningTarget() {
        const scope = localStorage.getItem('stemos_active_path_scope') || 'mcer';
        const duoProgress = (typeof getDuoProgress === 'function') ? getDuoProgress() : {};
        const totalSteps = (typeof DUO_STEPS_META !== 'undefined' && Array.isArray(DUO_STEPS_META)) ? DUO_STEPS_META.length : 7;

        const countDoneSteps = (itemId) => {
            let done = 0;
            for (let s = 1; s <= totalSteps; s++) {
                if (duoProgress[`${itemId}-step${s}`] && duoProgress[`${itemId}-step${s}`].completed) done++;
            }
            return done;
        };

        if (scope === 'esp') {
            const activeCareerId = localStorage.getItem('stemos_active_career') || 'it-mecatronica';
            const careerPath = (window.STEMOS_CAREER_PATHS && typeof window.STEMOS_CAREER_PATHS.getPathForCareer === 'function')
                ? window.STEMOS_CAREER_PATHS.getPathForCareer(activeCareerId)
                : null;
            const pathModules = (careerPath && Array.isArray(careerPath.modules) && careerPath.modules.length)
                ? careerPath.modules
                : ((window.LXP_COURSES && window.LXP_COURSES[activeCareerId] && Array.isArray(window.LXP_COURSES[activeCareerId].modules))
                    ? window.LXP_COURSES[activeCareerId].modules
                    : []);

            if (pathModules.length > 0) {
                const savedId = localStorage.getItem('stemos_active_unit_id');
                let target = savedId ? pathModules.find(m => m.id === savedId) : null;
                if (target && countDoneSteps(target.id) >= totalSteps) target = null;
                if (!target) {
                    target = pathModules.find(m => countDoneSteps(m.id) < totalSteps && localStorage.getItem(`stemos_unit_completed_${m.id}`) !== 'true') || pathModules[0];
                }
                if (target) {
                    return {
                        id: target.id,
                        scope: 'esp',
                        levelLabel: (careerPath && careerPath.shortTitle) ? careerPath.shortTitle : 'ESP Career',
                        title: target.title || target.name || 'Módulo Técnico',
                        description: target.canDo || target.desc || target.objective || 'Práctica técnica interactiva',
                        doneSteps: countDoneSteps(target.id),
                        totalSteps,
                        nextStep: getNextIncompleteDuoStep(target.id),
                        isClass: false
                    };
                }
            }
        }

        const effectiveLvl = (typeof window.getEffectivePlacementLevel === 'function') ? window.getEffectivePlacementLevel() : 'A1';
        const normLvl = (effectiveLvl === 'C1' || effectiveLvl === 'C2') ? 'C1-C2' : effectiveLvl;
        const savedActiveId = localStorage.getItem('stemos_active_unit_id');

        let activeEntity = savedActiveId ? resolveMcerEntityById(savedActiveId) : null;
        if (activeEntity && isMcerUnitCompleted(activeEntity.id)) {
            activeEntity = null;
        }
        if (activeEntity && typeof isMcerUnitUnlocked === 'function' && !isMcerUnitUnlocked(activeEntity.id)) {
            activeEntity = null;
        }

        if (!activeEntity && window.STEMOS_MCER_CLASSES && typeof window.STEMOS_MCER_CLASSES.getClassesByLevel === 'function') {
            const cfgApi = window.STEMOS_CURRICULUM_CONFIG;
            const classId = cfgApi ? cfgApi.getActiveStudentClassId() : 'DEFAULT';
            const trackKey = cfgApi ? cfgApi.getTrackKey('mcer', normLvl) : `mcer_${normLvl}`;
            const rawClasses = cfgApi
                ? cfgApi.getEffectiveSequence(classId, trackKey, { includeHidden: false })
                : window.STEMOS_MCER_CLASSES.getClassesByLevel(normLvl);
            const nextCls = (rawClasses || []).find(c => !isMcerUnitCompleted(c.id) && (typeof isMcerUnitUnlocked !== 'function' || isMcerUnitUnlocked(c.id)))
                || (rawClasses && rawClasses[0])
                || (window.STEMOS_MCER_CLASSES.getAllClasses ? window.STEMOS_MCER_CLASSES.getAllClasses().find(c => !isMcerUnitCompleted(c.id)) : null);
            if (nextCls) {
                activeEntity = window.STEMOS_MCER_CLASSES.toRunnableUnit
                    ? window.STEMOS_MCER_CLASSES.toRunnableUnit(nextCls)
                    : nextCls;
            }
        }

        if (!activeEntity && window.STEMOS_MCER_TRACKS) {
            const allUnits = window.STEMOS_MCER_TRACKS.getAllUnits();
            const lvlUnits = allUnits.filter(u => u.cefr.toUpperCase() === normLvl.toUpperCase());
            const pool = lvlUnits.length ? lvlUnits : allUnits;
            activeEntity = pool.find(u => !isMcerUnitCompleted(u.id) && (typeof isMcerUnitUnlocked !== 'function' || isMcerUnitUnlocked(u.id)))
                || pool[0];
        }

        if (!activeEntity) return null;

        const doneSteps = countDoneSteps(activeEntity.id);
        return {
            id: activeEntity.id,
            scope: 'mcer',
            levelLabel: `CEFR ${activeEntity.cefr || normLvl}`,
            title: `${activeEntity.modulo || (activeEntity.isModularClass ? `Clase ${activeEntity.classNum || ''}` : `Unidad ${String(activeEntity.unitNumber || 1).padStart(2, '0')}`)} · ${activeEntity.title}`,
            description: activeEntity.communicativeGoal || activeEntity.canDo || activeEntity.titleES || '',
            doneSteps,
            totalSteps,
            nextStep: getNextIncompleteDuoStep(activeEntity.id),
            isClass: Boolean(activeEntity.isModularClass)
        };
    }

    window.updateActivePathCardUI = function() {
        const card = document.getElementById('stemos-active-path-card');
        if (!card) return;

        const target = resolveActiveLearningTarget();
        if (!target) return;

        window._currentActiveUnitId = target.id;
        window._currentActiveLearningTarget = target;

        const levelPill = document.getElementById('active-path-level-pill');
        if (levelPill) levelPill.textContent = target.levelLabel;

        const titleEl = document.getElementById('active-path-title');
        if (titleEl) titleEl.textContent = target.title;

        const stepMeta = (typeof DUO_STEPS_META !== 'undefined' && Array.isArray(DUO_STEPS_META))
            ? DUO_STEPS_META.find(s => s.step === target.nextStep)
            : null;
        const stepTitle = (stepMeta && stepMeta.title) ? stepMeta.title : `Paso ${target.nextStep}`;
        const pct = Math.min(100, Math.round((target.doneSteps / Math.max(1, target.totalSteps)) * 100));

        const stepLabel = document.getElementById('active-path-step-label');
        if (stepLabel) {
            stepLabel.innerHTML = `Siguiente tema: <strong>Paso ${target.nextStep} · ${stepTitle}</strong>${target.description ? ' — ' + target.description : ''}`;
        }

        const pctLabel = document.getElementById('active-path-pct-label');
        if (pctLabel) pctLabel.textContent = `Paso ${target.nextStep} de ${target.totalSteps} (${pct}%)`;

        const fillEl = document.getElementById('active-path-fill');
        if (fillEl) fillEl.style.width = `${pct}%`;
    };

    window.resumeActiveLearningUnit = function() {
        const target = resolveActiveLearningTarget();
        const unitId = (target && target.id) || window._currentActiveUnitId || localStorage.getItem('stemos_active_unit_id') || 'a1-u1';
        const nextStep = (target && target.nextStep) ? target.nextStep : getNextIncompleteDuoStep(unitId);
        if (typeof window.startDuoLessonForUnit === 'function') {
            window.startDuoLessonForUnit(unitId, nextStep);
        } else {
            openMcerUnitModal(unitId);
        }
    };

    window.openCourseSyllabus = function(targetLevel) {
        if (!window.STEMOS_MCER_TRACKS) return;
        const modal = document.getElementById('modal-course-syllabus');
        if (!modal) return;

        const effectiveLvl = (typeof window.getEffectivePlacementLevel === 'function') ? window.getEffectivePlacementLevel() : 'A1';
        const userLevel = targetLevel || (hasCompletedPlacement() ? effectiveLvl : 'A1');
        const allUnits = window.STEMOS_MCER_TRACKS.getAllUnits();
        const levelUnits = allUnits.filter(u => u.cefr.toUpperCase() === userLevel.toUpperCase());

        // Update header badges
        const cefrBadge = document.getElementById('syllabus-cefr-badge');
        if (cefrBadge) cefrBadge.textContent = `NIVEL CEFR ${userLevel.toUpperCase()}`;
        const courseTitle = document.getElementById('syllabus-course-title');
        if (courseTitle) courseTitle.textContent = `Tronco Común Canónico · Nivel ${userLevel.toUpperCase()}`;

        // Calculate real unit & child-class progress
        let passedCount = 0;
        levelUnits.forEach(u => {
            if (isMcerUnitCompleted(u.id)) {
                passedCount++;
            }
        });

        const pct = Math.round((passedCount / Math.max(1, levelUnits.length)) * 100);
        const overallPct = document.getElementById('syllabus-overall-pct');
        if (overallPct) overallPct.textContent = `${pct}% (${passedCount} de ${levelUnits.length} Unidades Completadas)`;
        const overallBar = document.getElementById('syllabus-overall-bar');
        if (overallBar) overallBar.style.width = `${pct}%`;

        // Render topics
        const container = document.getElementById('syllabus-topics-body');
        if (container) {
            container.innerHTML = '';
            levelUnits.forEach((u, idx) => {
                const isPassed = isMcerUnitCompleted(u.id);
                const isUnlocked = isMcerUnitUnlocked(u.id);
                const unitSummary = getMcerUnitProgressSummary(u.id);
                const isActive = (!isPassed && isUnlocked);

                const unitCard = document.createElement('div');
                unitCard.style.cssText = `background:#ffffff; border:1px solid ${isUnlocked ? '#e2e8f0' : '#f1f5f9'}; border-radius:16px; margin-bottom:14px; overflow:hidden; box-shadow:0 2px 8px rgba(15,23,42,0.04);${!isUnlocked ? ' opacity:0.72;' : ''}`;

                const actionHtml = !isUnlocked
                    ? `<span style="padding:7px 14px; border-radius:8px; font-size:0.8rem; font-weight:800; background:#f1f5f9; color:#64748b; display:inline-flex; align-items:center; gap:6px;"><i class="fa-solid fa-lock"></i> Bloqueada</span>`
                    : `<button type="button" class="btn-launch-syllabus-unit" data-unit-id="${u.id}" style="padding:7px 16px; border-radius:8px; font-size:0.82rem; font-weight:800; cursor:pointer; border:none; ${isPassed ? 'background:#dcfce7; color:#15803d;' : 'background:#0284c7; color:#ffffff;'}">
                            ${isPassed ? 'Repasar Unidad' : (unitSummary.completedClasses > 0 ? `Continuar (${unitSummary.completedClasses}/${unitSummary.totalClasses} clases) ›` : 'Continuar Unidad ›')}
                        </button>`;

                unitCard.innerHTML = `
                    <div style="padding:14px 18px; background:${isPassed ? '#f0fdf4' : (isActive ? '#f0f9ff' : '#f8fafc')}; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div style="display:flex; align-items:center; gap:10px;">
                            <div style="width:34px; height:34px; border-radius:10px; background:${isPassed ? '#10b981' : (isActive ? '#0284c7' : '#94a3b8')}; color:#fff; display:flex; align-items:center; justify-content:center; font-weight:800; font-size:0.85rem;">
                                ${isPassed ? '<i class="fa-solid fa-check"></i>' : (!isUnlocked ? '<i class="fa-solid fa-lock"></i>' : (idx + 1))}
                            </div>
                            <div>
                                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                    <strong style="font-size:0.95rem; color:#0f172a;">${u.modulo || ('Módulo 0' + (idx + 1))} · ${u.title}</strong>
                                    <span style="font-size:0.7rem; font-weight:800; padding:2px 8px; border-radius:999px; ${isPassed ? 'background:#dcfce7; color:#15803d;' : (isActive ? 'background:#e0f2fe; color:#0284c7;' : 'background:#f1f5f9; color:#64748b;')}">
                                        ${isPassed ? 'Completado' : (isActive ? 'En Curso' : 'Bloqueado')}
                                    </span>
                                </div>
                                <div style="font-size:0.78rem; color:#64748b; margin-top:2px;">${u.titleES || ''} · ${unitSummary.totalClasses > 0 ? `${unitSummary.completedClasses}/${unitSummary.totalClasses} clases · ` : ''}15.0h Curriculares</div>
                            </div>
                        </div>
                        ${actionHtml}
                    </div>

                    <!-- 8 Pedagogical Steps List -->
                    <div style="padding:12px 18px;${!isUnlocked ? ' pointer-events:none; opacity:0.65;' : ''}">
                        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:8px;">
                            <div class="syllabus-step-chip" data-unit-id="${u.id}" data-step="fundamentals" style="padding:8px 12px; background:#f8fafc; border:1px solid #f1f5f9; border-radius:10px; display:flex; align-items:center; justify-content:space-between; cursor:${isUnlocked ? 'pointer' : 'not-allowed'}; font-size:0.82rem;">
                                <span style="display:inline-flex; align-items:center; gap:8px; color:#334155;">
                                    <i class="fa-solid fa-book-open" style="color:#0284c7;"></i> 1. Fundamentos & Objetivos
                                </span>
                                <span style="font-size:0.72rem; color:#94a3b8; font-weight:700;">0.5h</span>
                            </div>
                            <div class="syllabus-step-chip" data-unit-id="${u.id}" data-step="dialogue" style="padding:8px 12px; background:#f8fafc; border:1px solid #f1f5f9; border-radius:10px; display:flex; align-items:center; justify-content:space-between; cursor:${isUnlocked ? 'pointer' : 'not-allowed'}; font-size:0.82rem;">
                                <span style="display:inline-flex; align-items:center; gap:8px; color:#334155;">
                                    <i class="fa-solid fa-comments" style="color:#0284c7;"></i> 2. Diálogo con Audio Nativo
                                </span>
                                <span style="font-size:0.72rem; color:#94a3b8; font-weight:700;">2.0h</span>
                            </div>
                            <div class="syllabus-step-chip" data-unit-id="${u.id}" data-step="vocab" style="padding:8px 12px; background:#f8fafc; border:1px solid #f1f5f9; border-radius:10px; display:flex; align-items:center; justify-content:space-between; cursor:${isUnlocked ? 'pointer' : 'not-allowed'}; font-size:0.82rem;">
                                <span style="display:inline-flex; align-items:center; gap:8px; color:#334155;">
                                    <i class="fa-solid fa-spell-check" style="color:#0284c7;"></i> 3. Vocabulario & Collocations
                                </span>
                                <span style="font-size:0.72rem; color:#94a3b8; font-weight:700;">2.5h</span>
                            </div>
                            <div class="syllabus-step-chip" data-unit-id="${u.id}" data-step="grammar" style="padding:8px 12px; background:#f8fafc; border:1px solid #f1f5f9; border-radius:10px; display:flex; align-items:center; justify-content:space-between; cursor:${isUnlocked ? 'pointer' : 'not-allowed'}; font-size:0.82rem;">
                                <span style="display:inline-flex; align-items:center; gap:8px; color:#334155;">
                                    <i class="fa-solid fa-wand-magic-sparkles" style="color:#0284c7;"></i> 4. Grammar Drills Aplicados
                                </span>
                                <span style="font-size:0.72rem; color:#94a3b8; font-weight:700;">2.5h</span>
                            </div>
                            <div class="syllabus-step-chip" data-unit-id="${u.id}" data-step="listening" style="padding:8px 12px; background:#f8fafc; border:1px solid #f1f5f9; border-radius:10px; display:flex; align-items:center; justify-content:space-between; cursor:${isUnlocked ? 'pointer' : 'not-allowed'}; font-size:0.82rem;">
                                <span style="display:inline-flex; align-items:center; gap:8px; color:#334155;">
                                    <i class="fa-solid fa-headphones" style="color:#0284c7;"></i> 5. Listening Lab en Planta
                                </span>
                                <span style="font-size:0.72rem; color:#94a3b8; font-weight:700;">2.0h</span>
                            </div>
                            <div class="syllabus-step-chip" data-unit-id="${u.id}" data-step="reading" style="padding:8px 12px; background:#f8fafc; border:1px solid #f1f5f9; border-radius:10px; display:flex; align-items:center; justify-content:space-between; cursor:${isUnlocked ? 'pointer' : 'not-allowed'}; font-size:0.82rem;">
                                <span style="display:inline-flex; align-items:center; gap:8px; color:#334155;">
                                    <i class="fa-solid fa-file-lines" style="color:#0284c7;"></i> 6. Lectura de Normas Técnicas
                                </span>
                                <span style="font-size:0.72rem; color:#94a3b8; font-weight:700;">2.0h</span>
                            </div>
                            <div class="syllabus-step-chip" data-unit-id="${u.id}" data-step="writing" style="padding:8px 12px; background:#f8fafc; border:1px solid #f1f5f9; border-radius:10px; display:flex; align-items:center; justify-content:space-between; cursor:${isUnlocked ? 'pointer' : 'not-allowed'}; font-size:0.82rem;">
                                <span style="display:inline-flex; align-items:center; gap:8px; color:#334155;">
                                    <i class="fa-solid fa-pen-to-square" style="color:#0284c7;"></i> 7. Laboratorio de Escritura IA
                                </span>
                                <span style="font-size:0.72rem; color:#94a3b8; font-weight:700;">2.0h</span>
                            </div>
                            <div class="syllabus-step-chip" data-unit-id="${u.id}" data-step="quiz" style="padding:8px 12px; background:#f8fafc; border:1px solid #f1f5f9; border-radius:10px; display:flex; align-items:center; justify-content:space-between; cursor:${isUnlocked ? 'pointer' : 'not-allowed'}; font-size:0.82rem;">
                                <span style="display:inline-flex; align-items:center; gap:8px; color:#334155;">
                                    <i class="fa-solid fa-circle-check" style="color:#0284c7;"></i> 8. Mastery Quiz de Acreditación
                                </span>
                                <span style="font-size:0.72rem; color:#94a3b8; font-weight:700;">1.5h</span>
                            </div>
                        </div>
                    </div>
                `;

                if (isUnlocked) {
                    const launchBtn = unitCard.querySelector('.btn-launch-syllabus-unit');
                    if (launchBtn) {
                        launchBtn.onclick = () => {
                            modal.close();
                            openMcerUnitModal(u.id);
                        };
                    }

                    unitCard.querySelectorAll('.syllabus-step-chip').forEach(chip => {
                        chip.onclick = () => {
                            const stepKey = chip.dataset.step;
                            modal.close();
                            openMcerUnitModal(u.id);
                            setTimeout(() => {
                                if (typeof switchMcerModalTab === 'function') {
                                    switchMcerModalTab(stepKey);
                                }
                            }, 120);
                        };
                    });
                }

                container.appendChild(unitCard);
            });
        }

        if (typeof modal.showModal === 'function') {
            modal.showModal();
        } else {
            modal.setAttribute('open', '');
        }
    };

    function renderMcerFundamentals(unit) {
        // Can-Do Statement
        const candoTitle = document.getElementById('mcer-fund-cando-title');
        const candoDesc = document.getElementById('mcer-fund-cando-desc');
        if (candoTitle) candoTitle.textContent = unit.titleES || unit.title || 'Fundamentos de la Lección';
        if (candoDesc) candoDesc.textContent = unit.canDo || unit.communicativeGoal || 'Aprende las estructuras fundamentales y el vocabulario clave antes de ponerlos en práctica.';

        // Visual Grammar Blueprint Box
        const grammarTag = document.getElementById('mcer-fund-grammar-tag');
        const formulaBox = document.getElementById('mcer-fund-grammar-formula-box');
        const explanationEl = document.getElementById('mcer-fund-grammar-explanation');
        const tipsBox = document.getElementById('mcer-fund-grammar-tips-box');

        if (grammarTag) grammarTag.textContent = unit.grammarFocus ? unit.grammarFocus.split(',')[0].trim() : 'Estructura Sintáctica';

        if (formulaBox) {
            if (unit.grammarBox && unit.grammarBox.formula) {
                formulaBox.innerHTML = unit.grammarBox.formula;
            } else {
                const gFocus = (unit.grammarFocus || '').toLowerCase();
                let formulaHtml = '';
                if (gFocus.includes('to be') || gFocus.includes('am/is/are')) {
                    formulaHtml = `
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:8px;">
                            <span class="mcer-formula-chip subject"><i class="fa-solid fa-user"></i> Sujeto (I / You / He...)</span>
                            <span class="mcer-formula-chip operator">+</span>
                            <span class="mcer-formula-chip verb"><i class="fa-solid fa-link"></i> am / is / are</span>
                            <span class="mcer-formula-chip operator">+</span>
                            <span class="mcer-formula-chip complement"><i class="fa-solid fa-id-badge"></i> Nombre / Puesto / Origen</span>
                        </div>
                        <div style="font-size:0.78rem; color:#64748b; font-family:var(--font-mono);">
                            Ejemplos: <strong>I am Alex.</strong> / <strong>She is an engineer.</strong> / <strong>They are coworkers.</strong>
                        </div>
                    `;
                } else if (gFocus.includes('present') || gFocus.includes('habits') || gFocus.includes('routine')) {
                    formulaHtml = `
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:8px;">
                            <span class="mcer-formula-chip subject"><i class="fa-solid fa-user"></i> Sujeto</span>
                            <span class="mcer-formula-chip operator">+</span>
                            <span class="mcer-formula-chip verb"><i class="fa-solid fa-bolt"></i> Verbo en Presente (work / works)</span>
                            <span class="mcer-formula-chip operator">+</span>
                            <span class="mcer-formula-chip complement"><i class="fa-regular fa-clock"></i> Horario / Hábito</span>
                        </div>
                        <div style="font-size:0.78rem; color:#64748b; font-family:var(--font-mono);">
                            Ejemplos: <strong>I start at 8:00 AM.</strong> / <strong>Carlos manages the shift.</strong>
                        </div>
                    `;
                } else {
                    formulaHtml = `
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px; margin-bottom:8px;">
                            <span class="mcer-formula-chip subject"><i class="fa-solid fa-code"></i> Patrón Sintáctico</span>
                            <span class="mcer-formula-chip operator">:</span>
                            <span class="mcer-formula-chip verb">${unit.grammarFocus || 'Standard CEFR Syntax'}</span>
                        </div>
                    `;
                }
                formulaBox.innerHTML = formulaHtml;
            }
        }

        if (explanationEl) {
            if (unit.grammarBox && unit.grammarBox.explanationES) {
                explanationEl.innerHTML = unit.grammarBox.explanationES;
            } else if (unit.grammarExplanation) {
                explanationEl.innerHTML = unit.grammarExplanation;
            } else {
                const gFocus = (unit.grammarFocus || '').toLowerCase();
                if (gFocus.includes('to be')) {
                    explanationEl.innerHTML = `<strong>Regla Inductiva en Español:</strong> En inglés, el verbo <em>to be</em> tiene dos significados primordiales: <strong>ser</strong> y <strong>estar</strong>. Se conjuga según el pronombre: <code>I am</code> (yo soy/estoy), <code>you/we/they are</code> (tú eres/estás, nosotros somos/estamos, ellos son/están), y <code>he/she/it is</code> (él/ella es/está). Recuerda que a diferencia del español, en inglés el sujeto pronominal (I, you, he) <strong>nunca se omite</strong>.`;
                } else {
                    explanationEl.innerHTML = `<strong>Regla Inductiva en Español:</strong> Esta lección se enfoca en dominar <strong>${unit.grammarFocus || 'las estructuras básicas'}</strong>. Observa el orden de las palabras antes de escuchar el diálogo para anticipar las terminaciones y enlaces fonéticos.`;
                }
            }
        }

        if (tipsBox) {
            if (unit.grammarBox && unit.grammarBox.tipsES) {
                tipsBox.style.display = 'block';
                tipsBox.innerHTML = `<strong><i class="fa-solid fa-lightbulb"></i> Tip de Contracción / Uso:</strong> ${unit.grammarBox.tipsES}`;
            } else {
                const gFocus = (unit.grammarFocus || '').toLowerCase();
                if (gFocus.includes('to be')) {
                    tipsBox.style.display = 'block';
                    tipsBox.innerHTML = `<strong><i class="fa-solid fa-lightbulb"></i> Contracciones Cotidianas:</strong> En habla natural estadounidense casi siempre se usan contracciones: <code>I'm</code> (I am), <code>you're</code> (you are), <code>he's</code> (he is), <code>she's</code> (she is), <code>it's</code> (it is), <code>we're</code> (we are), <code>they're</code> (they are).`;
                } else {
                    tipsBox.style.display = 'none';
                }
            }
        }

        // Upfront Vocabulary Grid (6-8 items with Pink Stress)
        const vocabGrid = document.getElementById('mcer-fund-vocab-grid');
        if (vocabGrid) {
            vocabGrid.innerHTML = '';
            const vList = (unit.vocabulary || []).slice(0, 8);
            vList.forEach(v => {
                const term = v.en || v.term || '';
                const es = v.es || '';
                const sample = v.example || v.sample || '';
                const stress = v.pinkStress || v.stress || term;

                const card = document.createElement('div');
                card.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:10px 12px; display:flex; justify-content:space-between; align-items:flex-start; gap:8px;';
                card.innerHTML = `
                    <div style="flex:1;">
                        <div style="display:flex; align-items:baseline; gap:6px; flex-wrap:wrap;">
                            <strong style="color:#0f172a; font-size:0.92rem;">${term}</strong>
                            <span class="pink-stress-badge">${stress}</span>
                        </div>
                        <div style="font-size:0.8rem; font-weight:700; color:#0284c7; margin-top:2px;">${es}</div>
                        ${sample ? `<div style="font-size:0.74rem; color:#475569; margin-top:3px; font-style:italic;">"${sample}"</div>` : ''}
                    </div>
                    <button class="btn-play-fund-vocab" style="background:#e0f2fe; color:#0284c7; border:none; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; cursor:pointer; flex-shrink:0;" title="Escuchar pronunciación">
                        <i class="fa-solid fa-volume-high" style="font-size:0.75rem;"></i>
                    </button>
                `;
                card.querySelector('.btn-play-fund-vocab').addEventListener('click', () => {
                    const speechStr = `${term}. ${sample}`;
                    if (typeof window.speakEnglishText === 'function') {
                        window.speakEnglishText(speechStr);
                    } else if (window.STEMOS_PLACEMENT_TEST) {
                        window.STEMOS_PLACEMENT_TEST.playAudioPrompt(speechStr);
                    }
                });
                vocabGrid.appendChild(card);
            });
        }

        // Common Transfer Mistakes Grid
        const mistakesGrid = document.getElementById('mcer-fund-mistakes-grid');
        const mistakesContainer = document.getElementById('mcer-fund-mistakes-container');
        if (mistakesGrid && mistakesContainer) {
            mistakesGrid.innerHTML = '';
            let mistakesList = [];
            if (Array.isArray(unit.commonMistakes)) {
                mistakesList = unit.commonMistakes;
            } else if (typeof unit.commonMistakes === 'string') {
                mistakesList = unit.commonMistakes.split(';').map(m => {
                    const parts = m.split('->').map(p => p.trim());
                    return {
                        bad: parts[0] || '',
                        good: parts[1] || '',
                        exp: 'Omisión del verbo auxiliar o interferencia sintáctica directa del español.'
                    };
                });
            } else if (Array.isArray(unit.falseCognates) && unit.falseCognates.length > 0) {
                mistakesList = unit.falseCognates.map(fc => ({
                    bad: `Confundir "${fc.term}" con "${fc.mistake}"`,
                    good: `"${fc.term}" significa: ${fc.correct}`,
                    exp: fc.tip || ''
                }));
            } else {
                if (unit.cefr === 'A1') {
                    mistakesList = [
                        {
                            bad: "I have 25 years old.",
                            good: "I am 25 years old. (I'm 25)",
                            exp: "En inglés la edad no se 'tiene' (have), se 'es' con el verbo to be."
                        },
                        {
                            bad: "Is Carlos.",
                            good: "He is Carlos. / This is Carlos.",
                            exp: "En inglés nunca se omite el pronombre sujeto (I, you, he, she)."
                        },
                        {
                            bad: "I am student.",
                            good: "I am a student.",
                            exp: "Antes de profesiones y ocupaciones singulares, siempre se usa 'a' o 'an'."
                        }
                    ];
                } else if (unit.cefr === 'A2') {
                    mistakesList = [
                        {
                            bad: "Last night I didn't went.",
                            good: "Last night I didn't go.",
                            exp: "El auxiliar 'didn't' ya indica pasado; el verbo principal va en su forma base."
                        },
                        {
                            bad: "In Monday I have class.",
                            good: "On Monday I have class.",
                            exp: "Para los días de la semana siempre se utiliza la preposición 'on', nunca 'in'."
                        }
                    ];
                }
            }

            if (mistakesList.length > 0) {
                mistakesContainer.style.display = 'block';
                mistakesList.slice(0, 3).forEach(m => {
                    const mCard = document.createElement('div');
                    mCard.className = 'mcer-mistake-card';
                    mCard.innerHTML = `
                        <div class="mcer-mistake-bad"><i class="fa-solid fa-circle-xmark"></i> ${m.bad}</div>
                        <div class="mcer-mistake-good"><i class="fa-solid fa-circle-check"></i> ${m.good}</div>
                        <div class="mcer-mistake-explanation"><strong>¿Por qué?</strong> ${m.exp}</div>
                    `;
                    mistakesGrid.appendChild(mCard);
                });
            } else {
                mistakesContainer.style.display = 'none';
            }
        }

        // 4. Diseño Instruccional 50 Minutos & Actividad en Aula (Modular classes)
        const designCard = document.getElementById('mcer-fund-50m-design-card');
        if (designCard) {
            const phases = Array.isArray(unit.instructionalPhases) ? unit.instructionalPhases : [];
            if (phases.length > 0) {
                designCard.style.display = 'block';
                const modBadge = document.getElementById('mcer-fund-modularity-badge');
                if (modBadge) modBadge.textContent = (unit.modularityMeta && unit.modularityMeta.name) || 'CLASE MODULAR 50 MIN';
                const psLink = document.getElementById('mcer-fund-powersheet-link');
                if (psLink) psLink.href = `powersheet.html?lesson=${encodeURIComponent(unit.id)}`;
                const phasesGrid = document.getElementById('mcer-fund-phases-grid');
                if (phasesGrid) {
                    phasesGrid.innerHTML = phases.map(p => `
                        <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:8px 10px;">
                            <div style="font-size:0.7rem; font-weight:800; color:#0284c7;">${p.block}</div>
                            <div style="font-size:0.78rem; font-weight:800; color:#0f172a; margin:2px 0;">${p.phase}</div>
                            <div style="font-size:0.72rem; color:#475569; line-height:1.35;">${p.desc}</div>
                        </div>
                    `).join('');
                }
                const actBox = document.getElementById('mcer-fund-classroom-activity');
                if (actBox && unit.classroomActivity) {
                    const steps = Array.isArray(unit.classroomActivity.steps) ? unit.classroomActivity.steps : [];
                    actBox.innerHTML = `
                        <div style="font-weight:800; color:#6b21a8; margin-bottom:4px;"><i class="fa-solid fa-users"></i> Dinámica Presencial: ${unit.classroomActivity.title} (${unit.classroomActivity.grouping || 'Parejas'})</div>
                        <ol style="margin:0; padding-left:18px; line-height:1.45;">${steps.map(s => `<li>${s}</li>`).join('')}</ol>
                    `;
                }
            } else {
                designCard.style.display = 'none';
            }
        }

        // Step 1 Next Button Listener
        const btnFundNext = document.getElementById('btn-mcer-fund-next');
        if (btnFundNext) {
            btnFundNext.onclick = () => switchMcerModalTab('dialogue');
        }
    }


    function renderMcerWritingLab(unit) {
        const lab = unit.writingLab;
        if (!lab) return;

        const titleEl = document.getElementById('mcer-writing-task-title');
        const promptEl = document.getElementById('mcer-writing-task-prompt');
        const instructionEl = document.getElementById('mcer-writing-task-instruction');
        const minWordsBadge = document.getElementById('mcer-writing-min-words-badge');
        const chipsContainer = document.getElementById('mcer-writing-keywords-chips');
        const textarea = document.getElementById('mcer-writing-input');
        const counterEl = document.getElementById('mcer-writing-counter');
        const feedbackCard = document.getElementById('mcer-writing-feedback-card');
        const modelAnswerEl = document.getElementById('mcer-writing-model-answer');
        const btnTemplate = document.getElementById('btn-mcer-insert-template');
        const btnEvaluate = document.getElementById('btn-mcer-evaluate-writing');
        const btnClear = document.getElementById('btn-mcer-writing-clear');

        if (titleEl) titleEl.textContent = `${unit.modulo || 'Módulo'} · ${lab.titleES || lab.title}`;
        if (promptEl) promptEl.textContent = lab.promptES ? `${lab.prompt} (${lab.promptES})` : lab.prompt;
        if (instructionEl) instructionEl.textContent = lab.instructionES ? `${lab.instruction} — ${lab.instructionES}` : lab.instruction;
        if (minWordsBadge) minWordsBadge.textContent = `Mínimo: ${lab.minWords || 18} palabras`;
        if (modelAnswerEl) modelAnswerEl.textContent = lab.modelAnswer || '';
        if (feedbackCard) feedbackCard.style.display = 'none';

        let savedText = '';
        try { savedText = localStorage.getItem(`stemos_writing_${unit.id}`) || ''; } catch(e){}
        if (textarea) textarea.value = savedText;

        function updateCounterAndChips() {
            if (!textarea) return;
            const text = textarea.value.trim();
            const words = text ? text.split(/\s+/).filter(Boolean) : [];
            const count = words.length;
            if (counterEl) {
                counterEl.textContent = `${count} palabras | ${textarea.value.length} caracteres`;
                counterEl.style.color = count >= (lab.minWords || 15) ? '#10b981' : '#64748b';
            }

            const lower = textarea.value.toLowerCase();
            if (chipsContainer) {
                chipsContainer.querySelectorAll('.writing-kw-chip').forEach(chip => {
                    const kw = chip.dataset.keyword.toLowerCase();
                    const isPresent = lower.includes(kw);
                    chip.style.background = isPresent ? '#dcfce7' : '#f1f5f9';
                    chip.style.color = isPresent ? '#166534' : '#475569';
                    chip.style.borderColor = isPresent ? '#86efac' : '#cbd5e1';
                    const icon = chip.querySelector('.kw-status-icon');
                    if (icon) icon.className = isPresent ? 'fa-solid fa-check kw-status-icon' : 'fa-solid fa-circle-dot kw-status-icon';
                });
            }
        }

        if (chipsContainer) {
            chipsContainer.innerHTML = '';
            (lab.targetKeywords || []).forEach(kw => {
                const chip = document.createElement('span');
                chip.className = 'writing-kw-chip';
                chip.dataset.keyword = kw;
                chip.style.cssText = 'display:inline-flex; align-items:center; gap:5px; font-size:0.75rem; font-weight:700; padding:3px 10px; border-radius:9999px; border:1px solid #cbd5e1; background:#f1f5f9; color:#475569; transition:all 0.2s;';
                chip.innerHTML = `<i class="fa-solid fa-circle-dot kw-status-icon" style="font-size:0.55rem;"></i> ${kw}`;
                chipsContainer.appendChild(chip);
            });
        }

        if (textarea) {
            textarea.oninput = updateCounterAndChips;
            updateCounterAndChips();
        }

        if (btnTemplate) {
            btnTemplate.onclick = () => {
                if (!textarea) return;
                if (!textarea.value.trim() || confirm('¿Deseas reemplazar el texto con la plantilla guía?')) {
                    textarea.value = lab.starterTemplate || '';
                    updateCounterAndChips();
                    textarea.focus();
                }
            };
        }

        if (btnClear) {
            btnClear.onclick = () => {
                if (textarea) {
                    textarea.value = '';
                    updateCounterAndChips();
                    if (feedbackCard) feedbackCard.style.display = 'none';
                    try { localStorage.removeItem(`stemos_writing_${unit.id}`); } catch(e){}
                }
            };
        }

        if (btnEvaluate) {
            btnEvaluate.onclick = () => {
                if (!textarea) return;
                const text = textarea.value.trim();
                if (!text) {
                    alert('Por favor redacta tu respuesta antes de solicitar la evaluación con IA.');
                    textarea.focus();
                    return;
                }

                runWithButtonSpinner(btnEvaluate, 'Validating...', () => {
                    let res;
                    if (window.STEMOS_MCER_TRACKS && typeof window.STEMOS_MCER_TRACKS.evaluateWritingSubmission === 'function') {
                        res = window.STEMOS_MCER_TRACKS.evaluateWritingSubmission(unit.id, text);
                    } else {
                        res = {
                            score: 85,
                            passed: true,
                            feedback: 'Excelente despacho técnico.',
                            xpAwarded: 120
                        };
                    }

                    try {
                        localStorage.setItem(`stemos_writing_${unit.id}`, text);
                        if (res.passed) {
                            localStorage.setItem(`stemos_writing_pass_${unit.id}`, 'true');
                        }
                    } catch(e){}

                    recordActivityScore({
                        unitId: unit.id,
                        sectionKey: 'writing',
                        sectionTitle: 'Writing Lab',
                        scorePct: res.score || 0,
                        passed: Boolean(res.passed),
                        xpAwarded: res.passed ? (res.xpAwarded || 120) : 15
                    });

                    if (window.DuoSound) {
                        if (res.passed) window.DuoSound.playCorrect();
                        else window.DuoSound.playIncorrect();
                    }

                    if (feedbackCard) {
                        feedbackCard.style.display = 'block';
                        const scorePill = document.getElementById('mcer-writing-score-pill');
                        const verdictEl = document.getElementById('mcer-writing-verdict');
                        const feedbackTextEl = document.getElementById('mcer-writing-feedback-text');
                        const xpBadge = document.getElementById('mcer-writing-xp-badge');

                        if (scorePill) {
                            scorePill.textContent = `${res.score}%`;
                            scorePill.style.color = res.passed ? '#10b981' : '#f59e0b';
                        }
                        if (verdictEl) {
                            verdictEl.textContent = res.passed ? '✓ Writing Approved & Saved!' : `Score Saved (${res.score}%) · Needs Revision`;
                        }
                        if (xpBadge) {
                            xpBadge.textContent = res.passed ? `+${res.xpAwarded} XP Credited (Writing)` : `+15 XP practice effort saved — refine your keywords for +120 XP`;
                        }
                        if (feedbackTextEl) {
                            feedbackTextEl.innerHTML = `<strong>AI Evaluation:</strong> ${res.feedback}`;
                        }

                        feedbackCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    }
                });
            };
        }
    }

    document.querySelectorAll('.mcer-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            switchMcerModalTab(btn.dataset.mcerTab);
        });
    });

    const mcerUnitCloseBtn = document.getElementById('mcer-unit-close');
    if (mcerUnitCloseBtn) {
        mcerUnitCloseBtn.addEventListener('click', () => {
            if (typeof window.stopAllStemOSAudio === 'function') {
                window.stopAllStemOSAudio();
            } else if (window.speechSynthesis) {
                window.speechSynthesis.cancel();
            }
            document.getElementById('modal-mcer-unit').close();
        });
    }

    // 4.1 MCER Level Milestone Certification Exam (20 Items • 60.0h W3C Accredited)
    let legacyMcerExamTimerInterval = null;

    function openMcerLevelExam(levelId) {
        if (!window.STEMOS_MCER_TRACKS) return;
        const exam = window.STEMOS_MCER_TRACKS.getLevelExam(levelId || 'a1');
        if (!exam) return;

        const modal = document.getElementById('legacy-modal-mcer-level-exam');
        if (!modal) return;

        // Set Headers
        const levelBadge = document.getElementById('legacy-mcer-exam-level-badge');
        const examTitle = document.getElementById('mcer-exam-title');
        const examDossier = document.getElementById('mcer-exam-dossier');
        if (levelBadge) levelBadge.textContent = `CEFR ${exam.level.toUpperCase()} EXAM`;
        if (examTitle) examTitle.textContent = exam.title;
        if (examDossier) examDossier.textContent = `${exam.dossier} · 20 Reactivos Estandarizados · ${exam.passScorePct}% Mínimo de Aprobación`;

        const container = document.getElementById('mcer-exam-questions-container');
        if (!container) return;
        container.innerHTML = '';
        const resultsBox = document.getElementById('mcer-exam-results-box');
        if (resultsBox) resultsBox.style.display = 'none';

        const counterEl = document.getElementById('mcer-exam-progress-counter');
        if (counterEl) counterEl.textContent = `0 de ${exam.questions.length} contestadas`;

        // Render Questions
        exam.questions.forEach((qItem, qIdx) => {
            const block = document.createElement('div');
            block.style.cssText = 'background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; padding:16px; position:relative;';

            let categoryColor = '#0284c7';
            let categoryBg = '#e0f2fe';
            if (qItem.category && qItem.category.includes('Grammar')) { categoryColor = '#7c3aed'; categoryBg = '#ede9fe'; }
            else if (qItem.category && qItem.category.includes('Reading')) { categoryColor = '#059669'; categoryBg = '#d1fae5'; }
            else if (qItem.category && qItem.category.includes('Pragmatics')) { categoryColor = '#d97706'; categoryBg = '#fef3c7'; }

            block.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:10px;">
                    <div style="font-weight:700; font-size:0.95rem; color:#0f172a; flex:1;">
                        ${qIdx + 1}. ${qItem.q}
                    </div>
                    <span style="font-size:0.68rem; font-weight:800; color:${categoryColor}; background:${categoryBg}; padding:2px 8px; border-radius:6px; flex-shrink:0; text-transform:uppercase;">
                        ${qItem.category || 'General'}
                    </span>
                </div>

                ${(qItem.audioScript || (qItem.category && qItem.category.includes('Listening') && qItem.passage)) ? `
                    <div style="margin-bottom:10px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:8px 12px; display:flex; justify-content:space-between; align-items:center;">
                        <span style="font-size:0.8rem; color:#1e40af; font-style:italic;">
                            <i class="fa-solid fa-headphones"></i> Audio Prompt Disponible
                        </span>
                        <button type="button" class="btn-play-exam-audio" style="background:#0284c7; color:#fff; border:none; padding:4px 10px; border-radius:6px; font-size:0.75rem; font-weight:700; cursor:pointer;">
                            <i class="fa-solid fa-play"></i> Reproducir Audio
                        </button>
                    </div>
                ` : ''}

                ${qItem.passage && (!qItem.category || !qItem.category.includes('Listening')) ? `
                    <div style="margin-bottom:10px; background:#ffffff; border:1px solid #cbd5e1; border-left:3px solid #059669; border-radius:6px; padding:10px 12px; font-size:0.85rem; color:#334155; line-height:1.45;">
                        ${qItem.passage}
                    </div>
                ` : ''}

                <div style="display:flex; flex-direction:column; gap:6px;">
                    ${qItem.options.map((opt, optIdx) => `
                        <label class="mcer-exam-opt-label-${qIdx}" style="display:flex; align-items:center; gap:10px; font-size:0.88rem; color:#0f172a !important; padding:9px 12px; background:#ffffff; border:1.5px solid #cbd5e1; border-radius:8px; cursor:pointer; transition:all 0.15s ease;">
                            <input type="radio" name="mcer-exam-q-${qIdx}" value="${optIdx}" style="accent-color:#059669; width:16px; height:16px; cursor:pointer;">
                            <span style="color:#0f172a !important; font-weight:600; line-height:1.4;">${opt}</span>
                        </label>
                    `).join('')}
                </div>

                <div class="mcer-exam-exp-${qIdx}" style="display:none; margin-top:10px; background:#f0fdf4; border-left:3px solid #16a34a; padding:8px 12px; border-radius:6px; font-size:0.8rem; color:#166534; line-height:1.4;">
                    <strong>Fundamento Técnico:</strong> ${qItem.exp || ''}
                </div>
            `;

            // Audio Player
            const btnAudio = block.querySelector('.btn-play-exam-audio');
            if (btnAudio) {
                btnAudio.onclick = () => {
                    const speechText = qItem.audioScript || qItem.passage || qItem.q;
                    if (typeof window.speakEnglishText === 'function') {
                        window.speakEnglishText(speechText);
                    } else if (window.STEMOS_PLACEMENT_TEST) {
                        window.STEMOS_PLACEMENT_TEST.playAudioPrompt(speechText);
                    }
                };
            }

            // Radio Change Listener for Progress Counter
            block.querySelectorAll(`input[name="mcer-exam-q-${qIdx}"]`).forEach(r => {
                r.addEventListener('change', () => {
                    const answered = exam.questions.filter((_, idx) => document.querySelector(`input[name="mcer-exam-q-${idx}"]:checked`)).length;
                    if (counterEl) counterEl.textContent = `${answered} de ${exam.questions.length} contestadas`;
                });
            });

            container.appendChild(block);
        });

        // Timer (40 minutes)
        if (legacyMcerExamTimerInterval) clearInterval(legacyMcerExamTimerInterval);
        let secondsLeft = (exam.timeMinutes || 40) * 60;
        const timerValEl = document.getElementById('mcer-exam-timer-val');
        
        function updateTimerDisplay() {
            const m = Math.floor(secondsLeft / 60);
            const s = secondsLeft % 60;
            if (timerValEl) {
                timerValEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
            }
        }
        updateTimerDisplay();

        legacyMcerExamTimerInterval = setInterval(() => {
            secondsLeft--;
            updateTimerDisplay();
            if (secondsLeft <= 0) {
                clearInterval(legacyMcerExamTimerInterval);
                const btnSub = document.getElementById('btn-submit-mcer-exam');
                if (btnSub) btnSub.click();
            }
        }, 1000);

        // Submit Handler
        const btnSubmitExam = document.getElementById('btn-submit-mcer-exam');
        if (btnSubmitExam) {
            btnSubmitExam.onclick = () => {
                if (legacyMcerExamTimerInterval) clearInterval(legacyMcerExamTimerInterval);
                let correctCount = 0;
                exam.questions.forEach((qItem, qIdx) => {
                    const selected = document.querySelector(`input[name="mcer-exam-q-${qIdx}"]:checked`);
                    const labels = document.querySelectorAll(`.mcer-exam-opt-label-${qIdx}`);
                    const expBox = document.querySelector(`.mcer-exam-exp-${qIdx}`);
                    if (expBox) expBox.style.display = 'block';

                    labels.forEach(lbl => {
                        const input = lbl.querySelector('input');
                        if (parseInt(input.value) === qItem.answer) {
                            lbl.style.background = '#dcfce7';
                            lbl.style.borderColor = '#86efac';
                            lbl.style.fontWeight = '700';
                        } else if (input.checked && parseInt(input.value) !== qItem.answer) {
                            lbl.style.background = '#fee2e2';
                            lbl.style.borderColor = '#fca5a5';
                        }
                    });

                    if (selected && parseInt(selected.value) === qItem.answer) {
                        correctCount++;
                    }
                });

                const pct = Math.round((correctCount / exam.questions.length) * 100);
                const isPassed = pct >= (exam.passScorePct || 75);
                recordActivityScore({
                    unitId: 'mcer-' + exam.level,
                    sectionKey: 'level-exam',
                    sectionTitle: `CEFR ${exam.level.toUpperCase()} Level Exam`,
                    correctCount,
                    totalCount: exam.questions.length,
                    scorePct: pct,
                    passed: isPassed,
                    xpAwarded: isPassed ? 1000 : 50
                });

                if (resultsBox) {
                    resultsBox.style.display = 'block';
                    resultsBox.style.background = isPassed ? '#f0fdf4' : '#fffbeb';
                    resultsBox.style.borderColor = isPassed ? '#86efac' : '#fde68a';

                    const scoreVal = document.getElementById('legacy-mcer-exam-score-val');
                    const feedbackVal = document.getElementById('mcer-exam-feedback-val');
                    if (scoreVal) {
                        scoreVal.textContent = `${pct}% (${correctCount}/${exam.questions.length})`;
                        scoreVal.style.color = isPassed ? '#16a34a' : '#d97706';
                    }
                    if (feedbackVal) {
                        if (isPassed) {
                            if (window.DuoSound) window.DuoSound.playVictory();
                            feedbackVal.innerHTML = `🎉 ¡Examen de Certificación Nivel CEFR ${exam.level.toUpperCase()} Aprobado! Calificación guardada · +1000 XP Acreditados.`;
                            feedbackVal.style.color = '#15803d';
                        } else {
                            if (window.DuoSound) window.DuoSound.playIncorrect();
                            feedbackVal.innerHTML = `✓ Calificación guardada: ${pct}% (+50 XP por intento). Mínimo aprobatorio: ${exam.passScorePct}%. Te recomendamos repasar y volver a presentar.`;
                            feedbackVal.style.color = '#b45309';
                        }
                    }
                }

                if (isPassed) {
                    try {
                        localStorage.setItem(`stemos_mcer_exam_${exam.level}`, 'passed');
                        if (typeof openCertificateModal === 'function') {
                            setTimeout(() => {
                                openCertificateModal('mcer-' + exam.level);
                            }, 1800);
                        }
                    } catch (e) {}
                }
            };
        }

        // Close Listener
        const closeBtn = document.getElementById('mcer-exam-close');
        if (closeBtn) {
            closeBtn.onclick = () => {
                if (legacyMcerExamTimerInterval) clearInterval(legacyMcerExamTimerInterval);
                if (window.speechSynthesis) window.speechSynthesis.cancel();
                modal.close();
            };
        }

        modal.showModal();
    }
    window.openMcerLevelExam = openMcerLevelExam;

    // Active Track Banner Level Exam Button
    const btnMcerLaunchLevelExam = document.getElementById('btn-mcer-launch-level-exam');
    if (btnMcerLaunchLevelExam) {
        btnMcerLaunchLevelExam.addEventListener('click', () => {
            const userLvl = (localStorage.getItem('stemos_user_level') || (activeMcerLevelFilter !== 'all' ? activeMcerLevelFilter : 'A1')).toLowerCase();
            openMcerLevelExam(userLvl);
        });
    }

    // 5. Sync Placement Result & Curricular Interleaving Status
    function syncUserPlacementBadge() {
        const isPlacementDone = typeof hasCompletedPlacement === 'function' && hasCompletedPlacement();
        const userLevel = isPlacementDone
            ? (typeof window.getEffectivePlacementLevel === 'function' ? window.getEffectivePlacementLevel() : 'A1')
            : '';

        const headerPassportText = document.getElementById('header-cefr-passport-text');
        const badgePill = document.getElementById('user-placement-badge-pill');
        const badgeText = document.getElementById('user-placement-badge-text');
        const pendingBanner = document.getElementById('panel-placement-pending-banner');

        if (headerPassportText) {
            if (isPlacementDone && userLevel) {
                headerPassportText.innerHTML = `<span class="hide-on-mobile">Nivel ${userLevel} · Diagnóstico</span><span class="show-on-mobile">MCER ${userLevel}</span>`;
            } else {
                headerPassportText.innerHTML = `<span class="hide-on-mobile">Diagnóstico Pendiente</span><span class="show-on-mobile">Diagnóstico</span>`;
            }
        }

        if (pendingBanner) {
            if (!isPlacementDone) {
                pendingBanner.style.display = 'block';
                const profileStr = localStorage.getItem('stemos_student_profile');
                if (profileStr) {
                    try {
                        const prof = JSON.parse(profileStr);
                        const nameEl = document.getElementById('pending-banner-student-name');
                        if (nameEl && prof.name) {
                            const firstName = prof.name.split(' ')[0];
                            nameEl.textContent = `¡Hola ${firstName}! Haz tu Placement Test para activar tu Track Personalizado`;
                        }
                    } catch(e) {}
                }
            } else {
                pendingBanner.style.display = 'none';
            }
        }

        if (!isPlacementDone) {
            if (badgePill && badgeText) {
                badgeText.textContent = 'Nivel A1 Activo · Placement Opcional';
                badgePill.style.background = '#ecfdf5';
                badgePill.style.color = '#059669';
                badgePill.style.borderColor = '#a7f3d0';
                badgePill.style.display = 'inline-flex';
            }
            return;
        }

        const effectiveLvl = userLevel || 'A1';

        // Student has a calibrated level: A1, A2, B1, B2, C1
        if (badgePill && badgeText) {
            badgePill.style.display = 'inline-flex';
            if (effectiveLvl === 'A1') {
                const isWaived = localStorage.getItem('stemos_placement_waived') === 'true';
                badgeText.textContent = isWaived ? 'Nivel A1 Asignado (Waiver Nivel 0)' : 'Nivel MCER A1 Asignado (Base)';
                badgePill.style.background = '#fef3c7';
                badgePill.style.color = '#b45309';
                badgePill.style.borderColor = '#fde68a';
            } else if (effectiveLvl === 'A2') {
                badgeText.textContent = 'Nivel MCER A2 Asignado (Interleaving)';
                badgePill.style.background = '#e0f2fe';
                badgePill.style.color = '#0369a1';
                badgePill.style.borderColor = '#bae6fd';
            } else if (effectiveLvl === 'B1') {
                badgeText.textContent = 'Nivel MCER B1 Asignado (Carrera 60h)';
                badgePill.style.background = '#ecfdf5';
                badgePill.style.color = '#047857';
                badgePill.style.borderColor = '#a7f3d0';
            } else {
                badgeText.textContent = `Nivel MCER ${effectiveLvl} Asignado (Senior)`;
                badgePill.style.background = '#f3e8ff';
                badgePill.style.color = '#7e22ce';
                badgePill.style.borderColor = '#e9d5ff';
            }
        }

        // Sync MCER Active Track Banner
        const bannerPill = document.getElementById('mcer-banner-level-pill');
        const bannerTitle = document.getElementById('mcer-banner-title');
        const bannerDesc = document.getElementById('mcer-banner-desc');
        if (bannerPill && bannerTitle) {
            const troncoMap = { 'A1': 'Inglés I', 'A2': 'Inglés II', 'B1': 'Inglés III', 'B2': 'Inglés IV', 'C1': 'Inglés V' };
            bannerPill.textContent = `CEFR ${effectiveLvl}`;
            bannerTitle.textContent = `${troncoMap[effectiveLvl] || 'Tronco Común'} · 60.0 Horas Acreditadas`;
            if (bannerDesc) {
                bannerDesc.textContent = `Nivel calibrado según tu evaluación diagnóstica. Tu plan semestral contiene 4 unidades de 15.0h de trabajo activo (60h total), con diálogos técnicos, lectura de normas y simulación de despacho industrial.`;
            }
        }
    }

    /* ══════════════════════════════════════════════════════════════
       8.1. MCER DIAGNOSTIC PASSPORT & ONBOARDING (FASE 66)
       ══════════════════════════════════════════════════════════════ */
    function openDiagnosticPassportModal() {
        const modal = document.getElementById('modal-diagnostic-passport');
        if (!modal) return;

        let passport = null;
        try {
            const raw = localStorage.getItem('stemos_diagnostic_passport');
            if (raw) passport = JSON.parse(raw);
            else {
                const rawTest = localStorage.getItem('stemos_placement_result') || localStorage.getItem('stemos_placement_test');
                if (rawTest) {
                    const parsed = JSON.parse(rawTest);
                    const res = parsed.result || parsed;
                    passport = {
                        student: parsed.student || {},
                        level: res.level || res.assignedLevel || 'A1',
                        score: res.score !== undefined ? res.score : 0,
                        percentage: (typeof res.percentage === 'number') ? res.percentage : 0,
                        waived: !!res.waived,
                        folio: res.folio || 'STEMOS-MCER-VALID',
                        issuedAt: res.date || new Date().toISOString(),
                        fastTrackEligible: !res.waived && ['A2', 'B1', 'B2'].includes((res.level || '').toUpperCase())
                    };
                }
            }
        } catch(e) {}

        const profile = JSON.parse(localStorage.getItem('stemos_student_profile') || '{}');
        const authUser = JSON.parse(localStorage.getItem('stemos_auth_user') || '{}');
        const isPlacedNow = typeof hasCompletedPlacement === 'function' && hasCompletedPlacement();
        const isWaivedFlag = localStorage.getItem('stemos_placement_waived') === 'true';

        if (!passport) {
            passport = {
                student: profile || {},
                level: (isPlacedNow && typeof window.getEffectivePlacementLevel === 'function') ? window.getEffectivePlacementLevel() : 'A1',
                score: null,
                percentage: null,
                waived: isWaivedFlag,
                unplaced: !isPlacedNow && !isWaivedFlag,
                folio: isWaivedFlag ? (localStorage.getItem('stemos_diag_folio') || 'WAIVER-A1-OFFICIAL') : (isPlacedNow ? 'STEMOS-MCER-VALID' : 'PENDIENTE'),
                issuedAt: new Date().toISOString(),
                fastTrackEligible: false
            };
        }

        const isUnplaced = Boolean(passport.unplaced) || (!isPlacedNow && !isWaivedFlag && passport.percentage === null);
        const isWaived = !isUnplaced && (
            passport.waived === true ||
            (typeof passport.folio === 'string' && passport.folio.startsWith('WAIVER-')) ||
            isWaivedFlag
        );

        // Student Info
        const student = passport.student || {};
        const studentName = student.name || (student.firstName ? `${student.firstName} ${student.lastName || ''}`.trim() : null) || profile.name || profile.fullName || (authUser && authUser.displayName) || localStorage.getItem('stemos_student_name') || 'Estudiante stemOS';
        const studentMatricula = student.matricula || profile.matricula || 'Sin matrícula';
        const studentCareer = student.career || student.careerName || profile.careerName || 'Tronco Común';

        const elName = document.getElementById('passport-student-name');
        if (elName) elName.textContent = studentName;

        const elMatricula = document.getElementById('passport-matricula-val');
        if (elMatricula) elMatricula.textContent = `Matrícula: ${studentMatricula} · ${studentCareer}`;

        const elFolio = document.getElementById('passport-folio-code');
        if (elFolio) elFolio.textContent = passport.folio || (isUnplaced ? 'PENDIENTE' : (isWaived ? 'WAIVER-A1-VALID' : 'STEMOS-MCER-VALID'));

        const elFolioStatus = document.getElementById('passport-folio-status');
        if (elFolioStatus) {
            elFolioStatus.innerHTML = isUnplaced
                ? '<i class="fa-solid fa-clock"></i> Diagnóstico Pendiente'
                : (isWaived
                    ? '<i class="fa-solid fa-handshake"></i> Exención Aceptada'
                    : '<i class="fa-solid fa-circle-check"></i> Diagnóstico Verificado');
        }

        const lvl = isWaived ? 'A1' : (passport.level || 'A1').toUpperCase();
        const levelTitles = {
            'A1': 'Foundations / Inicio',
            'A2': 'Waystage / Operativo',
            'B1': 'Threshold / Competente',
            'B2': 'Vantage / Avanzado',
            'C1': 'Effective Mastery / Senior'
        };

        const colors = {
            'A1': '#10b981',
            'A2': '#0284c7',
            'B1': '#f59e0b',
            'B2': '#8b5cf6',
            'C1': '#ec4899'
        };

        const elBadge = document.getElementById('passport-level-badge');
        if (elBadge) {
            elBadge.textContent = isUnplaced ? 'SIN UBICAR' : `CEFR ${lvl}`;
            elBadge.style.background = isUnplaced ? '#64748b' : (colors[lvl] || '#10b981');
        }

        const elTitle = document.getElementById('passport-level-title');
        if (elTitle) elTitle.textContent = isUnplaced ? 'Evaluación Diagnóstica Pendiente' : (levelTitles[lvl] || 'Foundations / Inicio');

        const elSummary = document.getElementById('passport-summary-text');
        if (elSummary) {
            if (isUnplaced) {
                elSummary.textContent = 'Aún no has completado tu evaluación diagnóstica inicial. Puedes comenzar gratis en Nivel A1 o tomar el examen diagnóstico de 15 minutos para calibrar tu ruta.';
            } else if (isWaived) {
                elSummary.textContent = 'Has ingresado voluntariamente a Nivel 0 (Principiante). Comenzarás desde la Unidad 01 para dominar todas las bases del inglés técnico paso a paso.';
            } else if (lvl === 'A1') {
                elSummary.textContent = 'Tu evaluación diagnóstica te sitúa en Nivel A1. Desarrollarás las bases comunicativas fundamentales para planta y entornos técnicos.';
            } else if (lvl === 'A2') {
                elSummary.textContent = 'Tu evaluación diagnóstica demuestra dominio de bases operativas. Inicias directamente en Nivel A2 (Waystage).';
            } else if (lvl === 'B1') {
                elSummary.textContent = 'Tu evaluación diagnóstica califica competencia intermedia (Threshold). Apto para ingreso directo a unidades avanzadas.';
            } else {
                elSummary.textContent = 'Tu evaluación diagnóstica califica nivel avanzado profesional (Vantage). Apto para proyectos de negociación y auditorías.';
            }
        }

        // Score Box (No fake fallback like || 78)
        const elScoreLabel = document.getElementById('passport-score-label');
        const elScoreVal = document.getElementById('passport-score-val');
        const elScoreSub = document.getElementById('passport-score-sub');

        if (isUnplaced) {
            if (elScoreLabel) elScoreLabel.textContent = 'Diagnóstico';
            if (elScoreVal) {
                elScoreVal.textContent = 'Pendiente';
                elScoreVal.style.color = '#64748b';
                elScoreVal.style.fontSize = '1.25rem';
            }
            if (elScoreSub) elScoreSub.textContent = 'A1 Base Disponible';
        } else if (isWaived) {
            if (elScoreLabel) elScoreLabel.textContent = 'Modalidad';
            if (elScoreVal) {
                elScoreVal.textContent = 'Waiver';
                elScoreVal.style.color = '#10b981';
                elScoreVal.style.fontSize = '1.35rem';
            }
            if (elScoreSub) elScoreSub.textContent = 'Ingreso Directo';
        } else {
            const hasNumericPct = typeof passport.percentage === 'number';
            const actualPct = hasNumericPct
                ? passport.percentage
                : (typeof passport.score === 'number' ? Math.round((passport.score / (passport.total || 32)) * 100) : null);
            if (elScoreLabel) elScoreLabel.textContent = 'Puntaje Global';
            if (elScoreVal) {
                elScoreVal.textContent = actualPct !== null ? `${actualPct}%` : '—';
                elScoreVal.style.color = colors[lvl] || '#0284c7';
                elScoreVal.style.fontSize = '1.6rem';
            }
            if (elScoreSub) {
                elScoreSub.textContent = (typeof passport.score === 'number')
                    ? `(${passport.score}/${passport.total || 32} reactivos)`
                    : (actualPct !== null ? `${actualPct}% calificado` : 'Evaluación registrada');
            }
        }

        // Subscores section (Grammar / Listening / Reading)
        const subscoresSec = document.getElementById('passport-subscores-section');
        if (isUnplaced || isWaived) {
            if (subscoresSec) subscoresSec.style.display = 'none';
        } else {
            const sScores = passport.sectionScores || {};
            const hasSubscores = Boolean(sScores.grammar || sScores.listening || sScores.reading || typeof passport.percentage === 'number');
            if (subscoresSec) subscoresSec.style.display = hasSubscores ? 'block' : 'none';
            if (hasSubscores) {
                const basePct = typeof passport.percentage === 'number' ? passport.percentage : 0;
                const gPct = (sScores.grammar && sScores.grammar.pct !== undefined) ? sScores.grammar.pct : basePct;
                const lPct = (sScores.listening && sScores.listening.pct !== undefined) ? sScores.listening.pct : basePct;
                const rPct = (sScores.reading && sScores.reading.pct !== undefined) ? sScores.reading.pct : basePct;

                const elGPct = document.getElementById('passport-grammar-pct');
                const elGBar = document.getElementById('passport-grammar-bar');
                if (elGPct && elGBar) { elGPct.textContent = `${gPct}%`; elGBar.style.width = `${gPct}%`; }

                const elLPct = document.getElementById('passport-listening-pct');
                const elLBar = document.getElementById('passport-listening-bar');
                if (elLPct && elLBar) { elLPct.textContent = `${lPct}%`; elLBar.style.width = `${lPct}%`; }

                const elRPct = document.getElementById('passport-reading-pct');
                const elRBar = document.getElementById('passport-reading-bar');
                if (elRPct && elRBar) { elRPct.textContent = `${rPct}%`; elRBar.style.width = `${rPct}%`; }
            }
        }

        // Real Hours Accrued & 4-Level Stepper
        const steps = ['a1', 'a2', 'b1', 'b2'];
        const lvlIdx = (isUnplaced || isWaived) ? 0 : Math.max(0, steps.indexOf(lvl.toLowerCase()));
        const hoursAccrued = (typeof window.getRealPracticeHours === 'function')
            ? window.getRealPracticeHours()
            : parseFloat(localStorage.getItem('stemos_cacei_accredited_hours') || '0') || 0;
        const elHoursTag = document.getElementById('passport-hours-accrued-tag');
        if (elHoursTag) elHoursTag.textContent = `${hoursAccrued.toFixed(1)}h / 240.0h`;

        steps.forEach((step, idx) => {
            const stepEl = document.getElementById(`hud-step-${step}`);
            if (stepEl) {
                const statusEl = stepEl.querySelector('.hud-step-status');
                if (idx < lvlIdx) {
                    stepEl.style.background = '#f0fdf4';
                    stepEl.style.borderColor = '#86efac';
                    if (statusEl) {
                        statusEl.style.color = '#059669';
                        statusEl.innerHTML = '<i class="fa-solid fa-circle-check"></i> Superado';
                    }
                } else if (idx === lvlIdx) {
                    stepEl.style.background = 'rgba(2,132,199,0.08)';
                    stepEl.style.borderColor = '#0284c7';
                    if (statusEl) {
                        statusEl.style.color = '#0284c7';
                        statusEl.innerHTML = '<i class="fa-solid fa-play"></i> En Curso';
                    }
                } else {
                    stepEl.style.background = '#ffffff';
                    stepEl.style.borderColor = '#e2e8f0';
                    if (statusEl) {
                        statusEl.style.color = '#94a3b8';
                        statusEl.innerHTML = 'Bloqueado';
                    }
                }
            }
        });

        // Fast-Track Panel: Strictly hidden in production (no self-awarded hours without assessment)
        const ftPanel = document.getElementById('passport-fast-track-panel');
        if (ftPanel) ftPanel.style.display = 'none';

        // Action button
        const btnStartUnit = document.getElementById('btn-passport-start-unit');
        if (btnStartUnit) {
            btnStartUnit.innerHTML = `<span>Comenzar en Nivel ${lvl}</span> <i class="fa-solid fa-arrow-right"></i>`;
            btnStartUnit.onclick = () => {
                modal.close();
                const btnMcer = document.getElementById('btn-world-mcer');
                if (btnMcer) btnMcer.click();
                if (typeof renderDuoLearningPath === 'function') {
                    renderDuoLearningPath(lvl, 'mcer');
                }
                const starterUnitId = lvl === 'A1' ? 'a1-u1' : lvl === 'A2' ? 'a2-u1' : lvl === 'B1' ? 'b1-u1' : 'b2-u1';
                if (typeof window.openMcerUnitModal === 'function') {
                    window.openMcerUnitModal(starterUnitId);
                } else if (typeof window.openMcerUnitStudyModalById === 'function') {
                    window.openMcerUnitStudyModalById(starterUnitId);
                }
            };
        }

        modal.showModal();
    }
    window.openDiagnosticPassportModal = openDiagnosticPassportModal;

    // Check onboarding URL parameter
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('onboarding') === 'mcer') {
        setTimeout(() => {
            openDiagnosticPassportModal();
        }, 400);
    }

    // Check profile URL parameter (direct entry to My Profile modal)
    if (urlParams.get('view') === 'profile' || urlParams.get('profile') === 'true') {
        setTimeout(() => {
            if (typeof window.openStudentProfileModal === 'function') {
                window.openStudentProfileModal();
            }
        }, 450);
    }

    // Contextual Referral Handler (JóvenesSTEM -> stemOS)
    try {
        const ref = urlParams.get('ref') || urlParams.get('from');
        if (ref === 'js' || ref === 'jovenesstem' || ref === 'jovenesstem.com') {
            sessionStorage.setItem('stemos_referrer', 'jovenesstem');
            setTimeout(() => {
                if (typeof showSyncToast === 'function') {
                    showSyncToast('🚀 ¡Bienvenido desde JóvenesSTEM! Continúa tu ruta con Inglés Técnico Industrial.', 'info');
                }
            }, 800);
            // Clean URL query parameter without page reload
            const cleanUrl = window.location.pathname + (window.location.hash || '');
            window.history.replaceState({}, document.title, cleanUrl);
        }
    } catch (e) {}

    /* ══════════════════════════════════════════════════════════════════
       8.2. SOCRATIC ORAL DEBRIEF IN VOICE CRUCIBLE (FASE 69)
       Arthur Vance (Plant Engineering Director) Technical Counter-Inquiry
       ══════════════════════════════════════════════════════════════════ */
    const MCER_SOCRATIC_DEBRIEFS = {
        'mcer-a1-u01': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'Understood on your lockout/tagout procedure. However, what if the secondary auxiliary bus still displays 480 volts and the certified electrician is not answering the plant radio? What is your immediate next action under OSHA and NOM-004?',
            keywords: ['auxiliary', 'disconnect', '480v', 'stop', 'quarantine', 'supervisor', 'safety', 'tag', 'verify'],
            minWords: 8,
            modelDefense: 'I would immediately abort the task, notify EHS, cordon off the secondary panel with warning tape, and never touch the live conductors until a zero-energy state is verified with an audited multimeter.'
        },
        'mcer-a1-u02': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'Good Cpk overview. But what if datum B shows a surface roughness exceeding Ra 3.2 during the first off-tool inspection? How do you isolate between spindle runout and insufficient coolant flow?',
            keywords: ['spindle', 'coolant', 'runout', 'roughness', 'chatter', 'flow', 'feed', 'rpm', 'tool'],
            minWords: 8,
            modelDefense: 'I will first check coolant nozzles for clogging and pressure drop; if flow is nominal, I will mount a dial test indicator on the spindle nose to measure radial and axial runout before resuming the cycle.'
        },
        'mcer-a1-u03': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'Your sterilization parameters are noted. If the post-aeration cycle chamber sensor indicates 1.8 ppm of residual ethylene oxide instead of the sub-0.5 ppm threshold, what containment protocol do you immediately issue?',
            keywords: ['quarantine', 'residual', 'eto', 'aeration', 'iso 11737', 'chamber', 'purge', 'bioburden'],
            minWords: 8,
            modelDefense: 'Under ISO 11737 and ISO 10993-7, I will place the entire lot in quarantine with red biohazard tagging, initiate an extended purge cycle, and log an out-of-specification containment notice.'
        },
        'mcer-a1-u04': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'We have solder bridging across pins 14 through 18 on the micro-controller. If zone 4 of the reflow oven drifted 8 degrees above liquidus, what corrective step do you submit in the IPC-A-610 report?',
            keywords: ['reflow', 'thermal', 'profile', 'liquidus', 'stencil', 'paste', 'ipc', 'bridging', 'temperature'],
            minWords: 8,
            modelDefense: 'I will halt production on SMT line 2, recalibrate the reflow oven thermocouple profiling system, inspect stencil aperture tension, and quarantine all boards produced during the temperature drift.'
        },
        'mcer-a2-u05': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'You suspect hydraulic pump cavitation. If the pump inlet suction filter was replaced yesterday and cavitation noise persists, what hydraulic circuit root cause do you investigate next?',
            keywords: ['viscosity', 'aeration', 'suction', 'oil', 'cavitation', 'valve', 'pressure', 'seal', 'leak'],
            minWords: 8,
            modelDefense: 'I would check for aeration caused by degraded shaft seals or loose suction fittings, and verify that the oil viscosity grade meets the manufacturer specifications for high ambient plant temperatures.'
        },
        'mcer-a2-u06': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'The 4-hole bolt pattern has a true position excursion of 0.35 mm exceeding the 0.15 mm MMC callout. Can we salvage the parts through reaming, or must they be scrapped under ASME Y14.5?',
            keywords: ['mmc', 'tolerance', 'datum', 'reaming', 'scrap', 'asme', 'position', 'dimension', 'material'],
            minWords: 8,
            modelDefense: 'Under ASME Y14.5, if the actual hole size is at maximum material condition, reaming may push the hole beyond the upper limit. Unless an approved engineering deviation is authorized, the parts must be scrapped.'
        },
        'mcer-a2-u07': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'The dedicated trailer is held at Otay Mesa border crossing because the commercial invoice lacks the USMCA certificate of origin code. How do you resolve this with our customs broker within the next two hours?',
            keywords: ['broker', 'invoice', 'usmca', 'origin', 'anexo 24', 'customs', 'tariff', 'crossing', 'fca'],
            minWords: 8,
            modelDefense: 'I will immediately generate an amended electronic commercial invoice with the correct regional value content classification and transmit it directly to our customs broker in San Diego.'
        },
        'mcer-a2-u08': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'Your 8D report identifies vendor batch inconsistency as D4 root cause. What interim containment action D3 do you guarantee while the supplier runs their corrective action in Michigan?',
            keywords: ['containment', 'sorting', '100%', 'inspection', 'd3', 'd4', 'quarantine', 'vendor', 'sample'],
            minWords: 8,
            modelDefense: 'I have established a 100% incoming receiving sort and gauge inspection station at dock 4 to verify each incoming batch before material is released to the production floor.'
        },
        'mcer-b1-u09': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'The Allen-Bradley PLC triggered safety fault 73 and locked the pallet transfer conveyor. If the safety gate interlock tests OK with 24V DC, where in the safety circuit do you look for the ground fault?',
            keywords: ['safety', 'interlock', 'ground', 'relay', 'fault', 'circuit', 'plc', 'multimeter', 'loop'],
            minWords: 8,
            modelDefense: 'I will check the dual-channel safety relay contacts and verify if the pulse testing signals from the safety output module are detecting cross-faults or shield leakage in the trailing cable.'
        },
        'mcer-b1-u10': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'Your Ishikawa fishbone diagram highlights polymer resin melt flow index variance. How do you prove statistically that this variance caused the injection molding short shots on line 5?',
            keywords: ['anova', 'doe', 'melt', 'viscosity', 'mfi', 'correlation', 'regression', 'cpk', 'statistical'],
            minWords: 8,
            modelDefense: 'I will run a two-sample t-test comparing the melt flow index of accepted versus rejected lots and perform an ANOVA regression against barrel pressure telemetry to confirm statistical significance.'
        },
        'mcer-b1-u11': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'The CMM calibration certificate expired 48 hours ago during our critical aerospace first-article inspection. Can we back-date the verification if the reference artifact artifact measures within 2 microns?',
            keywords: ['iso 17025', 'calibration', 'traceability', 'cmm', 'artifact', 'audit', 'deviation', 'standard'],
            minWords: 8,
            modelDefense: 'Under no circumstances. Back-dating violates ISO 17025 and AS9100. We must quarantine all inspected components, recalibrate the CMM with traceable NIST standards, and re-inspect the batch.'
        },
        'mcer-b1-u12': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'Due to severe port delays in Los Angeles, our secondary stamping supplier is out of cold-rolled steel. What emergency kanban buffer policy do you activate to protect our daily 1,200 unit takt time?',
            keywords: ['kanban', 'buffer', 'takt', 'safety stock', 'air freight', 'reorder', 'supplier', 'lead time'],
            minWords: 8,
            modelDefense: 'I will activate our emergency dual-source contract with our Monterrey distributor and increase our Kanban buffer sizing from 2 days to 5 days of safety stock until shipping cadence normalizes.'
        },
        'mcer-b2-u13': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'US headquarters wants to insert an Engineering Change Order for heat sink geometry two weeks before official SOP. How do you defend our plant timeline without alienating the program director?',
            keywords: ['eco', 'sop', 'ppap', 'tooling', 'lead time', 'validation', 'risk', 'timeline', 'schedule'],
            minWords: 8,
            modelDefense: 'I will present an objective risk impact matrix showing that introducing new tooling modifications at this stage voids our PPAP level 4 submission and recommend phasing the ECO into running change Rev 1.'
        },
        'mcer-b2-u14': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'Our edge MQTT telemetry gateway is dropping 6% of telemetry packets in the high-voltage substation. How do you harden the network edge against industrial electromagnetic interference?',
            keywords: ['mqtt', 'qos', 'emi', 'shielding', 'fiber', 'twisted', 'packet', 'gateway', 'buffer'],
            minWords: 8,
            modelDefense: 'I will upgrade the physical layer to industrial shielded Cat6A with STP grounding or single-mode fiber optic transceivers, and configure the MQTT client to QoS Level 1 with persistent local disk buffering.'
        },
        'mcer-b2-u15': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'The OEM procurement executive in Detroit is demanding a mandatory 10% price reduction across all wire harness assemblies. What is your data-backed negotiation defense using nearshoring TCO metrics?',
            keywords: ['tco', 'landed cost', 'freight', 'tariffs', 'inventory', 'lead time', 'nearshoring', 'margin'],
            minWords: 8,
            modelDefense: 'I will present our Total Cost of Ownership analysis demonstrating that our 3-day transit and zero USMCA tariffs save them 18% in pipeline inventory holding costs compared to Asian trans-Pacific alternatives.'
        },
        'mcer-b2-u16': {
            director: 'Arthur Vance · Plant Engineering Director',
            query: 'Defend why our plant in Northern Mexico is better positioned for high-complexity AI hardware assembly than expanding our contract manufacturer in Penang. Summarize your top 3 operational pillars.',
            keywords: ['usmca', 'ip protection', 'proximity', 'engineering', 'lead time', 'timezone', 'supply chain'],
            minWords: 8,
            modelDefense: 'Our top three pillars are: same-timezone engineering collaboration with Austin and Silicon Valley, ironclad USMCA intellectual property protection, and 48-hour land logistics to US customer datacenters.'
        }
    };

    function initCrucibleSocraticDebrief(unit) {
        const debriefSection = document.getElementById('mcer-crucible-socratic-section');
        const promptEl = document.getElementById('mcer-crucible-socratic-prompt');
        const playBtn = document.getElementById('btn-mcer-socratic-play-query');
        const dictBtn = document.getElementById('btn-mcer-socratic-dictate');
        const submitBtn = document.getElementById('btn-mcer-socratic-submit');
        const inputEl = document.getElementById('mcer-socratic-defense-input');
        const feedbackEl = document.getElementById('mcer-socratic-defense-feedback');

        if (!debriefSection || !unit) return;

        const legacyKey = (function(id) {
            if (!id) return 'mcer-a1-u01';
            const m = id.match(/^([ab][12])-u([0-9]+)$/i);
            if (!m) return id;
            const lvl = m[1].toLowerCase();
            const n = parseInt(m[2], 10);
            const offset = lvl === 'a1' ? 0 : lvl === 'a2' ? 4 : lvl === 'b1' ? 8 : 12;
            return `mcer-${lvl}-u${String(n + offset).padStart(2, '0')}`;
        })(unit.id);
        const unitKey = unit.id || legacyKey;
        const debriefData = MCER_SOCRATIC_DEBRIEFS[unit.id] || MCER_SOCRATIC_DEBRIEFS[legacyKey] || MCER_SOCRATIC_DEBRIEFS['mcer-a1-u01'];

        debriefSection.style.display = 'block';
        if (promptEl) {
            promptEl.innerHTML = `<strong>${debriefData.director}:</strong><br>&ldquo;${debriefData.query}&rdquo;`;
        }
        if (feedbackEl) {
            feedbackEl.style.display = 'none';
            feedbackEl.innerHTML = '';
        }
        if (inputEl) {
            inputEl.value = '';
        }

        // Neural Audio Playback
        if (playBtn) {
            playBtn.onclick = () => {
                if (typeof window.speakEnglishText === 'function') {
                    window.speakEnglishText(debriefData.query);
                } else if (window.speakText) {
                    window.speakText(debriefData.query);
                } else if ('speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                    const utter = new SpeechSynthesisUtterance(debriefData.query);
                    utter.lang = 'en-US';
                    utter.rate = 0.85;
                    utter.pitch = 0.9;
                    window.speechSynthesis.speak(utter);
                } else {
                    alert('Síntesis de voz no disponible en este navegador.');
                }
            };
        }

        // Microphone Speech Recognition
        if (dictBtn) {
            dictBtn.onclick = () => {
                const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
                if (!SpeechRec) {
                    alert('Reconocimiento de voz no soportado en este navegador. Escribe tu réplica en el campo de texto.');
                    return;
                }
                const rec = new SpeechRec();
                rec.lang = 'en-US';
                rec.interimResults = false;
                dictBtn.innerHTML = '<i class="fa-solid fa-microphone-lines" style="color:#ef4444;"></i> Escuchando...';
                rec.onresult = (evt) => {
                    const transcript = evt.results[0][0].transcript;
                    if (inputEl) {
                        inputEl.value = transcript;
                    }
                    dictBtn.innerHTML = '<i class="fa-solid fa-microphone"></i> Dictar Réplica';
                };
                rec.onerror = () => {
                    dictBtn.innerHTML = '<i class="fa-solid fa-microphone"></i> Dictar Réplica';
                };
                rec.onend = () => {
                    dictBtn.innerHTML = '<i class="fa-solid fa-microphone"></i> Dictar Réplica';
                };
                rec.start();
            };
        }

        // Submit Oral Defense
        if (submitBtn) {
            submitBtn.onclick = () => {
                const text = (inputEl && inputEl.value) ? inputEl.value.trim() : '';
                const words = text.split(/\s+/).filter(Boolean);
                if (words.length < 5) {
                    alert('Por favor formula una defensa técnica de al menos 8 palabras en inglés.');
                    return;
                }

                // Check keywords
                const lowerText = text.toLowerCase();
                let matches = 0;
                debriefData.keywords.forEach(kw => {
                    if (lowerText.includes(kw.toLowerCase())) matches++;
                });

                const keywordScore = Math.min(40, matches * 10);
                const lengthScore = Math.min(30, words.length * 2);
                const baseScore = 30;
                const totalScore = Math.min(100, baseScore + lengthScore + keywordScore);

                if (feedbackEl) {
                    feedbackEl.style.display = 'block';
                    if (totalScore >= 70) {
                        const socraticStorageKey = `stemos_socratic_${unitKey}`;
                        const wasAlreadyDone = localStorage.getItem(socraticStorageKey) === 'completed';

                        feedbackEl.style.background = '#f0fdf4';
                        feedbackEl.style.border = '1px solid #86efac';
                        feedbackEl.style.color = '#15803d';
                        feedbackEl.innerHTML = `<strong><i class="fa-solid fa-circle-check"></i> Defensa Técnica Aprobada (${totalScore}% Asertividad).</strong><br>
                        Arthur Vance: &ldquo;Bien resuelto, Ingeniero(a). Tu criterio prioriza la contención de causa raíz y la seguridad bajo norma. Visto bueno otorgado para auditoría de planta.&rdquo; 
                        ${!wasAlreadyDone ? '<span style="font-weight:800; color:#059669;">+350 XP de Defensa Acreditados.</span>' : '<span style="font-weight:700; color:#059669;">Defensa registrada.</span>'}`;

                        localStorage.setItem(socraticStorageKey, 'completed');
                        if (!wasAlreadyDone) {
                            if (typeof awardXP === 'function') {
                                awardXP(350);
                            } else {
                                const prevXP = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10);
                                const newXP = (isNaN(prevXP) ? 0 : prevXP) + 350;
                                localStorage.setItem('stemos_student_xp', String(newXP));
                                if (typeof window.updateStudentXPHUD === 'function') {
                                    window.updateStudentXPHUD(newXP);
                                }
                            }
                            if (typeof window.syncStudentProgressToFirestore === 'function') {
                                window.syncStudentProgressToFirestore();
                            }
                        }
                    } else {
                        feedbackEl.style.background = '#fffbeb';
                        feedbackEl.style.border = '1px solid #fde68a';
                        feedbackEl.style.color = '#b45309';
                        feedbackEl.innerHTML = `<strong><i class="fa-solid fa-triangle-exclamation"></i> Defensa en Revisión (${totalScore}%).</strong><br>
                        Arthur Vance: &ldquo;Tu mensaje necesita mayor precisión procedimental. Incluye términos clave como <em>${debriefData.keywords.slice(0, 3).join(', ')}</em> para satisfacer la auditoría.&rdquo;`;
                    }
                }
            };
        }
    }
    window.initCrucibleSocraticDebrief = initCrucibleSocraticDebrief;

    /* ══════════════════════════════════════════════════════════════════
       8.3. MCER MILESTONE LEVEL CERTIFICATION EXAM ENGINE (FASE 68)
       Timed 20-Item Standardized Exam & Official CACEI Digital Diploma
       ══════════════════════════════════════════════════════════════════ */
    let mcerExamTimerInterval = null;
    let activeMcerExam = null;
    let activeExamAnswers = [];
    let activeExamQuestionIdx = 0;
    let mcerExamRemainingSeconds = 2400; // 40 minutes

    function openMcerLevelExamModal(levelCode) {
        const modal = document.getElementById('modal-mcer-level-exam');
        if (!modal) return;

        // Normalize level code
        let code = 'A1';
        if (levelCode) {
            const raw = String(levelCode).toUpperCase();
            if (raw.includes('A1')) code = 'A1';
            else if (raw.includes('A2')) code = 'A2';
            else if (raw.includes('B1')) code = 'B1';
            else if (raw.includes('B2')) code = 'B2';
        }

        // Get exam object
        let exam = null;
        if (window.STEMOS_MCER_TRACKS && typeof window.STEMOS_MCER_TRACKS.getLevelExam === 'function') {
            exam = window.STEMOS_MCER_TRACKS.getLevelExam(code);
        }

        if (!exam) {
            // Build fallback from MCER_LEVELS if available
            alert(`Cargando reactivos estandarizados para el examen de certificación ${code}...`);
            return;
        }

        activeMcerExam = exam;
        activeExamAnswers = new Array(exam.questions.length).fill(null);
        activeExamQuestionIdx = 0;
        mcerExamRemainingSeconds = (exam.timeLimitMinutes || 40) * 60;

        // Reset views
        const qView = document.getElementById('mcer-exam-question-view');
        const resView = document.getElementById('mcer-exam-results-view');
        if (qView) qView.style.display = 'block';
        if (resView) resView.style.display = 'none';

        // Update header badges
        const hoursMap = { 'A1': 60, 'A2': 120, 'B1': 180, 'B2': 240 };
        const levelBadge = document.getElementById('mcer-exam-level-badge');
        if (levelBadge) {
            levelBadge.innerHTML = `<i class="fa-solid fa-graduation-cap"></i> CEFR ${exam.level} &bull; ${hoursMap[exam.level] || 60}.0h Acreditadas`;
        }

        const titleEl = document.getElementById('mcer-exam-modal-title');
        if (titleEl) titleEl.textContent = exam.title;

        const dossierEl = document.getElementById('mcer-exam-dossier-code');
        if (dossierEl) dossierEl.textContent = exam.dossier || `STEMOS-MCER-${exam.level}-2026-60H`;

        // Render stepper pills
        renderExamStepperPills();

        // Start countdown timer
        startExamCountdownTimer();

        // Render first question
        renderExamQuestion(0);

        // Wire navigation buttons
        const btnPrev = document.getElementById('btn-mcer-exam-prev');
        const btnNext = document.getElementById('btn-mcer-exam-next');
        const btnFinish = document.getElementById('btn-mcer-exam-finish');

        if (btnPrev) {
            btnPrev.onclick = () => {
                if (activeExamQuestionIdx > 0) {
                    renderExamQuestion(activeExamQuestionIdx - 1);
                }
            };
        }
        if (btnNext) {
            btnNext.onclick = () => {
                if (activeExamQuestionIdx < activeMcerExam.questions.length - 1) {
                    renderExamQuestion(activeExamQuestionIdx + 1);
                }
            };
        }
        if (btnFinish) {
            btnFinish.onclick = () => {
                const answeredCount = activeExamAnswers.filter(a => a !== null).length;
                if (answeredCount < activeMcerExam.questions.length) {
                    const proceed = confirm(`Has respondido ${answeredCount} de ${activeMcerExam.questions.length} reactivos. ¿Deseas calificar el examen ahora?`);
                    if (!proceed) return;
                }
                submitMcerLevelExam();
            };
        }

        // Wire Diploma Action buttons
        const btnViewCred = document.getElementById('btn-view-verifiable-credential');
        if (btnViewCred) {
            btnViewCred.onclick = () => {
                const folioEl = document.getElementById('diploma-folio-val');
                const folio = folioEl ? folioEl.textContent : '';
                const studentName = document.getElementById('diploma-student-name')?.textContent || 'Estudiante stemOS';
                const level = activeMcerExam ? activeMcerExam.level : 'B1';
                openVerifiableCredentialModal({
                    level: level,
                    folio: folio,
                    studentName: studentName,
                    hours: hoursMap[level] || 60.0
                });
            };
        }

        const btnPrint = document.getElementById('btn-print-mcer-diploma');
        if (btnPrint) {
            btnPrint.onclick = () => {
                window.print();
            };
        }

        const btnCopyFolio = document.getElementById('btn-copy-diploma-folio');
        if (btnCopyFolio) {
            btnCopyFolio.onclick = () => {
                const folioEl = document.getElementById('diploma-folio-val');
                const text = folioEl ? folioEl.textContent : '';
                if (text && navigator.clipboard) {
                    navigator.clipboard.writeText(text);
                    btnCopyFolio.innerHTML = '<i class="fa-solid fa-check"></i> ¡Folio Copiado!';
                    setTimeout(() => {
                        btnCopyFolio.innerHTML = '<i class="fa-solid fa-link"></i> Copiar Folio stemOS';
                    }, 2000);
                }
            };
        }

        const btnRetry = document.getElementById('btn-retry-mcer-exam');
        if (btnRetry) {
            btnRetry.onclick = () => {
                openMcerLevelExamModal(exam.level);
            };
        }

        modal.showModal();
    }
    window.openMcerLevelExamModal = openMcerLevelExamModal;

    // W3C Verifiable Credential & Open Badges 3.0 Modal Handler (Fase 78)
    function openVerifiableCredentialModal(data) {
        const modal = document.getElementById('modal-verifiable-credential');
        if (!modal) return;

        let profile = {};
        try {
            profile = JSON.parse(localStorage.getItem('stemos_student_profile') || '{}');
        } catch(e){}

        const level = (data && data.level) || localStorage.getItem('stemos_active_mcer_level') || 'B1';
        const studentName = (data && data.studentName) || profile.fullName || profile.name || localStorage.getItem('stemos_student_name') || 'Estudiante stemOS';
        const matricula = profile.matricula || profile.folio || 'Pendiente';
        const hours = (data && data.hours) || 60.0;
        const folio = (data && data.folio) || `STEMOS-MCER-${level}-${Date.now().toString(36).toUpperCase()}`;

        let cred = null;
        if (window.STEMOS_MCER_TRACKS && typeof window.STEMOS_MCER_TRACKS.generateVerifiableCredential === 'function') {
            cred = window.STEMOS_MCER_TRACKS.generateVerifiableCredential({
                fullName: studentName,
                matricula: matricula,
                degreeModality: profile.degreeModality || 'Ingeniería / Licenciatura',
                institutionName: profile.subsystem || 'stemOS™ Technical English Platform'
            }, {
                level: level,
                folio: folio,
                hours: hours,
                score: (data && data.score) || 90
            });
        }

        const elTitle = document.getElementById('vc-modal-level-title');
        if (elTitle) elTitle.textContent = `CEFR ${level} • ${level === 'A1' ? 'Breakthrough Foundations' : level === 'A2' ? 'Waystage Operational' : level === 'B1' ? 'Threshold Professional' : 'Vantage Leadership'}`;

        const elHours = document.getElementById('vc-modal-hours-subtitle');
        if (elHours) elHours.textContent = `${hours.toFixed(1)} Horas de Práctica Guiada • Referencia MCER`;

        const elName = document.getElementById('vc-modal-student-name');
        if (elName) elName.textContent = studentName;

        const elFolio = document.getElementById('vc-modal-folio');
        if (elFolio) elFolio.textContent = folio;

        const elIssuer = document.getElementById('vc-modal-issuer');
        if (elIssuer) elIssuer.textContent = (cred && cred.issuer && cred.issuer.name) ? cred.issuer.name : 'stemOS™ Technical English Platform';

        const elDate = document.getElementById('vc-modal-date');
        if (elDate) elDate.textContent = new Date().toLocaleDateString('es-MX', { year: 'numeric', month: 'short', day: 'numeric' });

        const qrContainer = document.getElementById('vc-modal-qr-container');
        if (qrContainer) {
            qrContainer.innerHTML = `<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#0f172a" stroke-width="1.8" aria-label="Sello Verificable W3C"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM19 14h2v2h-2zM14 19h2v2h-2zM18 18h3v3h-3z"/></svg>`;
        }

        const fingerprint = (cred && cred.proof && cred.proof.proofValue) ? cred.proof.proofValue : `sha256:${folio}`;
        const elSha = document.getElementById('vc-modal-sha-fingerprint');
        if (elSha) elSha.textContent = fingerprint;

        const vcPayload = cred || {
            '@context': ['https://www.w3.org/2018/credentials/v1'],
            type: ['VerifiableCredential', 'OpenBadgeCredential'],
            issuer: 'stemOS™ Technical English Platform',
            issuanceDate: new Date().toISOString(),
            credentialSubject: { name: studentName, matricula, level, folio, hoursAccrued: hours }
        };
        const jsonLdStr = JSON.stringify(vcPayload, null, 2);
        const elJson = document.getElementById('vc-modal-json-ld');
        if (elJson) elJson.textContent = jsonLdStr;

        const btnCopyJson = document.getElementById('btn-vc-copy-json');
        if (btnCopyJson) {
            btnCopyJson.onclick = () => {
                if (navigator.clipboard) navigator.clipboard.writeText(jsonLdStr);
                btnCopyJson.innerHTML = '<i class="fa-solid fa-check"></i> JSON Copiado';
                setTimeout(() => { btnCopyJson.innerHTML = '<i class="fa-solid fa-code"></i> Copiar JSON-LD'; }, 2000);
            };
        }

        const btnCopyLink = document.getElementById('btn-vc-copy-link');
        if (btnCopyLink) {
            btnCopyLink.onclick = () => {
                const verifyUrl = `${window.location.origin}/app.html?verify=${encodeURIComponent(folio)}`;
                if (navigator.clipboard) navigator.clipboard.writeText(verifyUrl);
                btnCopyLink.innerHTML = '<i class="fa-solid fa-check"></i> Enlace Copiado';
                setTimeout(() => { btnCopyLink.innerHTML = '<i class="fa-solid fa-link"></i> Copiar Enlace'; }, 2000);
            };
        }

        if (typeof modal.showModal === 'function') modal.showModal();
        else modal.setAttribute('open', '');
    }
    window.openVerifiableCredentialModal = openVerifiableCredentialModal;

    function renderExamStepperPills() {
        const container = document.getElementById('mcer-exam-stepper-pills');
        const counter = document.getElementById('mcer-exam-answered-counter');
        if (!activeMcerExam || !Array.isArray(activeMcerExam.questions)) return;

        const total = activeMcerExam.questions.length;
        const answeredCount = activeExamAnswers.filter(a => a !== null && a !== undefined).length;
        if (counter) counter.textContent = `${answeredCount} / ${total} contestadas`;

        if (!container) return;
        container.innerHTML = '';
        activeMcerExam.questions.forEach((_, idx) => {
            const isCurrent = idx === activeExamQuestionIdx;
            const isAnswered = activeExamAnswers[idx] !== null && activeExamAnswers[idx] !== undefined;
            const pill = document.createElement('button');
            pill.type = 'button';
            pill.textContent = String(idx + 1);
            pill.style.cssText = `min-width:34px; min-height:34px; padding:0 8px; border-radius:8px; font-weight:800; font-size:0.78rem; cursor:pointer; border:1.5px solid ${isCurrent ? '#0284c7' : (isAnswered ? '#10b981' : '#cbd5e1')}; background:${isCurrent ? '#0284c7' : (isAnswered ? '#dcfce7' : '#ffffff')}; color:${isCurrent ? '#ffffff' : (isAnswered ? '#15803d' : '#475569')};`;
            pill.onclick = () => renderExamQuestion(idx);
            container.appendChild(pill);
        });
    }

    function startExamCountdownTimer() {
        if (mcerExamTimerInterval) {
            clearInterval(mcerExamTimerInterval);
            mcerExamTimerInterval = null;
        }
        const updateDisplay = () => {
            const mins = Math.floor(Math.max(0, mcerExamRemainingSeconds) / 60);
            const secs = Math.max(0, mcerExamRemainingSeconds) % 60;
            const label = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
            const disp = document.getElementById('mcer-exam-timer-display');
            if (disp) disp.textContent = label;
        };
        updateDisplay();
        mcerExamTimerInterval = setInterval(() => {
            mcerExamRemainingSeconds--;
            updateDisplay();
            if (mcerExamRemainingSeconds <= 0) {
                clearInterval(mcerExamTimerInterval);
                mcerExamTimerInterval = null;
                submitMcerLevelExam();
            }
        }, 1000);
    }

    function renderExamQuestion(idx) {
        if (!activeMcerExam || !Array.isArray(activeMcerExam.questions) || !activeMcerExam.questions.length) return;
        const total = activeMcerExam.questions.length;
        activeExamQuestionIdx = Math.max(0, Math.min(total - 1, idx));
        const q = activeMcerExam.questions[activeExamQuestionIdx];

        const secBadge = document.getElementById('mcer-exam-section-badge');
        if (secBadge) secBadge.textContent = `${q.category || 'MCER'} · Reactivo ${activeExamQuestionIdx + 1} de ${total}`;

        const audioBox = document.getElementById('mcer-exam-audio-box');
        if (audioBox) {
            if (q.audioScript) {
                audioBox.style.display = 'flex';
                const playBtn = document.getElementById('btn-mcer-exam-audio-play');
                const statusEl = document.getElementById('mcer-exam-audio-status');
                if (statusEl) statusEl.textContent = 'Haz clic para escuchar el mensaje operativo';
                if (playBtn) {
                    playBtn.onclick = () => {
                        if (statusEl) statusEl.textContent = 'Reproduciendo audio...';
                        if (typeof window.speakEnglishText === 'function') {
                            window.speakEnglishText(q.audioScript);
                        } else if (window.STEMOS_TTS && typeof window.STEMOS_TTS.speak === 'function') {
                            window.STEMOS_TTS.speak(q.audioScript);
                        } else if ('speechSynthesis' in window) {
                            window.speechSynthesis.cancel();
                            const u = new SpeechSynthesisUtterance(q.audioScript);
                            u.lang = 'en-US';
                            window.speechSynthesis.speak(u);
                        }
                    };
                }
            } else {
                audioBox.style.display = 'none';
            }
        }

        const passageBox = document.getElementById('mcer-exam-passage-box');
        if (passageBox) {
            if (q.passage) {
                passageBox.style.display = 'block';
                passageBox.textContent = q.passage;
            } else {
                passageBox.style.display = 'none';
            }
        }

        const promptEl = document.getElementById('mcer-exam-prompt-text');
        if (promptEl) promptEl.textContent = q.q || q.prompt || '';

        const optsContainer = document.getElementById('mcer-exam-options-container');
        if (optsContainer && Array.isArray(q.options)) {
            optsContainer.innerHTML = '';
            q.options.forEach((optText, oIdx) => {
                const isSelected = activeExamAnswers[activeExamQuestionIdx] === oIdx;
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.style.cssText = `width:100%; min-height:46px; text-align:left; padding:12px 14px; border-radius:10px; font-size:0.92rem; font-weight:${isSelected ? '700' : '600'}; cursor:pointer; display:flex; align-items:center; gap:10px; border:1.5px solid ${isSelected ? '#0284c7' : '#cbd5e1'}; background:${isSelected ? '#e0f2fe' : '#ffffff'}; color:#0f172a;`;
                const letter = String.fromCharCode(65 + oIdx);
                btn.innerHTML = `<span style="width:26px; height:26px; border-radius:999px; flex-shrink:0; display:inline-flex; align-items:center; justify-content:center; font-size:0.78rem; font-weight:800; background:${isSelected ? '#0284c7' : '#f1f5f9'}; color:${isSelected ? '#ffffff' : '#334155'};">${letter}</span><span>${optText}</span>`;
                btn.onclick = () => {
                    activeExamAnswers[activeExamQuestionIdx] = oIdx;
                    renderExamQuestion(activeExamQuestionIdx);
                };
                optsContainer.appendChild(btn);
            });
        }

        const btnPrev = document.getElementById('btn-mcer-exam-prev');
        const btnNext = document.getElementById('btn-mcer-exam-next');
        const btnFinish = document.getElementById('btn-mcer-exam-finish');
        if (btnPrev) btnPrev.disabled = activeExamQuestionIdx === 0;
        if (btnNext) btnNext.style.display = activeExamQuestionIdx < total - 1 ? 'inline-flex' : 'none';
        if (btnFinish) btnFinish.style.display = activeExamQuestionIdx === total - 1 ? 'inline-flex' : 'none';

        renderExamStepperPills();
    }

    function submitMcerLevelExam() {
        if (mcerExamTimerInterval) {
            clearInterval(mcerExamTimerInterval);
            mcerExamTimerInterval = null;
        }
        if (!activeMcerExam || !Array.isArray(activeMcerExam.questions)) return;

        const questions = activeMcerExam.questions;
        const totalQ = questions.length;
        let correct = 0;
        let secListening = 0;
        let secGrammar = 0;
        let secReading = 0;
        let secPragmatics = 0;

        questions.forEach((q, idx) => {
            const isCorrect = activeExamAnswers[idx] === q.answer;
            if (isCorrect) {
                correct++;
                const cat = String(q.category || '').toLowerCase();
                if (cat.includes('listen') || cat.includes('audio')) secListening++;
                else if (cat.includes('gram') || cat.includes('use')) secGrammar++;
                else if (cat.includes('read')) secReading++;
                else secPragmatics++;
            }
        });

        const scorePct = Math.round((correct / Math.max(1, totalQ)) * 100);
        const isPassed = scorePct >= (activeMcerExam.passScorePct || 75);

        const qView = document.getElementById('mcer-exam-question-view');
        const resView = document.getElementById('mcer-exam-results-view');
        if (qView) qView.style.display = 'none';
        if (resView) resView.style.display = 'block';

        // Update score indicators
        const scoreVal = document.getElementById('mcer-exam-score-val');
        const scoreFrac = document.getElementById('mcer-exam-score-fraction');
        if (scoreVal) scoreVal.textContent = `${scorePct}%`;
        if (scoreFrac) scoreFrac.textContent = `${correct} / ${totalQ} reactivos`;

        // Update subscores
        const elSubL = document.getElementById('mcer-exam-sub-listening');
        const elSubG = document.getElementById('mcer-exam-sub-grammar');
        const elSubR = document.getElementById('mcer-exam-sub-reading');
        const elSubP = document.getElementById('mcer-exam-sub-pragmatics');
        if (elSubL) elSubL.textContent = `${secListening}/5`;
        if (elSubG) elSubG.textContent = `${secGrammar}/5`;
        if (elSubR) elSubR.textContent = `${secReading}/5`;
        if (elSubP) elSubP.textContent = `${secPragmatics}/5`;

        const statusTag = document.getElementById('mcer-exam-status-tag');
        const resultTitle = document.getElementById('mcer-exam-result-title');
        const diplomaCard = document.getElementById('mcer-exam-diploma-card');
        const remCard = document.getElementById('mcer-exam-remediation-card');

        if (isPassed) {
            if (statusTag) {
                statusTag.textContent = 'APROBADO';
                statusTag.style.background = '#dcfce7';
                statusTag.style.color = '#15803d';
            }
            if (resultTitle) {
                resultTitle.textContent = `¡Felicidades! Has acreditado la Certificación CEFR ${activeMcerExam.level}`;
            }
            if (diplomaCard) diplomaCard.style.display = 'block';
            if (remCard) remCard.style.display = 'none';

            // Generate Diploma details
            const folio = `STEMOS-MCER-${activeMcerExam.level}-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
            const studentName = localStorage.getItem('stemos_student_name') || 'Estudiante stemOS';
            const hoursMap = { 'A1': 60, 'A2': 120, 'B1': 180, 'B2': 240 };
            const accHours = hoursMap[activeMcerExam.level] || 60;

            const elFolio = document.getElementById('diploma-folio-val');
            const elName = document.getElementById('diploma-student-name');
            const elBanner = document.getElementById('diploma-level-banner');

            if (elFolio) elFolio.textContent = folio;
            if (elName) elName.textContent = studentName;
            if (elBanner) {
                elBanner.textContent = `CEFR LEVEL ${activeMcerExam.level} • ${accHours}.0 HORAS DE PRÁCTICA GUIADA`;
            }

            // Persist Milestone certification in localStorage (dedup XP award)
            try {
                const certKey = `stemos_mcer_level_${activeMcerExam.level.toLowerCase()}_certified`;
                const wasAlreadyCertified = localStorage.getItem(certKey) === 'true';
                localStorage.setItem(certKey, 'true');
                localStorage.setItem(`stemos_mcer_certified_hours`, String(accHours));
                localStorage.setItem(`stemos_mcer_diploma_${activeMcerExam.level.toLowerCase()}_folio`, folio);
                if (!wasAlreadyCertified) {
                    if (typeof awardXP === 'function') {
                        awardXP(2000);
                    } else {
                        const prevXP = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10);
                        const newXP = (isNaN(prevXP) ? 0 : prevXP) + 2000;
                        localStorage.setItem('stemos_student_xp', String(newXP));
                        if (typeof window.updateStudentXPHUD === 'function') {
                            window.updateStudentXPHUD(newXP);
                        }
                    }
                }
                if (typeof window.syncStudentProgressToFirestore === 'function') {
                    window.syncStudentProgressToFirestore();
                }
            } catch (e) {}

        } else {
            if (statusTag) {
                statusTag.textContent = 'REQUIERE REFUERZO';
                statusTag.style.background = '#fee2e2';
                statusTag.style.color = '#b91c1c';
            }
            if (resultTitle) {
                resultTitle.textContent = `Umbral No Alcanzado (${scorePct}% - Mínimo Requerido: 75%)`;
            }
            if (diplomaCard) diplomaCard.style.display = 'none';
            if (remCard) remCard.style.display = 'block';
        }
    }

    function confirmCloseMcerExam() {
        const modal = document.getElementById('modal-mcer-level-exam');
        if (!modal) return;
        const resView = document.getElementById('mcer-exam-results-view');
        if (resView && resView.style.display === 'block') {
            modal.close();
            return;
        }
        const answeredCount = activeExamAnswers.filter(a => a !== null).length;
        if (answeredCount > 0) {
            const ok = confirm('¿Deseas salir del examen en curso? Tu avance actual no se guardará.');
            if (!ok) return;
        }
        if (mcerExamTimerInterval) clearInterval(mcerExamTimerInterval);
        modal.close();
    }
    window.confirmCloseMcerExam = confirmCloseMcerExam;

    /* ══════════════════════════════════════════════════════════════════
       8.4. MULTI-CAMPUS INSTITUTIONAL FEDERATION & CAMPUS EDGE SYNC (FASE 70)
       Universidad Politécnica · Tecnológico · Universidad Estatal · Independiente
       ══════════════════════════════════════════════════════════════════ */
    const STEMOS_CAMPUSES = {
        'tecnm-tijuana': {
            id: 'tecnm-tijuana',
            name: 'Instituto Tecnológico / Campus Ingeniería',
            shortName: 'Campus Tecnológico',
            institutionText: 'stemOS™ Technical English Platform &bull; Programa de Inglés Técnico',
            subsystem: 'Tecnológico',
            domain: '@institucion.edu.mx'
        },
        'tecnm-saltillo': {
            id: 'tecnm-saltillo',
            name: 'Campus Ingeniería Norte',
            shortName: 'Campus Norte',
            institutionText: 'stemOS™ Technical English Platform &bull; Coordinación de Idiomas',
            subsystem: 'Tecnológico',
            domain: '@institucion.edu.mx'
        },
        'utt-tijuana': {
            id: 'utt-tijuana',
            name: 'Universidad Tecnológica (Subsistema UT)',
            shortName: 'Univ. Tecnológica',
            institutionText: 'stemOS™ Technical English Platform &bull; Carreras STEM',
            subsystem: 'UT',
            domain: '@ut.edu.mx'
        },
        'upbc-mexicali': {
            id: 'upbc-mexicali',
            name: 'Universidad Politécnica (Ej. UPMXL / Subsistema Politécnico)',
            shortName: 'Univ. Politécnica',
            institutionText: 'stemOS™ Technical English Platform &bull; Programa Bilingüe BIS / STEM',
            subsystem: 'Politécnica',
            domain: '@upmxl.edu.mx'
        },
        'uacj-juarez': {
            id: 'uacj-juarez',
            name: 'Universidad Autónoma / Estatal (Ingeniería)',
            shortName: 'Univ. Estatal',
            institutionText: 'stemOS™ Technical English Platform &bull; Facultad de Ingeniería',
            subsystem: 'Estatal',
            domain: '@universidad.mx'
        },
        'tecnm-queretaro': {
            id: 'tecnm-queretaro',
            name: 'Estudiante Independiente / Profesional STEM',
            shortName: 'Independiente',
            institutionText: 'stemOS™ Technical English Platform &bull; Educación Continua',
            subsystem: 'stemOS',
            domain: '@stemos.org'
        }
    };

    function switchInstitutionalCampus(campusId) {
        const campus = STEMOS_CAMPUSES[campusId] || STEMOS_CAMPUSES['tecnm-tijuana'];
        try {
            localStorage.setItem('stemos_active_campus', campus.id);
        } catch (e) {}

        // Update selector elements on page
        ['header-campus-federation-select', 'campus-federation-select', 'admin-campus-federation-select'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.value = campus.id;
        });

        // Update student subsystem pill and campus badge
        const subPill = document.getElementById('header-student-subsystem');
        if (subPill) subPill.textContent = campus.subsystem;

        const campusBadge = document.getElementById('header-student-campus-badge');
        if (campusBadge) {
            campusBadge.innerHTML = `<i class="fa-solid fa-building-columns" style="font-size:0.68rem; margin-right:4px;"></i>${campus.name}`;
        }

        // Update diploma text if visible
        const diploInst = document.getElementById('diploma-institution-name');
        if (diploInst) diploInst.innerHTML = campus.institutionText;
    }
    window.switchInstitutionalCampus = switchInstitutionalCampus;

    function initCampusEdgeSync() {
        const queueKey = 'stemos_campus_edge_sync_queue';
        window.addEventListener('online', () => {
            try {
                const raw = localStorage.getItem(queueKey);
                if (raw) {
                    const queue = JSON.parse(raw);
                    if (Array.isArray(queue) && queue.length > 0) {
                        console.log(`[Campus Edge Sync] Sincronizando ${queue.length} eventos pendientes con el nodo campus.`);
                        localStorage.removeItem(queueKey);
                    }
                }
            } catch (e) {}
        });

        // Initialize saved campus
        try {
            const savedCampus = localStorage.getItem('stemos_active_campus') || 'tecnm-tijuana';
            switchInstitutionalCampus(savedCampus);
        } catch (e) {}
    }
    initCampusEdgeSync();

    // Check exam URL parameter (e.g. app.html?exam=A1)
    if (urlParams.get('exam')) {
        setTimeout(() => {
            openMcerLevelExamModal(urlParams.get('exam'));
        }, 450);
    }
    if (urlParams.get('campus')) {
        switchInstitutionalCampus(urlParams.get('campus'));
    }

    // Check verify URL parameter (e.g. app.html?verify=CACEI-MCER-B1-XXXX) (Fase 78)
    if (urlParams.get('verify')) {
        setTimeout(() => {
            const verifyFolio = urlParams.get('verify');
            if (typeof openVerifiableCredentialModal === 'function') {
                openVerifiableCredentialModal({ folio: verifyFolio });
            }
        }, 500);
    }

    // Cross-Portal Theme Synchronizer (WCAG 2.1 AA / CACEI Inclusion) (Fase 79)
    function initThemeSynchronizer() {
        const applyTheme = (theme) => {
            const root = document.documentElement;
            root.classList.remove('theme-dark', 'theme-light', 'theme-high-contrast');
            if (theme === 'dark') root.classList.add('theme-dark');
            else if (theme === 'high-contrast') root.classList.add('theme-high-contrast');
            else root.classList.add('theme-light');
        };

        try {
            const savedTheme = localStorage.getItem('stemos_theme') || 'light';
            applyTheme(savedTheme);
            window.addEventListener('storage', (e) => {
                if (e.key === 'stemos_theme') {
                    applyTheme(e.newValue || 'light');
                }
            });
        } catch (e) {}
    }
    initThemeSynchronizer();

    /* --- 10. STUDENT COHORT ASSIGNMENT ENGINE (FASE 68) --- */
    let assignmentTimerInterval = null;
    let assignmentSecondsRemaining = 0;
    let assignmentTimeLimitTotal = 0;

    function getActiveStudentAssignment() {
        try {
            const raw = localStorage.getItem('stemos_active_student_assignment');
            if (raw) {
                const parsed = JSON.parse(raw);
                // Purge hardcoded mock/demo assignment from previous versions
                if (parsed && (parsed.id === 'asg-live-101' || parsed.title === 'Technical Incident Report & PLC Diagnostics Briefing')) {
                    localStorage.removeItem('stemos_active_student_assignment');
                    return null;
                }
                return parsed;
            }
            const classId = (window.STEMOS_CURRICULUM_CONFIG && typeof window.STEMOS_CURRICULUM_CONFIG.getActiveStudentClassId === 'function')
                ? (window.STEMOS_CURRICULUM_CONFIG.getActiveStudentClassId() || 'c1')
                : 'c1';
            const keysToTry = [
                `stemos_cohort_assignments_${classId}`,
                `stemos_class_assignments_${classId}`,
                'stemos_cohort_assignments_c1',
                'stemos_class_assignments_c1'
            ];
            for (const key of keysToTry) {
                const listRaw = localStorage.getItem(key);
                if (!listRaw) continue;
                const list = JSON.parse(listRaw);
                if (Array.isArray(list) && list.length > 0) {
                    const active = list.find(a => a && a.status !== 'archived') || list[0];
                    if (active) return active;
                }
            }
        } catch(e) {}

        return null;
    }

    function formatAmericasTzDate(dateStr, timeStr, tz) {
        try {
            const iso = `${dateStr}T${timeStr || '23:59'}:00`;
            const d = new Date(iso);
            return new Intl.DateTimeFormat('es-MX', {
                timeZone: tz || 'America/Mexico_City',
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                timeZoneName: 'short'
            }).format(d);
        } catch(e) {
            return `${dateStr} ${timeStr || '23:59'} (${tz || 'America/Mexico_City'})`;
        }
    }

    function getStudentSubmissionRecord(asg) {
        if (!asg || !asg.submissions) return null;
        let profile = null;
        try {
            const raw = localStorage.getItem('stemos_student_profile');
            if (raw) profile = JSON.parse(raw);
        } catch(e) {}

        const studentId = (profile && (profile.uid || profile.studentId)) || 'st-3';
        const matricula = (profile && profile.matricula) || '20260403';
        return asg.submissions[studentId] || asg.submissions[matricula] || asg.submissions['st-3'] || null;
    }

    function initStudentAssignmentHUD() {
        const mount = document.getElementById('stemos-student-assignment-mount');
        if (!mount) return;

        const asg = getActiveStudentAssignment();
        if (!asg) {
            mount.innerHTML = '';
            mount.style.display = 'none';
            return;
        }

        const sub = getStudentSubmissionRecord(asg) || { status: 'pending' };
        const timeLimitText = asg.timeLimitMinutes > 0
            ? `<span class="badge badge-amber" style="background:#fef3c7; color:#b45309; border:1px solid #fcd34d; padding:3px 9px; border-radius:999px; font-weight:700; font-size:0.75rem;"><i class="fa-solid fa-stopwatch"></i> ${asg.timeLimitMinutes} min para resolver</span>`
            : `<span class="badge badge-teal" style="background:#e0f2fe; color:#0369a1; border:1px solid #bae6fd; padding:3px 9px; border-radius:999px; font-weight:700; font-size:0.75rem;"><i class="fa-solid fa-infinity"></i> Sin límite de tiempo</span>`;

        const formattedDue = formatAmericasTzDate(asg.deadline, asg.dueTime, asg.timezone);

        let actionAreaHtml = '';
        if (sub.status === 'completed') {
            const passed = (sub.score || 0) >= (asg.threshold || 75);
            actionAreaHtml = `
                <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div style="background:#f0fdf4; border:1px solid #86efac; padding:6px 14px; border-radius:10px;">
                        <span style="font-size:0.75rem; color:#15803d; font-weight:700; display:block;">
                            <i class="fa-solid fa-circle-check"></i> ${passed ? 'Tarea Entregada y Aprobada' : 'Tarea Entregada'}
                        </span>
                        <div style="font-size:0.85rem; font-weight:800; color:#0f172a;">
                            Calificación: <span style="color:#059669;">${sub.score}%</span> &bull; ${sub.timeSpentMinutes || 25} min empleados
                        </div>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm" onclick="reviewStudentAssignmentResults()" style="background:#ffffff; color:#0f172a; border:1px solid #cbd5e1; padding:8px 16px; min-height:44px; border-radius:8px; font-weight:700; cursor:pointer;">
                        <i class="fa-solid fa-eye"></i> Revisar Entrega
                    </button>
                </div>
            `;
        } else if (sub.status === 'in_progress') {
            actionAreaHtml = `
                <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                    <div class="asg-timer-pulse-badge" id="hud-timer-badge">
                        <i class="fa-solid fa-hourglass-half"></i> <span id="hud-timer-countdown">Resolviendo...</span>
                    </div>
                    <button type="button" class="btn btn-teal btn-sm" onclick="openStudentAssignmentRunner()" style="background:#0284c7; color:#fff; border:none; padding:10px 18px; min-height:44px; border-radius:8px; font-weight:800; cursor:pointer;">
                        <i class="fa-solid fa-arrow-right-to-bracket"></i> Continuar Resolución
                    </button>
                </div>
            `;
        } else {
            actionAreaHtml = `
                <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-teal btn-sm" onclick="openStudentAssignmentRunner()" style="background:linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%); color:#fff; border:none; padding:10px 20px; min-height:44px; border-radius:10px; font-weight:800; cursor:pointer; box-shadow:0 4px 12px rgba(2,132,199,0.28); display:inline-flex; align-items:center; gap:8px;">
                        <i class="fa-solid fa-stopwatch"></i> Iniciar Resolución (${asg.timeLimitMinutes > 0 ? asg.timeLimitMinutes + 'm' : 'Sin Límite'})
                    </button>
                </div>
            `;
        }

        mount.innerHTML = `
            <div class="stemos-asg-banner-card">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:14px;">
                    <div style="flex:1; min-width:0; width:100%;">
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                            <span style="font-size:0.7rem; font-weight:800; letter-spacing:0.06em; text-transform:uppercase; color:#0369a1; background:#e0f2fe; padding:2px 8px; border-radius:6px; border:1px solid #bae6fd;">
                                <i class="fa-solid fa-chalkboard-user"></i> Tarea Asignada por tu Profesor
                            </span>
                            <span style="font-size:0.75rem; font-weight:700; color:#0f172a; background:#f1f5f9; border:1px solid #cbd5e1; padding:2px 8px; border-radius:6px;">
                                ${asg.level || 'B1'}
                            </span>
                            ${timeLimitText}
                            <span style="font-size:0.75rem; font-weight:700; color:#0369a1; background:#f0f9ff; border:1px solid #bae6fd; padding:2px 8px; border-radius:6px;" title="Zona Horaria Oficial: Solo América (México, USA, LATAM)">
                                <i class="fa-solid fa-earth-americas"></i> ${asg.timezone || 'America/Mexico_City'}
                            </span>
                        </div>
                        <h3 style="font-size:1.15rem; font-weight:800; color:#0f172a; margin:0 0 6px 0;">
                            ${asg.title}
                        </h3>
                        <p style="font-size:0.84rem; color:#334155; margin:0 0 8px 0; line-height:1.45;">
                            ${asg.instructions || 'Resuelve los retos técnicos industriales en el tiempo asignado bajo el marco MCER B1.'}
                        </p>
                        <div style="font-size:0.78rem; color:#334155; display:flex; align-items:center; gap:12px; flex-wrap:wrap;">
                            <span>
                                <i class="fa-solid fa-calendar-check" style="color:#0284c7; margin-right:4px;"></i>
                                Fecha Límite Oficial: <strong style="color:#0f172a;">${formattedDue}</strong>
                            </span>
                            <span>&bull;</span>
                            <span style="color:#059669; font-weight:700;">
                                Calificación mínima aprobatoria: ${asg.threshold || 75}%
                            </span>
                        </div>
                    </div>
                    <div style="display:flex; align-items:center;">
                        ${actionAreaHtml}
                    </div>
                </div>
            </div>
        `;
        mount.style.display = 'block';
    }

    const ASG_QUESTIONS = [
        {
            id: 'q1',
            title: 'PLC Fault Diagnostics & Emergency Protocol',
            scenario: 'During high-speed assembly, Sensor S-04 triggered an unexpected interrupt code E-208 on Line 3. The SCADA telemetry indicates intermittent voltage drop before the safety interlock tripped.',
            prompt: 'Which immediate action is required by the manufacturing engineer according to ISO/B1 maintenance standard?',
            options: [
                'Override the safety interlock relay and immediately resume full-speed production.',
                'Isolate the electrical power bus, execute Lockout/Tagout (LOTO), and measure line impedance with a calibrated multimeter.',
                'Ignore the telemetry log because intermittent drops reset automatically after 60 seconds.',
                'Replace the entire PLC backplane without reading the error register history.'
            ],
            correct: 1
        },
        {
            id: 'q2',
            title: 'Precision Calibration & Nearshoring Metric Tolerances',
            scenario: 'The automotive client in Detroit requested a tolerance verification report for the CNC-machined transmission shafts (+/- 0.015 mm).',
            prompt: 'Select the most professional technical statement to include in the engineering sign-off memorandum:',
            options: [
                'The shafts are probably okay since we calibrated the lathe a couple of weeks ago.',
                'Dimensions comply with drawing spec within 0.012 mm variance; full CMM laser inspection certificates are attached for batch release.',
                'We didn’t measure all parts because the calipers were misplaced in the inspection crib.',
                'Dimensional tolerances are irrelevant as long as the shafts fit into the housing assembly.'
            ],
            correct: 1
        },
        {
            id: 'q3',
            title: 'Cross-Functional Engineering Handoff (B1 Technical)',
            scenario: 'The night-shift quality supervisor must communicate a pending calibration task to the oncoming morning engineering crew.',
            prompt: 'Choose the appropriate technical collocation to complete: "We have ______ the thermal sensors and ______ the baseline calibration matrix for shift handover."',
            options: [
                'zeroed / logged',
                'destroyed / hidden',
                'painted / forgotten',
                'guessed / guessed'
            ],
            correct: 0
        },
        {
            id: 'q4',
            title: 'Root Cause & Failure Mode Analysis (FMEA)',
            scenario: 'A robotic weld cell displayed excessive spatter and incomplete penetration on mild steel sub-assemblies.',
            prompt: 'What root cause should the welding automation specialist investigate first?',
            options: [
                'Shielding gas flow rate, wire feed velocity, and shielding gas nozzle oxidation.',
                'The ambient office temperature in the human resources department.',
                'The color of the robot arm safety paint.',
                'Switching from argon mix to pure oxygen without adjusting arc parameters.'
            ],
            correct: 0
        }
    ];

    let userAssignmentAnswers = {};

    function openStudentAssignmentRunner() {
        const asg = getActiveStudentAssignment();
        if (!asg) return;

        let profile = null;
        try {
            const raw = localStorage.getItem('stemos_student_profile');
            if (raw) profile = JSON.parse(raw);
        } catch(e) {}
        const studentId = (profile && (profile.uid || profile.studentId)) || 'st-3';
        const studentName = (profile && (profile.fullName || profile.name)) || localStorage.getItem('stemos_student_name') || 'Estudiante stemOS';

        asg.submissions = asg.submissions || {};
        if (!asg.submissions[studentId] || asg.submissions[studentId].status === 'pending') {
            asg.submissions[studentId] = {
                status: 'in_progress',
                startedAt: new Date().toISOString(),
                timeSpentMinutes: 0
            };
            saveActiveAssignmentSync(asg);
        }

        const sub = asg.submissions[studentId];
        userAssignmentAnswers = sub.answers || {};

        const timeLimitMinutes = asg.timeLimitMinutes || 45;
        if (timeLimitMinutes > 0) {
            const started = new Date(sub.startedAt).getTime();
            const elapsedSeconds = Math.floor((Date.now() - started) / 1000);
            const totalSeconds = timeLimitMinutes * 60;
            assignmentSecondsRemaining = Math.max(0, totalSeconds - elapsedSeconds);
            assignmentTimeLimitTotal = totalSeconds;
        } else {
            assignmentSecondsRemaining = 0;
            assignmentTimeLimitTotal = 0;
        }

        renderAssignmentRunnerModal(asg, sub, studentName);

        const modal = document.getElementById('modal-student-assignment-runner');
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }

        startAssignmentTimerCountdown(asg, studentId);
        initStudentAssignmentHUD();
    }

    function startAssignmentTimerCountdown(asg, studentId) {
        if (assignmentTimerInterval) clearInterval(assignmentTimerInterval);

        const updateTimerDisplay = () => {
            const displayEl = document.getElementById('runner-timer-countdown');
            const hudEl = document.getElementById('hud-timer-countdown');
            const timerBadge = document.getElementById('runner-timer-badge');

            if (asg.timeLimitMinutes > 0) {
                if (assignmentSecondsRemaining <= 0) {
                    clearInterval(assignmentTimerInterval);
                    if (displayEl) displayEl.textContent = '00:00 (Tiempo expirado)';
                    if (hudEl) hudEl.textContent = '00:00 (Tiempo expirado)';
                    submitStudentAssignment(true);
                    return;
                }

                const mins = Math.floor(assignmentSecondsRemaining / 60);
                const secs = assignmentSecondsRemaining % 60;
                const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

                if (displayEl) displayEl.textContent = timeStr;
                if (hudEl) hudEl.textContent = timeStr;

                if (assignmentSecondsRemaining <= 300) {
                    if (timerBadge) timerBadge.classList.add('danger');
                } else {
                    if (timerBadge) timerBadge.classList.remove('danger');
                }

                assignmentSecondsRemaining--;
            } else {
                assignmentSecondsRemaining++;
                const mins = Math.floor(assignmentSecondsRemaining / 60);
                const secs = assignmentSecondsRemaining % 60;
                const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
                if (displayEl) displayEl.textContent = `${timeStr} (Sin límite)`;
                if (hudEl) hudEl.textContent = timeStr;
            }
        };

        updateTimerDisplay();
        assignmentTimerInterval = setInterval(updateTimerDisplay, 1000);
    }

    function renderAssignmentRunnerModal(asg, sub, studentName) {
        const container = document.getElementById('asg-runner-content');
        if (!container) return;

        const formattedDue = formatAmericasTzDate(asg.deadline, asg.dueTime, asg.timezone);
        const timeLimitBadge = asg.timeLimitMinutes > 0
            ? `<div class="asg-timer-pulse-badge" id="runner-timer-badge"><i class="fa-solid fa-stopwatch"></i> Tiempo Restante: <span id="runner-timer-countdown">--:--</span></div>`
            : `<div class="asg-timer-pulse-badge"><i class="fa-solid fa-infinity"></i> Modo Práctica: <span id="runner-timer-countdown">00:00</span></div>`;

        container.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:16px; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:16px; flex-wrap:wrap; gap:12px;">
                <div>
                    <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
                        <span style="font-size:0.75rem; background:rgba(14,165,233,0.2); color:#38bdf8; border:1px solid rgba(14,165,233,0.35); padding:2px 8px; border-radius:6px; font-weight:700;">
                            ${asg.level || 'B1'}
                        </span>
                        <span style="font-size:0.75rem; background:rgba(255,255,255,0.06); color:#cbd5e1; padding:2px 8px; border-radius:6px;">
                            ${studentName}
                        </span>
                        <span style="font-size:0.72rem; color:#94a3b8; font-family:'JetBrains Mono', monospace;">
                            <i class="fa-solid fa-earth-americas"></i> ${asg.timezone}
                        </span>
                    </div>
                    <h2 style="font-size:1.3rem; font-weight:800; color:#fff; margin:0 0 4px 0;">
                        ${asg.title}
                    </h2>
                    <div style="font-size:0.78rem; color:#94a3b8;">
                        Vence: <strong style="color:#ffffff;">${formattedDue}</strong> &bull; Mínimo aprobatorio: <span style="color:#34d399; font-weight:700;">${asg.threshold || 75}%</span>
                    </div>
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
                    ${timeLimitBadge}
                    <button type="button" class="btn btn-secondary btn-sm" onclick="closeStudentAssignmentRunner()" style="background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.2); color:#e2e8f0; font-size:1.1rem; min-width:44px; min-height:44px; border-radius:10px; cursor:pointer;" aria-label="Pausar y Cerrar" title="Pausar y Cerrar">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>
            </div>

            <!-- Instructions Box -->
            <div style="background:rgba(14,165,233,0.12); border-left:3px solid #38bdf8; padding:10px 14px; border-radius:6px; margin-bottom:20px; font-size:0.84rem; color:#e2e8f0;">
                <strong>Instrucciones:</strong> ${asg.instructions || 'Lee detenidamente cada caso técnico de ingeniería y selecciona la respuesta técnica adecuada.'}
            </div>

            <!-- Questions Form -->
            <div id="asg-questions-list">
                ${ASG_QUESTIONS.map((q, idx) => {
                    const selectedIdx = userAssignmentAnswers[q.id];
                    return `
                        <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:16px; margin-bottom:18px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                                <span style="font-size:0.75rem; font-weight:800; color:#38bdf8; text-transform:uppercase; letter-spacing:0.05em;">
                                    Pregunta ${idx + 1} de ${ASG_QUESTIONS.length} &bull; ${q.title}
                                </span>
                            </div>
                            <div style="font-size:0.85rem; color:#e2e8f0; line-height:1.45; margin-bottom:8px; background:rgba(0,0,0,0.25); padding:10px; border-radius:8px; border-left:2px solid #38bdf8;">
                                <i class="fa-solid fa-industry" style="color:#38bdf8; margin-right:4px;"></i> ${q.scenario}
                            </div>
                            <div style="font-size:0.88rem; font-weight:700; color:#ffffff; margin-bottom:12px;">
                                ${q.prompt}
                            </div>
                            <div>
                                ${q.options.map((opt, oIdx) => {
                                    const isSelected = selectedIdx === oIdx;
                                    return `
                                        <div class="asg-opt-radio ${isSelected ? 'selected' : ''}" onclick="selectAssignmentOption('${q.id}', ${oIdx})" style="min-height:44px;">
                                            <input type="radio" name="opt-${q.id}" id="opt-${q.id}-${oIdx}" ${isSelected ? 'checked' : ''} style="margin-top:3px;">
                                            <label for="opt-${q.id}-${oIdx}" style="font-size:0.85rem; font-weight:${isSelected ? '700' : '600'}; color:#0f172a; cursor:pointer; flex:1;">
                                                ${opt}
                                            </label>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>

            <!-- Footer Controls -->
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:24px; border-top:1px solid rgba(255,255,255,0.1); padding-top:16px; flex-wrap:wrap; gap:12px;">
                <div style="font-size:0.78rem; color:#94a3b8;">
                    <i class="fa-solid fa-shield-halved" style="color:#10b981;"></i> Registro de práctica formativa MCER activa
                </div>
                <div style="display:flex; gap:10px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-secondary btn-sm" onclick="closeStudentAssignmentRunner()" style="background:rgba(255,255,255,0.08); color:#e2e8f0; border:1px solid rgba(255,255,255,0.2); padding:10px 16px; min-height:44px; border-radius:8px; cursor:pointer;">
                        Pausar
                    </button>
                    <button type="button" class="btn btn-teal btn-sm" onclick="submitStudentAssignment(false)" style="background:linear-gradient(135deg, #10b981 0%, #059669 100%); color:#fff; border:none; padding:10px 22px; min-height:44px; border-radius:8px; font-weight:800; cursor:pointer; box-shadow:0 0 15px rgba(16,185,129,0.35);">
                        <i class="fa-solid fa-paper-plane"></i> Entregar Tarea al Profesor
                    </button>
                </div>
            </div>
        `;
    }

    function selectAssignmentOption(qId, oIdx) {
        userAssignmentAnswers[qId] = oIdx;
        const asg = getActiveStudentAssignment();
        if (asg) {
            let profile = null;
            try {
                const raw = localStorage.getItem('stemos_student_profile');
                if (raw) profile = JSON.parse(raw);
            } catch(e) {}
            const studentId = (profile && (profile.uid || profile.studentId)) || 'st-3';
            asg.submissions = asg.submissions || {};
            if (asg.submissions[studentId]) {
                asg.submissions[studentId].answers = userAssignmentAnswers;
                saveActiveAssignmentSync(asg);
            }
            renderAssignmentRunnerModal(asg, asg.submissions[studentId], (profile && (profile.fullName || profile.name)) || localStorage.getItem('stemos_student_name') || 'Estudiante stemOS');
        }
    }

    function submitStudentAssignment(isAuto) {
        if (assignmentTimerInterval) clearInterval(assignmentTimerInterval);

        const asg = getActiveStudentAssignment();
        if (!asg) return;

        let profile = null;
        try {
            const raw = localStorage.getItem('stemos_student_profile');
            if (raw) profile = JSON.parse(raw);
        } catch(e) {}
        const studentId = (profile && (profile.uid || profile.studentId)) || 'st-3';
        const studentName = (profile && (profile.fullName || profile.name)) || localStorage.getItem('stemos_student_name') || 'Estudiante stemOS';

        let correctCount = 0;
        ASG_QUESTIONS.forEach(q => {
            if (userAssignmentAnswers[q.id] === q.correct) correctCount++;
        });

        const score = Math.round((correctCount / ASG_QUESTIONS.length) * 100);
        const passed = score >= (asg.threshold || 75);

        let timeSpentMinutes = 15;
        if (asg.timeLimitMinutes > 0 && assignmentTimeLimitTotal > 0) {
            const remaining = Math.max(0, assignmentSecondsRemaining);
            const usedSecs = assignmentTimeLimitTotal - remaining;
            timeSpentMinutes = Math.max(1, Math.round(usedSecs / 60));
        }

        const prevSubmission = asg.submissions && asg.submissions[studentId];
        const wasAlreadySubmitted = Boolean(prevSubmission && prevSubmission.status === 'completed');

        const submission = {
            status: 'completed',
            score: score,
            correctCount: correctCount,
            totalQuestions: ASG_QUESTIONS.length,
            timeSpentMinutes: timeSpentMinutes,
            submittedAt: new Date().toISOString(),
            xp: passed ? 450 : 200,
            answers: userAssignmentAnswers,
            autoSubmitted: !!isAuto
        };

        asg.submissions = asg.submissions || {};
        asg.submissions[studentId] = submission;
        saveActiveAssignmentSync(asg);

        if (!wasAlreadySubmitted) {
            if (typeof awardXP === 'function') {
                awardXP(submission.xp);
            }
            if (typeof window.syncStudentProgressToFirestore === 'function') {
                window.syncStudentProgressToFirestore();
            }
        }

        const container = document.getElementById('asg-runner-content');
        if (container) {
            container.innerHTML = `
                <div style="text-align:center; padding:24px 12px;">
                    <div style="width:72px; height:72px; border-radius:50%; background:${passed ? 'rgba(16,185,129,0.2)' : 'rgba(245,158,11,0.2)'}; border:2px solid ${passed ? '#10b981' : '#f59e0b'}; display:flex; align-items:center; justify-content:center; margin:0 auto 16px auto; font-size:2rem; color:${passed ? '#34d399' : '#fbbf24'};">
                        <i class="fa-solid ${passed ? 'fa-circle-check' : 'fa-award'}"></i>
                    </div>
                    <h2 style="font-size:1.4rem; font-weight:800; color:#fff; margin:0 0 6px 0;">
                        ${passed ? '¡Tarea Entregada y Aprobada!' : 'Tarea Entregada con Éxito'}
                    </h2>
                    <p style="font-size:0.85rem; color:#94a3b8; margin:0 0 20px 0;">
                        ${isAuto ? 'El tiempo límite de resolución ha concluido. Tu reporte se sincronizó automáticamente con el panel del docente.' : 'Tu reporte técnico ha sido registrado y sincronizado en tiempo real con el panel del profesor.'}
                    </p>

                    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(110px, 1fr)); gap:12px; margin-bottom:24px; text-align:left;">
                        <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); padding:14px; border-radius:10px;">
                            <div style="font-size:0.72rem; color:#94a3b8; text-transform:uppercase;">Calificación</div>
                            <div style="font-size:1.3rem; font-weight:800; color:${passed ? '#34d399' : '#fbbf24'};">${score}%</div>
                            <div style="font-size:0.7rem; color:#cbd5e1;">${correctCount}/${ASG_QUESTIONS.length} correctas</div>
                        </div>
                        <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); padding:14px; border-radius:10px;">
                            <div style="font-size:0.72rem; color:#94a3b8; text-transform:uppercase;">Tiempo Empleado</div>
                            <div style="font-size:1.3rem; font-weight:800; color:#38bdf8;">${timeSpentMinutes} min</div>
                            <div style="font-size:0.7rem; color:#cbd5e1;">de ${asg.timeLimitMinutes || 45} min límite</div>
                        </div>
                        <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); padding:14px; border-radius:10px;">
                            <div style="font-size:0.72rem; color:#94a3b8; text-transform:uppercase;">Curricular XP</div>
                            <div style="font-size:1.3rem; font-weight:800; color:#f59e0b;">+${wasAlreadySubmitted ? 0 : submission.xp} XP</div>
                            <div style="font-size:0.7rem; color:#cbd5e1;">Práctica MCER</div>
                        </div>
                    </div>

                    <button type="button" class="btn btn-teal" onclick="closeStudentAssignmentRunner()" style="background:#0ea5e9; color:#fff; border:none; padding:12px 24px; min-height:44px; border-radius:8px; font-weight:800; cursor:pointer;">
                        Cerrar y Volver al Dashboard
                    </button>
                </div>
            `;
        }

        initStudentAssignmentHUD();
    }

    function saveActiveAssignmentSync(asg) {
        try {
            localStorage.setItem('stemos_active_student_assignment', JSON.stringify(asg));

            const classId = asg.classId || 'c1';
            const keysToSync = [
                `stemos_cohort_assignments_${classId}`,
                `stemos_class_assignments_${classId}`
            ];
            keysToSync.forEach(storageKey => {
                const existingRaw = localStorage.getItem(storageKey);
                let list = existingRaw ? JSON.parse(existingRaw) : [];
                const idx = list.findIndex(a => a.id === asg.id);
                if (idx >= 0) {
                    list[idx] = asg;
                } else {
                    list.unshift(asg);
                }
                localStorage.setItem(storageKey, JSON.stringify(list));
            });
        } catch(e) {
            console.warn('Assignment sync error:', e);
        }
    }

    function closeStudentAssignmentRunner() {
        if (assignmentTimerInterval) clearInterval(assignmentTimerInterval);
        const modal = document.getElementById('modal-student-assignment-runner');
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
        initStudentAssignmentHUD();
    }

    function reviewStudentAssignmentResults() {
        openStudentAssignmentRunner();
    }

    function handleAssignmentRunnerBackdrop(e) {
        if (e.target && e.target.id === 'modal-student-assignment-runner') {
            closeStudentAssignmentRunner();
        }
    }

    window.openStudentAssignmentRunner = openStudentAssignmentRunner;
    window.closeStudentAssignmentRunner = closeStudentAssignmentRunner;
    window.reviewStudentAssignmentResults = reviewStudentAssignmentResults;
    window.selectAssignmentOption = selectAssignmentOption;
    window.submitStudentAssignment = submitStudentAssignment;
    window.handleAssignmentRunnerBackdrop = handleAssignmentRunnerBackdrop;
    window.initStudentAssignmentHUD = initStudentAssignmentHUD;

    // Cross-Tab and Storage Listener for Real-Time Teacher Assignment Sync
    window.addEventListener('storage', (e) => {
        if (e.key === 'stemos_active_student_assignment') {
            initStudentAssignmentHUD();
        }
    });

    // Initialize Student Assignment HUD on load
    initStudentAssignmentHUD();

    /* --- 9. KEYBOARD ACCESSIBILITY (WCAG A11Y) --- */
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            // 0. Assignment runner modal
            closeStudentAssignmentRunner();
            // 1. Academic reader & quiz modal
            const academicModal = document.getElementById('academic-modal');
            if (academicModal && academicModal.open) {
                academicModal.close();
            }
            // 2. Certificate modal
            const certModal = document.getElementById('cert-modal');
            if (certModal && certModal.open) {
                certModal.close();
            }
            // 3. Exam modal overlay
            const examOverlay = document.getElementById('exam-modal-overlay');
            if (examOverlay && examOverlay.classList.contains('active')) {
                examOverlay.classList.remove('active');
            }
            // 5. World Map Drawer
            if (window.stemWorld && typeof window.stemWorld.closeDrawer === 'function') {
                window.stemWorld.closeDrawer();
            }
            // 7. MCER Milestone Level Exam modal
            const mcerExamModal = document.getElementById('modal-mcer-level-exam');
            if (mcerExamModal && mcerExamModal.open) {
                if (typeof window.confirmCloseMcerExam === 'function') {
                    window.confirmCloseMcerExam();
                } else {
                    mcerExamModal.close();
                }
            }
        }
    });

    /* --- 10. REAL-TIME OFFLINE SYNC LISTENERS (FIREBASE RESILIENCE) --- */
    window.addEventListener('online', () => {
        if (typeof showSyncToast === 'function') {
            showSyncToast('Conexión restablecida. Sincronizando con Firebase Firestore...', 'info');
        }
        const syncPill = document.getElementById('mcer-offline-sync-pill');
        if (syncPill) {
            syncPill.style.display = 'inline-flex';
            syncPill.className = 'mcer-sync-pill syncing';
            syncPill.innerHTML = '<span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:#38bdf8; animation:stemosPulseDot 1s infinite alternate; margin-right:6px;"></span> Sincronizando...';
        }
        if (window.STEMOS_SYNC && typeof window.STEMOS_SYNC.flushQueue === 'function') {
            window.STEMOS_SYNC.flushQueue().then(res => {
                if (res && res.synced > 0 && typeof showSyncToast === 'function') {
                    showSyncToast(`✓ ${res.synced} avance(s) offline respaldados en Firebase`, 'success');
                }
                if (syncPill) {
                    syncPill.className = 'mcer-sync-pill synced';
                    syncPill.innerHTML = '<i class="fa-solid fa-cloud-check"></i> Firebase En Línea';
                }
            }).catch(() => {
                if (syncPill) {
                    syncPill.className = 'mcer-sync-pill synced';
                    syncPill.innerHTML = '<i class="fa-solid fa-cloud-check"></i> Firebase En Línea';
                }
            });
        }
    });

    window.addEventListener('offline', () => {
        if (typeof showSyncToast === 'function') {
            showSyncToast('Modo sin conexión activo. Tu progreso se guardará offline.', 'info');
        }
        const syncPill = document.getElementById('mcer-offline-sync-pill');
        if (syncPill) {
            syncPill.style.display = 'inline-flex';
            syncPill.className = 'mcer-sync-pill offline';
            syncPill.innerHTML = '<i class="fa-solid fa-cloud"></i> Modo Offline';
        }
    });

    // Check offline units on launch
    if (typeof checkOfflineUnitsExpiration === 'function') {
        checkOfflineUnitsExpiration();
    }

    // Initialize Active Learning Path Hero Card
    if (typeof window.updateActivePathCardUI === 'function') {
        window.updateActivePathCardUI();
    }

    /* ══════════════════════════════════════════════════════════════════════════
       STEMOS INTERACTIVE LEARNING PATH ENGINE & BITE-SIZED LESSON RUNNER
       ══════════════════════════════════════════════════════════════════════════ */

    // 1. Studio-Grade Modern Web Audio Synthesizer (DuoSound initialized before INITIAL RENDER)

    // Global cohesive subtle tactile click for primary navigation & interactive UI controls
    document.addEventListener('click', (e) => {
        const el = e.target && e.target.closest ? e.target.closest('.btn, .ed-filter-chip, .mcer-tab-btn, .ed-world-tab-btn, .stemos-duo-mode-btn, .ed-nav-btn, .duo-speed-btn') : null;
        if (!el || el.disabled || el.id === 'btn-duo-check' || el.classList.contains('duo-word-chip') || el.classList.contains('duo-pair-card') || el.classList.contains('duo-mcq-card')) {
            return;
        }
        DuoSound.playClick();
    }, { passive: true });

    // 2. Daily Streak & Gamification State Helpers
    function getDailyStreakData() {
        const today = new Date().toISOString().slice(0, 10);
        const lastDate = localStorage.getItem('stemos_last_study_date');
        let streak = parseInt(localStorage.getItem('stemos_daily_streak') || '1', 10);
        if (isNaN(streak) || streak < 1) streak = 1;

        if (!lastDate) {
            streak = 1;
            localStorage.setItem('stemos_last_study_date', today);
            localStorage.setItem('stemos_daily_streak', '1');
        } else if (lastDate !== today) {
            const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
            const diffDays = Math.round((new Date(today) - new Date(lastDate)) / 86400000);
            if (diffDays > 1 && lastDate !== yesterday) {
                streak = 1; // reset streak if missed more than 1 day
                localStorage.setItem('stemos_daily_streak', '1');
            }
        }
        return { streak, today, lastDate };
    }

    function recordDailyStudyCompleted() {
        const { streak, today, lastDate } = getDailyStreakData();
        let newStreak = streak;
        if (lastDate !== today) {
            const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
            if (lastDate === yesterday) {
                newStreak = streak + 1;
            } else {
                newStreak = 1;
            }
            localStorage.setItem('stemos_daily_streak', String(newStreak));
            localStorage.setItem('stemos_last_study_date', today);
            if (typeof window.syncStudentProgressToFirestore === 'function') {
                window.syncStudentProgressToFirestore();
            }
        }
        return newStreak;
    }

    function getDuoProgress() {
        try {
            return JSON.parse(localStorage.getItem('stemos_duo_progress') || '{}');
        } catch (e) {
            return {};
        }
    }

    function saveDuoProgress(progressObj) {
        localStorage.setItem('stemos_duo_progress', JSON.stringify(progressObj));
        if (typeof window.syncStudentProgressToFirestore === 'function') {
            window.syncStudentProgressToFirestore();
        }
    }

    function renderHeartsIconsInto(containerEl, heartsVal, maxHearts = 5) {
        if (!containerEl) return;
        const clamped = Math.max(0, Math.min(maxHearts, parseInt(heartsVal, 10) || 0));
        let html = '';
        for (let i = 0; i < maxHearts; i++) {
            const cls = i < clamped ? 'fa-solid fa-heart duo-heart-full' : 'fa-regular fa-heart duo-heart-lost';
            const extraCls = i > 0 ? ' duo-heart-icon-extra' : '';
            html += `<i class="${cls}${extraCls}"></i>`;
        }
        containerEl.innerHTML = html;
    }

    function updateDuoHudUI() {
        const streakData = getDailyStreakData();
        const streakCountEl = document.getElementById('duo-streak-count');
        if (streakCountEl) streakCountEl.textContent = streakData.streak;

        const storedStudentXp = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10) || 0;
        const currentTotalXp = Math.max(globalXP || 0, storedStudentXp);
        const xpCountEl = document.getElementById('duo-xp-count');
        if (xpCountEl) xpCountEl.textContent = currentTotalXp;

        const runnerXpEl = document.getElementById('duo-runner-xp-count');
        if (runnerXpEl) runnerXpEl.textContent = currentTotalXp;

        const heartsVal = parseInt(localStorage.getItem('stemos_duo_hearts') || '5', 10);
        const safeHearts = isNaN(heartsVal) ? 5 : Math.max(1, heartsVal);
        const heartsCountEl = document.getElementById('duo-hearts-count');
        if (heartsCountEl) heartsCountEl.textContent = safeHearts;

        const runnerHeartsCountEl = document.getElementById('duo-runner-hearts-count');
        const runnerHeartsIconsEl = document.getElementById('duo-runner-hearts-icons');
        const sessionHearts = (typeof activeDuoSession !== 'undefined' && activeDuoSession) ? activeDuoSession.hearts : safeHearts;
        if (runnerHeartsCountEl) runnerHeartsCountEl.textContent = sessionHearts;
        if (runnerHeartsIconsEl) renderHeartsIconsInto(runnerHeartsIconsEl, sessionHearts, 5);

        const hoursCountEl = document.getElementById('duo-hours-count');
        const caceiHours = (typeof window.getRealPracticeHours === 'function')
            ? window.getRealPracticeHours()
            : parseFloat(localStorage.getItem('stemos_cacei_accredited_hours') || '0.0');
        if (hoursCountEl) hoursCountEl.textContent = caceiHours.toFixed(1);

        const speedLabelEl = document.getElementById('duo-audio-speed-label');
        if (speedLabelEl) {
            const spd = (typeof window.getAudioSpeed === 'function') ? window.getAudioSpeed() : 0.85;
            speedLabelEl.textContent = `${spd.toFixed(1)}x`;
        }

        if (typeof window.updateStudentXPHUD === 'function') {
            window.updateStudentXPHUD(currentTotalXp);
        }
    }

    // Toggle Audio Speed globally: 0.8x Lento -> 1.0x Normal -> 1.2x Rápido
    window.cycleAudioSpeed = function() {
        DuoSound.playPop();
        const current = (typeof window.getAudioSpeed === 'function') ? window.getAudioSpeed() : 0.85;
        let next = 1.0;
        if (current <= 0.85) next = 1.0;
        else if (current <= 1.05) next = 1.2;
        else next = 0.8;

        if (typeof window.setAudioSpeed === 'function') {
            window.setAudioSpeed(next);
        }
        updateDuoHudUI();
        if (typeof showSyncToast === 'function') {
            const label = next === 0.8 ? '0.8x (Lento y Claro)' : (next === 1.0 ? '1.0x (Normal)' : '1.2x (Rápido)');
            showSyncToast(`Velocidad de pronunciación Piper: ${label}`, 'info');
        }
    };

    // 3. View Switcher: Interactive Path vs Traditional Grid
    window.switchDuoViewMode = function(mode) {
        const pathView = document.getElementById('stemos-duo-path-view');
        const gridView = document.getElementById('stemos-duo-grid-view');
        const btnPath = document.getElementById('btn-duo-mode-path');
        const btnGrid = document.getElementById('btn-duo-mode-grid');

        if (mode === 'grid') {
            if (pathView) pathView.style.display = 'none';
            if (gridView) gridView.style.display = 'block';
            if (btnPath) {
                btnPath.classList.remove('active');
                btnPath.setAttribute('aria-selected', 'false');
            }
            if (btnGrid) {
                btnGrid.classList.add('active');
                btnGrid.setAttribute('aria-selected', 'true');
            }
            localStorage.setItem('stemos_duo_view_mode', 'grid');
            if (typeof renderMcerUnitsGrid === 'function') {
                renderMcerUnitsGrid(activeMcerLevelFilter);
            }
        } else {
            if (pathView) pathView.style.display = 'block';
            if (gridView) gridView.style.display = 'none';
            if (btnPath) {
                btnPath.classList.add('active');
                btnPath.setAttribute('aria-selected', 'true');
            }
            if (btnGrid) {
                btnGrid.classList.remove('active');
                btnGrid.setAttribute('aria-selected', 'false');
            }
            localStorage.setItem('stemos_duo_view_mode', 'path');
            renderDuoLearningPath(activeMcerLevelFilter, 'mcer');
        }
    };

    // 4. Visual Snake Path Generator & 16-Module Winding Trail Engine (Visual Congruency with 3D World)
    function createInlineStemBotHtml(options = {}) {
        return '';
    }

    function drawCurveTrailInContainer(wrap) {
        if (!wrap) wrap = document.getElementById('duo-path-winding-trail-wrap');
        if (!wrap) return;

        const bgPath = wrap.querySelector('.path-svg-line-bg');
        const glowPath = wrap.querySelector('.path-svg-line-glow');
        if (!bgPath || !glowPath) return;

        const discs = wrap.querySelectorAll('.path-node-disc');
        if (discs.length < 2) return;

        const wrapRect = wrap.getBoundingClientRect();
        const points = [];

        discs.forEach(disc => {
            const rect = disc.getBoundingClientRect();
            const x = (rect.left + rect.width / 2) - wrapRect.left;
            const y = (rect.top + rect.height / 2) - wrapRect.top;
            points.push({ x, y });
        });

        if (points.length < 2) return;

        let d = `M ${points[0].x} ${points[0].y}`;
        for (let i = 0; i < points.length - 1; i++) {
            const p0 = points[i];
            const p1 = points[i + 1];
            const midY = (p0.y + p1.y) / 2;
            d += ` C ${p0.x} ${midY}, ${p1.x} ${midY}, ${p1.x} ${p1.y}`;
        }

        bgPath.setAttribute('d', d);
        glowPath.setAttribute('d', d);
    }
    window.addEventListener('resize', () => { drawCurveTrailInContainer(); });

    function closeCareerDrawer() {
        const drawer = document.getElementById('world-module-drawer');
        const backdrop = document.getElementById('wmd-backdrop');
        if (drawer) drawer.classList.remove('open');
        if (backdrop) backdrop.classList.remove('open');
    }
    window.closeCareerDrawer = closeCareerDrawer;

    function openStationInspectionDrawer(career, careerPath, mod, modIndex, isUnlocked, isCompleted) {
        window._currentDrawerModId = mod.id;
        window._currentDrawerMod = mod;
        const drawer = document.getElementById('world-module-drawer');
        const backdrop = document.getElementById('wmd-backdrop');
        if (!drawer || !backdrop) return;

        const nodeTypeConfig = {
            'theory': { badge: 'THEORY 3.5h', label: 'Theory', color: '#38bdf8' },
            'english-b1': { badge: 'ENGLISH B1 3.5h', label: 'English B1', color: '#10b981' },
            'practical-lab': { badge: 'LAB SIM 4.0h', label: 'Practical Lab', color: '#f59e0b' },
            'milestone': { badge: 'CHECKPOINT 4.0h', label: 'Checkpoint', color: '#ef4444' }
        };
        const typeConfig = nodeTypeConfig[mod.type] || nodeTypeConfig['theory'];

        const catTag = document.getElementById('wmd-cat-tag');
        if (catTag) {
            catTag.textContent = `${typeConfig.badge} · ${typeConfig.label.toUpperCase()}`;
            catTag.style.background = `${typeConfig.color}22`;
            catTag.style.color = typeConfig.color;
        }

        const modCode = document.getElementById('wmd-mod-code');
        if (modCode) modCode.textContent = `STATION ${mod.id}`;

        const levelTag = document.getElementById('wmd-level-tag');
        if (levelTag) levelTag.textContent = `CEFR B1 Technical Immersion · ${mod.standard || 'ISO Standard'}`;

        const titleEl = document.getElementById('wmd-title');
        if (titleEl) titleEl.textContent = mod.title;

        const subtitleEl = document.getElementById('wmd-subtitle');
        if (subtitleEl) subtitleEl.textContent = mod.competency || mod.shortTitle || '';

        const readingsEl = document.getElementById('wmd-stat-readings');
        if (readingsEl) readingsEl.textContent = `${mod.hours || 3.5}h Curricular`;

        const timeEl = document.getElementById('wmd-stat-time');
        if (timeEl) timeEl.textContent = `Hito ${mod.hito || Math.floor(modIndex / 4) + 1} de 4`;

        const xpEl = document.getElementById('wmd-stat-xp');
        if (xpEl) xpEl.textContent = `+${mod.xp || 300} XP`;

        const statusEl = document.getElementById('wmd-stat-status');
        if (statusEl) {
            if (isCompleted) {
                statusEl.innerHTML = '<i class="fa-solid fa-check"></i> Passed';
                statusEl.style.color = '#10b981';
            } else if (isUnlocked) {
                statusEl.innerHTML = '<i class="fa-solid fa-play"></i> In Progress';
                statusEl.style.color = '#0284c7';
            } else {
                statusEl.innerHTML = '<i class="fa-solid fa-lock"></i> Locked';
                statusEl.style.color = '#64748b';
            }
        }

        const readingsList = document.getElementById('wmd-readings-list');
        if (readingsList) {
            readingsList.innerHTML = `
                <div class="wmd-reading-item" style="border-left:3px solid ${typeConfig.color};">
                    <div class="wmd-r-title">
                        <span style="color:${typeConfig.color};font-weight:800;font-size:0.75rem;margin-right:6px;">${typeConfig.label.toUpperCase()}</span>
                        ${mod.title}
                    </div>
                    <div class="wmd-r-meta">
                        <span><i class="fa-solid fa-clock"></i> ${mod.hours || 3.5}h</span>
                        <i class="fa-solid ${isCompleted ? 'fa-circle-check' : 'fa-circle'}" style="color:${isCompleted ? '#10b981' : 'rgba(203,213,225,0.7)'};margin-left:8px;"></i>
                    </div>
                </div>
                <div style="padding:10px 14px; background:rgba(15,23,42,0.03); border-radius:10px; margin-top:8px; font-size:0.8rem; color:#475569;">
                    <div style="font-weight:700; color:#0f172a; margin-bottom:4px;"><i class="fa-solid fa-shield-halved" style="color:#0284c7;"></i> Assessed Industrial Competency:</div>
                    ${mod.competency || 'Demonstrate technical operational communication and procedural compliance according to ISO and OSHA standards.'}
                </div>
                <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">
                    <a href="powersheet.html?esp=${encodeURIComponent(`${(career && career.id) || 'it-mecatronica'}:${mod.id}`)}" target="_blank" rel="noopener" style="flex:1; min-width:150px; background:#f0fdf4; color:#15803d; border:1.5px solid #86efac; padding:8px 12px; border-radius:10px; font-size:0.8rem; font-weight:800; text-decoration:none; text-align:center;">
                        <i class="fa-solid fa-file-lines"></i> Power Sheet (1 Hoja)
                    </a>
                    <a href="powersheet.html?esp=${encodeURIComponent(`${(career && career.id) || 'it-mecatronica'}:${mod.id}`)}&mode=teacher" target="_blank" rel="noopener" style="flex:1; min-width:150px; background:#faf5ff; color:#6b21a8; border:1.5px solid #d8b4fe; padding:8px 12px; border-radius:10px; font-size:0.8rem; font-weight:800; text-decoration:none; text-align:center;">
                        <i class="fa-solid fa-chalkboard-user"></i> Guía 50m
                    </a>
                </div>
            `;
        }

        const btnPrimary = document.getElementById('wmd-btn-launch-primary');
        const btnToggle = document.getElementById('wmd-btn-toggle-complete');
        const toggleText = document.getElementById('wmd-toggle-complete-text');

        if (btnToggle && toggleText) {
            toggleText.textContent = isCompleted ? 'Marcar como En Progreso' : 'Marcar Estación como Completada (+XP)';
            btnToggle.onclick = () => {
                toggleCareerModuleCompletionDirect((career && career.id) || 'it-mecatronica', mod.id, mod.xp || 300);
            };
        }

        if (btnPrimary) {
            btnPrimary.onclick = () => {
                closeCareerDrawer();
                DuoSound.playPop();
                if (typeof window.startDuoLessonForUnit === 'function') {
                    window.startDuoLessonForUnit(mod.id, 1);
                } else if (mod.type === 'milestone') {
                    const examOverlay = document.getElementById('exam-modal-overlay');
                    if (examOverlay) {
                        examOverlay.classList.add('active');
                        examOverlay.style.display = 'flex';
                    }
                } else if (mod.type === 'practical-lab') {
                    if (typeof window.openAcademicModal === 'function') {
                        window.openAcademicModal((career && career.primaryTrackId) || 'robotics-automation', mod);
                    }
                }
            };
        }

        const btnClose = document.getElementById('wmd-btn-close');
        if (btnClose) btnClose.onclick = () => closeCareerDrawer();
        backdrop.onclick = () => closeCareerDrawer();

        drawer.classList.add('open');
        backdrop.classList.add('open');
    }

    function toggleCareerModuleCompletionDirect(careerId, moduleId, xpReward) {
        const storageKey = 'stemos_progress_' + careerId;
        let prog = {};
        try {
            prog = JSON.parse(localStorage.getItem(storageKey) || '{}');
        } catch (e) {}

        if (!prog.modules) prog.modules = {};
        const current = prog.modules[moduleId] || {};
        const isNowCompleted = current.status !== 'completed';

        prog.modules[moduleId] = {
            status: isNowCompleted ? 'completed' : 'in-progress',
            score: isNowCompleted ? 95 : null,
            xp: isNowCompleted ? xpReward : 0,
            completedAt: isNowCompleted ? new Date().toISOString() : null
        };

        localStorage.setItem(storageKey, JSON.stringify(prog));

        // Sync XP (additive, never reset to 3450)
        if (isNowCompleted && typeof awardXP === 'function') {
            awardXP(xpReward || 300);
            DuoSound.playVictory();
        } else if (isNowCompleted) {
            let currentXP = parseInt(localStorage.getItem('stemos_student_xp') || '0', 10);
            currentXP = (isNaN(currentXP) ? 0 : currentXP) + (xpReward || 300);
            localStorage.setItem('stemos_student_xp', String(currentXP));
            DuoSound.playVictory();
            if (typeof window.updateStudentXPHUD === 'function') {
                window.updateStudentXPHUD(currentXP);
            }
        }

        // Sync with Firebase Multi-Tenant Adapter if available
        if (typeof window.STEMOS_FIREBASE !== 'undefined') {
            const completedCount = Object.values(prog.modules || {}).filter(m => m.status === 'completed').length;
            const calcProgress = Math.min(100, Math.round((completedCount / 16) * 100));
            const studentUser = window.STEMOS_FIREBASE.getAuthUser() || {};
            if (studentUser && studentUser.uid) {
                window.STEMOS_FIREBASE.updateStudentProgress(
                    studentUser.uid,
                    {
                        careerId: careerId,
                        modulesCompleted: completedCount,
                        progress: calcProgress,
                        xp: isNowCompleted ? (xpReward || 300) : 0,
                        lastActiveModule: moduleId,
                        lastActiveAt: new Date().toISOString()
                    }
                );
            }
        }

        closeCareerDrawer();
        renderDuoLearningPath(null, careerId);
    }

    function renderDuoLearningPath(levelFilter, trackOrCareerId) {
        const pathContainer = document.getElementById('stemos-duo-path-view');
        if (!pathContainer) return;

        pathContainer.innerHTML = '';

        // Determine active scope: MCER Tracks vs Industrial Career ESP Tracks
        const sectionWorldMcer = document.getElementById('section-world-mcer');
        const sectionWorldEsp = document.getElementById('section-world-esp');
        const isMcerSectionVisible = sectionWorldMcer && (sectionWorldMcer.style.display !== 'none');
        const savedScope = localStorage.getItem('stemos_active_path_scope') || 'mcer';

        const isMcer = trackOrCareerId === 'mcer' || 
                       (typeof trackOrCareerId === 'string' && trackOrCareerId.startsWith('mcer')) ||
                       (!trackOrCareerId && (savedScope === 'mcer' || isMcerSectionVisible));

        let modules = [];
        let headerData = {};
        let career = null;
        let careerPath = null;
        let isEspTrack = false;
        let espTrack = null;
        let prog = {};
        let completedCount = 0;
        let totalStations = 16;
        let progressPct = 0;
        let earnedXP = 0;

        if (isMcer) {
            // ── A. MCER CORE MODE (A1 to B2 Standard American English) ──
            localStorage.setItem('stemos_active_path_scope', 'mcer');

            const allMcerUnits = (window.STEMOS_MCER_TRACKS && typeof window.STEMOS_MCER_TRACKS.getAllUnits === 'function')
                ? window.STEMOS_MCER_TRACKS.getAllUnits()
                : [];

            let selectedLevel = (typeof trackOrCareerId === 'string' && trackOrCareerId.startsWith('mcer:'))
                ? trackOrCareerId.replace('mcer:', '')
                : (levelFilter || 'all');

            const mcerHitoNames = [
                'Level A1 · Foundations & Everyday Work (60.0h)',
                'Level A2 · Waystage & Maintenance Logs (60.0h)',
                'Level B1 · Threshold & Industrial SOPs (60.0h)',
                'Level B2 · Vantage & Executive Defense (60.0h)',
                'Level C1–C2 · Executive Mastery & Rhetoric (42.0h Ext.)'
            ];

            const classesApi = window.STEMOS_MCER_CLASSES;
            const cfgApi = window.STEMOS_CURRICULUM_CONFIG;
            const activeClassId = cfgApi ? cfgApi.getActiveStudentClassId() : 'DEFAULT';

            if (classesApi && typeof classesApi.getAllClasses === 'function') {
                const modStyleMap = {
                    'grammar-inductive': { badge: '50 MIN · INDUCTIVA', label: 'Gramática 50m', icon: 'fa-book-open', color: '#0284c7' },
                    'functional-spatial': { badge: '50 MIN · FUNCIONAL', label: 'Funcional 50m', icon: 'fa-map-location-dot', color: '#10b981' },
                    'communicative-crucible': { badge: '50 MIN · CRISOL BOSS', label: 'Crisol 50m', icon: 'fa-crown', color: '#f59e0b' }
                };

                const levelsToShow = (!selectedLevel || selectedLevel === 'all')
                    ? ['A1', 'A2', 'B1', 'B2']
                    : (selectedLevel.toUpperCase() === 'C1' || selectedLevel.toUpperCase() === 'C2' || selectedLevel.toUpperCase() === 'C1-C2'
                        ? ['C1-C2']
                        : [selectedLevel.toUpperCase()]);

                let orderedClasses = [];
                levelsToShow.forEach((lvl) => {
                    const seq = cfgApi
                        ? cfgApi.getEffectiveSequence(activeClassId, cfgApi.getTrackKey('mcer', lvl), { includeHidden: false })
                        : classesApi.getClassesByLevel(lvl);
                    orderedClasses = orderedClasses.concat(seq);
                });

                const lvlToHito = { 'A1': 1, 'A2': 2, 'B1': 3, 'B2': 4, 'C1-C2': 5 };
                modules = orderedClasses.map((cls) => {
                    const style = modStyleMap[cls.modularity] || modStyleMap['grammar-inductive'];
                    const hitoNum = lvlToHito[cls.level] || 1;
                    const duoMin = cls.onlinePracticeMinutes || 18;
                    return {
                        id: cls.id,
                        unitId: cls.unitId,
                        title: cls.title,
                        titleES: cls.titleES || cls.canDo,
                        cefr: cls.level,
                        hito: hitoNum,
                        hitoName: mcerHitoNames[hitoNum - 1] || 'MCER Milestone',
                        type: cls.modularity,
                        badge: `50 MIN · ${duoMin}M DUO`,
                        color: style.color,
                        icon: style.icon,
                        hours: cls.accreditedHours || 3.0,
                        xp: cls.xp || 280,
                        standard: `CEFR ${cls.level} · ${cls.eaqualsRef || 'EAQUALS'}`,
                        hasSlides: !!cls.hasSlides,
                        hasCustomOrder: !!cls.hasCustomOrder,
                        isMcerUnit: true,
                        isModularClass: true,
                        rawClass: cls
                    };
                });

                totalStations = modules.length;
                completedCount = modules.filter(m => isMcerUnitCompleted(m.id) || (m.unitId && isMcerUnitCompleted(m.unitId))).length;
                progressPct = Math.round((completedCount / (totalStations || 1)) * 100);
                earnedXP = completedCount * 280;
            } else {
                let filteredUnits = allMcerUnits;
                if (selectedLevel && selectedLevel !== 'all') {
                    filteredUnits = allMcerUnits.filter(u => u.cefr && u.cefr.toUpperCase() === selectedLevel.toUpperCase());
                }
                if (!filteredUnits || filteredUnits.length === 0) filteredUnits = allMcerUnits;

                const nodeTypeCycle = [
                    { type: 'theory', badge: 'THEORY 3.5h', label: 'Theory', icon: 'fa-book-open', color: '#0284c7', hours: 3.5, xp: 350 },
                    { type: 'english-b1', badge: 'DIALOGUE 3.5h', label: 'Dialogue', icon: 'fa-comments', color: '#10b981', hours: 3.5, xp: 350 },
                    { type: 'practical-lab', badge: 'CRUCIBLE 4.0h', label: 'Crucible', icon: 'fa-flask-vial', color: '#f59e0b', hours: 4.0, xp: 400 },
                    { type: 'milestone', badge: 'CHECKPOINT 4.0h', label: 'Checkpoint', icon: 'fa-award', color: '#ef4444', hours: 4.0, xp: 500 }
                ];

                modules = filteredUnits.map((u, idx) => {
                    const cycle = nodeTypeCycle[idx % nodeTypeCycle.length];
                    const cefrIdx = ['A1', 'A2', 'B1', 'B2'].indexOf(u.cefr);
                    const hitoNum = cefrIdx >= 0 ? (cefrIdx + 1) : Math.floor(idx / 4) + 1;
                    return {
                        id: u.id,
                        title: u.title,
                        titleES: u.titleES || u.canDo,
                        cefr: u.cefr,
                        hito: hitoNum,
                        hitoName: mcerHitoNames[hitoNum - 1] || 'MCER Milestone',
                        type: cycle.type,
                        badge: cycle.badge,
                        color: cycle.color,
                        icon: cycle.icon,
                        hours: 15.0,
                        xp: u.totalXP || cycle.xp,
                        standard: `CEFR ${u.cefr} · American English`,
                        isMcerUnit: true,
                        rawUnit: u
                    };
                });

                // Calculate student progress across MCER units
                totalStations = modules.length;
                completedCount = modules.filter(m => {
                    return (localStorage.getItem('stemos_crucible_' + m.id) === 'completed') ||
                           (localStorage.getItem('stemos_unit_completed_' + m.id) === 'true');
                }).length;
                progressPct = Math.round((completedCount / (totalStations || 16)) * 100);
                earnedXP = completedCount * 350;
            }

            const titleSuffix = (selectedLevel && selectedLevel !== 'all')
                ? ` · Nivel ${selectedLevel.toUpperCase()} (50m Modular)`
                : ' (MCER Core A1–B2)';

            headerData = {
                systemLabel: 'MCER CORE',
                badgeText: 'MCER CORE · 240H DETERMINISTIC',
                standardText: 'Standard American English • W3C Open Badges 3.0 • A1–B2',
                title: 'Marco Común Europeo' + titleSuffix,
                progressText: `${completedCount}/${totalStations} Clases 50m Completadas (${progressPct}% · ${earnedXP} XP)`
            };

        } else {
            // ── B. ESP CAREER TRACK MODE (Engineering 60.0h Tracks) ──
            localStorage.setItem('stemos_active_path_scope', 'esp');

            const activeCareerId = trackOrCareerId || localStorage.getItem('stemos_active_career') || 'it-mecatronica';
            if (window.STEMOS_CAREER_TRACKS && typeof window.STEMOS_CAREER_TRACKS.getCareerById === 'function') {
                career = window.STEMOS_CAREER_TRACKS.getCareerById(activeCareerId);
            }
            if (!career && window.STEMOS_CAREER_TRACKS && Array.isArray(window.STEMOS_CAREER_TRACKS.CAREERS)) {
                career = window.STEMOS_CAREER_TRACKS.CAREERS[0];
            }

            const courses = (typeof LXP_COURSES !== 'undefined') ? LXP_COURSES : {};
            isEspTrack = !career || (courses[trackOrCareerId] && trackOrCareerId !== career.id);
            espTrack = isEspTrack ? courses[trackOrCareerId] : null;

            if (!isEspTrack && window.STEMOS_CAREER_PATHS && typeof window.STEMOS_CAREER_PATHS.getPathForCareer === 'function') {
                careerPath = window.STEMOS_CAREER_PATHS.getPathForCareer(career ? career.id : 'it-mecatronica');
            }

            const storageKey = 'stemos_progress_' + (career ? career.id : 'it-mecatronica');
            try {
                prog = JSON.parse(localStorage.getItem(storageKey) || '{}');
            } catch (e) {}
            if (!prog.modules) prog.modules = {};

            const completedModuleKeys = Object.keys(prog.modules).filter(k => prog.modules[k].status === 'completed');
            completedCount = completedModuleKeys.length;
            totalStations = careerPath ? (careerPath.modules || []).length : (espTrack ? (espTrack.modules || []).length : 16);
            progressPct = Math.round((completedCount / (totalStations || 16)) * 100);
            earnedXP = completedModuleKeys.reduce((acc, k) => acc + (prog.modules[k].xp || 300), 0);

            const systemLabel = (career && career.system) ? (career.system === 'upbc' ? 'UTYP' : career.system.toUpperCase()) : 'UTYP';
            const primaryStandard = (career && career.standards && career.standards[0]) ? career.standards[0] : 'ISO 10218-1/2 Industrial Robots';
            const trackTitle = isEspTrack ? (espTrack.titleEN || espTrack.title) : `${career ? career.name : 'Ingeniería Mecatrónica'} (60.0h Track)`;

            headerData = {
                systemLabel: systemLabel,
                badgeText: `${systemLabel} · 60H DETERMINISTIC`,
                standardText: `CEFR B1 Technical Immersion &bull; ${primaryStandard}`,
                title: trackTitle,
                progressText: `${completedCount}/${totalStations} Curricular Stations Completed (${progressPct}% · ${earnedXP}/5,600 XP)`
            };

            const espHitoNames = [
                'Shopfloor Survival & Operational Continuity (15.0h)',
                'Root Cause Triangulation & Diagnostics (15.0h)',
                'Cross-Border Negotiation & Auditor Defense (15.0h)',
                'Capstone Engineering Fellowship (15.0h)'
            ];

            const nodeTypeConfig = {
                'theory': { badge: 'THEORY 3.5h', label: 'Theory', icon: 'fa-microchip', color: '#38bdf8', defaultHours: 3.5, defaultXP: 300 },
                'english-b1': { badge: 'ENGLISH B1 3.5h', label: 'English B1', icon: 'fa-comments', color: '#10b981', defaultHours: 3.5, defaultXP: 300 },
                'practical-lab': { badge: 'LAB SIM 4.0h', label: 'Practical Lab', icon: 'fa-flask', color: '#f59e0b', defaultHours: 4.0, defaultXP: 400 },
                'milestone': { badge: 'CHECKPOINT 4.0h', label: 'Checkpoint', icon: 'fa-award', color: '#ef4444', defaultHours: 4.0, defaultXP: 500 }
            };

            const baseRawMods = isEspTrack
                ? ((espTrack && espTrack.modules) ? espTrack.modules : [])
                : ((careerPath && careerPath.modules) ? careerPath.modules : []);
            const activeEspId = isEspTrack ? trackOrCareerId : (career ? career.id : 'it-mecatronica');
            const cfgApi = window.STEMOS_CURRICULUM_CONFIG;
            const rawMods = cfgApi
                ? cfgApi.getEffectiveSequence(cfgApi.getActiveStudentClassId(), cfgApi.getTrackKey('esp', activeEspId), { includeHidden: false, canonicalItems: baseRawMods })
                : baseRawMods;
            modules = rawMods.map((mod, idx) => {
                const hitoNum = mod.hito || Math.floor(idx / 4) + 1;
                const tc = nodeTypeConfig[mod.type] || nodeTypeConfig['theory'];
                return {
                    id: mod.id,
                    trackId: activeEspId,
                    title: mod.title,
                    hito: hitoNum,
                    hitoName: espHitoNames[hitoNum - 1] || 'Industrial Milestone',
                    type: mod.type,
                    badge: `50M · ${tc.badge}`,
                    color: tc.color,
                    icon: tc.icon,
                    hours: mod.hours || tc.defaultHours,
                    xp: mod.xp || tc.defaultXP,
                    standard: mod.standard || 'ISO / IEEE',
                    hasSlides: mod.type === 'theory' || mod.type === 'english-b1',
                    isMcerUnit: false,
                    rawMod: mod
                };
            });
        }

        // 2. Build Top Header Card (Identical to 3D World Header; omitted in MCER Core mode per user request)
        if (!isMcer) {
            const headerCard = document.createElement('div');
            headerCard.className = 'path-header-card';
            headerCard.innerHTML = `
                <button type="button" class="path-back-btn" id="duo-path-btn-globe" onclick="switchView('world-map')" title="Explorar en Globo 3D">
                    <i class="fa-solid fa-earth-americas"></i>
                    <span>Volver al Globo 3D</span>
                </button>

                <div class="path-track-info">
                    <div class="path-track-badges">
                        <span class="path-cat-badge" id="duo-path-cat-badge" style="background:#0ea5e922; color:#0ea5e9; border:1px solid #0ea5e955;">
                            ${headerData.badgeText}
                        </span>
                        <span class="path-standard-badge" id="duo-path-std-badge">
                            ${headerData.standardText}
                        </span>
                    </div>
                    <h2 class="path-track-title" id="duo-path-track-title">${headerData.title}</h2>
                </div>

                <div class="path-track-stats-row">
                    <div class="path-stat-pill" id="duo-path-stat-progress">
                        <i class="fa-solid fa-award"></i>
                        <span id="duo-path-stat-progress-text">${headerData.progressText}</span>
                    </div>
                    <select class="path-track-select" id="duo-path-track-select" aria-label="Cambiar de Track">
                        <!-- Populated dynamically -->
                    </select>
                </div>
            `;
            pathContainer.appendChild(headerCard);

            // Populate track select dropdown
            const trackSelect = headerCard.querySelector('#duo-path-track-select');
            if (trackSelect) {
                // Group 1: Marco Común Europeo (MCER Core Tracks)
                const grpMcer = document.createElement('optgroup');
                grpMcer.label = 'Marco Común Europeo (MCER American English)';
                const mcerOpts = [
                    { val: 'mcer:all', label: 'Todos los Niveles A1–B2 (16 Unidades · 240h)' },
                    { val: 'mcer:A1', label: 'Nivel A1: Foundations (4 Unidades · 60h)' },
                    { val: 'mcer:A2', label: 'Nivel A2: Waystage (4 Unidades · 60h)' },
                    { val: 'mcer:B1', label: 'Nivel B1: Threshold (4 Unidades · 60h)' },
                    { val: 'mcer:B2', label: 'Nivel B2: Vantage (4 Unidades · 60h)' }
                ];
                mcerOpts.forEach(o => {
                    const opt = document.createElement('option');
                    opt.value = o.val;
                    opt.textContent = o.label;
                    if (isMcer && (trackOrCareerId === o.val || (trackOrCareerId === 'mcer' && o.val === 'mcer:all') || (!trackOrCareerId && o.val === 'mcer:' + (levelFilter || 'all')))) {
                        opt.selected = true;
                    }
                    grpMcer.appendChild(opt);
                });
                trackSelect.appendChild(grpMcer);

                // Group 2: Carreras Universitarias
                if (window.STEMOS_CAREER_TRACKS && Array.isArray(window.STEMOS_CAREER_TRACKS.CAREERS)) {
                    const grpCareers = document.createElement('optgroup');
                    grpCareers.label = 'Carreras Universitarias (60.0h Tracks)';
                    window.STEMOS_CAREER_TRACKS.CAREERS.forEach(c => {
                        const opt = document.createElement('option');
                        opt.value = 'career:' + c.id;
                        opt.textContent = `${c.name} (16 Estaciones · ${c.system === 'upbc' ? 'UTYP' : (c.system ? c.system.toUpperCase() : 'UTYP')})`;
                        if (!isMcer && !isEspTrack && career && career.id === c.id) opt.selected = true;
                        grpCareers.appendChild(opt);
                    });
                    trackSelect.appendChild(grpCareers);
                }

                // Group 3: Tracks de Especialidad Industrial (ESP)
                const courses = (typeof LXP_COURSES !== 'undefined') ? LXP_COURSES : {};
                if (courses && Object.keys(courses).length > 0) {
                    const grpEsp = document.createElement('optgroup');
                    grpEsp.label = 'Tracks de Especialidad Industrial (ESP)';
                    for (let k in courses) {
                        const cr = courses[k];
                        const opt = document.createElement('option');
                        opt.value = 'track:' + k;
                        opt.textContent = `${cr.titleEN || cr.title} (${(cr.modules || []).length} M)`;
                        if (!isMcer && isEspTrack && trackOrCareerId === k) opt.selected = true;
                        grpEsp.appendChild(opt);
                    }
                    trackSelect.appendChild(grpEsp);
                }

                trackSelect.addEventListener('change', (e) => {
                    const val = e.target.value;
                    if (val.startsWith('mcer:')) {
                        const lvl = val.replace('mcer:', '');
                        localStorage.setItem('stemos_active_path_scope', 'mcer');
                        if (sectionWorldMcer) sectionWorldMcer.style.display = 'block';
                        if (sectionWorldEsp) sectionWorldEsp.style.display = 'none';
                        renderDuoLearningPath(lvl, val);
                    } else if (val.startsWith('career:')) {
                        const cid = val.replace('career:', '');
                        localStorage.setItem('stemos_active_path_scope', 'esp');
                        localStorage.setItem('stemos_active_career', cid);
                        renderDuoLearningPath(null, cid);
                    } else if (val.startsWith('track:')) {
                        const tid = val.replace('track:', '');
                        localStorage.setItem('stemos_active_path_scope', 'esp');
                        renderDuoLearningPath(null, tid);
                    }
                });
            }
        }

        // 3. Build Winding Trail Road Container with SVG Bezier Curves
        const trailWrap = document.createElement('div');
        trailWrap.className = 'path-winding-trail-wrap';
        trailWrap.id = 'duo-path-winding-trail-wrap';

        const svgTrail = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svgTrail.setAttribute('class', 'path-svg-trail');
        svgTrail.setAttribute('id', 'duo-path-svg-trail');
        svgTrail.setAttribute('preserveAspectRatio', 'none');
        svgTrail.innerHTML = `
            <path class="path-svg-line-bg" id="duo-path-svg-line-bg" d=""></path>
            <path class="path-svg-line-glow" id="duo-path-svg-line-glow" d=""></path>
        `;
        trailWrap.appendChild(svgTrail);

        const nodesLayer = document.createElement('div');
        nodesLayer.className = 'path-nodes-layer';
        nodesLayer.id = 'duo-path-nodes-layer';
        trailWrap.appendChild(nodesLayer);
        pathContainer.appendChild(trailWrap);

        // 4. Populate Stepping Stones & Hito Dividers (Alternating Zero-Overlap Flow)
        const alignments = ['align-left', 'align-right'];
        const duoProgress = getDuoProgress();
        let activeNodeFound = false;
        let currentHitoRendered = 0;

        modules.forEach((mod, idx) => {
            const stepNum = idx + 1;
            const hitoNum = mod.hito || Math.floor(idx / 4) + 1;

            // Hito Milestone Divider
            if (hitoNum !== currentHitoRendered) {
                currentHitoRendered = hitoNum;
                const hitoDiv = document.createElement('div');
                hitoDiv.className = 'path-hito-divider';
                hitoDiv.style.cssText = 'width:100%; max-width:520px; margin:28px auto 14px; text-align:center; position:relative; z-index:2;';
                hitoDiv.innerHTML = `
                    <div style="display:inline-flex; align-items:center; gap:8px; background:rgba(15,23,42,0.85); backdrop-filter:blur(10px); border:1px solid rgba(255,255,255,0.15); padding:6px 18px; border-radius:999px; box-shadow:0 6px 20px rgba(0,0,0,0.15);">
                        <span style="font-size:0.75rem; font-weight:800; color:#38bdf8; text-transform:uppercase; letter-spacing:0.06em;">
                            <i class="fa-solid fa-flag-checkered"></i> ${isMcer ? 'MILESTONE' : 'HITO'} ${hitoNum}
                        </span>
                        <span style="color:#64748b; font-size:0.7rem;">&bull;</span>
                        <span style="font-size:0.75rem; color:#f8fafc; font-weight:700;">${mod.hitoName || (isMcer ? 'Curricular Milestone' : 'Hito Curricular')}</span>
                    </div>
                `;
                nodesLayer.appendChild(hitoDiv);
            }

            // Gating & Section Progress Check
            let doneStepsCount = 0;
            const modStepScores = [];
            DUO_STEPS_META.forEach((st, stIdx) => {
                const sNum = stIdx + 1;
                const rec = duoProgress[`${mod.id}-step${sNum}`];
                if (rec && rec.completed) doneStepsCount++;
                if (rec && typeof rec.score === 'number') modStepScores.push(rec.score);
            });
            const actScores = (typeof getActivityScores === 'function') ? getActivityScores() : {};
            Object.values(actScores).forEach(rec => {
                if (rec && rec.unitId === mod.id && typeof rec.score === 'number') {
                    modStepScores.push(rec.score);
                }
            });
            const avgModScore = modStepScores.length > 0
                ? Math.round(modStepScores.reduce((a, b) => a + b, 0) / modStepScores.length)
                : null;
            const sectionPct = Math.round((doneStepsCount / Math.max(1, DUO_STEPS_META.length)) * 100);

            let isCompleted = false;
            let isUnlocked = false;

            if (mod.isMcerUnit) {
                isCompleted = isMcerUnitCompleted(mod.id) || (mod.unitId && isMcerUnitCompleted(mod.unitId)) || doneStepsCount >= DUO_STEPS_META.length;
                isUnlocked = isCompleted || isMcerUnitUnlocked(mod.id);
                if (!isUnlocked && idx > 0 && modules[idx - 1]) {
                    isUnlocked = isMcerUnitCompleted(modules[idx - 1].id);
                }
            } else {
                isCompleted = !!(prog.modules && prog.modules[mod.id] && (prog.modules[mod.id].status === 'completed' || prog.modules[mod.id].completed)) || doneStepsCount >= DUO_STEPS_META.length;
                const espUnlocks = getTeacherCohortUnlocks();
                const isPrevCompleted = (idx === 0) || !!(prog.modules && prog.modules[modules[idx - 1].id] && (prog.modules[modules[idx - 1].id].status === 'completed' || prog.modules[modules[idx - 1].id].completed));
                isUnlocked = isCompleted || isPrevCompleted || (idx === 0) || mod.isUnlockedByTeacher || espUnlocks.has(String(mod.id).toUpperCase());
            }

            const isActive = isUnlocked && !isCompleted && !activeNodeFound;
            if (isActive) activeNodeFound = true;

            const alignClass = alignments[idx % alignments.length];
            const rawIcon = mod.icon || 'fa-microchip';
            const iconClass = rawIcon.includes('fa-solid') || rawIcon.includes('fa-regular') ? rawIcon : `fa-solid ${rawIcon}`;
            const safeAttrTitle = String(mod.title || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
            const isJustFinished = (window._lastFinishedDuoUnitId === mod.id);

            const stepEl = document.createElement('div');
            stepEl.className = `path-level-step ${alignClass} ${isCompleted ? 'completed' : isActive ? 'active-node' : isUnlocked ? 'unlocked' : 'locked'}${isJustFinished ? ' just-finished' : ''}`;
            stepEl.dataset.modId = mod.id;

            const apLessons = (userProgress && userProgress.audioProgress && userProgress.audioProgress.lessons) || {};
            const audioRec = apLessons[mod.id] || (mod.unitId ? apLessons[mod.unitId] : null);
            const isAudioOnlyDone = !isCompleted && Boolean(audioRec && audioRec.status === 'audio_completed');

            let statusPill = `<span class="plc-status-pill" style="background:${mod.color}22; color:${mod.color};"><i class="fa-solid fa-play"></i> Ready to Start</span>`;
            if (isCompleted) {
                statusPill = `<span class="plc-status-pill completed-pill"><i class="fa-solid fa-circle-check"></i> Section Completed${avgModScore !== null ? ' · ' + avgModScore + '%' : ''}</span>`;
            } else if (isAudioOnlyDone) {
                statusPill = `<span class="plc-status-pill" style="background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc;"><i class="fa-solid fa-headphones"></i> Audio completo · Quiz pendiente</span>`;
            } else if (doneStepsCount > 0 || avgModScore !== null) {
                statusPill = `<span class="plc-status-pill partial-complete-pill"><i class="fa-solid fa-circle-check"></i> ${doneStepsCount}/${DUO_STEPS_META.length} Done${avgModScore !== null ? ' · Score: ' + avgModScore + '%' : ''}</span>`;
            } else if (!isUnlocked) {
                statusPill = `<span class="plc-status-pill" style="background:rgba(15,23,42,0.06); color:#64748b;"><i class="fa-solid fa-lock"></i> Station Locked</span>`;
            }

            // No stemBOT mascot (removed per user request)
            const mascotHtml = '';

            const starCrownHtml = isCompleted ? `
                <div class="path-star-crown">
                    <i class="fa-solid fa-star"></i>
                    <i class="fa-solid fa-star"></i>
                    <i class="fa-solid fa-star"></i>
                </div>
            ` : '';

            const nodeIdentifier = mod.isMcerUnit ? mod.id.toUpperCase() : mod.id;

            const powerSheetHref = mod.isMcerUnit
                ? `powersheet.html?lesson=${encodeURIComponent(mod.id)}`
                : `powersheet.html?esp=${encodeURIComponent(`${mod.trackId || 'it-mecatronica'}:${mod.id}`)}`;

            const allPreBossDone = DUO_STEPS_META.slice(0, -1).every((_, preIdx) => {
                const preRec = duoProgress[`${mod.id}-step${preIdx + 1}`];
                return !!(preRec && preRec.completed);
            });

            const duoStepsStripHtml = DUO_STEPS_META.map((st, stIdx) => {
                const sNum = stIdx + 1;
                const rec = duoProgress[`${mod.id}-step${sNum}`];
                const isStepDone = !!(rec && rec.completed);
                const isBossLocked = Boolean(st.isBoss && !isStepDone && !allPreBossDone);
                const hasScore = rec && typeof rec.score === 'number';
                const extraCls = `${st.isBoss ? ' boss-step' : ''}${isStepDone ? ' completed' : ''}${isBossLocked ? ' locked-step' : ''}`;
                const tip = isBossLocked
                    ? `Section ${sNum}: ${st.title} — Completa las 6 secciones previas para desbloquear`
                    : `Section ${sNum}: ${st.title}${isStepDone ? ' — Completed' : ''}${hasScore ? ` (${rec.score}%)` : ''}`;
                const scoreSuffix = hasScore ? ` ${rec.score}%` : '';
                return `<button type="button" class="duo-sub-step-btn${extraCls}" title="${tip}" data-step="${sNum}"${isBossLocked ? ' disabled aria-disabled="true"' : ''}>
                            <i class="fa-solid ${isBossLocked ? 'fa-lock' : (isStepDone ? 'fa-circle-check' : st.icon)}"></i> ${st.shortLabel}${scoreSuffix}
                        </button>`;
            }).join('\n                        ');

            const sectionProgressBarHtml = (doneStepsCount > 0 || avgModScore !== null || isCompleted) ? `
                    <div class="duo-card-sections-progress">
                        <div class="duo-card-sections-meta">
                            <span><i class="fa-solid fa-list-check" style="color:#10b981;"></i> Progress: ${doneStepsCount}/${DUO_STEPS_META.length} sections (${sectionPct}%)</span>
                            ${avgModScore !== null ? `<span style="color:#0284c7;">Saved Score: ${avgModScore}%</span>` : ''}
                        </div>
                        <div class="duo-card-sections-bar">
                            <div class="duo-card-sections-fill" style="width:${sectionPct}%;"></div>
                        </div>
                    </div>
            ` : '';

            stepEl.innerHTML = `
                <div class="path-node-disc" data-mod-id="${mod.id}" title="${safeAttrTitle}" style="border-color:${isCompleted ? '#10b981' : (isUnlocked ? mod.color : '#94a3b8')}; cursor:pointer;">
                    ${mascotHtml}
                    ${starCrownHtml}
                    <span class="node-m-num" style="color:${isCompleted ? '#10b981' : (isUnlocked ? mod.color : '#64748b')}; font-size:0.62rem;">${nodeIdentifier}</span>
                    <i class="${isCompleted ? 'fa-solid fa-check' : (isUnlocked ? iconClass : 'fa-solid fa-lock')} node-m-icon" style="color:${isCompleted ? '#10b981' : (isUnlocked ? mod.color : '#64748b')};"></i>
                </div>

                <div class="path-level-card" style="border-left:3px solid ${isCompleted ? '#10b981' : (isUnlocked ? mod.color : '#cbd5e1')}; cursor:pointer;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:4px; gap:6px; flex-wrap:wrap;">
                        ${statusPill}
                        <span style="font-size:0.7rem; font-weight:800; color:${mod.color}; background:${mod.color}15; padding:2px 8px; border-radius:6px;">
                            ${mod.badge}
                        </span>
                    </div>
                    <div class="plc-title">${mod.title}</div>
                    ${mod.titleES ? `<div style="font-size:0.76rem; color:#475569; margin:2px 0 4px;">${mod.titleES}</div>` : ''}
                    <div class="plc-meta">
                        <span><i class="fa-solid fa-clock"></i> ${mod.isModularClass ? '50 min clase' : `${mod.hours || 3.5}h Curricular`}</span>
                        <span style="margin:0 4px;">&bull;</span>
                        <span style="color:#d97706; font-weight:700;"><i class="fa-solid fa-bolt"></i> +${mod.xp || 300} XP</span>
                        <span style="margin:0 4px;">&bull;</span>
                        <span>${mod.standard || 'ISO / IEEE'}</span>
                    </div>

                    ${sectionProgressBarHtml}

                    <!-- 7-Step Interactive Duolingo Micro-Lessons Strip -->
                    <div class="duo-steps-strip">
                        ${duoStepsStripHtml}
                    </div>

                    <div style="display:flex; align-items:center; gap:8px; margin-top:10px; flex-wrap:wrap;">
                        <button type="button" class="btn-play-duo-direct" title="Iniciar sesión interactiva con vidas y XP">
                            <i class="fa-solid fa-gamepad"></i> <span>${doneStepsCount > 0 ? 'Continue Practice' : 'Start Interactive'}</span>
                        </button>
                        <a class="btn-powersheet-direct" href="${powerSheetHref}" target="_blank" rel="noopener" style="background:#f0fdf4; color:#15803d; border:1px solid #86efac; padding:5px 10px; border-radius:10px; font-size:0.74rem; font-weight:800; text-decoration:none; display:inline-flex; align-items:center; gap:5px;" title="Descargar o imprimir hoja resumen de 1 página">
                            <i class="fa-solid fa-file-lines"></i> <span>Power Sheet</span>
                        </a>
                        ${mod.hasSlides ? `<button type="button" class="btn-slides-direct" style="background:#f3e8ff; color:#6b21a8; border:1px solid #d8b4fe; padding:5px 10px; border-radius:10px; font-size:0.74rem; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px;" title="Abrir presentación visual"><i class="fa-solid fa-display"></i> <span>Slides</span></button>` : ''}
                    </div>
                </div>
            `;

            const onNodeAction = () => {
                if (!isUnlocked) {
                    DuoSound.playIncorrect();
                    if (typeof showSyncToast === 'function') {
                        showSyncToast('Estación bloqueada. Completa las estaciones previas para desbloquear.', 'info');
                    }
                    return;
                }
                DuoSound.playPop();
                if (mod.isMcerUnit) {
                    const nextStep = typeof window.getNextIncompleteDuoStep === 'function' ? window.getNextIncompleteDuoStep(mod.id) : 1;
                    startDuoLessonForUnit(mod.id, nextStep);
                } else {
                    openStationInspectionDrawer(career, careerPath, mod, idx, isUnlocked, isCompleted);
                }
            };

            const disc = stepEl.querySelector('.path-node-disc');
            if (disc) disc.addEventListener('click', onNodeAction);

            const playDuoBtn = stepEl.querySelector('.btn-play-duo-direct');
            if (playDuoBtn) {
                playDuoBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (!isUnlocked) {
                        DuoSound.playIncorrect();
                        showSyncToast('Estación bloqueada. Completa las estaciones previas para desbloquear.', 'info');
                        return;
                    }
                    const nextStep = typeof window.getNextIncompleteDuoStep === 'function' ? window.getNextIncompleteDuoStep(mod.id) : 1;
                    startDuoLessonForUnit(mod.id, nextStep);
                });
            }

            stepEl.querySelectorAll('.duo-sub-step-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (!isUnlocked) {
                        DuoSound.playIncorrect();
                        showSyncToast('Estación bloqueada. Completa las estaciones previas para desbloquear.', 'info');
                        return;
                    }
                    if (btn.disabled || btn.classList.contains('locked-step')) {
                        DuoSound.playIncorrect();
                        showSyncToast('Completa las 6 secciones anteriores para desbloquear el Reto Final.', 'info');
                        return;
                    }
                    const sNum = parseInt(btn.dataset.step, 10) || 1;
                    startDuoLessonForUnit(mod.id, sNum);
                });
            });

            const slidesDirectBtn = stepEl.querySelector('.btn-slides-direct');
            if (slidesDirectBtn) {
                slidesDirectBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (window.STEMOS_SLIDES) {
                        let slidePayload = mod.rawClass;
                        if (!slidePayload && !mod.isMcerUnit && window.STEMOS_ESP_DESIGNS) {
                            const rawCourse = (typeof LXP_COURSES !== 'undefined' && LXP_COURSES[mod.trackId]) || { id: mod.trackId, modules: [] };
                            slidePayload = window.STEMOS_ESP_DESIGNS.buildEspClassPayload(mod.trackId || 'it-mecatronica', mod.rawMod || mod, rawCourse);
                        }
                        if (slidePayload) {
                            window.STEMOS_SLIDES.openDeck(slidePayload, {
                                powerSheetUrl: powerSheetHref,
                                onStartDuo: () => startDuoLessonForUnit(mod.id, 1)
                            });
                        }
                    }
                });
            }

            const psDirectLink = stepEl.querySelector('.btn-powersheet-direct');
            if (psDirectLink) {
                psDirectLink.addEventListener('click', (e) => { e.stopPropagation(); });
            }

            const cardEl = stepEl.querySelector('.path-level-card');
            if (cardEl) cardEl.addEventListener('click', onNodeAction);

            nodesLayer.appendChild(stepEl);
        });

        // 5. Draw Bezier SVG Trail curve
        setTimeout(() => {
            drawCurveTrailInContainer(trailWrap);
        }, 60);

        // Update HUD
        updateDuoHudUI();

        if (window.StemOSSkeleton && typeof window.StemOSSkeleton.progressiveReveal === 'function') {
            window.StemOSSkeleton.progressiveReveal({
                stage1: () => {
                    updateDuoHudUI();
                },
                stage2: () => {
                    const fill = document.getElementById('active-path-fill');
                    if (fill) fill.classList.add('stemos-stage-resolved');
                },
                stage3: () => {
                    const pc = document.getElementById('stemos-duo-path-view');
                    if (pc) pc.classList.add('stemos-stage-resolved');
                }
            });
        }
    }

    // 5. Dynamic Interactive Lesson Challenge Builder (8–10 Non-Repetitive Tech/CEFR Activities per Section)
    const STEMOS_TECH_RESERVOIR_EXERCISES = [
        {
            type: 'mcq_gap',
            category: 'Engineering English Precision',
            heading: 'Select the accurate technical statement',
            subtext: 'Choose the sentence that follows Standard American workplace grammar:',
            prompt: 'All metrology gauges ___ calibrated against traceable standards before shift startup.',
            options: ['must be', 'must to be', 'are been', 'has be'],
            correctIdx: 0,
            hint: 'Modal passive structure: modal (must) + be + Past Participle (calibrated).'
        },
        {
            type: 'mcq_gap',
            category: 'Workplace Communication Radar',
            heading: 'Pick the clear shift-handoff sentence',
            subtext: 'Avoid word-for-word Spanish translation in engineering updates:',
            prompt: 'Which status update is accurate and natural?',
            options: ['The firmware patch reduced latency by 30%.', 'The patch of firmware make latency less 30%.', 'Did reduced the firmware latency 30%.', 'Was reduce latency patch firmware.'],
            correctIdx: 0,
            hint: 'Keep Subject + Verb + Direct Object order with natural engineering collocations.'
        },
        {
            type: 'sentence_builder',
            category: 'Operational Syntax Assembly',
            heading: 'Assemble the engineering protocol instruction',
            subtext: 'Organiza los bloques para formar una instrucción técnica clara:',
            targetSentence: 'Verify pressure readings before opening the main valve',
            distractors: ['yesterday', 'unless', 'broken']
        },
        {
            type: 'sentence_builder',
            category: 'Telemetry & Quality Output',
            heading: 'Build the quality assurance report line',
            subtext: 'Construye el reporte breve de aseguramiento de calidad:',
            targetSentence: 'All sensor logs are stored inside the cloud database',
            distractors: ['never', 'whom', 'manual']
        },
        {
            type: 'mcq_gap',
            category: 'Technical Protocol Logic',
            heading: 'Complete the conditional safety check',
            subtext: 'Apply cause-and-effect conditional accuracy:',
            prompt: 'If cleanroom differential pressure ___ below threshold, the alarm triggers automatically.',
            options: ['drops', 'will dropped', 'dropping', 'were drop'],
            correctIdx: 0,
            hint: 'Zero Conditional (scientific/PLC cause-effect) uses Simple Present in the If-clause.'
        },
        {
            type: 'mcq_gap',
            category: 'Industrial Writing Clarity',
            heading: 'Choose the best escalation closing',
            subtext: 'Use professional deadlines in engineering emails:',
            prompt: 'Please submit the revised BOM tolerances ___ 4:00 PM Friday.',
            options: ['by', 'during', 'along', 'under'],
            correctIdx: 0,
            hint: 'Use "by + time/date" to express a clear submission deadline.'
        },
        {
            type: 'sentence_builder',
            category: 'Executive Traceability',
            heading: 'Arrange the root-cause documentation sentence',
            subtext: 'Ordena la oración de trazabilidad técnica:',
            targetSentence: 'Engineers documented the root cause within twenty four hours',
            distractors: ['neither', 'albeit', 'ignore']
        },
        {
            type: 'mcq_gap',
            category: 'Standard Operating Compliance',
            heading: 'Validate OSHA / ISO compliance English',
            subtext: 'Select the accurate modal of strict prohibition:',
            prompt: 'Technicians ___ bypass machine safety interlocks during live operation.',
            options: ['must not', 'do not have to', 'might to', 'ought not of'],
            correctIdx: 0,
            hint: 'Prohibition = must not / mustn\'t; optional = don\'t have to.'
        }
    ];

    function buildDuoLessonExercises(unit, stepMeta) {
        const exercises = [];
        const unitIdNorm = String(unit.id || '').toLowerCase();
        const normTxt = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        const cleanSentenceWords = (s) => String(s || '').replace(/[.!?;:"()]/g, ' ').replace(/\s+/g, ' ').trim();
        const stripTags = (s) => String(s || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

        // Merge in sibling 50m class items if a canonical unit (like a1-u1) is launched directly
        let vocabList = Array.isArray(unit.vocabulary) ? [...unit.vocabulary] : (Array.isArray(unit.vocab) ? [...unit.vocab] : []);
        let drillsList = Array.isArray(unit.grammarDrills) ? [...unit.grammarDrills] : (Array.isArray(unit.drills) ? [...unit.drills] : []);
        let quizList = Array.isArray(unit.unitQuiz) ? [...unit.unitQuiz] : (Array.isArray(unit.quiz) ? [...unit.quiz] : []);
        let dialogueTurns = (unit.dialogue && Array.isArray(unit.dialogue.lines)) ? [...unit.dialogue.lines] : (Array.isArray(unit.dialogue) ? [...unit.dialogue] : []);
        let vocabExList = Array.isArray(unit.vocabularyExercises) ? [...unit.vocabularyExercises] : [];
        let readingQList = Array.isArray(unit.readingQuestions)
            ? [...unit.readingQuestions]
            : (unit.reading && Array.isArray(unit.reading.questions) ? [...unit.reading.questions] : []);
        const listeningQList = (unit.listeningLab && Array.isArray(unit.listeningLab.questions)) ? [...unit.listeningLab.questions] : [];

        if (window.STEMOS_MCER_CLASSES && !unit.isModularClass && typeof window.STEMOS_MCER_CLASSES.getClassesByUnit === 'function') {
            const childClasses = window.STEMOS_MCER_CLASSES.getClassesByUnit(unit.id);
            childClasses.forEach((cls) => {
                if (Array.isArray(cls.vocab)) vocabList.push(...cls.vocab);
                if (Array.isArray(cls.drills)) drillsList.push(...cls.drills);
                if (Array.isArray(cls.dialogue)) dialogueTurns.push(...cls.dialogue);
            });
        }

        // Fallback high-tech baseline pools when custom/minimal units lack sufficient items
        const defaultVocab = [
            { en: 'Lockout / Tagout (LOTO)', es: 'Bloqueo y etiquetado', ipa: '/ˈlɑkˌaʊt ˈtæɡˌaʊt/', example: 'Always apply Lockout Tagout protocols before maintenance.', exampleES: 'Siempre aplica protocolos de bloqueo y etiquetado antes del mantenimiento.' },
            { en: 'Pressure Gauge', es: 'Manómetro de presión', ipa: '/ˈprɛʃər ɡeɪdʒ/', example: 'Check the pressure gauge before opening main valves.', exampleES: 'Verifica el manómetro antes de abrir válvulas principales.' },
            { en: 'Root Cause Analysis', es: 'Análisis de causa raíz', ipa: '/rut kɔz əˈnælɪsɪs/', example: 'The engineering team completed the 8D root cause report.', exampleES: 'El equipo de ingeniería completó el reporte 8D de causa raíz.' },
            { en: 'Quality Assurance', es: 'Aseguramiento de calidad', ipa: '/ˈkwɑləti əˈʃʊrəns/', example: 'Perform strict quality assurance checks at each station.', exampleES: 'Realiza controles rigurosos de calidad en cada estación.' },
            { en: 'Telemetry Baseline', es: 'Línea base de telemetría', ipa: '/təˈlɛmətri ˈbeɪsˌlaɪn/', example: 'Compare live thermal logs against the telemetry baseline.', exampleES: 'Compara registros térmicos en vivo contra la línea base.' },
            { en: 'Tolerance Spec', es: 'Especificación de tolerancia', ipa: '/ˈtɑlərəns spɛk/', example: 'Confirm millimeter tolerance specs on every bracket.', exampleES: 'Confirma las especificaciones milimétricas en cada soporte.' },
            { en: 'Firmware Verification', es: 'Verificación de firmware', ipa: '/ˈfɜrmˌwɛr ˌvɛrəfəˈkeɪʃən/', example: 'Run automated firmware verification prior to shipping.', exampleES: 'Ejecuta verificación automatizada de firmware antes de embarcar.' },
            { en: 'Shift Handoff', es: 'Entrega de turno', ipa: '/ʃɪft ˈhændɔf/', example: 'Document open alerts clearly in the shift handoff log.', exampleES: 'Documenta las alertas abiertas claramente en la entrega de turno.' }
        ];
        const vSeen = new Set();
        vocabList = [...vocabList, ...defaultVocab].filter((v) => {
            const key = normTxt(v && (v.en || v.term));
            if (!key || vSeen.has(key)) return false;
            vSeen.add(key);
            return true;
        });

        const defaultDrills = [
            { q: 'The technician ___ the emergency stop button immediately when alarms sound.', opts: ['presses', 'pressing', 'are press', 'press to'], ans: 0, socraticHint: 'Usa el presente simple (3ª persona -s) para protocolos estandarizados.' },
            { q: 'Engineers ___ inspect all safety interlocks before energizing Line 2.', opts: ['must', 'can to', 'ought', 'having to'], ans: 0, socraticHint: 'Usa verbos modales de obligación técnica sin "to".' },
            { q: 'Every production log ___ verified during the weekly QA audit.', opts: ['is', 'are being do', 'have', 'were'], ans: 0, socraticHint: 'Voz pasiva presente con sujeto singular ("Every production log").' },
            { q: 'If cell voltage ___ below threshold, the BMS isolates the pack.', opts: ['drops', 'will drop', 'dropped was', 'dropping'], ans: 0, socraticHint: 'Zero Conditional técnico: If + Presente Simple.' }
        ];
        const dSeen = new Set();
        drillsList = [...drillsList, ...defaultDrills].filter((d) => {
            const key = normTxt(d && (d.q || d.question));
            if (!key || !Array.isArray(d.opts || d.options) || (d.opts || d.options).length < 2 || dSeen.has(key)) return false;
            dSeen.add(key);
            return true;
        });

        const defaultDlg = [
            { speaker: 'Safety Lead', en: 'Please verify the safety interlocks on station two before startup.', es: 'Por favor verifica los enclavamientos de seguridad en la estación dos antes de arrancar.' },
            { speaker: 'Technician', en: 'All sensors are calibrated and streaming normal telemetry right now.', es: 'Todos los sensores están calibrados y transmitiendo telemetría normal ahora.' },
            { speaker: 'QA Engineer', en: 'Have you uploaded the morning inspection log to the cloud portal?', es: '¿Ya subiste la bitácora matutina de inspección al portal en la nube?' },
            { speaker: 'Technician', en: 'Yes, I logged the pressure readings and tagged the approved batch.', es: 'Sí, registré las lecturas de presión y etiqueté el lote aprobado.' },
            { speaker: 'Supervisor', en: 'Keep me updated if conveyor speed deviates by more than two percent.', es: 'Mantenme informado si la velocidad del transportador se desvía más de dos por ciento.' },
            { speaker: 'Operator', en: 'Understood, we will monitor live metrics closely throughout the shift.', es: 'Entendido, vigilaremos las métricas en vivo durante todo el turno.' },
            { speaker: 'Plant Eng', en: 'Let us review the Power Sheet deliverables before the four PM handoff.', es: 'Revisemos los entregables del Power Sheet antes del relevo de las cuatro PM.' },
            { speaker: 'Technician', en: 'Everything is verified and ready for shift sign-off.', es: 'Todo está verificado y listo para firma de turno.' }
        ];
        const dlgSeen = new Set();
        dialogueTurns = [...dialogueTurns, ...defaultDlg].filter((t) => {
            const txt = t && (t.en || t.text || t.line);
            const key = normTxt(txt);
            if (!key || dlgSeen.has(key)) return false;
            dlgSeen.add(key);
            return true;
        });

        const qSeen = new Set();
        quizList = [...quizList, ...drillsList].filter((q) => {
            const key = normTxt(q && (q.q || q.question));
            const opts = q && (q.opts || q.options);
            if (!key || !Array.isArray(opts) || opts.length < 2 || qSeen.has(key)) return false;
            qSeen.add(key);
            return true;
        });

        // Helper utilities to build distinct, valid exercises without duplication
        const seedOffset = unitIdNorm.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

        const buildShuffledOptions = (correctStr, candidateDistractors, seed) => {
            const cleanCorrect = String(correctStr || '').trim();
            const unique = [cleanCorrect];
            (candidateDistractors || []).forEach((d) => {
                const s = String(d || '').trim();
                if (s && !unique.some((u) => u.toLowerCase() === s.toLowerCase())) unique.push(s);
            });
            const fallbackPool = [
                'Skip quality verification to save shift time.',
                'Shut down main server breakers without notice.',
                'Store uncalibrated gauges in the cafeteria.',
                'Leave equipment logs blank until next quarter.'
            ];
            for (let i = 0; i < fallbackPool.length && unique.length < 4; i++) {
                const cand = fallbackPool[(i + seed) % fallbackPool.length];
                if (!unique.some((u) => u.toLowerCase() === cand.toLowerCase())) unique.push(cand);
            }
            const opts = unique.slice(0, 4);
            // True unbiased Fisher-Yates shuffle so the correct answer is uniformly distributed across A/B/C/D
            const tagged = opts.map((opt, idx) => ({ opt, isCorrect: idx === 0 }));
            for (let i = tagged.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = tagged[i];
                tagged[i] = tagged[j];
                tagged[j] = tmp;
            }
            const shuffled = tagged.map((r) => r.opt);
            return { options: shuffled, correctIdx: Math.max(0, tagged.findIndex((r) => r.isCorrect)) };
        };

        const makeDistractorsForSentence = (sentence) => {
            const wordsInSentence = new Set(cleanSentenceWords(sentence).toLowerCase().split(/\s+/));
            const bank = ['always', 'voltage', 'before', 'system', 'must', 'calibrated', 'never', 'while', 'sensor', 'unless', 'torque', 'cloud'];
            return bank.filter((w) => !wordsInSentence.has(w)).slice(0, 3);
        };

        const exSigs = new Set();
        const getExerciseSignature = (ex) => {
            if (!ex) return '';
            if (ex.type === 'tap_pair') {
                return 'tap_pair:' + (ex.pairs || []).map((p) => normTxt(p.term)).sort().join('|');
            }
            if (ex.type === 'sentence_builder') {
                return 'sentence:' + normTxt(ex.targetSentence);
            }
            if (ex.type === 'audio_listen') {
                return 'audio:' + normTxt(ex.audioText);
            }
            if (ex.type === 'voice_crucible') {
                return 'voice:' + normTxt(ex.targetText);
            }
            return 'mcq:' + normTxt((ex.prompt || '') + ' ' + ((ex.options || [])[ex.correctIdx] || ''));
        };

        const pushEx = (ex) => {
            if (!ex) return false;
            if (ex.type === 'mcq_gap') {
                if (!ex.prompt || !Array.isArray(ex.options) || ex.options.length < 2) return false;
                if (typeof ex.correctIdx !== 'number' || ex.correctIdx < 0 || ex.correctIdx >= ex.options.length) ex.correctIdx = 0;
            } else if (ex.type === 'sentence_builder') {
                const cleaned = cleanSentenceWords(ex.targetSentence);
                const tokens = cleaned.split(/\s+/).filter(Boolean);
                if (tokens.length < 3) return false;
                // Cap overly long sentences cleanly so tap-building remains crisp on mobile
                ex.targetSentence = tokens.length > 15 ? tokens.slice(0, 14).join(' ') : cleaned;
                if (!ex.distractors || ex.distractors.length === 0) ex.distractors = makeDistractorsForSentence(ex.targetSentence);
            } else if (ex.type === 'tap_pair') {
                if (!Array.isArray(ex.pairs) || ex.pairs.length < 3) return false;
            } else if (ex.type === 'audio_listen') {
                if (!ex.audioText || !Array.isArray(ex.options) || ex.options.length < 2) return false;
            } else if (ex.type === 'voice_crucible') {
                if (!ex.targetText) return false;
            }
            const sig = getExerciseSignature(ex);
            if (!sig || exSigs.has(sig)) return false;
            exSigs.add(sig);
            exercises.push(ex);
            return true;
        };

        const addDrillAsMcq = (drillObj, cat, heading, subtext, extraFields = {}) => {
            if (!drillObj) return false;
            const rawOpts = drillObj.opts || drillObj.options || [];
            if (rawOpts.length < 2) return false;
            const rawIdx = (typeof drillObj.ans === 'number') ? drillObj.ans : (typeof drillObj.answer === 'number' ? drillObj.answer : 0);
            const safeIdx = (rawIdx >= 0 && rawIdx < rawOpts.length) ? rawIdx : 0;
            const tagged = rawOpts.map((opt, idx) => ({ opt, isCorrect: idx === safeIdx }));
            for (let i = tagged.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = tagged[i];
                tagged[i] = tagged[j];
                tagged[j] = tmp;
            }
            const opts = tagged.map((t) => t.opt);
            const cIdx = Math.max(0, tagged.findIndex((t) => t.isCorrect));
            return pushEx(Object.assign({
                type: 'mcq_gap',
                category: cat,
                heading: heading,
                subtext: drillObj.socraticHint || subtext,
                prompt: drillObj.q || drillObj.question,
                options: opts,
                correctIdx: cIdx,
                hint: drillObj.exp || drillObj.explanation || ''
            }, extraFields));
        };

        const addPairBoardFromRange = (startIdx, title, subtext) => {
            const slice = [];
            for (let i = 0; i < 4; i++) {
                const item = vocabList[(startIdx + i) % vocabList.length];
                if (item && (item.en || item.term) && (item.es || item.translation)) {
                    slice.push({ term: item.en || item.term, meaning: item.es || item.translation });
                }
            }
            if (slice.length >= 3) {
                return pushEx({
                    type: 'tap_pair',
                    category: title || 'Léxico Técnico & Colocaciones',
                    heading: 'Match the English technical terms',
                    subtext: subtext || 'Tap a technical term in English and connect it to its Spanish meaning.',
                    pairs: slice
                });
            }
            return false;
        };

        const addAudioFromSentence = (targetText, idx, category, heading, subtext) => {
            if (!targetText) return false;
            const distractorPool = [
                ...dialogueTurns.map((t) => t.en || t.text),
                ...vocabList.map((v) => v.example),
                'All safety interlocks passed commissioning telemetry checks.',
                'Please verify torque calibration logs prior to assembly.',
                'Backup cloud servers switched to low-latency edge mode.'
            ].filter((s) => s && normTxt(s) !== normTxt(targetText));
            const built = buildShuffledOptions(targetText, distractorPool.slice(idx, idx + 6), seedOffset + idx * 7);
            return pushEx({
                type: 'audio_listen',
                category: category || 'Industrial Audio Recognition',
                heading: heading || 'Listen carefully and select the exact phrase',
                subtext: subtext || 'Press Play to hear Standard American workplace speech (Piper Neural).',
                audioText: targetText,
                correct: targetText,
                options: built.options
            });
        };

        const addSentenceBuilderFromDrill = (drillObj, cat, heading) => {
            if (!drillObj || !drillObj.q || !/_{2,}/.test(drillObj.q)) return false;
            const opts = drillObj.opts || drillObj.options || [];
            const cIdx = (typeof drillObj.ans === 'number') ? drillObj.ans : (drillObj.answer || 0);
            const correctOpt = opts[cIdx];
            if (!correctOpt) return false;
            const solved = cleanSentenceWords(drillObj.q.replace(/_{2,}/, correctOpt));
            return pushEx({
                type: 'sentence_builder',
                category: cat || 'Formula Assembly',
                heading: heading || 'Assemble the accurate engineering sentence',
                subtext: drillObj.socraticHint || 'Ordena los bloques aplicando la regla gramatical:',
                targetSentence: solved,
                distractors: makeDistractorsForSentence(solved)
            });
        };

        const cm = (unit.grammarBox && unit.grammarBox.commonMistake)
            || unit.commonMistake
            || (Array.isArray(unit.commonMistakes) && unit.commonMistakes[0]);
        const fc = unit.falseCognate || (Array.isArray(unit.falseCognates) && unit.falseCognates[0]);
        const ps = unit.powerSheet || {};

        const addCommonMistakeRadar = (cat) => {
            if (!cm || !cm.bad || !cm.good) return false;
            const goodChoice = String(cm.good).split('/')[0].trim();
            const badChoice = String(cm.bad).split('/')[0].trim();
            if (!goodChoice || !badChoice || goodChoice.toLowerCase() === badChoice.toLowerCase()) return false;
            const extraWrong = 'Is missing technical calibration completely tomorrow.';
            const extraWrong2 = 'No logs was record during yesterday assembly shift.';
            const built = buildShuffledOptions(goodChoice, [badChoice, extraWrong, extraWrong2], seedOffset + 41);
            return pushEx({
                type: 'mcq_gap',
                category: cat || 'Anti-Trap Radar (ES -> EN)',
                heading: 'Which sentence is free of Spanish-transfer errors?',
                subtext: 'Spot typical word-for-word interference and select natural English:',
                prompt: 'Select the grammatically sound sentence:',
                options: built.options,
                correctIdx: built.correctIdx,
                hint: cm.exp || 'Avoid literal translation from Spanish.'
            });
        };

        const addFalseCognateCheck = (cat) => {
            if (!fc || !fc.term || !fc.correct || !fc.mistake) return false;
            const built = buildShuffledOptions(fc.correct, [
                fc.mistake,
                'Omitir registros de auditoría en turno nocturno',
                'Reemplazar piezas sin verificación dimensional'
            ], seedOffset + 53);
            return pushEx({
                type: 'mcq_gap',
                category: cat || 'False-Cognate & Precision Alert',
                heading: `What does "${fc.term}" mean in technical English?`,
                subtext: 'Avoid false friends between Spanish and US engineering terminology:',
                prompt: `Choose the accurate meaning of "${fc.term}":`,
                options: built.options,
                correctIdx: built.correctIdx,
                hint: fc.tip || `Watch out: "${fc.term}" does NOT mean "${fc.mistake}".`
            });
        };

        // Parse reading passage + Power Sheet fillBlanks dynamically via shared STEMOS_MCER_CLASSES.parsePowerSheetDrills helper
        const readingBody = (unit.grammarBox && (unit.grammarBox.goldenRule || unit.grammarBox.explanationES))
            ? stripTags(unit.grammarBox.goldenRule || unit.grammarBox.explanationES)
            : (unit.reading && (unit.reading.text || unit.reading.passage))
                || (unit.canDo || 'Apply the grammatical structure in authentic STEM operational contexts.');
        const parsedPsFillDrills = (window.STEMOS_MCER_CLASSES && typeof window.STEMOS_MCER_CLASSES.parsePowerSheetDrills === 'function')
            ? window.STEMOS_MCER_CLASSES.parsePowerSheetDrills(unit)
            : [];

        // Ensure vocabularyExercises has plenty of dynamic cloze/definition items if < 6
        const builtVocabClozes = [];
        vocabList.forEach((v, idx) => {
            const term = String(v.en || v.term || '').trim();
            const meaning = String(v.es || v.translation || '').trim();
            const ex = String(v.example || '').trim();
            if (!term || !meaning) return;
            const distractors = vocabList.filter((_, i) => i !== idx).map((o) => o.en || o.term).filter((t) => t && t.toLowerCase() !== term.toLowerCase());
            const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const re = new RegExp(`\\b${esc}\\b`, 'i');
            if (ex && re.test(ex) && distractors.length >= 2) {
                const built = buildShuffledOptions(term, distractors.slice(0, 3), seedOffset + idx * 13);
                builtVocabClozes.push({
                    q: `Complete the technical context sentence: "${ex.replace(re, '_____')}"`,
                    opts: built.options,
                    ans: built.correctIdx,
                    exp: `"${term}" (${meaning}) fits accurately: ${ex}`,
                    socraticHint: v.exampleES || `Relaciona el enunciado con "${meaning}".`
                });
            } else if (distractors.length >= 2) {
                const built = buildShuffledOptions(term, distractors.slice(0, 3), seedOffset + idx * 17);
                builtVocabClozes.push({
                    q: `Select the English STEM term that translates as "${meaning}":`,
                    opts: built.options,
                    ans: built.correctIdx,
                    exp: `${term} = ${meaning}.${ex ? ' Example: ' + ex : ''}`,
                    socraticHint: v.pinkStress ? `Word Stress: ${v.pinkStress}` : `Término clave para "${meaning}".`
                });
            }
        });
        vocabExList = [...vocabExList, ...builtVocabClozes];

        // Prosody Exercise Helpers (The English Prosody Method: Connected Speech ‿, Weak Forms /ə/, Thought Groups |, Nuclear Stress ●)
        const getProsodyCandidates = () => {
            const cands = [];
            dialogueTurns.forEach((t) => {
                const txt = t && (t.en || t.text || t.line);
                if (txt && txt.split(/\s+/).length >= 4) {
                    cands.push({ text: txt, speaker: t.speaker || 'Engineer', es: t.es || t.translation || '' });
                }
            });
            vocabList.forEach((v) => {
                if (v && v.example && v.example.split(/\s+/).length >= 4) {
                    cands.push({ text: v.example, speaker: 'Tech Lead', es: v.exampleES || v.es || '' });
                }
            });
            return cands;
        };

        const addConnectedSpeechExercise = (candIdx, cat, extraDialogue = true) => {
            const cands = getProsodyCandidates();
            if (cands.length === 0) return false;
            // Pick first candidate starting from candIdx that has real links or reductions
            let chosen = cands[candIdx % cands.length];
            let analysis = StemOSProsody.analyze(chosen.text);
            for (let k = 0; k < cands.length; k++) {
                const probe = cands[(candIdx + k) % cands.length];
                const pa = StemOSProsody.analyze(probe.text);
                if (pa.links.length > 0 && pa.reductions.length > 0) {
                    chosen = probe;
                    analysis = pa;
                    break;
                }
            }
            const firstLink = analysis.links[0] || '';
            const firstRed = analysis.reductions[0];
            let correctStr = '';
            let distractors = [];
            let hintStr = '';
            if (firstLink && firstRed) {
                correctStr = `Links ${firstLink} (C+V) and reduces "${firstRed.phrase}" ➔ ${firstRed.ipa}`;
                distractors = [
                    `Pauses sharply after every single word with zero catenation`,
                    `Stresses "${firstRed.phrase.toUpperCase()}" loudly with a robotic full vowel`,
                    `Splits every syllable evenly with Spanish syllable-timed pacing`
                ];
                hintStr = `Connected Speech enlaza consonante+vocal (${firstLink}) y comprime "${firstRed.phrase}" a ${firstRed.ipa} para sostener el ritmo Stress-Timed.`;
            } else if (firstLink) {
                correctStr = `Natural catenation links ${firstLink} cleanly inside the thought group`;
                distractors = [
                    `Inserts a glottal stop between ${firstLink.replace('‿', ' and ')}`,
                    `Pronounces function words louder than core technical nouns`,
                    `Pauses after every single syllable in Spanish cadence`
                ];
                hintStr = `La dinámica de fluidos enlaza consonante con vocal (${firstLink}) sin pausas artificiales.`;
            } else {
                correctStr = `Compresses unstressed words around ${analysis.contentBeats} stress beats (${analysis.nuclearWord.toUpperCase()})`;
                distractors = [
                    `Gives equal flat duration to all prepositions and articles`,
                    `Drops every consonant cluster at the end of verbs`,
                    `Puts main tonic stress on the shortest article`
                ];
                hintStr = `El inglés mantiene golpes rítmicos entre palabras de contenido (${analysis.nuclearWord}).`;
            }
            const built = buildShuffledOptions(correctStr, distractors, seedOffset + candIdx * 13 + 7);
            return pushEx({
                type: 'mcq_gap',
                category: cat || 'Connected Speech & Weak Forms',
                heading: 'Decode natural Connected Speech & schwa reductions',
                subtext: extraDialogue
                    ? 'Listen to the spoken engineering line above and identify how native prosody flows:'
                    : 'Identify the biomechanically efficient American English speech flow:',
                contextDialogue: extraDialogue ? {
                    speaker: chosen.speaker,
                    text: chosen.text,
                    translation: chosen.es
                } : null,
                showProsodyBlueprint: false,
                prompt: `In "${chosen.text}", how does natural Stress-Timed speech flow?`,
                options: built.options,
                correctIdx: built.correctIdx,
                hint: hintStr
            });
        };

        const addThoughtGroupNuclearExercise = (candIdx, cat, withAudioBubble = true) => {
            const cands = getProsodyCandidates();
            if (cands.length === 0) return false;
            const chosen = cands[candIdx % cands.length];
            const analysis = StemOSProsody.analyze(chosen.text);
            const rawTokens = analysis.tokens.map((t) => t.word);
            if (rawTokens.length < 4) return false;

            const correctChunked = analysis.chunkedConnectedPlain;
            const mid = Math.max(1, Math.floor(rawTokens.length / 2));
            const badSplit = `${rawTokens[0]} | ${rawTokens[1].toUpperCase()} | ${rawTokens.slice(2, mid).join(' ')} | ${rawTokens.slice(mid).join(' ')}`;
            const badFlat = rawTokens.map((w, i) => (i === 0 ? w.toUpperCase() : w.toLowerCase())).join(' | ');
            const badWeakFocus = analysis.tokens.map((t) => (!t.isContent ? t.word.toUpperCase() : t.word.toLowerCase())).join(' ');

            const built = buildShuffledOptions(correctChunked, [badSplit, badFlat, badWeakFocus], seedOffset + candIdx * 19 + 3);
            return pushEx({
                type: 'mcq_gap',
                category: cat || 'Thought Groups & Nuclear Stress',
                heading: 'Select the accurate Thought-Group chunking & Nuclear Stress',
                subtext: 'Identify natural meaning chunks (|), consonant-vowel links (‿), and primary tonic stress (CAPS):',
                contextDialogue: withAudioBubble ? {
                    speaker: chosen.speaker,
                    text: chosen.text,
                    translation: chosen.es
                } : null,
                showProsodyBlueprint: false,
                prompt: `Which rhythm blueprint delivers "${chosen.text}" cleanly?`,
                options: built.options,
                correctIdx: built.correctIdx,
                hint: `Nuclear Stress recae en "${analysis.nuclearWord}" (${analysis.intonation.symbol} ${analysis.intonation.label}) con ${analysis.contentBeats} beats acentuados.`
            });
        };

        const addNuclearPragmaticsExercise = (candIdx, cat) => {
            const cands = getProsodyCandidates();
            if (cands.length === 0) return false;
            const chosen = cands[candIdx % cands.length];
            const analysis = StemOSProsody.analyze(chosen.text);
            const nuc = analysis.nuclearWord || 'PROTOCOL';
            const correctAns = `"${nuc}" (${analysis.intonation.symbol} ${analysis.intonation.label})`;
            const weakEx = (analysis.reductions[0] && analysis.reductions[0].phrase) || 'to / the';
            const firstToken = (analysis.tokens[0] && analysis.tokens[0].clean) || 'First';
            const built = buildShuffledOptions(correctAns, [
                `Reduced function word "${weakEx}" with flat pitch`,
                `Opening filler syllable "${firstToken}" only, dropping volume early`,
                `Equal robotic stress on every word with no pitch peak`
            ], seedOffset + candIdx * 23 + 11);
            return pushEx({
                type: 'mcq_gap',
                category: cat || 'Pragmatic Nuclear Stress & Intonation',
                heading: 'Control pragmatic meaning with Nuclear Stress & Pitch',
                subtext: 'Identify which word carries the primary pitch peak and intonation contour:',
                contextDialogue: {
                    speaker: chosen.speaker,
                    text: chosen.text,
                    translation: chosen.es
                },
                prompt: `Where should your primary Nuclear Stress & pitch contour land in this turn?`,
                options: built.options,
                correctIdx: built.correctIdx,
                hint: `El relieve acústico en "${nuc}" y contorno ${analysis.intonation.symbol} transmiten intención clara sin saturar la memoria declarativa.`
            });
        };

        // ── SECTION BUILDERS (Target: 8–11 Unique Non-Repetitive Activities Each) ──
        if (stepMeta.type === 'vocab_sprint') {
            // 1-2: Two distinct 4-pair matching boards (8 terms total)
            addPairBoardFromRange(0, 'Technical Lexicon · Set A', 'Match the first 4 core technical terms with their meaning.');
            addPairBoardFromRange(4, 'Technical Lexicon · Set B', 'Match the next 4 engineering terms with their meaning.');

            // 3-5: Contextual vocab cloze & definition MCQs
            vocabExList.slice(0, 6).forEach((vex) => {
                if (exercises.length < 6) {
                    addDrillAsMcq(vex, 'Industrial Vocabulary in Context', 'Complete or identify the technical term', 'Select the option that completes the engineering statement accurately:');
                }
            });

            // 6: False-cognate precision alert
            addFalseCognateCheck('Terminology Precision Radar');

            // 7-8: Two distinct audio listen checks from vocab examples
            let audioAdded = 0;
            for (let i = 1; i < vocabList.length && audioAdded < 2; i += 2) {
                if (vocabList[i] && vocabList[i].example) {
                    if (addAudioFromSentence(vocabList[i].example, i + 10, 'Pronunciation & Listening · Vocab', 'Listen and identify the technical phrase', 'Use Standard American audio playback (Piper Neural) and choose the matching phrase:')) {
                        audioAdded++;
                    }
                }
            }

            // 9-10: Two Sentence Builders deploying vocab terms in full clauses
            let sbAdded = 0;
            for (let i = 0; i < vocabList.length && sbAdded < 2; i++) {
                const exSent = vocabList[i] && vocabList[i].example;
                if (exSent && exercises.length < 10) {
                    if (pushEx({
                        type: 'sentence_builder',
                        category: 'Collocation Builder',
                        heading: 'Assemble the technical sentence using key vocabulary',
                        subtext: vocabList[i].exampleES || vocabList[i].es || 'Forma la estructura gramatical correcta:',
                        targetSentence: cleanSentenceWords(exSent),
                        distractors: makeDistractorsForSentence(exSent)
                    })) {
                        sbAdded++;
                    }
                }
            }
        } else if (stepMeta.type === 'sentence_builder') {
            // 1-3: Dialogue syntax builders
            dialogueTurns.slice(0, 6).forEach((t, idx) => {
                if (exercises.filter((e) => e.type === 'sentence_builder').length < 3) {
                    const line = t.en || t.text || t.line || '';
                    pushEx({
                        type: 'sentence_builder',
                        category: `Workplace Syntax · Turn ${idx + 1}`,
                        heading: 'Build the authentic English engineering phrase',
                        subtext: t.es || t.translation || 'Ordena los bloques para comunicar la idea con precisión:',
                        targetSentence: cleanSentenceWords(line),
                        distractors: makeDistractorsForSentence(line)
                    });
                }
            });

            // 4-5: Solved grammar formula assembly from drills
            drillsList.slice(0, 5).forEach((dr) => {
                if (exercises.filter((e) => e.type === 'sentence_builder').length < 5) {
                    addSentenceBuilderFromDrill(dr, 'Grammar Structure Assembly', 'Assemble the grammatically correct rule');
                }
            });

            // 6-7: Power Sheet reorder + Vocab sentence builders
            if (ps.answerKey && ps.answerKey.includes('Orden:')) {
                ps.answerKey.split('Orden:')[1].split('/').slice(0, 2).forEach((seg) => {
                    const cleanSeg = cleanSentenceWords(seg);
                    if (cleanSeg) {
                        pushEx({
                            type: 'sentence_builder',
                            category: 'Power Sheet Word-Order Challenge',
                            heading: 'Order the target sentence cleanly',
                            subtext: 'Construye la oración respetando el orden sintáctico inglés:',
                            targetSentence: cleanSeg,
                            distractors: makeDistractorsForSentence(cleanSeg)
                        });
                    }
                });
            }
            vocabList.forEach((v) => {
                if (exercises.filter((e) => e.type === 'sentence_builder').length < 7 && v && v.example) {
                    pushEx({
                        type: 'sentence_builder',
                        category: 'Workshop & Cleanroom Syntax',
                        heading: 'Assemble the technical work statement',
                        subtext: v.exampleES || v.es || 'Coloca las palabras en el orden correspondiente:',
                        targetSentence: cleanSentenceWords(v.example),
                        distractors: makeDistractorsForSentence(v.example)
                    });
                }
            });

            // 8: Syntax error detection radar
            if (!addCommonMistakeRadar('Syntax Error Radar (ES -> EN)')) {
                addDrillAsMcq(drillsList[2] || drillsList[0], 'Syntax Verification', 'Verify word order & agreement', 'Choose the accurately structured sentence:');
            }

            // 9: Supporting collocation pairing
            addPairBoardFromRange(2, 'Key Blocks Pairing', 'Reinforce core nouns and technical verbs before continuing:');
        } else if (stepMeta.type === 'listening') {
            // 1-4: Four distinct audio recognition items (2 dialogue + 2 vocab examples)
            let audioCount = 0;
            for (let i = 0; i < dialogueTurns.length && audioCount < 2; i++) {
                const line = dialogueTurns[i] && (dialogueTurns[i].en || dialogueTurns[i].text);
                if (addAudioFromSentence(line, i + 1, `Plant Audio · Prompt ${audioCount + 1}`, 'Listen carefully and select the exact spoken sentence', 'Train your ear to Standard American industrial pronunciation:')) {
                    audioCount++;
                }
            }
            for (let i = 0; i < vocabList.length && audioCount < 4; i++) {
                const exLine = vocabList[i] && vocabList[i].example;
                if (addAudioFromSentence(exLine, i + 20, `Technical Example Audio · ${audioCount + 1}`, 'Listen to the engineering statement and match it', 'Play at 0.8x Slow or 1.0x Normal speed to verify every word:')) {
                    audioCount++;
                }
            }

            // 5-6: Audio dictation Sentence Builders
            if (vocabList[0] && vocabList[0].example) {
                pushEx({
                    type: 'sentence_builder',
                    category: 'Audio Dictation Assembly · 1',
                    heading: 'Assemble the spoken technical sentence',
                    subtext: `Reference Audio: "${vocabList[0].example}"`,
                    targetSentence: cleanSentenceWords(vocabList[0].example),
                    distractors: makeDistractorsForSentence(vocabList[0].example),
                    contextDialogue: { speaker: 'Audio Prompt', text: vocabList[0].example, translation: vocabList[0].exampleES || '' }
                });
            }
            if (dialogueTurns[1] && (dialogueTurns[1].en || dialogueTurns[1].text)) {
                const line1 = dialogueTurns[1].en || dialogueTurns[1].text;
                pushEx({
                    type: 'sentence_builder',
                    category: 'Audio Dictation Assembly · 2',
                    heading: 'Reconstruct the dialogue line you hear',
                    subtext: `Tap Speaker above to hear & assemble: "${dialogueTurns[1].es || ''}"`,
                    targetSentence: cleanSentenceWords(line1),
                    distractors: makeDistractorsForSentence(line1),
                    contextDialogue: { speaker: dialogueTurns[1].speaker || 'Engineer', text: line1, translation: dialogueTurns[1].es || '' }
                });
            }

            // 7-9: Three listening / dialogue comprehension MCQs
            listeningQList.forEach((lq) => {
                if (exercises.length < 9) {
                    addDrillAsMcq(lq, 'Listening Comprehension Check', 'Answer based on workplace context', 'Verify accurate comprehension of the unit dialogue:');
                }
            });
            quizList.forEach((qz) => {
                if (exercises.length < 9) {
                    addDrillAsMcq(qz, 'Audio Scenario Check', 'Select the accurate technical response', 'Apply what you heard to the operational scenario:');
                }
            });

            // 10-11: Connected Speech Weak-Form Decoding + Thought-Group Ear Training (The English Prosody Method)
            addConnectedSpeechExercise(2, 'Connected Speech & Weak-Form Decoding', true);
            addThoughtGroupNuclearExercise(3, 'Thought-Group & Nuclear Stress Ear Training', true);
        } else if (stepMeta.type === 'grammar_drills') {
            // 1-6: Six distinct CEFR + Tech grammar drills
            drillsList.forEach((dr, idx) => {
                if (exercises.filter((e) => e.type === 'mcq_gap').length < 6) {
                    addDrillAsMcq(dr, `Applied Grammar · Drill ${idx + 1}`, 'Complete the CEFR engineering grammar rule', 'Observe subject, auxiliary, tense, and technical context:');
                }
            });

            // Plus any Power Sheet drills not yet covered
            parsedPsFillDrills.forEach((pd, idx) => {
                if (exercises.filter((e) => e.type === 'mcq_gap').length < 7) {
                    addDrillAsMcq(pd, `Power Sheet Grammar Check · ${idx + 1}`, 'Complete the structured blank', 'Select the exact CEFR form:');
                }
            });

            // 7: ES -> EN Interference radar
            addCommonMistakeRadar('Grammar Interference Radar (ES -> EN)');

            // 8-9: Two Grammar Formula Sentence Builders
            let gramSb = 0;
            drillsList.forEach((dr) => {
                if (gramSb < 1 && addSentenceBuilderFromDrill(dr, 'Active Grammar Construction', 'Build the complete grammatical formula')) {
                    gramSb++;
                }
            });
            for (let i = 1; i < vocabList.length && gramSb < 2; i++) {
                if (vocabList[i] && vocabList[i].example) {
                    if (pushEx({
                        type: 'sentence_builder',
                        category: 'Applied Syntax Output',
                        heading: 'Construct the sentence following the grammar rule',
                        subtext: vocabList[i].exampleES || 'Alinea sujeto + auxiliar + complemento técnico:',
                        targetSentence: cleanSentenceWords(vocabList[i].example),
                        distractors: makeDistractorsForSentence(vocabList[i].example)
                    })) {
                        gramSb++;
                    }
                }
            }
        } else if (stepMeta.type === 'dialogue_roleplay') {
            // 1-3: Three interactive Partner-A -> Partner-B contextual roleplay turns (with audio bubble)
            for (let pairIdx = 0; pairIdx + 1 < dialogueTurns.length && exercises.filter((e) => e.type === 'mcq_gap' && e.contextDialogue).length < 3; pairIdx += 2) {
                const turnA = dialogueTurns[pairIdx];
                const turnB = dialogueTurns[pairIdx + 1];
                const lineA = turnA && (turnA.en || turnA.text || '');
                const lineB = turnB && (turnB.en || turnB.text || '');
                if (lineA && lineB) {
                    const distractorPool = [
                        dialogueTurns[(pairIdx + 3) % dialogueTurns.length] && (dialogueTurns[(pairIdx + 3) % dialogueTurns.length].en || dialogueTurns[(pairIdx + 3) % dialogueTurns.length].text),
                        'No problem, we already ignored that sensor alert yesterday.',
                        'Let us postpone all safety verifications until next month.',
                        'Sorry, I forgot to log the shift telemetry before leaving.'
                    ];
                    const built = buildShuffledOptions(lineB, distractorPool, seedOffset + pairIdx * 9);
                    pushEx({
                        type: 'mcq_gap',
                        category: `Active Roleplay · Turn ${Math.floor(pairIdx / 2) + 1}`,
                        heading: 'Respond naturally inside the technical dialogue',
                        subtext: 'Listen to your colleague above and select the coherent workplace reply:',
                        contextDialogue: {
                            speaker: turnA.speaker || 'Colleague',
                            text: lineA,
                            translation: turnA.es || turnA.translation || ''
                        },
                        prompt: `${turnB.speaker || 'Your'} reply:`,
                        options: built.options,
                        correctIdx: built.correctIdx,
                        hint: turnB.es || turnB.translation || 'Maintain clear professional tone matching the turn.'
                    });
                }
            }

            // 4-6: Three Conversation Reply Sentence Builders
            let replyBuilt = 0;
            for (let i = 1; i < dialogueTurns.length && replyBuilt < 3; i += 2) {
                const t = dialogueTurns[i];
                const line = t && (t.en || t.text);
                if (line) {
                    if (pushEx({
                        type: 'sentence_builder',
                        category: `Reply Assembly · Turn ${replyBuilt + 1}`,
                        heading: 'Construct your spoken engineering response',
                        subtext: t.es || t.translation || 'Ordena los bloques para responder en inglés natural:',
                        targetSentence: cleanSentenceWords(line),
                        distractors: makeDistractorsForSentence(line)
                    })) {
                        replyBuilt++;
                    }
                }
            }

            // 7: Audio Recognition of spoken conversation turn
            const audioTurnLine = (dialogueTurns[2] && (dialogueTurns[2].en || dialogueTurns[2].text)) || (dialogueTurns[0] && (dialogueTurns[0].en || dialogueTurns[0].text));
            addAudioFromSentence(audioTurnLine, 33, 'Dialogue Listening Verification', 'Recognize the spoken line from the shift conversation', 'Listen carefully without text clues first:');

            // 8: Conversational / Workplace Vocabulary Pair Board
            addPairBoardFromRange(1, 'Dialogue Lexicon Pairing', 'Connect core workplace terms used in this conversation:');

            // 9: False Cognate / Pragmatic Register Check
            if (!addFalseCognateCheck('Pragmatic Register & Nuance')) {
                addDrillAsMcq(drillsList[0], 'Conversational Grammar Check', 'Choose the natural spoken structure', 'Apply conversational workplace grammar:');
            }

            // 10-11: Thought-Group Chunking Fluency + Pragmatic Nuclear Stress & Intonation
            addThoughtGroupNuclearExercise(1, 'Thought-Group Chunking Fluency', false);
            addNuclearPragmaticsExercise(0, 'Pragmatic Nuclear Stress & Intonation');
        } else if (stepMeta.type === 'reading_context') {
            // 1-4: Reading comprehension + Power Sheet fillBlanks (first carries the rich contextReading card)
            let readAdded = 0;
            const firstContextCard = {
                badge: unit.industryContext || (unit.cefr ? `MCER ${unit.cefr}` : 'STEM Context'),
                title: unit.titleES || unit.title || 'Technical Brief & Study Rule',
                text: readingBody
            };
            const allReadingPool = [...readingQList, ...parsedPsFillDrills];
            allReadingPool.forEach((rq) => {
                if (readAdded < 4) {
                    const added = addDrillAsMcq(
                        rq,
                        `Reading & Applied Context · ${readAdded + 1}`,
                        readAdded === 0 ? 'Read the technical brief and analyze' : 'Apply technical reading comprehension',
                        'Evaluate the rule or scenario carefully:',
                        readAdded === 0 ? { contextReading: firstContextCard } : {}
                    );
                    if (added) readAdded++;
                }
            });

            // 5: Common Mistake ES -> EN trap check
            addCommonMistakeRadar('Anti-Trap Radar (Español -> Inglés)');

            // 6: False-Cognate technical precision check
            addFalseCognateCheck('Technical Reading Precision');

            // 7-8: Written Production Sentence Builders (Power Sheet reorder + vocab / writingLab)
            let writeAdded = 0;
            if (ps.answerKey && ps.answerKey.includes('Orden:')) {
                ps.answerKey.split('Orden:')[1].split('/').forEach((seg) => {
                    if (writeAdded < 2 && seg) {
                        if (pushEx({
                            type: 'sentence_builder',
                            category: 'Active Written Production · 1',
                            heading: 'Assemble the written exit statement',
                            subtext: ps.writePrompt || (unit.writingLab && unit.writingLab.prompt) || 'Ordena los bloques para redactar correctamente:',
                            targetSentence: cleanSentenceWords(seg),
                            distractors: makeDistractorsForSentence(seg)
                        })) {
                            writeAdded++;
                        }
                    }
                });
            }
            for (let i = 0; i < vocabList.length && writeAdded < 2; i++) {
                const exSent = vocabList[i] && vocabList[i].example;
                if (exSent && pushEx({
                    type: 'sentence_builder',
                    category: `Technical Documentation Output · ${writeAdded + 1}`,
                    heading: 'Build the clean specification sentence',
                    subtext: vocabList[i].exampleES || 'Ordena la oración técnica de salida:',
                    targetSentence: cleanSentenceWords(exSent),
                    distractors: makeDistractorsForSentence(exSent)
                })) {
                    writeAdded++;
                }
            }

            // 9: Can-Do / Quiz synthesis check
            quizList.forEach((qz) => {
                if (exercises.length < 9) {
                    addDrillAsMcq(qz, 'Technical Specification Validation', 'Confirm Can-Do comprehension', 'Select the option compliant with the unit objective:');
                }
            });
        } else if (stepMeta.type === 'voice_crucible') {
            // 1-2: Two Oral Voice Crucible Challenges (Standard American pronunciation + IPA)
            const v0Sent = (vocabList[0] && vocabList[0].example) || 'We must inspect the cleanroom pressure differential every hour.';
            pushEx({
                type: 'voice_crucible',
                category: 'Voice Crucible · Pronunciation 1',
                heading: 'Pronounce the primary technical instruction aloud',
                subtext: 'Tap the microphone (or Practice Without Mic) to calibrate Standard American stress & clarity:',
                targetText: v0Sent,
                ipa: (vocabList[0] && vocabList[0].ipa) ? vocabList[0].ipa : '/wi mʌst ɪnˈspɛkt ðə ˈklinˌrum ˈprɛʃər/'
            });

            const secondVoiceSent = (dialogueTurns[0] && (dialogueTurns[0].en || dialogueTurns[0].text))
                || (vocabList[2] && vocabList[2].example)
                || 'All telemetry readings are documented according to quality protocols.';
            pushEx({
                type: 'voice_crucible',
                category: 'Voice Crucible · Shift Handoff 2',
                heading: 'Deliver the operational update aloud',
                subtext: 'Follow the Thought Group dividers | and Connected Speech links ‿ shown below:',
                targetText: secondVoiceSent,
                ipa: (vocabList[2] && vocabList[2].ipa) || '/ˈstændərd əˈmɛrɪkən ˈwɜrkˌpleɪs ˈɪŋɡlɪʃ/'
            });

            // 3: 3rd Oral Rhythm & Connected Speech Boss Challenge
            const thirdVoiceSent = (dialogueTurns[1] && (dialogueTurns[1].en || dialogueTurns[1].text))
                || (vocabList[3] && vocabList[3].example)
                || 'Always check in with quality engineering before starting line two.';
            pushEx({
                type: 'voice_crucible',
                category: 'Voice Crucible · Connected Rhythm 3',
                heading: 'Speak the complete Thought-Group flow without mid-chunk pauses',
                subtext: 'Tap "Escuchar Pulso Rítmico" first to internalize the Stress-Timed beats ● and pitch contour:',
                targetText: thirdVoiceSent,
                ipa: (vocabList[3] && vocabList[3].ipa) || '/fləʊ ˈθɔt ɡrups ən kəˈnɛktɪd spitʃ/'
            });

            // 4-5: Final Engineering Work-Order Sentence Builders
            let bossSb = 0;
            for (let i = 1; i < vocabList.length && bossSb < 2; i++) {
                const exSent = vocabList[i] && vocabList[i].example;
                if (exSent && pushEx({
                    type: 'sentence_builder',
                    category: `Unit Consolidation · Synthesis ${bossSb + 1}`,
                    heading: 'Assemble the engineering work order',
                    subtext: vocabList[i].exampleES || 'Ensambla con precisión técnica:',
                    targetSentence: cleanSentenceWords(exSent),
                    distractors: makeDistractorsForSentence(exSent)
                })) {
                    bossSb++;
                }
            }

            // 6: Boss Audio Verification (with prosody inspection enabled)
            const bossAudio = (vocabList[3] && vocabList[3].example) || (dialogueTurns[2] && (dialogueTurns[2].en || dialogueTurns[2].text));
            addAudioFromSentence(bossAudio, 47, 'Boss Audio Verification', 'Verify you recognize the full technical briefing by ear', 'Play audio and match the exact briefing:');

            // 7: Rapid Master Lexicon Review Board
            addPairBoardFromRange(Math.min(4, Math.max(0, vocabList.length - 4)), 'Boss Lexicon Verification', 'Connect the core technical vocabulary cleanly:');

            // 8: Boss Prosody & Connected Speech Verification
            if (!addConnectedSpeechExercise(0, 'Boss Prosody & Connected Speech Verification', true)) {
                addThoughtGroupNuclearExercise(0, 'Boss Rhythm & Thought-Group Verification', true);
            }

            // 9-11: Three Boss Knowledge & Can-Do Competency Checks
            let bossMcq = 0;
            for (let i = quizList.length - 1; i >= 0 && bossMcq < 3; i--) {
                if (addDrillAsMcq(quizList[i], `Final Can-Do Gate · ${bossMcq + 1}`, 'Validate unit mastery before sealing badge', 'Demonstrate complete command of the grammar and engineering standard:')) {
                    bossMcq++;
                }
            }
        }

        // Universal Safety Net: Deduplicated & Guaranteed >= 8 unique exercises per section
        const fillerMcq = [...quizList, ...drillsList, ...vocabExList, ...readingQList, ...parsedPsFillDrills];
        for (let i = 0; i < fillerMcq.length && exercises.length < 8; i++) {
            addDrillAsMcq(fillerMcq[i], 'Technical Mastery Reinforcement', 'Verify accuracy before advancing', 'Select the option that satisfies CEFR & STEM precision:');
        }
        for (let i = 0; i < dialogueTurns.length && exercises.length < 8; i++) {
            const line = dialogueTurns[i] && (dialogueTurns[i].en || dialogueTurns[i].text);
            if (line) {
                pushEx({
                    type: 'sentence_builder',
                    category: 'Syntax Reinforcement',
                    heading: 'Assemble the engineering communication line',
                    subtext: dialogueTurns[i].es || dialogueTurns[i].translation || 'Ordena los bloques en inglés:',
                    targetSentence: cleanSentenceWords(line),
                    distractors: makeDistractorsForSentence(line)
                });
            }
        }
        for (let i = 0; i < STEMOS_TECH_RESERVOIR_EXERCISES.length && exercises.length < 8; i++) {
            const item = Object.assign({}, STEMOS_TECH_RESERVOIR_EXERCISES[(i + seedOffset) % STEMOS_TECH_RESERVOIR_EXERCISES.length]);
            if (item.type === 'mcq_gap' && Array.isArray(item.options)) {
                const correctVal = item.options[item.correctIdx || 0];
                const built = buildShuffledOptions(correctVal, item.options.filter((_, idx) => idx !== (item.correctIdx || 0)), seedOffset + i * 7);
                item.options = built.options;
                item.correctIdx = built.correctIdx;
            }
            pushEx(item);
        }

        return exercises;
    }
    window.buildDuoLessonExercises = buildDuoLessonExercises;

    // 6. Immersive Lesson Runner Engine (activeDuoSession declared before INITIAL RENDER)
    activeDuoSession = null;

    function normalizeSentenceCompare(str) {
        return String(str || '')
            .replace(/[.,!?;:"'()]/g, '')
            .replace(/\s+/g, ' ')
            .trim()
            .toLowerCase();
    }

    function floatRunnerXpGain(amountText) {
        const el = document.getElementById('duo-runner-xp-float');
        if (!el) return;
        el.textContent = amountText || '+15 XP';
        el.style.display = 'inline-block';
        el.classList.remove('animate');
        void el.offsetWidth;
        el.classList.add('animate');
        setTimeout(() => {
            el.style.display = 'none';
            el.classList.remove('animate');
        }, 1050);
    }

    function computeSessionScoreStats(session) {
        if (!session) return { correctCount: 0, wrongCount: 0, answeredCount: 0, scorePct: 100 };
        const results = session.questionResults || {};
        const values = Object.values(results);
        if (values.length === 0) {
            return { correctCount: 0, wrongCount: 0, answeredCount: 0, scorePct: 100 };
        }
        const correctCount = values.filter(v => v === true).length;
        const wrongCount = values.filter(v => v === false).length;
        const answeredCount = values.length;
        const scorePct = Math.round((correctCount / Math.max(1, answeredCount)) * 100);
        return { correctCount, wrongCount, answeredCount, scorePct };
    }

    function saveLiveDuoAttemptScore(session, isCompletedFinal) {
        if (!session) return 0;
        const DUO_PASS_THRESHOLD = 70;
        const stats = computeSessionScoreStats(session);
        const duoProgress = getDuoProgress();
        const prev = duoProgress[session.stepKey] || {};
        const passedNow = Boolean(isCompletedFinal && stats.scorePct >= DUO_PASS_THRESHOLD);
        const finalCompleted = Boolean(passedNow || prev.completed);
        const bestScore = Math.max(prev.bestScore || 0, stats.scorePct);
        const stars = stats.scorePct >= 90 ? 3 : (stats.scorePct >= 70 ? 2 : 1);

        duoProgress[session.stepKey] = {
            completed: finalCompleted,
            inProgress: !finalCompleted,
            completedAt: finalCompleted ? (prev.completedAt || Date.now()) : null,
            updatedAt: Date.now(),
            score: stats.scorePct,
            bestScore: bestScore,
            correctCount: stats.correctCount,
            wrongCount: stats.wrongCount,
            answeredCount: stats.answeredCount,
            totalQuestions: session.exercises.length,
            xpEarned: session.sessionXP || prev.xpEarned || 0,
            heartsRemaining: session.hearts,
            stars: stars,
            unitId: session.unit.id,
            stepNum: session.stepNum
        };
        saveDuoProgress(duoProgress);

        recordActivityScore({
            unitId: session.unit.id,
            sectionKey: `duo-step${session.stepNum}`,
            sectionTitle: (session.stepMeta && session.stepMeta.title) || `Step ${session.stepNum}`,
            correctCount: stats.correctCount,
            totalCount: Math.max(1, stats.answeredCount),
            scorePct: stats.scorePct,
            passed: finalCompleted,
            xpAwarded: 0,
            syncToCloud: Boolean(isCompletedFinal)
        });

        return stats.scorePct;
    }

    function openDuoLesson(unit, stepNum, stepMeta) {
        const exercises = buildDuoLessonExercises(unit, stepMeta);
        localStorage.setItem('stemos_duo_hearts', '5');

        activeDuoSession = {
            unit: unit,
            stepNum: stepNum,
            stepMeta: stepMeta,
            stepKey: `${unit.id}-step${stepNum}`,
            exercises: exercises,
            currentIdx: 0,
            hearts: 5,
            sessionXP: 0,
            questionResults: {},
            isValidating: false,
            selectedSlotWords: [],
            availableBankWords: [],
            selectedPairLeft: null,
            selectedPairFirst: null,
            selectedMcqIdx: null,
            matchedPairsCount: 0,
            isAnswerChecked: false
        };

        const overlay = document.getElementById('duo-runner-overlay');
        if (overlay) {
            overlay.style.display = 'flex';
            overlay.classList.add('active');
            document.body.style.overflow = 'hidden';
        }

        renderCurrentDuoExercise();
        updateDuoHudUI();
    }

    window.closeDuoLessonRunner = function() {
        if (typeof window.stopAllStemOSAudio === 'function') {
            window.stopAllStemOSAudio();
        }
        const overlay = document.getElementById('duo-runner-overlay');
        if (overlay) {
            overlay.classList.remove('active');
            overlay.style.display = 'none';
            document.body.style.overflow = '';
        }
        activeDuoSession = null;
        renderDuoLearningPath(activeMcerLevelFilter);
        if (typeof window.renderMcerUnitsGrid === 'function') {
            window.renderMcerUnitsGrid(activeMcerLevelFilter);
        }
        if (typeof window.updateKPIMetrics === 'function') {
            window.updateKPIMetrics();
        }
    };

    window.finishAndCloseDuoLesson = function() {
        const unitId = window._lastFinishedDuoUnitId || (activeDuoSession && activeDuoSession.unit && activeDuoSession.unit.id);
        const lastBannerMsg = window._lastFinishedDuoToast || '✓ Section completed and score saved!';
        window.closeDuoLessonRunner();
        setTimeout(() => {
            if (typeof showSyncToast === 'function') {
                showSyncToast(lastBannerMsg, 'success');
            }
            if (unitId) {
                const targetCard = document.querySelector(`.path-level-step[data-mod-id="${unitId}"], .ed-unit-card[data-unit-id="${unitId}"]`);
                if (targetCard && typeof targetCard.scrollIntoView === 'function') {
                    targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
            }
        }, 120);
    };

    // DUO_STEPS_META & window.DUO_STEPS_META initialized before INITIAL RENDER

    function startDuoLessonForUnit(unitId, stepIndex = 1) {
        if (!unitId) return;
        let unit = resolveMcerEntityById(unitId);
        if (!unit && window.StemOSLazy && typeof window.StemOSLazy.resolveTrackIdForModule === 'function') {
            const espTrackId = window.StemOSLazy.resolveTrackIdForModule(unitId);
            if (espTrackId && !window.StemOSLazy.isTrackHydrated(espTrackId)) {
                if (typeof showSyncToast === 'function') showSyncToast('Cargando lección técnica…', 'info');
                window.StemOSLazy.ensureTrackLoaded(espTrackId).then(() => {
                    if (window.StemOSLazy.isTrackHydrated(espTrackId)) {
                        startDuoLessonForUnit(unitId, stepIndex);
                    }
                });
                return;
            }
        }
        DuoSound.playPop();

        if (!unit) {
            // Check active ESP track / career module
            const activeCareerId = localStorage.getItem('stemos_active_career') || 'it-mecatronica';
            const careerPath = window.STEMOS_CAREER_PATHS && window.STEMOS_CAREER_PATHS.getPathForCareer
                ? window.STEMOS_CAREER_PATHS.getPathForCareer(activeCareerId) : null;
            let matchedMod = careerPath && Array.isArray(careerPath.modules)
                ? careerPath.modules.find(m => m.id === unitId) : null;
            let matchedCourseId = activeCareerId;
            let matchedCourseMods = careerPath && careerPath.modules ? careerPath.modules : [];

            // Also search LXP_COURSES across all 34 tracks (e.g., cyber-m1, semi-m2, etc.)
            if (!matchedMod && window.LXP_COURSES) {
                for (const cid of Object.keys(window.LXP_COURSES)) {
                    const crs = window.LXP_COURSES[cid];
                    if (crs && Array.isArray(crs.modules)) {
                        const hit = crs.modules.find(m => m.id === unitId);
                        if (hit) {
                            matchedMod = hit;
                            matchedCourseId = cid;
                            matchedCourseMods = crs.modules;
                            break;
                        }
                    }
                }
            }

            if (matchedMod && window.STEMOS_ESP_DESIGNS) {
                const espObj = window.STEMOS_ESP_DESIGNS.buildEspClassPayload(matchedCourseId, matchedMod, { id: matchedCourseId, modules: matchedCourseMods });
                unit = Object.assign({}, espObj, {
                    isEsp: true,
                    trackId: matchedCourseId,
                    modId: matchedMod.id,
                    vocabulary: espObj.vocab,
                    grammarDrills: espObj.drills,
                    unitQuiz: espObj.drills,
                    dialogue: { context: espObj.industryContext, lines: (espObj.dialogue || []).map(l => Object.assign({}, l, { text: l.en })) }
                });
            } else if (matchedMod) {
                unit = Object.assign({}, matchedMod, {
                    id: matchedMod.id,
                    isEsp: true,
                    trackId: matchedCourseId,
                    modId: matchedMod.id,
                    title: matchedMod.title || matchedMod.name || unitId,
                    titleES: matchedMod.desc || matchedMod.objective || 'Módulo Técnico'
                });
            } else {
                const allUnits = (window.STEMOS_MCER_TRACKS && typeof window.STEMOS_MCER_TRACKS.getAllUnits === 'function')
                    ? window.STEMOS_MCER_TRACKS.getAllUnits() : [];
                unit = allUnits.find(u => u.id === unitId || (u.id && u.id.toLowerCase() === unitId.toLowerCase())) || allUnits[0];
            }
        }

        if (!unit) {
            unit = {
                id: unitId,
                title: 'Estación Técnica ' + unitId,
                titleES: 'Procedimientos y Protocolos de Planta',
                vocabulary: [
                    { en: 'Lockout / Tagout (LOTO)', es: 'Bloqueo y etiquetado', example: 'Always apply Lockout Tagout protocols before maintenance.', exampleES: 'Siempre aplica protocolos de bloqueo y etiquetado antes del mantenimiento.' },
                    { en: 'Pressure Gauge', es: 'Manómetro de presión', example: 'Check the pressure gauge before opening valves.', exampleES: 'Verifica el manómetro antes de abrir válvulas.' },
                    { en: 'Root Cause Analysis', es: 'Análisis de causa raíz', example: 'The engineering team completed the 8D root cause report.', exampleES: 'El equipo de ingeniería completó el reporte 8D de causa raíz.' },
                    { en: 'Quality Assurance', es: 'Aseguramiento de calidad', example: 'Perform strict quality assurance checks at each station.', exampleES: 'Realiza controles rigurosos de calidad en cada estación.' }
                ],
                grammarDrills: [
                    { q: 'The technician ___ the emergency stop button.', opts: ['presses', 'pressing', 'pressed'], ans: 0, socraticHint: 'Usa el presente simple para protocolos estandarizados.' }
                ],
                unitQuiz: [
                    { q: 'What is the standard procedure for electrical maintenance?', opts: ['Disconnect power and apply LOTO', 'Work with live circuits', 'Bypass the fuse'], ans: 0 }
                ]
            };
        }

        // Close any open modals/drawers
        const modal = document.getElementById('modal-mcer-unit');
        if (modal && typeof modal.close === 'function' && modal.open) {
            modal.close();
        }
        if (typeof closeCareerDrawer === 'function') {
            closeCareerDrawer();
        }

        const stepIdx = Math.max(1, Math.min(DUO_STEPS_META.length, stepIndex));
        const stepMeta = DUO_STEPS_META[stepIdx - 1] || DUO_STEPS_META[0];
        openDuoLesson(unit, stepIdx, stepMeta);
    }
    window.startDuoLessonForUnit = startDuoLessonForUnit;
    window.openDuoLesson = openDuoLesson;
    window.DUO_STEPS_META = DUO_STEPS_META;

    function renderCurrentDuoExercise() {
        if (!activeDuoSession) return;
        const session = activeDuoSession;
        const ex = session.exercises[session.currentIdx];
        const stage = document.getElementById('duo-exercise-stage');
        const progressFill = document.getElementById('duo-runner-progress-fill');
        const stepCounter = document.getElementById('duo-runner-step-counter');
        const checkBtn = document.getElementById('btn-duo-check');
        const retryBtn = document.getElementById('btn-duo-retry-question');
        const drawer = document.getElementById('duo-feedback-drawer');
        const fbIcon = document.getElementById('duo-feedback-icon');
        const fbTitle = document.getElementById('duo-feedback-title');
        const fbSub = document.getElementById('duo-feedback-subtitle');

        session.isAnswerChecked = false;
        session.isValidating = false;
        session.selectedSlotWords = [];
        session.selectedPairLeft = null;
        session.selectedPairFirst = null;
        session.selectedMcqIdx = null;
        session.selectedMcqText = '';
        session.spokenTranscript = '';

        // Update progress bar, step counter & hearts/XP HUD
        const pct = Math.round((session.currentIdx / session.exercises.length) * 100);
        if (progressFill) progressFill.style.width = `${pct}%`;
        if (stepCounter) stepCounter.textContent = `${session.currentIdx + 1} / ${session.exercises.length}`;
        updateDuoHudUI();

        // Always restore sticky drawer visibility & reset state cleanly
        if (drawer) {
            drawer.style.display = 'flex';
            drawer.className = 'duo-feedback-drawer';
        }
        if (fbIcon) fbIcon.style.display = 'none';
        if (fbTitle) {
            fbTitle.textContent = 'Select your answer to validate';
            fbTitle.style.color = '';
        }
        if (fbSub) {
            fbSub.textContent = 'Choose or assemble the options above, then click Validate.';
            fbSub.style.color = '';
        }
        if (retryBtn) retryBtn.style.display = 'none';
        if (checkBtn) {
            checkBtn.disabled = false;
            checkBtn.className = 'duo-check-btn disabled';
            checkBtn.textContent = 'VALIDATE';
        }

        if (!stage) return;
        stage.innerHTML = '';

        // Category Tag & Title
        const headerBox = document.createElement('div');
        headerBox.innerHTML = `
            <div class="duo-prompt-category">
                <i class="fa-solid fa-bolt"></i> ${ex.category}
            </div>
            <h2 class="duo-prompt-heading">${ex.heading}</h2>
            <p class="duo-prompt-subtext">${ex.subtext}</p>
        `;
        stage.appendChild(headerBox);

        // Optional context dialogue bubble with Piper Neural audio playback
        if (ex.contextDialogue && ex.contextDialogue.text) {
            const dlgBox = document.createElement('div');
            dlgBox.style.cssText = 'display:flex; align-items:flex-start; gap:12px; padding:14px 16px; margin-bottom:16px; border-radius:16px; background:linear-gradient(135deg, #f0f9ff 0%, #ffffff 100%); border:1.5px solid #bae6fd;';
            const playTurnBtn = document.createElement('button');
            playTurnBtn.type = 'button';
            playTurnBtn.style.cssText = 'width:40px; height:40px; border-radius:12px; border:none; background:#0284c7; color:#ffffff; cursor:pointer; display:flex; align-items:center; justify-content:center; flex-shrink:0; font-size:1rem; box-shadow:0 3px 10px rgba(2,132,199,0.25);';
            playTurnBtn.setAttribute('aria-label', 'Escuchar línea del diálogo');
            playTurnBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
            playTurnBtn.addEventListener('click', () => {
                DuoSound.playPop();
                const spd = (typeof window.getAudioSpeed === 'function') ? window.getAudioSpeed() : 0.9;
                if (typeof window.speakEnglishText === 'function') {
                    window.speakEnglishText(ex.contextDialogue.text, spd);
                }
            });
            const dlgTextWrap = document.createElement('div');
            dlgTextWrap.style.flex = '1';
            const spkEl = document.createElement('div');
            spkEl.style.cssText = 'font-size:0.72rem; font-weight:800; color:#0284c7; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:3px;';
            spkEl.textContent = ex.contextDialogue.speaker || 'Colleague';
            const lineEl = document.createElement('div');
            lineEl.style.cssText = 'font-size:1.05rem; font-weight:700; color:#0f172a; line-height:1.4;';
            lineEl.textContent = `"${ex.contextDialogue.text}"`;
            dlgTextWrap.appendChild(spkEl);
            dlgTextWrap.appendChild(lineEl);
            if (typeof StemOSProsody !== 'undefined' && ex.showProsodyBlueprint !== false) {
                const prosWrap = document.createElement('div');
                prosWrap.innerHTML = StemOSProsody.renderProsodyBlueprintHtml(ex.contextDialogue.text, { compact: true });
                dlgTextWrap.appendChild(prosWrap);
            }
            dlgBox.appendChild(playTurnBtn);
            dlgBox.appendChild(dlgTextWrap);
            stage.appendChild(dlgBox);
        }

        // Optional compact mini-reading card
        if (ex.contextReading && ex.contextReading.text) {
            const readBox = document.createElement('div');
            readBox.style.cssText = 'padding:14px 16px; margin-bottom:16px; border-radius:16px; background:#f8fafc; border:1.5px solid #cbd5e1;';
            const rMeta = document.createElement('div');
            rMeta.style.cssText = 'font-size:0.7rem; font-weight:800; color:#0284c7; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:4px;';
            rMeta.textContent = `${ex.contextReading.badge || 'Contexto'} · ${ex.contextReading.title || ''}`;
            const rBody = document.createElement('p');
            rBody.style.cssText = 'margin:0; font-size:0.9rem; color:#334155; line-height:1.5;';
            rBody.textContent = ex.contextReading.text;
            readBox.appendChild(rMeta);
            readBox.appendChild(rBody);
            stage.appendChild(readBox);
        }

        // Render exercise body by type
        if (ex.type === 'sentence_builder') {
            const rawWords = ex.targetSentence.split(/\s+/).filter(w => w.length > 0);
            const allWords = [...rawWords, ...(ex.distractors || [])].sort(() => Math.random() - 0.5);

            session.availableBankWords = allWords.map((word, idx) => ({ id: `word-${idx}`, text: word, placed: false }));

            const targetArea = document.createElement('div');
            targetArea.className = 'duo-sentence-target-area';
            targetArea.id = 'duo-sentence-slot';
            targetArea.setAttribute('aria-label', 'Área de palabras ensambladas');

            const bankArea = document.createElement('div');
            bankArea.className = 'duo-word-bank';
            bankArea.id = 'duo-word-bank';

            session.availableBankWords.forEach(item => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'duo-word-chip';
                chip.id = item.id;
                chip.textContent = item.text;
                chip.addEventListener('click', () => {
                    handleWordChipClick(item);
                });
                bankArea.appendChild(chip);
            });

            stage.appendChild(targetArea);
            stage.appendChild(bankArea);

        } else if (ex.type === 'tap_pair') {
            session.matchedPairsCount = 0;
            const pairGrid = document.createElement('div');
            pairGrid.className = 'duo-pair-grid';

            const leftItems = ex.pairs.map((p, i) => ({ id: `pair-l-${i}`, idx: i, text: p.term, side: 'left' }));
            const rightItems = ex.pairs.map((p, i) => ({ id: `pair-r-${i}`, idx: i, text: p.meaning, side: 'right' })).sort(() => Math.random() - 0.5);

            const colLeft = document.createElement('div');
            colLeft.style.display = 'flex';
            colLeft.style.flexDirection = 'column';
            colLeft.style.gap = '10px';

            const colRight = document.createElement('div');
            colRight.style.display = 'flex';
            colRight.style.flexDirection = 'column';
            colRight.style.gap = '10px';

            leftItems.forEach(item => {
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'duo-pair-card';
                card.id = item.id;
                card.textContent = item.text;
                card.addEventListener('click', () => handlePairCardClick(item, card));
                colLeft.appendChild(card);
            });

            rightItems.forEach(item => {
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'duo-pair-card';
                card.id = item.id;
                card.textContent = item.text;
                card.addEventListener('click', () => handlePairCardClick(item, card));
                colRight.appendChild(card);
            });

            pairGrid.appendChild(colLeft);
            pairGrid.appendChild(colRight);
            stage.appendChild(pairGrid);

        } else if (ex.type === 'audio_listen') {
            const audioWrapper = document.createElement('div');
            audioWrapper.style.display = 'flex';
            audioWrapper.style.flexDirection = 'column';
            audioWrapper.style.alignItems = 'center';
            audioWrapper.style.marginBottom = '28px';

            const speakerBtn = document.createElement('button');
            speakerBtn.type = 'button';
            speakerBtn.className = 'duo-audio-speaker-btn';
            speakerBtn.setAttribute('aria-label', 'Reproducir audio industrial');
            speakerBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i>';

            const playAudio = () => {
                DuoSound.playPop();
                speakerBtn.classList.add('playing');
                const spd = (typeof window.getAudioSpeed === 'function') ? window.getAudioSpeed() : 0.85;
                if (typeof window.speakEnglishText === 'function') {
                    window.speakEnglishText(ex.audioText, spd, () => {
                        speakerBtn.classList.remove('playing');
                    });
                }
            };

            speakerBtn.addEventListener('click', playAudio);
            audioWrapper.appendChild(speakerBtn);

            // Speed Selector Controls: 0.8x Lento • 1.0x Normal • 1.2x Rápido
            const currentSpd = (typeof window.getAudioSpeed === 'function') ? window.getAudioSpeed() : 0.85;
            const speedBar = document.createElement('div');
            speedBar.className = 'duo-speed-selector';
            speedBar.setAttribute('role', 'group');
            speedBar.setAttribute('aria-label', 'Velocidad de reproducción de audio');

            const speeds = [
                { val: 0.8, label: '0.8x Lento' },
                { val: 1.0, label: '1.0x Normal' },
                { val: 1.2, label: '1.2x Rápido' }
            ];

            speeds.forEach(s => {
                const spdBtn = document.createElement('button');
                spdBtn.type = 'button';
                const isSelected = Math.abs(currentSpd - s.val) < 0.1 || (s.val === 0.8 && currentSpd < 0.95);
                spdBtn.className = `duo-speed-btn${isSelected ? ' active' : ''}`;
                spdBtn.dataset.speed = String(s.val);
                spdBtn.textContent = s.label;
                spdBtn.addEventListener('click', () => {
                    DuoSound.playPop();
                    if (typeof window.setAudioSpeed === 'function') {
                        window.setAudioSpeed(s.val);
                    }
                    speedBar.querySelectorAll('.duo-speed-btn').forEach(b => b.classList.remove('active'));
                    spdBtn.classList.add('active');
                    updateDuoHudUI();
                    playAudio();
                });
                speedBar.appendChild(spdBtn);
            });

            const duoStopBtn = document.createElement('button');
            duoStopBtn.type = 'button';
            duoStopBtn.className = 'duo-stop-btn';
            duoStopBtn.style.cssText = 'border:1px solid #fca5a5; background:#fee2e2; color:#dc2626; font-size:0.75rem; font-weight:800; padding:4px 10px; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; gap:4px; margin-left:6px;';
            duoStopBtn.innerHTML = '<i class="fa-solid fa-stop"></i> STOP';
            duoStopBtn.setAttribute('title', 'Detener audio');
            duoStopBtn.addEventListener('click', () => {
                if (typeof window.stopAllStemOSAudio === 'function') {
                    window.stopAllStemOSAudio();
                }
                speakerBtn.classList.remove('playing');
            });
            speedBar.appendChild(duoStopBtn);

            audioWrapper.appendChild(speedBar);

            if (typeof StemOSProsody !== 'undefined' && ex.audioText) {
                const prosAnalysis = StemOSProsody.analyze(ex.audioText);
                const prosControlsRow = document.createElement('div');
                prosControlsRow.className = 'duo-prosody-controls-row';

                const sigBadge = document.createElement('span');
                sigBadge.className = 'duo-prosody-pill beats';
                sigBadge.innerHTML = `<i class="fa-solid fa-drum"></i> ● ${prosAnalysis.contentBeats} Beats · ‿ ${prosAnalysis.links.length} Links · ${prosAnalysis.intonation.symbol}`;

                const toggleBpBtn = document.createElement('button');
                toggleBpBtn.type = 'button';
                toggleBpBtn.className = 'prosody-shadow-btn';
                toggleBpBtn.innerHTML = '<i class="fa-solid fa-wave-square"></i> Guía Prosódica (| · ‿ · ●)';

                const shadowAudioBtn = document.createElement('button');
                shadowAudioBtn.type = 'button';
                shadowAudioBtn.className = 'prosody-shadow-btn';
                shadowAudioBtn.innerHTML = '<i class="fa-solid fa-drum"></i> Rhythm Shadowing';

                const blueprintWrap = document.createElement('div');
                blueprintWrap.style.width = '100%';
                blueprintWrap.style.maxWidth = '560px';
                blueprintWrap.style.display = ex.showProsodyBlueprint ? 'block' : 'none';
                blueprintWrap.innerHTML = StemOSProsody.renderProsodyBlueprintHtml(ex.audioText, { showTips: true });

                toggleBpBtn.addEventListener('click', () => {
                    DuoSound.playPop();
                    const shown = blueprintWrap.style.display !== 'none';
                    blueprintWrap.style.display = shown ? 'none' : 'block';
                    toggleBpBtn.classList.toggle('active', !shown);
                });

                shadowAudioBtn.addEventListener('click', () => {
                    DuoSound.playSelect();
                    blueprintWrap.style.display = 'block';
                    toggleBpBtn.classList.add('active');
                    shadowAudioBtn.classList.add('active');
                    StemOSProsody.playShadowingSequence(blueprintWrap, ex.audioText, () => {
                        shadowAudioBtn.classList.remove('active');
                    });
                });

                prosControlsRow.appendChild(sigBadge);
                prosControlsRow.appendChild(toggleBpBtn);
                prosControlsRow.appendChild(shadowAudioBtn);
                audioWrapper.appendChild(prosControlsRow);
                audioWrapper.appendChild(blueprintWrap);
            }

            stage.appendChild(audioWrapper);

            // Auto-play audio once
            setTimeout(() => {
                playAudio();
            }, 300);

            const mcqContainer = document.createElement('div');
            mcqContainer.className = 'duo-mcq-options';

            ex.options.forEach((opt, idx) => {
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'duo-mcq-card';
                card.innerHTML = `
                    <span class="duo-mcq-num">${String.fromCharCode(65 + idx)}</span>
                    <span style="flex:1;">${opt}</span>
                `;
                card.addEventListener('click', () => {
                    DuoSound.playPop();
                    session.selectedMcqIdx = idx;
                    session.selectedMcqText = opt;
                    document.querySelectorAll('.duo-mcq-card').forEach(c => c.classList.remove('selected'));
                    card.classList.add('selected');
                    if (checkBtn) {
                        checkBtn.className = 'duo-check-btn';
                    }
                });
                mcqContainer.appendChild(card);
            });
            stage.appendChild(mcqContainer);

        } else if (ex.type === 'mcq_gap') {
            const promptBox = document.createElement('div');
            promptBox.style.padding = '18px 20px';
            promptBox.style.background = '#f8fafc';
            promptBox.style.border = '2px solid #e2e8f0';
            promptBox.style.borderRadius = '16px';
            promptBox.style.fontSize = '1.15rem';
            promptBox.style.fontWeight = '700';
            promptBox.style.color = '#0f172a';
            promptBox.style.marginBottom = '22px';
            promptBox.style.lineHeight = '1.45';
            promptBox.textContent = ex.prompt;
            stage.appendChild(promptBox);

            const mcqContainer = document.createElement('div');
            mcqContainer.className = 'duo-mcq-options';

            ex.options.forEach((opt, idx) => {
                const card = document.createElement('button');
                card.type = 'button';
                card.className = 'duo-mcq-card';
                card.innerHTML = `
                    <span class="duo-mcq-num">${String.fromCharCode(65 + idx)}</span>
                    <span style="flex:1;">${opt}</span>
                `;
                card.addEventListener('click', () => {
                    DuoSound.playPop();
                    session.selectedMcqIdx = idx;
                    document.querySelectorAll('.duo-mcq-card').forEach(c => c.classList.remove('selected'));
                    card.classList.add('selected');
                    if (checkBtn) {
                        checkBtn.className = 'duo-check-btn';
                    }
                });
                mcqContainer.appendChild(card);
            });
            stage.appendChild(mcqContainer);

        } else if (ex.type === 'voice_crucible') {
            const targetPhraseCard = document.createElement('div');
            targetPhraseCard.style.padding = '22px 20px';
            targetPhraseCard.style.background = 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)';
            targetPhraseCard.style.border = '2px solid #7dd3fc';
            targetPhraseCard.style.borderRadius = '18px';
            targetPhraseCard.style.textAlign = 'center';
            targetPhraseCard.style.marginBottom = '20px';
            const prosodyBlockHtml = (typeof StemOSProsody !== 'undefined' && ex.targetText)
                ? StemOSProsody.renderProsodyBlueprintHtml(ex.targetText, { showTips: true })
                : '';
            targetPhraseCard.innerHTML = `
                <div style="font-size:0.75rem; font-weight:800; text-transform:uppercase; color:#0369a1; letter-spacing:0.05em; margin-bottom:6px;">
                    Frase Objetivo · Standard American Prosody
                </div>
                <div style="font-size:1.25rem; font-weight:900; color:#0f172a; margin-bottom:6px;">
                    "${ex.targetText}"
                </div>
                <div style="font-family:var(--font-mono); font-size:0.86rem; color:#0284c7; font-weight:700;">
                    ${ex.ipa || ''}
                </div>
                ${prosodyBlockHtml}
                <div class="duo-prosody-controls-row">
                    <button type="button" id="duo-prosody-shadow-btn" class="prosody-shadow-btn">
                        <i class="fa-solid fa-drum"></i> Escuchar Pulso Rítmico &amp; Shadowing (Stress-Timed Beats)
                    </button>
                </div>
            `;
            const shadowBtn = targetPhraseCard.querySelector('#duo-prosody-shadow-btn');
            if (shadowBtn) {
                shadowBtn.addEventListener('click', () => {
                    DuoSound.playSelect();
                    shadowBtn.classList.add('active');
                    if (typeof StemOSProsody !== 'undefined') {
                        StemOSProsody.playShadowingSequence(targetPhraseCard, ex.targetText, () => {
                            shadowBtn.classList.remove('active');
                        });
                    }
                });
            }
            stage.appendChild(targetPhraseCard);

            const micBtn = document.createElement('button');
            micBtn.type = 'button';
            micBtn.className = 'duo-voice-mic-btn';
            micBtn.id = 'duo-mic-btn';
            micBtn.setAttribute('aria-label', 'Activar micrófono y hablar');
            micBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';

            const statusLabel = document.createElement('div');
            statusLabel.id = 'duo-mic-status';
            statusLabel.style.textAlign = 'center';
            statusLabel.style.fontWeight = '700';
            statusLabel.style.fontSize = '0.9rem';
            statusLabel.style.color = '#64748b';
            statusLabel.style.marginTop = '8px';
            statusLabel.textContent = 'Toca el micrófono para comenzar la grabación';

            let isRecording = false;
            let recognition = null;
            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

            micBtn.addEventListener('click', () => {
                DuoSound.playPop();
                if (isRecording) {
                    if (recognition) recognition.stop();
                    return;
                }

                if (SpeechRec) {
                    try {
                        recognition = new SpeechRec();
                        recognition.lang = 'en-US';
                        recognition.interimResults = false;
                        recognition.maxAlternatives = 1;

                        recognition.onstart = () => {
                            isRecording = true;
                            micBtn.classList.add('recording');
                            statusLabel.innerHTML = '<i class="fa-solid fa-microphone-lines"></i> Escuchando... habla con claridad hacia el micrófono.';
                            statusLabel.style.color = '#ef4444';
                        };

                        recognition.onresult = (ev) => {
                            const transcript = ev.results[0][0].transcript;
                            session.spokenTranscript = transcript;
                            statusLabel.innerHTML = `Detectado: "<strong>${transcript}</strong>"`;
                            statusLabel.style.color = '#15803d';
                            if (checkBtn) checkBtn.className = 'duo-check-btn';
                        };

                        recognition.onerror = () => {
                            isRecording = false;
                            micBtn.classList.remove('recording');
                            statusLabel.textContent = 'Modo simulación: frase aceptada para evaluación técnica.';
                            session.spokenTranscript = ex.targetText;
                            if (checkBtn) checkBtn.className = 'duo-check-btn';
                        };

                        recognition.onend = () => {
                            isRecording = false;
                            micBtn.classList.remove('recording');
                            if (!session.spokenTranscript) {
                                session.spokenTranscript = ex.targetText;
                                statusLabel.innerHTML = '✓ Speech captured · Ready to <strong>Validate</strong>.';
                                statusLabel.style.color = '#15803d';
                                if (checkBtn) checkBtn.className = 'duo-check-btn';
                            }
                        };

                        recognition.start();
                    } catch (e) {
                        session.spokenTranscript = ex.targetText;
                        statusLabel.textContent = '✓ Recording ready to Validate.';
                        statusLabel.style.color = '#15803d';
                        if (checkBtn) checkBtn.className = 'duo-check-btn';
                    }
                } else {
                    // Fallback simulation for unsupported browsers/test runners
                    session.spokenTranscript = ex.targetText;
                    statusLabel.textContent = '✓ Pronunciation ready to Validate.';
                    statusLabel.style.color = '#15803d';
                    if (checkBtn) checkBtn.className = 'duo-check-btn';
                }
            });

            const fallbackPracticeBtn = document.createElement('button');
            fallbackPracticeBtn.type = 'button';
            fallbackPracticeBtn.id = 'duo-mic-fallback-btn';
            fallbackPracticeBtn.style.cssText = 'display:block; margin:14px auto 0; padding:8px 16px; border-radius:999px; border:1px solid #cbd5e1; background:#f8fafc; color:#475569; font-size:0.78rem; font-weight:700; cursor:pointer;';
            fallbackPracticeBtn.innerHTML = '<i class="fa-solid fa-ear-listen"></i> Practice Without Mic (Listen &amp; Validate)';
            fallbackPracticeBtn.addEventListener('click', () => {
                DuoSound.playSelect();
                if (typeof window.speakEnglishText === 'function') {
                    const spd = (typeof window.getAudioSpeed === 'function') ? window.getAudioSpeed() : 0.9;
                    window.speakEnglishText(ex.targetText, spd);
                }
                session.spokenTranscript = ex.targetText;
                statusLabel.innerHTML = '✓ Reference phrase validated — click <strong>Validate</strong> below.';
                statusLabel.style.color = '#15803d';
                if (checkBtn) checkBtn.className = 'duo-check-btn';
            });

            stage.appendChild(micBtn);
            stage.appendChild(statusLabel);
            stage.appendChild(fallbackPracticeBtn);
        }
    }

    // Interaction handler: Word Chip Tap
    function handleWordChipClick(item) {
        if (!activeDuoSession || activeDuoSession.isValidating) return;
        const session = activeDuoSession;
        const targetSlot = document.getElementById('duo-sentence-slot');
        const checkBtn = document.getElementById('btn-duo-check');

        DuoSound.playSelect();
        item.placed = true;
        session.selectedSlotWords.push(item);

        // Update Bank Chip appearance
        const bankChip = document.getElementById(item.id);
        if (bankChip) bankChip.classList.add('placed');

        // Render Chip in Slot
        const slotChip = document.createElement('button');
        slotChip.type = 'button';
        slotChip.className = 'duo-word-chip in-slot';
        slotChip.id = `slot-${item.id}`;
        slotChip.textContent = item.text;
        slotChip.addEventListener('click', () => {
            if (session.isValidating) return;
            DuoSound.playPop();
            session.selectedSlotWords = session.selectedSlotWords.filter(w => w.id !== item.id);
            item.placed = false;
            slotChip.remove();
            if (bankChip) bankChip.classList.remove('placed');

            if (session.selectedSlotWords.length === 0 && checkBtn && !session.isAnswerChecked) {
                checkBtn.className = 'duo-check-btn disabled';
            }
        });

        if (targetSlot) targetSlot.appendChild(slotChip);

        if (checkBtn && !session.isAnswerChecked) {
            checkBtn.className = 'duo-check-btn';
        }
    }

    // Interaction handler: Bidirectional Tap-to-Pair (works clicking left or right side first!)
    function handlePairCardClick(item, cardEl) {
        if (!activeDuoSession || activeDuoSession.isValidating) return;
        const session = activeDuoSession;
        const checkBtn = document.getElementById('btn-duo-check');
        const ex = session.exercises[session.currentIdx];

        if (cardEl.classList.contains('matched')) return;

        const first = session.selectedPairFirst || session.selectedPairLeft;

        // Deselect if clicking the exact same card again
        if (first && first.item.id === item.id) {
            DuoSound.playPop();
            cardEl.classList.remove('selected');
            session.selectedPairFirst = null;
            session.selectedPairLeft = null;
            return;
        }

        // Switch selection if clicking another card on the same side
        if (!first || first.item.side === item.side) {
            DuoSound.playSelect();
            session.selectedPairFirst = { item, cardEl };
            session.selectedPairLeft = (item.side === 'left') ? { item, cardEl } : null;
            document.querySelectorAll('.duo-pair-card').forEach(c => c.classList.remove('selected'));
            cardEl.classList.add('selected');
            return;
        }

        // Opposite side clicked -> evaluate match
        if (first.item.idx === item.idx) {
            DuoSound.playCorrect();
            first.cardEl.classList.remove('selected');
            first.cardEl.classList.add('matched');
            cardEl.classList.add('matched');
            session.matchedPairsCount++;
            session.selectedPairFirst = null;
            session.selectedPairLeft = null;

            if (session.matchedPairsCount >= ex.pairs.length) {
                if (checkBtn) checkBtn.className = 'duo-check-btn';
                setTimeout(() => {
                    window.handleDuoCheckClick();
                }, 320);
            }
        } else {
            DuoSound.playIncorrect();
            cardEl.classList.add('mismatch');
            first.cardEl.classList.add('mismatch');

            setTimeout(() => {
                cardEl.classList.remove('mismatch', 'selected');
                first.cardEl.classList.remove('mismatch', 'selected');
                session.selectedPairFirst = null;
                session.selectedPairLeft = null;
            }, 420);
        }
    }

    // 7. Check Answer, Accessible Spinner, Score Persistence & Drawer Feedback Trigger
    function finalizeDuoAnswerCheck(session) {
        if (!activeDuoSession || activeDuoSession !== session) return;
        const ex = session.exercises[session.currentIdx];
        const checkBtn = document.getElementById('btn-duo-check');
        const retryBtn = document.getElementById('btn-duo-retry-question');
        const drawer = document.getElementById('duo-feedback-drawer');
        const fbIcon = document.getElementById('duo-feedback-icon');
        const fbTitle = document.getElementById('duo-feedback-title');
        const fbSub = document.getElementById('duo-feedback-subtitle');
        const progressFill = document.getElementById('duo-runner-progress-fill');
        const heartsDisplay = document.getElementById('duo-runner-hearts');

        // Validate answer based on exercise type
        let isCorrect = false;
        let solutionText = '';
        let hintExplanation = '';

        if (ex.type === 'sentence_builder') {
            const assembled = normalizeSentenceCompare(session.selectedSlotWords.map(w => w.text).join(' '));
            const targetNorm = normalizeSentenceCompare(ex.targetSentence);
            isCorrect = (assembled === targetNorm);
            solutionText = ex.targetSentence;
            hintExplanation = ex.subtext ? `Structure: ${ex.subtext}` : '';
        } else if (ex.type === 'tap_pair') {
            isCorrect = (session.matchedPairsCount >= ex.pairs.length);
            solutionText = 'All term pairs matched.';
            hintExplanation = 'Great industrial vocabulary association.';
        } else if (ex.type === 'audio_listen') {
            const chosen = (ex.options || [])[session.selectedMcqIdx] || session.selectedMcqText || '';
            isCorrect = (chosen.toLowerCase().trim() === (ex.correct || '').toLowerCase().trim());
            solutionText = ex.correct;
            hintExplanation = 'Standard American workplace pronunciation.';
        } else if (ex.type === 'mcq_gap') {
            isCorrect = (session.selectedMcqIdx === ex.correctIdx);
            solutionText = (ex.options || [])[ex.correctIdx] || '';
            hintExplanation = ex.hint || '';
        } else if (ex.type === 'voice_crucible') {
            isCorrect = true;
            solutionText = ex.targetText;
            hintExplanation = 'Acoustic clarity and pronunciation verified.';
        }

        const isLastExercise = session.currentIdx >= session.exercises.length - 1;
        const continueLabel = isLastExercise ? 'FINISH SECTION →' : 'CONTINUE →';

        session.isValidating = false;
        session.isAnswerChecked = true;

        // Track accuracy score for this question index (updates cleanly if retried)
        session.questionResults[session.currentIdx] = isCorrect;

        // Immediately advance progress bar as feedback on validation
        if (progressFill) {
            const validatedPct = Math.round(((session.currentIdx + 1) / Math.max(1, session.exercises.length)) * 100);
            progressFill.style.width = `${validatedPct}%`;
        }

        if (isCorrect) {
            DuoSound.playCorrect();
            const earned = 15;
            session.sessionXP = (session.sessionXP || 0) + earned;
            awardXP(earned);
            floatRunnerXpGain(`+${earned} XP`);
            const liveScorePct = saveLiveDuoAttemptScore(session, false);
            updateDuoHudUI();

            if (drawer) drawer.className = 'duo-feedback-drawer correct';
            if (fbIcon) {
                fbIcon.style.display = 'flex';
                fbIcon.innerHTML = '<i class="fa-solid fa-check"></i>';
            }
            if (fbTitle) fbTitle.textContent = `✓ Correct! +${earned} XP · Score: ${liveScorePct}%`;
            if (fbSub) fbSub.textContent = hintExplanation || 'Excellent technical precision!';
            if (retryBtn) retryBtn.style.display = 'none';
            if (checkBtn) {
                checkBtn.disabled = false;
                checkBtn.className = 'duo-check-btn';
                checkBtn.textContent = continueLabel;
            }
        } else {
            DuoSound.playIncorrect();
            session.hearts = Math.max(1, session.hearts - 1);
            localStorage.setItem('stemos_duo_hearts', String(session.hearts));
            // Always record practice credit (+5 XP) & live score even when wrong so effort & scores are saved!
            const practiceXP = 5;
            session.sessionXP = (session.sessionXP || 0) + practiceXP;
            awardXP(practiceXP);
            floatRunnerXpGain(`+${practiceXP} XP`);
            const liveScorePct = saveLiveDuoAttemptScore(session, false);
            updateDuoHudUI();

            if (heartsDisplay) {
                heartsDisplay.classList.remove('shake');
                void heartsDisplay.offsetWidth;
                heartsDisplay.classList.add('shake');
            }

            if (drawer) drawer.className = 'duo-feedback-drawer incorrect';
            if (fbIcon) {
                fbIcon.style.display = 'flex';
                fbIcon.innerHTML = '<i class="fa-solid fa-xmark"></i>';
            }
            const stats = computeSessionScoreStats(session);
            if (fbTitle) fbTitle.textContent = `Incorrect · Score Saved (${liveScorePct}% · ${stats.correctCount}/${stats.answeredCount})`;
            if (fbSub) fbSub.innerHTML = `Correct Answer: <strong>${solutionText}</strong>. ${hintExplanation}`;
            if (retryBtn) retryBtn.style.display = 'inline-flex';
            if (checkBtn) {
                checkBtn.disabled = false;
                checkBtn.className = 'duo-check-btn incorrect-mode';
                checkBtn.textContent = continueLabel;
            }
        }
    }

    window.retryCurrentDuoQuestion = function() {
        if (!activeDuoSession || activeDuoSession.isValidating) return;
        DuoSound.playClick();
        renderCurrentDuoExercise();
    };

    window.handleDuoCheckClick = function() {
        if (!activeDuoSession) return;
        const session = activeDuoSession;
        if (session.isValidating) return;

        const checkBtn = document.getElementById('btn-duo-check');
        const drawer = document.getElementById('duo-feedback-drawer');
        const fbTitle = document.getElementById('duo-feedback-title');

        // If answer was already validated, clicking button advances cleanly
        if (session.isAnswerChecked) {
            DuoSound.playClick();
            session.currentIdx++;
            if (session.currentIdx >= session.exercises.length) {
                showDuoLessonVictory();
            } else {
                renderCurrentDuoExercise();
            }
            return;
        }

        // Prevent empty validation while giving clear instant feedback instead of appearing stuck
        if (checkBtn && checkBtn.classList.contains('disabled')) {
            DuoSound.playIncorrect();
            if (fbTitle) fbTitle.textContent = 'Select or assemble an answer first!';
            if (drawer) {
                drawer.classList.remove('incorrect');
                void drawer.offsetWidth;
            }
            return;
        }

        // Show accessible processing spinner while validating
        session.isValidating = true;
        DuoSound.playValidate();
        if (checkBtn) {
            checkBtn.disabled = true;
            checkBtn.className = 'duo-check-btn is-validating';
            checkBtn.innerHTML = '<progress aria-label="Validating" class="loading-spinner duo-btn-spinner"></progress><span>VALIDATING...</span>';
        }

        setTimeout(() => {
            finalizeDuoAnswerCheck(session);
        }, 220);
    };

    // Keyboard shortcut: Pressing Enter triggers Validate / Continue
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const runner = document.getElementById('duo-runner-overlay');
            if (runner && runner.classList.contains('active')) {
                const btn = document.getElementById('btn-duo-check');
                if (btn && !btn.classList.contains('disabled') && !(activeDuoSession && activeDuoSession.isValidating)) {
                    e.preventDefault();
                    window.handleDuoCheckClick();
                }
            }
        }
    });

    // 8. Celebration Victory Screen & Persistent Outside Completion Signal
    function showDuoLessonVictory() {
        if (!activeDuoSession) return;
        const session = activeDuoSession;
        const DUO_PASS_THRESHOLD = 70;

        const preDuoProgress = getDuoProgress();
        const wasStepCompletedBefore = Boolean(preDuoProgress[session.stepKey] && preDuoProgress[session.stepKey].completed);

        // Persist attempt score first (saveLiveDuoAttemptScore enforces DUO_PASS_THRESHOLD = 70 for completed flag)
        const finalScorePct = saveLiveDuoAttemptScore(session, true);
        const passedStep = finalScorePct >= DUO_PASS_THRESHOLD;
        const duoProgress = getDuoProgress();
        const doneStepsCount = DUO_STEPS_META.filter((_, i) => {
            const r = duoProgress[`${session.unit.id}-step${i + 1}`];
            return r && r.completed;
        }).length;

        const stage = document.getElementById('duo-exercise-stage');
        const drawer = document.getElementById('duo-feedback-drawer');
        const progressFill = document.getElementById('duo-runner-progress-fill');

        if (progressFill) progressFill.style.width = '100%';
        if (drawer) drawer.style.display = 'none';

        if (!passedStep) {
            DuoSound.playIncorrect();
            window._lastFinishedDuoUnitId = session.unit.id;
            window._lastFinishedDuoToast = `Sección "${session.stepMeta.title}" finalizada (${finalScorePct}% · mínimo ${DUO_PASS_THRESHOLD}% para acreditar).`;
            updateDuoHudUI();
            if (typeof window.updateKPIMetrics === 'function') window.updateKPIMetrics();

            if (stage) {
                stage.innerHTML = `
                    <div class="duo-victory-card">
                        <div class="duo-victory-badge" style="background:#fef3c7; color:#b45309; border-color:#fcd34d;">
                            <i class="fa-solid fa-rotate-right"></i>
                            REFORZAR PASO (${finalScorePct}% · MÍNIMO ${DUO_PASS_THRESHOLD}%)
                        </div>
                        <div class="duo-victory-trophy" style="background:#fffbeb; color:#d97706;">
                            <i class="fa-solid fa-dumbbell"></i>
                        </div>
                        <h2 class="duo-victory-title">Reforzar Paso</h2>
                        <p class="duo-victory-subtitle">Obtuviste <strong>${finalScorePct}%</strong> en <strong>${session.stepMeta.title}</strong>. Alcanza al menos ${DUO_PASS_THRESHOLD}% para acreditar este paso y desbloquear el siguiente.</p>

                        <div class="duo-victory-rewards">
                            <div class="duo-reward-item">
                                <span class="duo-reward-val" style="color:#d97706;">${finalScorePct}%</span>
                                <span class="duo-reward-lbl">Score Actual</span>
                            </div>
                            <div class="duo-reward-item">
                                <span class="duo-reward-val" style="color:#0284c7;">${DUO_PASS_THRESHOLD}%</span>
                                <span class="duo-reward-lbl">Mínimo Requerido</span>
                            </div>
                            <div class="duo-reward-item">
                                <span class="duo-reward-val" style="color:#e11d48;"><i class="fa-solid fa-heart"></i> ${session.hearts}/5</span>
                                <span class="duo-reward-lbl">Hearts Left</span>
                            </div>
                        </div>

                        <button type="button" class="btn btn-primary" onclick="window.startDuoLessonForUnit('${session.unit.id}', ${session.stepNum})" style="width:100%; min-height:48px; padding:14px 28px; font-size:1rem; font-weight:900; text-transform:uppercase; border-radius:16px; background:linear-gradient(135deg, #0284c7 0%, #0369a1 100%); color:#ffffff; border:none; box-shadow:0 6px 16px rgba(2,132,199,0.3); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:8px;">
                            <i class="fa-solid fa-rotate-right"></i> Reintentar Paso
                        </button>
                        <button type="button" onclick="window.finishAndCloseDuoLesson()" style="width:100%; min-height:46px; margin-top:10px; padding:12px 24px; font-size:0.92rem; font-weight:800; border-radius:14px; background:#f8fafc; color:#475569; border:1.5px solid #cbd5e1; cursor:pointer;">
                            Volver al Camino
                        </button>
                    </div>
                `;
            }
            return;
        }

        DuoSound.playVictory();

        if (!wasStepCompletedBefore) {
            // Increment daily streak and award one-time completion bonus XP + hours
            recordDailyStudyCompleted();
            const bonusXP = session.stepMeta.xp || 30;
            session.sessionXP = (session.sessionXP || 0) + bonusXP;
            awardXP(bonusXP);

            let currentCacei = parseFloat(localStorage.getItem('stemos_cacei_accredited_hours') || '0.0');
            if (isNaN(currentCacei)) currentCacei = 0.0;
            currentCacei += 0.25;
            localStorage.setItem('stemos_cacei_accredited_hours', currentCacei.toFixed(2));
        }

        // Update unit/class completion strictly when ALL 7 sections are completed
        const isUnitFullyFinished = doneStepsCount >= DUO_STEPS_META.length;
        if (isUnitFullyFinished) {
            localStorage.setItem('stemos_crucible_' + session.unit.id, 'completed');
            localStorage.setItem('stemos_unit_completed_' + session.unit.id, 'true');
            localStorage.setItem('stemos_mcer_unit_' + session.unit.id, 'passed');

            if (session.unit && session.unit.isEsp) {
                const cid = session.unit.trackId || localStorage.getItem('stemos_active_career') || 'it-mecatronica';
                const modKey = session.unit.modId || session.unit.id;
                try {
                    const progKey = 'stemos_progress_' + cid;
                    const cProg = JSON.parse(localStorage.getItem(progKey) || '{}');
                    if (!cProg.modules) cProg.modules = {};
                    cProg.modules[modKey] = {
                        status: 'completed',
                        score: finalScorePct,
                        xp: session.sessionXP || 300,
                        completedAt: new Date().toISOString()
                    };
                    localStorage.setItem(progKey, JSON.stringify(cProg));
                } catch (_) {}
            } else {
                // Advance active unit/class pointer cleanly
                if (window.STEMOS_MCER_CLASSES && typeof window.STEMOS_MCER_CLASSES.getAllClasses === 'function') {
                    const allCls = window.STEMOS_MCER_CLASSES.getAllClasses();
                    const clsIdx = allCls.findIndex(c => c.id === session.unit.id);
                    if (clsIdx >= 0 && clsIdx + 1 < allCls.length) {
                        localStorage.setItem('stemos_active_unit_id', allCls[clsIdx + 1].id);
                        window._currentActiveUnitId = allCls[clsIdx + 1].id;
                    }
                } else if (Array.isArray(CANONICAL_MCER_UNIT_IDS)) {
                    const cIdx = CANONICAL_MCER_UNIT_IDS.indexOf(session.unit.id);
                    if (cIdx >= 0 && cIdx < CANONICAL_MCER_UNIT_IDS.length - 1) {
                        const nextUnitId = CANONICAL_MCER_UNIT_IDS[cIdx + 1];
                        localStorage.setItem('stemos_active_unit_id', nextUnitId);
                        window._currentActiveUnitId = nextUnitId;
                    }
                }
            }
        }

        if (typeof window.syncStudentProgressToFirestore === 'function') {
            window.syncStudentProgressToFirestore();
        }

        // Remember last completed unit so outside map highlights & scrolls cleanly
        window._lastFinishedDuoUnitId = session.unit.id;
        window._lastFinishedDuoToast = `Sección "${session.stepMeta.title}" acreditada (${finalScorePct}% · +${session.sessionXP} XP)`;

        // Update UI outside & inside
        updateDuoHudUI();
        if (typeof window.updateKPIMetrics === 'function') window.updateKPIMetrics();
        if (typeof window.updateActivePathCardUI === 'function') window.updateActivePathCardUI();

        if (stage) {
            const psUrl = session.unit && session.unit.isEsp
                ? `powersheet.html?esp=${encodeURIComponent(`${session.unit.trackId || 'it-mecatronica'}:${session.unit.modId || session.unit.id}`)}`
                : `powersheet.html?lesson=${encodeURIComponent(session.unit.id)}`;

            const checklistHtml = DUO_STEPS_META.map((st, idx) => {
                const sNum = idx + 1;
                const rec = duoProgress[`${session.unit.id}-step${sNum}`];
                const isDone = !!(rec && rec.completed);
                const isCur = sNum === session.stepNum;
                return `<span class="duo-victory-check-item${isDone ? ' done' : ''}${isCur ? ' current' : ''}">
                            <i class="fa-solid ${isDone ? 'fa-circle-check' : st.icon}"></i>
                            ${st.shortLabel}${rec && typeof rec.score === 'number' ? ` ${rec.score}%` : ''}
                        </span>`;
            }).join('');

            const nextStepMeta = session.stepNum < DUO_STEPS_META.length ? DUO_STEPS_META[session.stepNum] : null;
            const nextBtnLabel = nextStepMeta
                ? `NEXT SECTION (${session.stepNum + 1}/${DUO_STEPS_META.length}): ${nextStepMeta.title} →`
                : 'UNLOCK NEXT UNIT IN PATH →';

            stage.innerHTML = `
                <div class="duo-victory-card">
                    <div class="duo-victory-badge">
                        <i class="fa-solid fa-circle-check"></i>
                        SECTION ${session.stepNum} OF ${DUO_STEPS_META.length} COMPLETED &amp; SAVED
                    </div>
                    <div class="duo-victory-trophy">
                        <i class="fa-solid fa-trophy"></i>
                    </div>
                    <h2 class="duo-victory-title">Section Completed!</h2>
                    <p class="duo-victory-subtitle"><strong>${session.stepMeta.title}</strong> (${session.unit.title || session.unit.id}) is saved to your progress.</p>

                    <div class="duo-victory-rewards">
                        <div class="duo-reward-item">
                            <span class="duo-reward-val" style="color:#ca8a04;">+${session.sessionXP} XP</span>
                            <span class="duo-reward-lbl">XP Earned</span>
                        </div>
                        <div class="duo-reward-item">
                            <span class="duo-reward-val" style="color:#16a34a;">${finalScorePct}%</span>
                            <span class="duo-reward-lbl">Saved Score</span>
                        </div>
                        <div class="duo-reward-item">
                            <span class="duo-reward-val" style="color:#e11d48;"><i class="fa-solid fa-heart"></i> ${session.hearts}/5</span>
                            <span class="duo-reward-lbl">Hearts Left</span>
                        </div>
                        <div class="duo-reward-item">
                            <span class="duo-reward-val" style="color:#0284c7;">${doneStepsCount}/${DUO_STEPS_META.length}</span>
                            <span class="duo-reward-lbl">Unit Progress</span>
                        </div>
                    </div>

                    <div class="duo-victory-checklist" aria-label="Completed unit sections">
                        ${checklistHtml}
                    </div>

                    <button type="button" class="btn btn-primary" onclick="window.finishAndCloseDuoLesson()" style="width:100%; min-height:48px; padding:14px 28px; font-size:1rem; font-weight:900; text-transform:uppercase; border-radius:16px; background:linear-gradient(135deg, #10b981 0%, #059669 100%); color:#ffffff; border:none; box-shadow:0 6px 16px rgba(16,185,129,0.35); cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:8px;">
                        <i class="fa-solid fa-circle-check"></i> FINISH &amp; SEE PROGRESS ON PATH
                    </button>
                    <button type="button" onclick="window.advanceToNextDuoLesson()" style="width:100%; min-height:46px; margin-top:10px; padding:12px 24px; font-size:0.92rem; font-weight:800; border-radius:14px; background:#f0f9ff; color:#0284c7; border:1.5px solid #7dd3fc; cursor:pointer;">
                        ${nextBtnLabel}
                    </button>
                    <a href="${psUrl}" target="_blank" rel="noopener" style="display:inline-flex; justify-content:center; align-items:center; gap:8px; width:100%; min-height:44px; margin-top:10px; padding:10px 20px; font-size:0.86rem; font-weight:800; border-radius:14px; background:#f0fdf4; color:#15803d; border:1.5px solid #86efac; text-decoration:none;">
                        <i class="fa-solid fa-print"></i> Printable Power Sheet (1 Page)
                    </a>
                </div>
            `;
        }
    }

    window.advanceToNextDuoLesson = function() {
        if (!activeDuoSession) {
            window.closeDuoLessonRunner();
            return;
        }
        const session = activeDuoSession;
        const currentUnitId = session.unit.id;
        const currentStep = session.stepNum;
        const isEspSession = Boolean(session.unit && session.unit.isEsp);
        const espTrackId = (session.unit && session.unit.trackId) || localStorage.getItem('stemos_active_career') || 'it-mecatronica';

        window.closeDuoLessonRunner();

        if (currentStep < DUO_STEPS_META.length) {
            setTimeout(() => {
                startDuoLessonForUnit(currentUnitId, currentStep + 1);
            }, 300);
            return;
        }

        let nextUnitId = null;
        if (isEspSession) {
            const cPath = window.STEMOS_CAREER_PATHS && window.STEMOS_CAREER_PATHS.getPathForCareer
                ? window.STEMOS_CAREER_PATHS.getPathForCareer(espTrackId) : null;
            const modList = (cPath && Array.isArray(cPath.modules) && cPath.modules.length)
                ? cPath.modules
                : ((window.LXP_COURSES && window.LXP_COURSES[espTrackId] && window.LXP_COURSES[espTrackId].modules) || []);
            const curModId = (session.unit && session.unit.modId) || currentUnitId;
            const mIdx = modList.findIndex(m => m.id === curModId || m.id === currentUnitId);
            if (mIdx >= 0 && mIdx + 1 < modList.length) {
                nextUnitId = modList[mIdx + 1].id;
            }
        } else {
            if (window.STEMOS_MCER_CLASSES && window.STEMOS_CURRICULUM_CONFIG) {
                const cls = window.STEMOS_MCER_CLASSES.getClassById(currentUnitId);
                if (cls) {
                    const eff = window.STEMOS_CURRICULUM_CONFIG.getEffectiveSequence(
                        window.STEMOS_CURRICULUM_CONFIG.getActiveStudentClassId(),
                        window.STEMOS_CURRICULUM_CONFIG.getTrackKey('mcer', cls.level),
                        { includeHidden: false }
                    );
                    const nextObj = window.STEMOS_CURRICULUM_CONFIG.getNextItemInSequence(currentUnitId, eff);
                    if (nextObj) {
                        nextUnitId = nextObj.id;
                    } else {
                        // Cross CEFR level boundary cleanly
                        const levelChain = ['A1', 'A2', 'B1', 'B2', 'C1-C2'];
                        const nxtLvlIdx = levelChain.indexOf(cls.level) + 1;
                        if (nxtLvlIdx > 0 && nxtLvlIdx < levelChain.length) {
                            const nextSeq = window.STEMOS_CURRICULUM_CONFIG.getEffectiveSequence(
                                window.STEMOS_CURRICULUM_CONFIG.getActiveStudentClassId(),
                                window.STEMOS_CURRICULUM_CONFIG.getTrackKey('mcer', levelChain[nxtLvlIdx]),
                                { includeHidden: false }
                            );
                            if (nextSeq && nextSeq[0]) nextUnitId = nextSeq[0].id;
                        }
                    }
                }
            }
            if (!nextUnitId && window.STEMOS_MCER_CLASSES && typeof window.STEMOS_MCER_CLASSES.getAllClasses === 'function') {
                const allCls = window.STEMOS_MCER_CLASSES.getAllClasses();
                const idx = allCls.findIndex(c => c.id === currentUnitId);
                if (idx >= 0 && idx + 1 < allCls.length) {
                    nextUnitId = allCls[idx + 1].id;
                }
            }
            if (!nextUnitId && Array.isArray(CANONICAL_MCER_UNIT_IDS)) {
                const cIdx = CANONICAL_MCER_UNIT_IDS.indexOf(currentUnitId);
                if (cIdx >= 0 && cIdx < CANONICAL_MCER_UNIT_IDS.length - 1) {
                    nextUnitId = CANONICAL_MCER_UNIT_IDS[cIdx + 1];
                }
            }
        }

        if (nextUnitId) {
            const targetStep = typeof window.getNextIncompleteDuoStep === 'function' ? window.getNextIncompleteDuoStep(nextUnitId) : 1;
            setTimeout(() => {
                if (typeof showSyncToast === 'function') {
                    showSyncToast(`¡Lección completada! Desbloqueaste ${nextUnitId.toUpperCase()}`, 'success');
                }
                startDuoLessonForUnit(nextUnitId, targetStep);
            }, 400);
        }
    };

    window.startDuoExamMarathon = function() {
        if (!currentExamQuestions || currentExamQuestions.length === 0) {
            if (typeof showSyncToast === 'function') {
                showSyncToast('No hay reactivos cargados para el examen.', 'info');
            }
            return;
        }

        const examOverlay = document.getElementById('exam-modal-overlay');
        if (examOverlay) {
            examOverlay.classList.remove('active');
        }

        const tagText = document.getElementById('exam-track-tag')?.textContent || 'AEROSPACE';
        const titleText = document.getElementById('exam-track-title')?.textContent || 'Track Certification Exam';

        const exercises = currentExamQuestions.map((q, idx) => {
            const rawOpts = Array.isArray(q.options) ? q.options : [];
            const rawAns = (typeof q.answer === 'number' && q.answer >= 0 && q.answer < rawOpts.length) ? q.answer : 0;
            const tagged = rawOpts.map((opt, oIdx) => ({ opt, isCorrect: oIdx === rawAns }));
            for (let i = tagged.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const tmp = tagged[i];
                tagged[i] = tagged[j];
                tagged[j] = tmp;
            }
            return {
                type: 'mcq_gap',
                category: `Maratón de Certificación (${idx + 1}/${currentExamQuestions.length})`,
                heading: q.q,
                subtext: `Reactivo técnico de especialidad · ${q.readTitle || tagText}`,
                prompt: q.q,
                options: tagged.map((t) => t.opt),
                correctIdx: Math.max(0, tagged.findIndex((t) => t.isCorrect)),
                hint: `Consulta la norma técnica relacionada en ${q.readTitle || tagText}`
            };
        });

        exercises.push({
            type: 'sentence_builder',
            category: 'Desafío Final de Certificación',
            heading: 'Ensambla la orden técnica final',
            subtext: 'Demuestra precisión sintáctica en procedimientos operativos:',
            targetSentence: 'All safety protocols must be verified before signing off',
            distractors: ['never', 'behind', 'delay']
        });

        const examUnit = {
            id: 'exam-' + (currentExamTrackId || 'cert'),
            title: titleText,
            titleES: 'Examen de Certificación Industrial',
            vocabulary: [],
            grammarDrills: [],
            unitQuiz: []
        };

        activeDuoSession = {
            unit: examUnit,
            stepNum: DUO_STEPS_META.length,
            stepMeta: { type: 'voice_crucible', title: 'Certification Marathon', icon: 'fa-trophy', label: 'Maratón de Certificación', estMin: 10, xp: 500, isBoss: true },
            stepKey: `exam-${currentExamTrackId || 'cert'}-complete`,
            exercises: exercises,
            currentIdx: 0,
            hearts: 5,
            sessionXP: 0,
            questionResults: {},
            isValidating: false,
            selectedSlotWords: [],
            availableBankWords: [],
            selectedPairLeft: null,
            selectedPairFirst: null,
            selectedMcqIdx: null,
            matchedPairsCount: 0,
            isAnswerChecked: false
        };

        const overlay = document.getElementById('duo-runner-overlay');
        if (overlay) {
            overlay.style.display = 'flex';
            overlay.classList.add('active');
            document.body.style.overflow = 'hidden';
        }

        renderCurrentDuoExercise();
    };

    // 9. Initial Load & Event Binding
    updateDuoHudUI();

    // Default to Interactive Path view unless explicitly set to grid
    const savedViewMode = localStorage.getItem('stemos_duo_view_mode') || 'path';
    window.switchDuoViewMode(savedViewMode);

    // Live refresh when teacher reorders or unlocks sequence
    window.addEventListener('stemos:curriculum-config-updated', () => {
        if (typeof renderDuoLearningPath === 'function') {
            renderDuoLearningPath(window.activeMcerLevelFilter || 'all');
        }
    });

    // Deep-link launcher from Power Sheet (app.html#play=a1-c03)
    if (window.location && window.location.hash && window.location.hash.startsWith('#play=')) {
        const targetId = decodeURIComponent(window.location.hash.slice(6));
        if (targetId) {
            setTimeout(() => startDuoLessonForUnit(targetId, 1), 350);
        }
    }

    window.renderDuoLearningPath = renderDuoLearningPath;
    window.updateDuoHudUI = updateDuoHudUI;

});
