/**
 * stemOS Dev Content Studio & Institutional Academic Ecosystem — PWA Service Worker (v6.0.0 Academic Portals & Curricular Engine)
 * Full offline PWA caching for 4 Portals (Student, Admin, Teacher, Register), 25 Career Paths (60h), Interleaved Curricula, XP HUD, and 3D World Map.
 */

const SW_VERSION = '7.4.0';
const CACHE_NAME = 'stemos-lxp-v7.4.0-production';
const AUDIO_OFFLINE_CACHE = 'stemos-audio-offline-v1';
// Historical compatibility: v6.0.0-academic-portals, v6.1.0-firebase-sync, v6.2.0-piper-neural, v6.3.0-campus-diadema-offline, v6.3.1-sso-mobile-fixes, v6.8.2-hero-leveling-pathway, v6.8.3-offline-resilient-icons, v6.8.4-csp-resilient, v6.8.5-mcer-offline-sync, v6.8.6-mcer-batch-offline, v6.9.4-bust, v7.0.10

const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/manifest.json',
  '/manifest.webmanifest',
  '/icon-192.svg',
  '/icon-512.svg',
  '/icon-maskable.svg',
  '/favicon.ico',
  '/styles.css',
  '/app-shell.css',
  '/webfonts/fa-solid-900.woff2',
  '/app.html',
  '/app.js',
  '/placement.html',
  '/verify.html',
  '/verify',
  '/privacy.html',
  '/register.html',
  '/admin.html',
  '/teacher.html',
  '/powersheet.html',
  '/404.html',
  '/content/courses_index.js',
  '/content/stemos_lazy_loader.js',
  '/content/career_tracks.js',
  '/content/career_paths.js',
  '/content/firebase_config.js',
  '/content/firebase_adapter.js',
  '/content/gemini_service.js',
  '/content/mcer_tracks.js',
  '/content/mcer_classes_50m.js',
  '/content/esp_lesson_designs.js',
  '/content/stemos_curriculum_config.js',
  '/content/stemos_slides.js',
  '/content/stemos_powersheet.js',
  '/content/placement_test.js',
  '/content/stemos_certificates.js',
  '/content/stemos_payments.js',
  '/content/phrases_library.js',
  '/content/stemos_tts.js',
  '/content/stemos_audio_mode.js',
  '/content/stemos_teacher_lab.js',
  '/content/stemos_phase7_analytics.js',
  '/content/stemos_b2b_pilot_kit.js',
  '/content/stemos_funnel_push.js',
  '/content/stemos_pwa.js',
  '/content/stemos_rum.js',
  '/content/stemos_phonetics.js',
  '/content/stemos_skeleton.js',
  '/content/stemos_sync.js',
  '/content/stemos_aurora.js',
  '/content/audio/cleanroom_photolithography.wav',
  '/content/audio/cleanroom_basic_a2.wav',
  '/content/audio/pt-test-audio.mp3',
  '/content/audio/pt-l01.mp3',
  '/content/audio/pt-l02.mp3',
  '/content/audio/pt-l03.mp3',
  '/content/audio/pt-l04.mp3',
  '/content/audio/pt-l05.mp3',
  '/content/audio/pt-l06.mp3',
  '/content/audio/pt-l07.mp3',
  '/content/audio/pt-l08.mp3',
  '/content/audio/pt-l09.mp3',
  '/content/audio/pt-l10.mp3',
  '/content/audio/rb-l-a1-01.mp3',
  '/content/audio/rb-l-a1-02.mp3',
  '/content/audio/rb-l-a2-01.mp3',
  '/content/audio/rb-l-a2-02.mp3',
  '/content/audio/rb-l-b1-01.mp3',
  '/content/audio/rb-l-b1-02.mp3',
  '/content/audio/rb-l-b2-01.mp3',
  '/content/audio/rb-l-b2-02.mp3',
  // MCER A1 Audio Assets (74 files)
  '/content/audio/mcer/a1-u1-d1.mp3',
  '/content/audio/mcer/a1-u1-d2.mp3',
  '/content/audio/mcer/a1-u1-d3.mp3',
  '/content/audio/mcer/a1-u1-d4.mp3',
  '/content/audio/mcer/a1-u1-d5.mp3',
  '/content/audio/mcer/a1-u1-d6.mp3',
  '/content/audio/mcer/a1-u1-dialogue-full.mp3',
  '/content/audio/mcer/a1-u1-vocab-hello.mp3',
  '/content/audio/mcer/a1-u1-vocab-welcome.mp3',
  '/content/audio/mcer/a1-u1-vocab-name.mp3',
  '/content/audio/mcer/a1-u1-vocab-student.mp3',
  '/content/audio/mcer/a1-u1-vocab-coworker.mp3',
  '/content/audio/mcer/a1-u1-vocab-pleasure.mp3',
  '/content/audio/mcer/a1-u1-vocab-colleague.mp3',
  '/content/audio/mcer/a1-u1-vocab-morning.mp3',
  '/content/audio/mcer/a1-u1-listening-lab.mp3',
  '/content/audio/mcer/a1-u1-reading-passage.mp3',
  '/content/audio/mcer/a1-u1-crucible-model.mp3',
  '/content/audio/mcer/a1-u2-d1.mp3',
  '/content/audio/mcer/a1-u2-d2.mp3',
  '/content/audio/mcer/a1-u2-d3.mp3',
  '/content/audio/mcer/a1-u2-d4.mp3',
  '/content/audio/mcer/a1-u2-d5.mp3',
  '/content/audio/mcer/a1-u2-d6.mp3',
  '/content/audio/mcer/a1-u2-dialogue-full.mp3',
  '/content/audio/mcer/a1-u2-vocab-schedule.mp3',
  '/content/audio/mcer/a1-u2-vocab-routine.mp3',
  '/content/audio/mcer/a1-u2-vocab-morning.mp3',
  '/content/audio/mcer/a1-u2-vocab-afternoon.mp3',
  '/content/audio/mcer/a1-u2-vocab-weekend.mp3',
  '/content/audio/mcer/a1-u2-vocab-break.mp3',
  '/content/audio/mcer/a1-u2-vocab-ontime.mp3',
  '/content/audio/mcer/a1-u2-vocab-usually.mp3',
  '/content/audio/mcer/a1-u2-listening-lab.mp3',
  '/content/audio/mcer/a1-u2-reading-passage.mp3',
  '/content/audio/mcer/a1-u2-crucible-model.mp3',
  '/content/audio/mcer/a1-u3-d1.mp3',
  '/content/audio/mcer/a1-u3-d2.mp3',
  '/content/audio/mcer/a1-u3-d3.mp3',
  '/content/audio/mcer/a1-u3-d4.mp3',
  '/content/audio/mcer/a1-u3-d5.mp3',
  '/content/audio/mcer/a1-u3-d6.mp3',
  '/content/audio/mcer/a1-u3-dialogue-full.mp3',
  '/content/audio/mcer/a1-u3-vocab-toolbox.mp3',
  '/content/audio/mcer/a1-u3-vocab-spareparts.mp3',
  '/content/audio/mcer/a1-u3-vocab-safetygoggles.mp3',
  '/content/audio/mcer/a1-u3-vocab-storagerack.mp3',
  '/content/audio/mcer/a1-u3-vocab-emergencyexit.mp3',
  '/content/audio/mcer/a1-u3-vocab-calipers.mp3',
  '/content/audio/mcer/a1-u3-vocab-toolcrib.mp3',
  '/content/audio/mcer/a1-u3-listening-lab.mp3',
  '/content/audio/mcer/a1-u3-reading-passage.mp3',
  '/content/audio/mcer/a1-u3-crucible-model.mp3',
  '/content/audio/mcer/a1-u4-d1.mp3',
  '/content/audio/mcer/a1-u4-d2.mp3',
  '/content/audio/mcer/a1-u4-d3.mp3',
  '/content/audio/mcer/a1-u4-d4.mp3',
  '/content/audio/mcer/a1-u4-d5.mp3',
  '/content/audio/mcer/a1-u4-d6.mp3',
  '/content/audio/mcer/a1-u4-d7.mp3',
  '/content/audio/mcer/a1-u4-dialogue-full.mp3',
  '/content/audio/mcer/a1-u4-vocab-caution.mp3',
  '/content/audio/mcer/a1-u4-vocab-earprotection.mp3',
  '/content/audio/mcer/a1-u4-vocab-shutdown.mp3',
  '/content/audio/mcer/a1-u4-vocab-authorized.mp3',
  '/content/audio/mcer/a1-u4-vocab-keepclear.mp3',
  '/content/audio/mcer/a1-u4-vocab-emergencystop.mp3',
  '/content/audio/mcer/a1-u4-vocab-hardhat.mp3',
  '/content/audio/mcer/a1-u4-listening-lab.mp3',
  '/content/audio/mcer/a1-u4-reading-passage.mp3',
  '/content/audio/mcer/a1-u4-crucible-model.mp3',
  // MCER A2 Audio Assets (66 files)
  '/content/audio/mcer/a2-u1-d1.mp3',
  '/content/audio/mcer/a2-u1-d2.mp3',
  '/content/audio/mcer/a2-u1-d3.mp3',
  '/content/audio/mcer/a2-u1-d4.mp3',
  '/content/audio/mcer/a2-u1-d5.mp3',
  '/content/audio/mcer/a2-u1-d6.mp3',
  '/content/audio/mcer/a2-u1-d7.mp3',
  '/content/audio/mcer/a2-u1-dialogue-full.mp3',
  '/content/audio/mcer/a2-u1-vocab-malfunction.mp3',
  '/content/audio/mcer/a2-u1-vocab-replaced.mp3',
  '/content/audio/mcer/a2-u1-vocab-inspection.mp3',
  '/content/audio/mcer/a2-u1-vocab-downtime.mp3',
  '/content/audio/mcer/a2-u1-vocab-logged.mp3',
  '/content/audio/mcer/a2-u1-vocab-tripped.mp3',
  '/content/audio/mcer/a2-u1-vocab-calibrated.mp3',
  '/content/audio/mcer/a2-u1-listening-lab.mp3',
  '/content/audio/mcer/a2-u1-reading-passage.mp3',
  '/content/audio/mcer/a2-u1-crucible-model.mp3',
  '/content/audio/mcer/a2-u2-d1.mp3',
  '/content/audio/mcer/a2-u2-d2.mp3',
  '/content/audio/mcer/a2-u2-d3.mp3',
  '/content/audio/mcer/a2-u2-d4.mp3',
  '/content/audio/mcer/a2-u2-d5.mp3',
  '/content/audio/mcer/a2-u2-d6.mp3',
  '/content/audio/mcer/a2-u2-dialogue-full.mp3',
  '/content/audio/mcer/a2-u2-vocab-durable.mp3',
  '/content/audio/mcer/a2-u2-vocab-lightweight.mp3',
  '/content/audio/mcer/a2-u2-vocab-costeffective.mp3',
  '/content/audio/mcer/a2-u2-vocab-tolerance.mp3',
  '/content/audio/mcer/a2-u2-vocab-throughput.mp3',
  '/content/audio/mcer/a2-u2-vocab-corrosionresistant.mp3',
  '/content/audio/mcer/a2-u2-listening-lab.mp3',
  '/content/audio/mcer/a2-u2-reading-passage.mp3',
  '/content/audio/mcer/a2-u2-crucible-model.mp3',
  '/content/audio/mcer/a2-u3-d1.mp3',
  '/content/audio/mcer/a2-u3-d2.mp3',
  '/content/audio/mcer/a2-u3-d3.mp3',
  '/content/audio/mcer/a2-u3-d4.mp3',
  '/content/audio/mcer/a2-u3-d5.mp3',
  '/content/audio/mcer/a2-u3-d6.mp3',
  '/content/audio/mcer/a2-u3-dialogue-full.mp3',
  '/content/audio/mcer/a2-u3-vocab-deadline.mp3',
  '/content/audio/mcer/a2-u3-vocab-reschedule.mp3',
  '/content/audio/mcer/a2-u3-vocab-milestone.mp3',
  '/content/audio/mcer/a2-u3-vocab-deliverydate.mp3',
  '/content/audio/mcer/a2-u3-vocab-followup.mp3',
  '/content/audio/mcer/a2-u3-vocab-shutdown.mp3',
  '/content/audio/mcer/a2-u3-listening-lab.mp3',
  '/content/audio/mcer/a2-u3-reading-passage.mp3',
  '/content/audio/mcer/a2-u3-crucible-model.mp3',
  '/content/audio/mcer/a2-u4-d1.mp3',
  '/content/audio/mcer/a2-u4-d2.mp3',
  '/content/audio/mcer/a2-u4-d3.mp3',
  '/content/audio/mcer/a2-u4-d4.mp3',
  '/content/audio/mcer/a2-u4-d5.mp3',
  '/content/audio/mcer/a2-u4-d6.mp3',
  '/content/audio/mcer/a2-u4-dialogue-full.mp3',
  '/content/audio/mcer/a2-u4-vocab-leak.mp3',
  '/content/audio/mcer/a2-u4-vocab-vibration.mp3',
  '/content/audio/mcer/a2-u4-vocab-overheating.mp3',
  '/content/audio/mcer/a2-u4-vocab-tighten.mp3',
  '/content/audio/mcer/a2-u4-vocab-reset.mp3',
  '/content/audio/mcer/a2-u4-vocab-airpressuredrop.mp3',
  '/content/audio/mcer/a2-u4-listening-lab.mp3',
  '/content/audio/mcer/a2-u4-reading-passage.mp3',
  '/content/audio/mcer/a2-u4-crucible-model.mp3',
  // MCER B1 & B2 Audio Assets (150 files)
  '/content/audio/mcer/b1-u1-vocab-calibrated.mp3',
  '/content/audio/mcer/b1-u2-vocab-followup.mp3',
  '/content/audio/mcer/b1-u1-d1.mp3',
  '/content/audio/mcer/b1-u1-d2.mp3',
  '/content/audio/mcer/b1-u1-d3.mp3',
  '/content/audio/mcer/b1-u1-d4.mp3',
  '/content/audio/mcer/b1-u1-d5.mp3',
  '/content/audio/mcer/b1-u1-d6.mp3',
  '/content/audio/mcer/b1-u1-dialogue-full.mp3',
  '/content/audio/mcer/b1-u1-vocab-standardoperatingproceduresop.mp3',
  '/content/audio/mcer/b1-u1-vocab-sequential.mp3',
  '/content/audio/mcer/b1-u1-vocab-discrepancy.mp3',
  '/content/audio/mcer/b1-u1-vocab-rootcause.mp3',
  '/content/audio/mcer/b1-u1-vocab-quarantine.mp3',
  '/content/audio/mcer/b1-u1-pron-automation.mp3',
  '/content/audio/mcer/b1-u1-pron-programmable.mp3',
  '/content/audio/mcer/b1-u1-pron-proximity.mp3',
  '/content/audio/mcer/b1-u1-listening-lab.mp3',
  '/content/audio/mcer/b1-u1-reading-passage.mp3',
  '/content/audio/mcer/b1-u1-crucible-model.mp3',
  '/content/audio/mcer/b1-u2-d1.mp3',
  '/content/audio/mcer/b1-u2-d2.mp3',
  '/content/audio/mcer/b1-u2-d3.mp3',
  '/content/audio/mcer/b1-u2-d4.mp3',
  '/content/audio/mcer/b1-u2-d5.mp3',
  '/content/audio/mcer/b1-u2-dialogue-full.mp3',
  '/content/audio/mcer/b1-u2-vocab-deliverable.mp3',
  '/content/audio/mcer/b1-u2-vocab-actionitem.mp3',
  '/content/audio/mcer/b1-u2-vocab-inquiry.mp3',
  '/content/audio/mcer/b1-u2-vocab-attached.mp3',
  '/content/audio/mcer/b1-u2-vocab-signoff.mp3',
  '/content/audio/mcer/b1-u2-pron-deviation.mp3',
  '/content/audio/mcer/b1-u2-pron-capability.mp3',
  '/content/audio/mcer/b1-u2-pron-statistical.mp3',
  '/content/audio/mcer/b1-u2-listening-lab.mp3',
  '/content/audio/mcer/b1-u2-reading-passage.mp3',
  '/content/audio/mcer/b1-u2-crucible-model.mp3',
  '/content/audio/mcer/b1-u3-d1.mp3',
  '/content/audio/mcer/b1-u3-d2.mp3',
  '/content/audio/mcer/b1-u3-d3.mp3',
  '/content/audio/mcer/b1-u3-d4.mp3',
  '/content/audio/mcer/b1-u3-d5.mp3',
  '/content/audio/mcer/b1-u3-d6.mp3',
  '/content/audio/mcer/b1-u3-dialogue-full.mp3',
  '/content/audio/mcer/b1-u3-vocab-clarify.mp3',
  '/content/audio/mcer/b1-u3-vocab-catchup.mp3',
  '/content/audio/mcer/b1-u3-vocab-breakdown.mp3',
  '/content/audio/mcer/b1-u3-vocab-runthrough.mp3',
  '/content/audio/mcer/b1-u3-vocab-bottleneck.mp3',
  '/content/audio/mcer/b1-u3-vocab-standup.mp3',
  '/content/audio/mcer/b1-u3-pron-hydraulic.mp3',
  '/content/audio/mcer/b1-u3-pron-pneumatic.mp3',
  '/content/audio/mcer/b1-u3-pron-oscilloscope.mp3',
  '/content/audio/mcer/b1-u3-listening-lab.mp3',
  '/content/audio/mcer/b1-u3-reading-passage.mp3',
  '/content/audio/mcer/b1-u3-crucible-model.mp3',
  '/content/audio/mcer/b1-u4-d1.mp3',
  '/content/audio/mcer/b1-u4-d2.mp3',
  '/content/audio/mcer/b1-u4-d3.mp3',
  '/content/audio/mcer/b1-u4-d4.mp3',
  '/content/audio/mcer/b1-u4-d5.mp3',
  '/content/audio/mcer/b1-u4-d6.mp3',
  '/content/audio/mcer/b1-u4-dialogue-full.mp3',
  '/content/audio/mcer/b1-u4-vocab-countermeasure.mp3',
  '/content/audio/mcer/b1-u4-vocab-compromise.mp3',
  '/content/audio/mcer/b2-u1-pron-containment.mp3',
  '/content/audio/mcer/b1-u4-vocab-containment.mp3',
  '/content/audio/mcer/b1-u4-vocab-ishikawadiagram.mp3',
  '/content/audio/mcer/b1-u4-vocab-correctiveaction.mp3',
  '/content/audio/mcer/b1-u4-vocab-nonconforming.mp3',
  '/content/audio/mcer/b1-u4-pron-logistics.mp3',
  '/content/audio/mcer/b1-u4-pron-procurement.mp3',
  '/content/audio/mcer/b1-u4-pron-inventory.mp3',
  '/content/audio/mcer/b1-u4-listening-lab.mp3',
  '/content/audio/mcer/b1-u4-reading-passage.mp3',
  '/content/audio/mcer/b1-u4-crucible-model.mp3',
  '/content/audio/mcer/b2-u1-d1.mp3',
  '/content/audio/mcer/b2-u1-d2.mp3',
  '/content/audio/mcer/b2-u1-d3.mp3',
  '/content/audio/mcer/b2-u1-d4.mp3',
  '/content/audio/mcer/b2-u1-d5.mp3',
  '/content/audio/mcer/b2-u1-d6.mp3',
  '/content/audio/mcer/b2-u1-dialogue-full.mp3',
  '/content/audio/mcer/b2-u1-vocab-engineeringchangeordereco.mp3',
  '/content/audio/mcer/b2-u1-vocab-billofmaterialsbom.mp3',
  '/content/audio/mcer/b2-u1-vocab-deviationpermit.mp3',
  '/content/audio/mcer/b2-u3-pron-traceability.mp3',
  '/content/audio/mcer/b2-u1-vocab-traceability.mp3',
  '/content/audio/mcer/b2-u1-vocab-scraprate.mp3',
  '/content/audio/mcer/b2-u1-vocab-obsolescence.mp3',
  '/content/audio/mcer/b2-u1-pron-hypothesis.mp3',
  '/content/audio/mcer/b2-u1-pron-systematic.mp3',
  '/content/audio/mcer/b2-u1-listening-lab.mp3',
  '/content/audio/mcer/b2-u1-reading-passage.mp3',
  '/content/audio/mcer/b2-u1-crucible-model.mp3',
  '/content/audio/mcer/b2-u2-d1.mp3',
  '/content/audio/mcer/b2-u2-d2.mp3',
  '/content/audio/mcer/b2-u2-d3.mp3',
  '/content/audio/mcer/b2-u2-d4.mp3',
  '/content/audio/mcer/b2-u2-d5.mp3',
  '/content/audio/mcer/b2-u2-dialogue-full.mp3',
  '/content/audio/mcer/b2-u2-vocab-circleback.mp3',
  '/content/audio/mcer/b2-u2-vocab-stakeholder.mp3',
  '/content/audio/mcer/b2-u4-vocab-touchbase.mp3',
  '/content/audio/mcer/b2-u2-vocab-touchbase.mp3',
  '/content/audio/mcer/b2-u2-vocab-leverage.mp3',
  '/content/audio/mcer/b2-u2-vocab-tableatopic.mp3',
  '/content/audio/mcer/b2-u2-vocab-wrapup.mp3',
  '/content/audio/mcer/b2-u2-pron-photolithography.mp3',
  '/content/audio/mcer/b2-u2-pron-contamination.mp3',
  '/content/audio/mcer/b2-u2-pron-substrate.mp3',
  '/content/audio/mcer/b2-u2-listening-lab.mp3',
  '/content/audio/mcer/b2-u2-reading-passage.mp3',
  '/content/audio/mcer/b2-u2-crucible-model.mp3',
  '/content/audio/mcer/b2-u3-d1.mp3',
  '/content/audio/mcer/b2-u3-d2.mp3',
  '/content/audio/mcer/b2-u3-d3.mp3',
  '/content/audio/mcer/b2-u3-d4.mp3',
  '/content/audio/mcer/b2-u3-d5.mp3',
  '/content/audio/mcer/b2-u3-d6.mp3',
  '/content/audio/mcer/b2-u3-dialogue-full.mp3',
  '/content/audio/mcer/b2-u3-vocab-nonconformancereportncr.mp3',
  '/content/audio/mcer/b2-u3-vocab-containmentaction.mp3',
  '/content/audio/mcer/b2-u3-vocab-rootcauseanalysis.mp3',
  '/content/audio/mcer/b2-u3-vocab-mitigationplan.mp3',
  '/content/audio/mcer/b2-u3-vocab-executivesponsorship.mp3',
  '/content/audio/mcer/b2-u3-vocab-capa.mp3',
  '/content/audio/mcer/b2-u3-pron-compliance.mp3',
  '/content/audio/mcer/b2-u3-pron-specification.mp3',
  '/content/audio/mcer/b2-u3-listening-lab.mp3',
  '/content/audio/mcer/b2-u3-reading-passage.mp3',
  '/content/audio/mcer/b2-u3-crucible-model.mp3',
  '/content/audio/mcer/b2-u4-d1.mp3',
  '/content/audio/mcer/b2-u4-d2.mp3',
  '/content/audio/mcer/b2-u4-d3.mp3',
  '/content/audio/mcer/b2-u4-d4.mp3',
  '/content/audio/mcer/b2-u4-d5.mp3',
  '/content/audio/mcer/b2-u4-d6.mp3',
  '/content/audio/mcer/b2-u4-dialogue-full.mp3',
  '/content/audio/mcer/b2-u4-vocab-movetheneedle.mp3',
  '/content/audio/mcer/b2-u4-vocab-droptheball.mp3',
  '/content/audio/mcer/b2-u4-vocab-bandwidth.mp3',
  '/content/audio/mcer/b2-u4-vocab-lowhangingfruit.mp3',
  '/content/audio/mcer/b2-u4-vocab-ballparkfigure.mp3',
  '/content/audio/mcer/b2-u4-pron-feasibility.mp3',
  '/content/audio/mcer/b2-u4-pron-sustainability.mp3',
  '/content/audio/mcer/b2-u4-pron-electrification.mp3',
  '/content/audio/mcer/b2-u4-listening-lab.mp3',
  '/content/audio/mcer/b2-u4-reading-passage.mp3',
  '/content/audio/mcer/b2-u4-crucible-model.mp3',
  '/dev.css',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&family=Outfit:wght@600;700;800;900&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/webfonts/fa-solid-900.woff2',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/webfonts/fa-brands-400.woff2'
];

// Install Event: Cache all essential assets with resilient fallback
self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Service Worker v6.5.0] Pre-caching PWA assets and curricula');
      return Promise.allSettled(
        ASSETS_TO_CACHE.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[Service Worker] Non-fatal cache failure for:', url, err.message);
          })
        )
      );
    })
  );
});

// Activate Event: Clean old cache versions while preserving downloaded offline audio
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cache) => {
          if (cache !== CACHE_NAME && cache !== AUDIO_OFFLINE_CACHE) {
            console.log('[Service Worker] Deleting outdated cache:', cache);
            return caches.delete(cache);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Message Listener: Force Cache Everything on Demand
self.addEventListener('message', (event) => {
  if (event.data && event.data.action === 'CACHE_EVERYTHING') {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.addAll(ASSETS_TO_CACHE).then(() => {
          console.log('[Service Worker] Full offline sync completed successfully!');
          if (event.ports && event.ports[0]) {
            event.ports[0].postMessage({ status: 'SUCCESS', count: ASSETS_TO_CACHE.length });
          }
        });
      })
    );
  }
});

// Fetch Event: Two-Tier High-Performance Strategy (Phase 84 CWV Engine)
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  if (!event.request.url.startsWith('http://') && !event.request.url.startsWith('https://')) return;

  let url;
  try {
    url = new URL(event.request.url);
  } catch (e) {
    return;
  }

  const isSpeedAsset = (
    url.pathname.match(/\.(svg|png|ico|jpg|jpeg|webp|gif|woff2|woff|ttf|wav|mp3)$/i) ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('cdnjs.cloudflare.com') ||
    url.pathname.includes('/content/tracks/') ||
    url.pathname.includes('/content/courses_index.js') ||
    url.pathname.includes('/content/stemos_lazy_loader.js') ||
    url.pathname.includes('/app-shell.css') ||
    url.pathname.includes('/world-map.js') ||
    url.pathname.includes('/world-map.css') ||
    url.pathname.includes('/content/courses.js') ||
    url.pathname.includes('/content/career_tracks.js') ||
    url.pathname.includes('/content/career_paths.js') ||
    url.pathname.includes('/content/phrases_library.js')
  );

  if (url.pathname.startsWith('/api/tts-offline')) {
    event.respondWith(
      caches.open(AUDIO_OFFLINE_CACHE)
        .then((c) => c.match(event.request))
        .then((hit) => hit || new Response('Offline audio not cached', { status: 404 }))
    );
    return;
  }

  if (isSpeedAsset) {
    // TIER 1: Offline-first for /content/audio/ -> Stale-While-Revalidate for speed assets
    event.respondWith(
      caches.open(AUDIO_OFFLINE_CACHE).then((offCache) =>
        offCache.match(event.request, { ignoreSearch: true })
      ).then((offlineHit) => {
        if (offlineHit) return offlineHit;
        return caches.match(event.request, { ignoreSearch: true }).then((cachedResponse) => {
          const networkFetch = fetch(event.request)
            .then((networkResponse) => {
              if (networkResponse && networkResponse.status === 200 && (networkResponse.type === 'basic' || networkResponse.type === 'cors')) {
                const clone = networkResponse.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => { });
              }
              return networkResponse;
            })
            .catch((err) => {
              if (cachedResponse) return cachedResponse;
              throw err;
            });

          return cachedResponse || networkFetch;
        });
      })
    );
    return;
  }

  // Allow external third-party APIs (Firebase, Cloudflare, telemetry) to be handled natively by browser
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never cache dynamic/authenticated API responses in the Service Worker
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // TIER 2: Same-Origin Network-First with Instant Cache Fallback (HTML Documents & Dynamic Scripts)
  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && (networkResponse.type === 'basic' || networkResponse.type === 'cors')) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          }).catch(() => { });
        }
        return networkResponse;
      })
      .catch(async () => {
        const cachedResponse = await caches.match(event.request, { ignoreSearch: true });
        if (cachedResponse) return cachedResponse;

        // If HTML request failed while offline, return cached entry point
        if (event.request.headers.get('accept') && event.request.headers.get('accept').includes('text/html')) {
          const fallback = await caches.match('/index.html') || await caches.match('/app.html');
          if (fallback) return fallback;
        }

        return new Response('Network error or offline', { status: 503, statusText: 'Service Unavailable' });
      })
  );
});

// Phase 9: Background Web Push event listener (when VAPID keys are configured)
self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (_) {
    payload = { body: event.data ? event.data.text() : 'Tu micro-lección de stemOS te espera.' };
  }
  const title = String(payload.title || 'stemOS · Recordatorio de Estudio');
  const options = {
    body: String(payload.body || 'Completa 1 bloque de 5 min hoy para mantener tu racha.'),
    icon: '/icon-192.svg',
    badge: '/icon-192.svg',
    tag: String(payload.tag || 'stemos-web-push'),
    data: { url: String(payload.url || '/app.html') }
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

// Phase 7: Gentle Study Reminder Notification Click -> Focus/Open /app
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification && event.notification.data && event.notification.data.url) || '/app.html';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if (client.url.includes('/app') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
