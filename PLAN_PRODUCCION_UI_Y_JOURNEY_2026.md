# stemOS — Auditoría Profunda de UI, Estructura Curricular y Student Journey Rumbo a Producción

> **Documento Maestro de Diagnóstico y Plan de Ejecución por Fases**  
> **Repositorio:** `/Users/yepz/yepzDev/stemOS` (`https://stemos.org`)  
> **Fecha de auditoría:** 30 de noviembre de 2026  
> **Objetivo:** Cerrar todas las brechas de seguridad/pagos, rendimiento, ergonomía UI/UX, coherencia curricular y fricción en el *Student Journey* para lanzar **stemOS** a producción con estándar comercial real.

---

## 1. Dictamen Ejecutivo: ¿Qué tan cerca está stemOS de salir a producción?

**stemOS** ya cuenta con un motor pedagógico y de activos excepcionalmente rico —muy por encima de un MVP—:
- **Activos multimedia 100% íntegros:** `306` archivos de audio en `content/audio/`, **`293 / 293` referencias verificadas (`0` rotos)** y Piper Neural TTS operativo (`5/5` tests).
- **Motor pedagógico avanzado:** `16` unidades canónicas MCER (`240h`), `84` clases modulares de 50 min (`A1–C2`), `33` tracks industriales ESP (`content/courses.js`), `162` modismos opacos de 5 capas (`phrases_library.js`), motor SM-2 de repetición espaciada, **atWork Lab** (8D + BLUF Executive Email), evaluador acústico de formantes y portal criptográfico W3C Open Badges 3.0 (`verify.html`).
- **Base de seguridad sólida:** Sin bloque `hosting` en `firebase.json` (100% Cloudflare Pages + Worker), `firestore.rules` endurecidas, CSP sin `unsafe-eval`, y `34/35` pruebas en `scripts/test_unified_platform.cjs`.

**Sin embargo, NO está listo para producción pública hoy** debido a **4 bloqueadores P0** y **3 problemas estructurales de UX/Currículo** que harían que un alumno real abandone, se confunda o pueda saltarse el paywall en 5 segundos:

| Dimensión | Estado actual | Diagnóstico clave |
|---|:---:|---|
| **Seguridad de Pagos y Becas** | 🔴 Bloqueador P0 | `content/stemos_payments.js:255-288` valida becas con un **regex en cliente** (`BECA-1234` desbloquea Pro sin servidor) y contradice precios (`$49/mes` vs `$69/cuatrimestre` vs expiración de `30 días`). |
| **Rendimiento / Carga Inicial** | 🔴 Bloqueador P0 | `app.html` carga **`8.30 MB` de JS + `0.99 MB` CSS/HTML (`9.29 MB`)** al arranque (dominado por `content/courses.js` de **`5.51 MB`**), penalizando gravemente móviles 4G. |
| **UI / Ergonomía y Navegación** | 🟠 Alto Impacto | **8 capas apiladas** antes de la primera unidad en `app.html`; métricas duplicadas (Hero KPIs + Duo HUD); mezcla de inglés/español (`Spanglish`) en KPIs y modal de examen; botones primarios compitiendo; `863` estilos inline; desktop sidebar mezcla destinos con acciones/modales. |
| **Estructura Curricular vs Promesa** | 🟠 Alto Impacto | `index.html` promete **`84 clases (A1–C2)`** y **`34 tracks`** (o `19 rutas` en otra sección), mientras `app.html` muestra **`MCER A1–B2 (16 unidades)`** + chip **`C1–C2 (12)`**, `app.js` no consume `STEMOS_MCER_CLASSES_50M` (`0` refs), y `courses.js` tiene **`33` tracks**. |
| **Student Journey (Registro → Cert.)** | 🟠 Alto Impacto | `register.html` exige **7 pasos** sin verificación de correo; el banner de bienvenida en `app.html:1235-1240` muestra 2 botones casi idénticos (`Nivel A1` vs `Nivel 0`) sin botón claro de Diagnóstico; `alert()/prompt()` nativos en pagos. |
| **Higiene de Deploy / Tests** | 🟡 Medio | `scripts/test_unified_platform.cjs` falla (`34/35`) por falta de `/dev -> /app.html 301` en `_redirects`; quedan archivos legacy `dev/index.html`, `dev.html` y residuos de `btn-lock-backdoor` / `stemos_backdoor`. |

---

## 2. Auditoría Profunda de UI / UX (Evaluada bajo `ui-navigation-hierarchy`)

### 2.1 Navegación Desktop vs Mobile Dock (`app.html:873-982`)
1. **Desktop Sidebar mezcla destinos con acciones (`app.html:881-937`):**
   - `Unidades`, `Mundo 3D`, `atWork Lab`, `Badges`, `Glosario` son destinos SPA (`data-view`), pero entre ellos se intercala `<a href="placement.html">` (navegación externa que saca al alumno del LXP), `Mi Perfil` (abre modal con `onclick="window.openStudentProfileModal()"`) y `Salir` (`#btn-lock-backdoor`, acción destructiva).
   - **Corrección:** Dejar estrictamente los **5 destinos primarios** en `<nav class="ed-rail-nav">` con los **mismos nombres exactos** que el Mobile Bottom Dock (`Cursos`, `Mapa`, `atWork Lab`, `Glosario`, `Badges`), y mover `Placement`, `Mi Perfil` y `Salir` exclusivamente al menú de perfil/avatar del header superior.
2. **Estado activo de 3 partes (`Rule 2.2`):**
   - El **Mobile Bottom Dock** (`app.html:941-982`) está bien construido (5 tabs, SVGs outline + filled, indicador superior, `safe-area-inset-bottom`).
   - El **Desktop Rail** (`app.html:882-922`) solo usa íconos FontAwesome sólidos (`fa-solid`) sin distinción morfológica outline/filled entre inactivo y activo.
3. **Touch targets `< 44px` e íconos desnudos (`Rule 2.1 & 3.1`):**
   - `#header-connection-hud` (`app.html:1048`): mide `34×34px` y es un ícono de nube sin etiqueta.
   - `#btn-header-voice` (`app.html:1060`): ícono de bocina sin label ni estado claro.
   - `#btn-close-exam` (`app.html:993`): botón `×` sin caja táctil mínima de `44×44px`.
4. **Inconsistencia de nomenclatura entre Desktop y Mobile:**
   - Desktop dice `Unidades` / `Mundo 3D` / `atWork Lab` → Mobile dice `Cursos` / `Mapa` / `atWork`. El estudiante cambia de celular a laptop y percibe dos aplicaciones distintas.

### 2.2 Saturación Visual "Above the Fold" en `app.html` (`app.html:1025-1295`)
Actualmente, antes de que el alumno vea su primera unidad de estudio, la pantalla apila **8 bloques verticales**:
1. Top Header con 6 controles (`Pasaporte`, `Nube`, `Plan $69`, `Voz`, `Ayuda`, `Avatar`).
2. Banner de asignación docente (`#stemos-student-assignment-mount`).
3. Hero Banner panorámico con **4 KPI cards** (`Course Completion`, `Average Test Score`, `Time on Task`, `XP`).
4. Dual-World Switcher (`MCER Tracks A1–B2` vs `ESP Industry Hub 34 Tracks`).
5. Tarjeta `"Continúa Donde Te Quedaste"` (`#stemos-active-path-card`) con 2 botones.
6. Banner `"¡Comienza con Nivel A1 desde cero o Haz tu Diagnóstico!"` con **otros 2 botones primarios/secundarios redundantes** (`Comenzar Nivel A1 (Desde cero)` y `Iniciar desde Nivel 0 (Principiante)`).
7. HUD Duolingo (`Ruta Interactiva` / `Malla Curricular` + **5 pills**: `Racha`, `XP`, `Corazones`, `Horas`, `Velocidad 0.8x` — duplicando `XP` y `Horas` del bloque #3).
8. Barra de 6 chips de nivel (`Todos`, `A1`, `A2`, `B1`, `B2`, `C1–C2`).

**Diagnóstico UX:** Se rompen la regla de **un solo botón primario por sección (`Rule 4.1`)** y la economía cognitiva. En móvil (`375px`), el alumno debe scrollear ~1,400px de banners y métricas repetidas para llegar a su primera lección.

### 2.3 Consistencia Idiomática (Spanglish) y Voz Gramatical (`Rule 5.1 & 5.2`)
- **Spanglish dentro de la misma pantalla/modal:**
  - KPIs en `app.html:1096-1131`: `Course Completion`, `Average Test Score`, `Time on Task` al lado de `Nivel XP 1 · Aprendiz (Meta: 500 XP)`.
  - Modal de examen en `app.html:990-1019`: encabezado `Track Certification Exam`, botón verde en español `Iniciar Modo Interactivo`, botón inferior en inglés `Submit Exam` y `Claim Open Badge`.
  - Landing `index.html:1`: `<html lang="en">` y hero CTA en inglés (`Take your free placement test`), mientras los tabs del simulador interactivo dentro del mismo Hero están en español (`Base de Inglés General` / `Especialización ESP stemOS`).
- **Mezcla de voz gramatical:** Imperativo (`Continúa`, `Haz tu Diagnóstico`, `Explora`) mezclado con infinitivo (`Comenzar`, `Iniciar`, `Ver Temario`, `Salir`). **Estándar recomendado:** Imperativo cercano y uniforme en ES (`Continúa`, `Inicia`, `Explora`, `Revisa`, `Cierra sesión`) e imperativo directo en EN (`Continue`, `Start`, `Explore`, `Review`, `Sign out`).

### 2.4 Deuda Técnica CSS/HTML
- `app.html` contiene **`863` atributos `style="..."` inline** y `index.html` tiene **`275`**.
- `app.html` carga simultáneamente `styles.css` (`146 KB`), `dev.css` (`512 KB`) y `world-map.css` (`38 KB`) además de `<style>` inline en el `<head>`, provocando guerras de `!important` (especialmente en `app.html:169-179`).

---

## 3. Auditoría Profunda de la Estructura Curricular

### 3.1 Inventario Real Verificado en Código
| Archivo / Fuente | Peso | Contenido real verificado | Estado en `app.html` |
|---|---:|---|---|
| `content/mcer_tracks.js` | `757 KB` | `16` unidades canónicas (`A1–B2`, `4` por nivel, `240.0h`), `grammarBox`, vocabulario, drills, diálogos, lectura y crisol. | ✅ Conectado como motor principal MCER. |
| `content/mcer_classes_50m.js` | `626 KB` | **`84` clases modulares de 50 min** (`A1=20, A2=20, B1=16, B2=16, C1-C2=12`) con PowerSheets y slides. | ⚠️ **`0` refs directas en `app.js`** (desconectado del flujo alumno estándar; solo lo usan tests y `teacher.html` / PowerSheets). |
| `content/courses.js` | **`5.51 MB`** | **`33` tracks industriales ESP** (`532` títulos de módulos/lecturas). | ⚠️ Se carga entero de golpe en `<script>` al abrir `app.html`; falta alinear conteo `33` vs `34` prometidos. |
| `content/career_tracks.js` + `career_paths.js` | `191 KB` | `66` perfiles de carreras universitarias mexicanas (UPBC, UT, TecNM, UACJ) y 4 modalidades ESP (`theory`, `english-b1`, `practical-lab`, `milestone`). | ✅ Conectado a registro y afinidad. |
| `content/phrases_library.js` | `257 KB` | `162` modismos opacos de 5 capas (incluye trampas AmEng vs BrEng). | ✅ Conectado a Glosario + Flashcards SM-2. |
| `content/placement_test.js` | `62 KB` | `68` reactivos (`32` grammar, `18` reading, `18` listening). | ⚠️ `app.html:1225` dice `"32 reactivos · 30 min"`; falta confirmar cobertura de audio `pt-l01..10.mp3` en todos los ítems de listening. |
| `content/audio/` | `306` archivos | `293` MP3 MCER (`A1–B2`) + `11` MP3 Placement + `2` WAV Cleanroom. | ✅ `0` enlaces rotos (`293/293`). |

### 3.2 Contradicciones Curriculares que Confunden al Alumno
1. **Desconexión entre las 16 Unidades Canónicas (`A1–B2`) y las 84 Clases Modulares de 50 min (`A1–C2`):**
   - `index.html` vende **"84 clases modulares (A1–C2, 240 h)"**, y `app.html:1289` tiene el chip **`C1–C2 · Mastery (12)`**, pero el título de la pestaña en `app.html:1155` dice `MCER Tracks A1–B2` y el subtítulo dice `16 Unidades Curriculares Canónicas (A1 a B2)`.
   - Además, el alumno no entiende la jerarquía **Nivel CEFR → Unidad (15h) → Clases de 50 min (4–5 sesiones)** ni cuándo pasa de MCER General a ESP Industrial.
2. **Números contradictorios de Tracks ESP (`34` vs `33` vs `19`):**
   - `index.html` menciona `34 ESP tracks` en el hero/catálogo y `19 rutas técnicas` en la tabla comparativa (`diff_p1_desc`), mientras `content/courses.js` exporta `33` claves de track (el track 34 —*Web Dev con IA Agéntica*— vive en `docs/WEB_DEV_AGENTIC_COURSE.md` pero no está integrado como clave #34 en `courses.js` o no coincide el conteo).
3. **Modelo Mental de 3 Pasos faltante:**
   - Hoy conviven `MCER Tracks`, `ESP Industry Hub`, `Mundo 3D`, `atWork Lab` (8D + BLUF), `Glosario SM-2` y `PowerSheets` como islas separadas. El currículo necesita una **Ruta Unificada clara**:
     - **Paso 1 — Base MCER (A1 → B2 / Extensión C1–C2):** Competencia comunicativa general + pronunciación acústica.
     - **Paso 2 — Especialización Industrial ESP (Tu Track de Carrera):** Vocabulario, lecturas y diálogos de planta de tu sector.
     - **Paso 3 — Producción & Certificación (`atWork Lab` + Examen + Open Badge 3.0):** Redacción 8D/BLUF, defensa oral y credencial verificable en `/verify`.

---

## 4. Auditoría del Student Journey End-to-End (8 Etapas)

| Etapa | Flujo actual | Fricción / Bug detectado | Severidad |
|---|---|---|---|
| **1. Landing (`index.html`)** | Entra a `stemos.org` → Hero → Placement o Cotización B2B. | Contradicción `34` vs `19` tracks; `<html lang="en">` con widgets en español; no queda explícito el plan individual `$69 MXN/cuatrimestre` vs acceso gratuito A1 antes de registrarse. | 🟠 Alta |
| **2. Registro (`register.html`)** | Wizard de **7 pasos** (`step-1` a `step-7`) + Google SSO. | **Demasiada fricción (7 pasos)** para registro B2C; **`0` verificación de correo** (`sendEmailVerification`); falta flujo claro de recuperación de contraseña visible en primer nivel. | 🟠 Alta |
| **3. Placement (`placement.html`)** | Examen adaptativo → guarda en `localStorage` y Firestore → redirige a `app.html`. | Discrepancia de copy (`32 reactivos` vs `68` en banco); falta CTA directa desde el banner inicial de `app.html` (`app.html:1235-1240` tiene dos botones de empezar en A1/Nivel 0 y ninguno para abrir `placement.html`!). | 🟠 Alta |
| **4. Primer Día (`app.html`)** | Cae en `#view-all-units` con 8 bloques apilados y `9.3 MB` descargándose. | Demasiado ruido visual; doble HUD de métricas; no hay un *First-Run Tour* ligero de 30 segundos que explique qué hacer hoy. | 🔴 Crítica |
| **5. Loop Diario (Unidad/Drills/IA)** | Lección → Audio Piper → Drills → Pronunciación → IA Tutor → XP/Streak. | Falta indicador progresivo uniforme (spinner + timer) cuando la IA local / MiniPC / Gemini tarda >3s; `stemos_sync.js` necesita confirmación visual clara de "Sincronizado en la nube" vs "Solo local (Modo Invitado)". | 🟡 Media |
| **6. Monetización (`stemos_payments.js`)** | Modal Stripe + redención de beca institucional. | **Bypass trivial en cliente** (`redeemFolioCode` usa regex local y activa Pro); contradicción `$49/mes` vs `$69/cuatrimestre` vs `expiresAt: +30 días`; `prompt()`/`alert()` nativos. | 🔴 Crítica |
| **7. Examen y Certificación (`verify.html`)** | Completa unidad/track → Examen Modal → W3C Open Badge 3.0 → `/verify`. | Modal de examen en Spanglish (`Iniciar Modo Interactivo` + `Submit Exam`); confirmar que al emitir el badge el alumno pueda descargarlo/compartirlo en LinkedIn y abrir `/verify?folio=...` en 1 clic. | 🟡 Media |
| **8. Infraestructura / PWA / Deploy** | Cloudflare Pages + Worker + `sw.js` (`v6.10.14`) + Firestore. | Falta `/dev` 301 en `_redirects` (`test_unified_platform.cjs` falla `34/35`); quedan archivos muertos `dev/index.html` y `dev.html`; botón `#btn-lock-backdoor` con copy técnico `"Bloquear / Salir"`. | 🟠 Alta |

---

## 5. Plan Maestro de Ejecución por Fases (Rumbo a Producción)

Cada fase es autocontenida, verificable con pruebas automatizadas y desplegable a Cloudflare Pages vía `git push origin main` sin romper el código en producción.

### ✅ FASE P0 — Bloqueadores Críticos de Seguridad, Pagos e Higiene de Producción *(COMPLETADA)*
**Meta:** Eliminar cualquier vulnerabilidad explotable y dejar el 100% de la suite de pruebas en verde (`35/35`).
- [x] **P0.1 Validación server-side de Becas / Vouchers (`worker.js` + `content/stemos_payments.js`):**
  - Implementado endpoint fail-closed `POST /api/vouchers/redeem` en `worker.js` con rate-limiting (`10 req / 10 min`), soporte para lista institucional `INSTITUTIONAL_VOUCHERS_JSON` y códigos firmados HMAC-SHA256 (`PREFIX-YYYY-BODY-SIG8`), además de `GET /api/stripe/verify-session`.
  - Eliminado el bypass de regex en cliente y reemplazados todos los `prompt()`/`alert()` nativos por formulario inline accesible + botones `≥ 44px`.
- [x] **P0.2 Unificación de Precios y Vigencias (`stemos_payments.js`, `worker.js`, `app.html`):**
  - Fuente de verdad unificada: **Plan A1 Gratis** · **Plan Individual `$69 MXN / cuatrimestre` (120 días)** · **Plan Anual `$199 MXN / año` (365 días)**, eliminando el piso antiguo de `$49` y corrigiendo `expiresAt` (`120`/`365` días en lugar de `30`).
- [x] **P0.3 Limpieza de Higiene y Test Suite al 100%:**
  - Agregados `/dev / 301`, `/dev/* / 301` y `/dev.html / 301` en `_redirects` (`scripts/test_unified_platform.cjs` al **`35/35 · 100%`**).
  - Eliminados los archivos residuales `dev/index.html`, carpeta `dev/` y `dev.html`.
  - Renombrado `#btn-lock-backdoor` → `#btn-student-logout`, purgado el bloque legacy de `backdoor-trigger` en `app.html`, actualizado `sw.js` a `v6.10.15` y añadida suite automatizada `scripts/test_phase_p0_security_payments.cjs` (`7/7`).

---

### ✅ FASE P1 — Rendimiento Extremo (Lazy Loading de `5.5 MB` → Arranque `< 1.5s` en 4G) *(COMPLETADA)*
**Meta:** Reducir drásticamente la carga inicial de `app.html` y `index.html` para arranque inmediato en celulares escolares y redes 4G.
- [x] **P1.1 Carga diferida (*Lazy Loading*) de `content/courses.js` (`5.39 MB`):**
  - Eliminado `<script src="/content/courses.js">` del arranque síncrono de `app.html`, `index.html` y del precache de `sw.js`.
  - Generado `content/courses_index.js` (`85.4 KB`, `-98.4%`) + 34 chunks minificados `content/tracks/<trackId>.json` vía `scripts/build_course_chunks.cjs` y el hidratador `content/stemos_lazy_loader.js` con caché en memoria + Service Worker.
- [x] **P1.2 Carga diferida de módulos pesados secundarios:**
  - `world-map.js` (`122 KB`) + `world-map.css` se cargan bajo demanda al abrir `Mapa`.
  - `phrases_library.js` (`251 KB`) se carga bajo demanda al abrir `Glosario` o `SM-2`.
  - Eliminados `placement_test.js` (`61 KB`) en `app.html` y `~6.8 MB` de scripts LXP no usados en `index.html`, aplicando `fetchpriority` en scripts críticos/secundarios.
- [x] **P1.3 Consolidación CSS:**
  - Extraídas las reglas usadas por `app.html` desde `dev.css` (`500.8 KB`) hacia `app-shell.css` (`62.6 KB`, `-87.5%`) vía `scripts/build_app_shell_css.cjs`, conservando `dev.css` intacto para `index.html` y suites heredadas.
  - Verificado con la nueva suite `scripts/test_phase_p1_performance.cjs` (`7/7`) + actualización de `sw.js` (`v6.11.0`).

---

### ✅ FASE P2 — Rediseño de UI, Jerarquía de Navegación y Limpieza Visual (`ui-navigation-hierarchy`) *(COMPLETADA)*
**Meta:** Convertir `app.html` en un espacio sereno, moderno y libre de sobrecarga cognitiva donde el alumno vea su lección activa al instante sin scrollear.
- [x] **P2.1 Colapsar las 8 capas "Above the Fold" en solo 3 bloques limpios:**
  1. **Header compacto:** Logo `stemOS` + Pill de Nivel MCER (`Pasaporte`) + Botón de Cuenta (`#btn-header-utilities-menu`, `≥ 44×44px`) con popover nativo `[popover="auto"]` (`#header-utilities-popover`) que agrupa Perfil, Diagnóstico MCER, Plan/Becas, Voz Neural Piper, Estado de Sincronización, Ayuda y Cerrar sesión (con fallback progresivo para navegadores sin Popover API).
  2. **Una sola Hero Card "Tu siguiente paso":** Fusionados el banner panorámico duplicado `.ed-hero-banner` y los 4 KPIs (`Avance del curso`, `Promedio de exámenes`, `Tiempo de estudio`, `XP`) dentro de `#stemos-active-path-card` con **1 botón primario** (`Continúa tu lección`) y **1 botón ghost** (`Explora el temario`).
  3. **Selector de Programa + Catálogo inmediato:** Switcher `Inglés General (MCER A1–C2)` / `Especialización ESP (34 Tracks)` sin subtítulos redundantes, dejando el camino interactivo visible de inmediato.
- [x] **P2.2 Paridad 100% Desktop Rail ↔ Mobile Dock (`Rule 1.1, 1.2 & 2.2`):**
  - Exactamente **5 destinos puros** con orden y etiquetas idénticas en Desktop y Mobile: `Cursos`, `Mapa`, `atWork Lab`, `Glosario`, `Badges` (sacando el enlace de acción `Placement` al popover de cuenta).
  - Migrados los íconos del Desktop Rail a los mismos pares SVG outline/filled del Mobile Dock con estado activo de 3 partes (ícono relleno + `font-weight: 700` + barra física + `aria-current="page"`) y cajas táctiles `≥ 48×48px`.
- [x] **P2.3 Cero Spanglish y Consistencia de Voz Gramatical (`Rule 5.1 & 5.2`):**
  - Traducidos al 100% los KPIs (`Avance del curso`, `Promedio de exámenes`, `Tiempo de estudio`) y el modal de examen (`Examen de Certificación`, `Inicia el examen interactivo`, `Envía tu examen`, `Reclama tu insignia`, botón de cierre `44×44px`).
  - Unificada la voz **imperativa** en `app.html` (`Continúa tu lección`, `Explora el temario`, `Haz tu diagnóstico MCER`, `Inicia en Nivel A1`) e `index.html` (`Solicita cotización institucional`).
  - Actualizado `sw.js` (`v6.12.0`) y creada suite automatizada `scripts/test_phase_p2_ui_hierarchy.cjs` (`6/6`).

---

### 🟡 FASE P3 — Coherencia Curricular Total (`16 Unidades` + `84 Clases 50m` + `34 Tracks ESP`)
**Meta:** Que cada número prometido en `index.html` exista y sea navegable sin contradicciones dentro de `app.html`.
- [ ] **P3.1 Integrar las `84` Clases Modulares de 50 min (`mcer_classes_50m.js`) dentro de `app.js`:**
  - Conectar `STEMOS_MCER_CLASSES_50M` en el detalle de cada unidad canónica (`#view-unit-detail`) para que el alumno vea sus 4–5 sesiones guiadas de 50 min (con acceso directo a la **PowerSheet imprimible** y **Slides** de cada clase) y activar realmente las **12 clases de Extensión `C1–C2`** cuando seleccione el chip `C1–C2 · Mastery (12)`.
  - Alinear encabezados de `app.html:1155, 1251` a `MCER Tracks (A1–B2 + Extensión C1–C2 · 84 clases)`.
- [ ] **P3.2 Resolver la discrepancia `33` vs `34` Tracks ESP y `19` rutas en `index.html`:**
  - Auditar e incorporar el track #34 faltante en el catálogo de `courses` (o ajustar toda la comunicación al número real exacto de tracks publicados con contenido completo) y corregir la mención desactualizada `"19 rutas técnicas"` en `index.html`.
- [ ] **P3.3 Pulido del Placement Test (`placement.html` + `content/placement_test.js`):**
  - Sincronizar el copy (`app.html:1225`) con el número real de preguntas que presenta el examen adaptativo.
  - Verificar que todos los reactivos de Listening reproduzcan su audio MP3 nativo (`pt-l01.mp3` a `pt-l10.mp3`) con controles de reproducción claros y fallback instantáneo a Piper/WebSpeech.

---

### 🟡 FASE P4 — Optimización del Student Journey (Onboarding, Retención y Feedback de IA)
**Meta:** Reducir la fricción del primer registro a `< 60 segundos` y eliminar cualquier momento de incertidumbre durante el estudio.
- [ ] **P4.1 Simplificar `register.html` de 7 pasos a 3 pasos ágiles:**
  - **Paso 1:** Cuenta (Google 1-clic o Correo + Contraseña + enlace de *¿Olvidaste tu contraseña?*).
  - **Paso 2:** Contexto académico (Institución / Carrera o "Estudiante Independiente").
  - **Paso 3:** Punto de partida (**Botón Primario:** `Haz tu diagnóstico rápido (15 min)` · **Botón Ghost:** `Empieza desde A1 (Principiante)`).
  - Activar `sendEmailVerification()` opcional no bloqueante con banner discreto en perfil y flujo real de `sendPasswordResetEmail()`.
- [ ] **P4.2 Corregir Banner de Bienvenida en `app.html:1213-1243`:**
  - Reemplazar los dos botones redundantes (`Comenzar Nivel A1` vs `Iniciar desde Nivel 0`) por una decisión clara: **Primario:** `Haz tu Diagnóstico MCER` (`placement.html`) y **Ghost:** `Empieza desde cero en Nivel A1`.
- [ ] **P4.3 Estados de Carga Transparentes en IA, Audio y Sincronización:**
  - Añadir indicadores de progreso con spinner, fases y contador de segundos (mismo patrón validado en `JSweb`) en las evaluaciones de **Feynman Tutor**, **atWork Lab (8D / BLUF)** y **Pronunciación Acústica**, con fallback determinista claro si el servidor MiniPC/Gemini excede `8s`.
  - Mostrar badge explícito cuando el alumno está en **Modo Invitado (solo en este dispositivo)** con CTA de 1 clic para crear cuenta y no perder su avance ni sus insignias.

---

### 🟢 FASE P5 — Certificación End-to-End, QA Multi-Dispositivo y Lanzamiento a Producción
**Meta:** Verificación integral antes del anuncio oficial a universidades y alumnos.
- [ ] **P5.1 Prueba E2E del flujo completo:** `index.html` → `register.html` (3 pasos) → `placement.html` (con audio) → desbloqueo real en `app.html` → completar 1 clase de 50 min + 1 drill SM-2 + 1 reporte 8D → aprobar examen → emitir credencial W3C Open Badge 3.0 → verificar criptográficamente en `/verify?folio=...` → probar recarga offline vía `sw.js`.
- [ ] **P5.2 Auditoría Visual y de Accesibilidad (Desktop `1440px` + Mobile `375px`):**
  - Cero scroll horizontal, contraste WCAG AA, Lighthouse Performance `≥ 90` y Accessibility `≥ 95`, versión de caché `sw.js` actualizada (`v7.0.0-production`).
- [ ] **P5.3 Checklist Final Go-Live (`Cloudflare Pages` + `Cloudflare Workers`):**
  - Todas las suites `scripts/test_*.cjs` al `100%`.
  - Variables de Stripe, Firebase Admin/Firestore y HMAC/Ed25519 verificadas en Cloudflare Worker.
  - Deploy exclusivo vía `git push origin main` (`https://stemos.org`) y smoke test HTTP/2 200 en `/`, `/register`, `/placement`, `/app`, `/teacher`, `/verify`.

---

## 6. Orden Recomendado de Ejecución

1. **Fase P0** *(Seguridad de becas/pagos, precios consistentes, `_redirects` 35/35, limpieza `dev/`)* → **~1 sesión**.
2. **Fase P1** *(Split/lazy-load de `courses.js` de 5.5 MB y consolidación CSS)* → **~1 sesión**.
3. **Fase P2** *(Rediseño above-the-fold, paridad 5 tabs Desktop/Mobile, cero Spanglish)* → **~1 sesión**.
4. **Fase P3** *(Conectar 84 clases 50m + C1–C2 + resolver 33 vs 34 tracks + Placement audio)* → **~1 sesión**.
5. **Fase P4 + P5** *(Onboarding 3 pasos, feedback IA, QA E2E y Go-Live `v7.0`)* → **~1 sesión**.
