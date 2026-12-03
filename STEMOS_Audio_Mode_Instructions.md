# stemOS — Modo Audio: aprende mientras manejas
## Instrucciones para Antigravity (nueva fase del proyecto)

**Proyecto:** stemOS — `stemos.org`
**Repo en la mini PC:** `/home/yepzhi/projects/stemOS` (trabajo vía Antigravity CLI `agy`, con Muse como orquestador — nunca editar código directo fuera de esa ruta)
**Fecha:** 2 de diciembre de 2026
**Dueño:** Alberto Yépiz

---

## 1. El problema (lo que dijo el dueño)

El problema número uno de la gente es que **no tiene tiempo para estudiar**.

La idea: que además de estudiar en pantalla, el usuario pueda **avanzar lecciones y partes de los tracks solo escuchando** — por ejemplo, si va manejando. Un botón o una sección que diga, en esencia: "no tienes tiempo, escucha".

## 2. Qué es stemOS (hechos verificados, no inventar más)

- stemOS es una plataforma de aprendizaje (LXP) con IA, en `stemos.org`.
- Inglés general A1–B2, más **34 tracks de inglés técnico (ESP)** para industrias como semiconductores, aeroespacial, robótica, automotriz, dispositivos médicos, logística y hospitalidad, entre otras.
- Es un proyecto aparte de JóvenesSTEM. No mezclar contenidos, usuarios ni métricas de JóvenesSTEM con stemOS.

Si algún dato del punto 2 no coincide con lo que hay en el código, manda lo del código y anótalo como discrepancia. No inventes números de usuarios, lecciones, precios ni testimonios.

## 3. La función: "Modo Audio" / "Aprende mientras manejas"

### 3.1 Concepto
Una forma de **avanzar por audio** dentro de stemOS:

- Un botón visible por lección: **"Escuchar lección"**.
- Una sección por track: **"Escuchar track" / "Modo Audio"**, con la lista de lecciones que se pueden escuchar y su duración total en audio.
- El usuario escucha y **su progreso avanza** en las partes que sí se pueden aprender escuchando.

### 3.2 Qué se puede avanzar escuchando (y qué no)
Primero auditar el modelo de datos de lecciones y tracks en el código, y luego clasificar cada tipo de contenido. La regla base:

**Sí se puede avanzar por audio:**
- Lecturas y explicaciones en texto.
- Vocabulario y frases (con su pronunciación).
- Diálogos y ejemplos de conversación.
- Resúmenes de lección.

**No se puede completar solo escuchando:**
- Quizzes, exámenes y evaluaciones.
- Ejercicios de escritura o de tecleo.
- Ejercicios interactivos que exijan tocar la pantalla o escribir una respuesta.
- Cualquier actividad que el sistema use para certificar o calificar.

Esas actividades siguen requiriendo pantalla y se marcan como pendientes, aunque la lección se haya escuchado completa. **No falsificar resultados de evaluación**: escuchar no equivale a aprobar un quiz.

### 3.3 Reproductor de audio
- Play / pausa, adelantar y retroceder 15 segundos, velocidad de reproducción (0.75x, 1x, 1.25x, 1.5x).
- Avance automático a la siguiente lección de audio del track (con opción de desactivarlo).
- Retomar donde se quedó: al volver, el audio continúa en el punto exacto.
- Mostrar el progreso de escucha por lección y por track, y el tiempo total de audio del track ("X min de audio").
- Controles grandes, pensados para usarse con manos libres. Nada de escribir ni de navegar menús complejos mientras se maneja.

### 3.4 Progreso por audio
- Escuchar una lección elegible la marca como **"Completada por audio"**, distinguible de "Completada" normal.
- El progreso del track suma las lecciones completadas por audio, pero el track solo se marca 100% cuando también están hechas sus actividades con pantalla (quizzes, ejercicios).
- Guardar el progreso de escucha en el mismo sistema de progreso que ya usa stemOS. No crear un segundo sistema de progreso paralelo.

### 3.5 Seguridad al manejar
- Mensaje claro en el Modo Audio: el usuario no debe manipular el teléfono mientras maneja; debe usar manos libres.
- No prometer integración con CarPlay o Android Auto salvo que el código ya la tenga. Si no la tiene, dejarlo como **pendiente fuera de esta fase** y anotarlo.

### 3.6 De dónde sale el audio
- **Primero revisar qué audio/TTS ya existe en el proyecto.** Si ya hay audios grabados o un motor de texto a voz, usar ese.
- Si no hay nada, proponer la opción más simple con lo que ya usa el proyecto (por ejemplo, TTS del navegador como primera versión) y dejar la decisión de voz/proveedor al dueño. No inventar un proveedor, una voz clonada ni una integración con el stack de voz de la mini PC sin verificar que existe y que el dueño la aprobó.
- El audio debe respetar el idioma de cada lección (inglés para el contenido en inglés, español para las explicaciones en español, según como ya estén las lecciones).

## 4. Reglas de trabajo (obligatorias)

1. **Inspeccionar primero el código** (`/home/yepzhi/projects/stemOS`): estructura de lecciones y tracks, cómo se guarda el progreso, qué reproductor/audio existe hoy, y dónde vive la UI de lecciones. No adivinar la estructura.
2. **No rediseñar el sitio.** El Modo Audio se integra en la UI y los estilos que ya existen.
3. **No cambiar el contenido de las lecciones.** Solo se agrega la capa de audio y progreso por audio.
4. **No inventar** testimonios, logos, números de usuarios, precios ni audios de ejemplo con voces reales.
5. **Mobile-first** y accesible (WCAG 2.1 AA): botones grandes, contraste, y que todo funcione con lector de pantalla.
6. **No desplegar** a producción sin que el dueño lo pida explícitamente. Entregar en el repo, con verificación local.

## 5. Entregables

1. Auditoría corta del código: dónde viven lecciones/tracks/progreso, qué es audio-elegible y qué no, y qué audio/TTS existe hoy.
2. Sección "Modo Audio" por track + botón "Escuchar lección" por lección elegible.
3. Reproductor con play/pausa, ±15 s, velocidad, auto-avance y retomar donde se quedó.
4. Progreso "Completada por audio" integrado al progreso existente, sin tocar la lógica de quizzes.
5. Lista `CONTENIDO PENDIENTE DEL DUEÑO`: decisiones que solo el dueño puede tomar (ver punto 6).

## 6. Preguntas para el dueño (no decidir por él)

- ¿Qué tracks van primero en Modo Audio, o todos a la vez?
- ¿Escuchar una lección la completa al 100% para efectos de progreso, o la deja como "escuchada, falta el quiz"?
- ¿Voz: TTS del navegador en la primera versión, o prefiere audios grabados?
- ¿Quiere que el Modo Audio aparezca también en la página principal de stemOS, o solo dentro de cada track?

## 7. Criterios de aceptación

- [ ] Puedo entrar a un track, tocar "Escuchar", y avanzar lecciones solo con audio.
- [ ] El progreso se guarda y se retoma donde se quedó al cerrar y volver.
- [ ] Las lecciones con quiz no se marcan como completadas solo por escucharlas.
- [ ] El reproductor funciona en móvil con controles grandes y velocidad ajustable.
- [ ] No se rompió nada de lo que ya existía: lecciones, quizzes, progreso y navegación siguen igual.
- [ ] No se desplegó nada a producción.

## 8. Fuera de alcance (esta fase no lo incluye)

- App nativa, CarPlay / Android Auto, ni publicar un podcast.
- Cambiar quizzes, evaluaciones o la lógica de certificación.
- Traducir lecciones ni crear contenido nuevo.
- Pagos, analítica ni CRM.
- JóvenesSTEM: esto es solo stemOS.

---

# Fase 2: Teacher LAB (nueva sección de stemOS)

## 9. Qué es Teacher LAB

Una sección nueva dentro de stemOS — la plataforma de inglés, no JóvenesSTEM — donde **el maestro sube su propio material y la plataforma le genera la clase**.

Es la lanzadera para aumentar el uso y el engagement de la plataforma: el maestro trae su contenido y stemOS lo convierte en clase lista para dar. Va muy acorde con el nombre de la plataforma (ciencia, tecnología, ingeniería y matemáticas), pero **las clases no tienen que ser solo de inglés: pueden ser de cualquier tema**.

## 10. Flujo del maestro

1. El maestro entra a **Teacher LAB**.
2. **Sube su propio PDF** con el material de la clase.
3. Escribe **sus propias instrucciones** (qué quiere enseñar, a quién, con qué enfoque).
4. Elige los parámetros de la clase con selectores:
   - **Tema** (del archivo que subió).
   - **Duración en minutos** (cuántos minutos quiere que dure la clase).
   - **Nivel** (por ejemplo, básico / intermedio / avanzado, según aplique al tema).
   - **Idioma** de la clase.
   - **Formato / énfasis**: teoría, práctica, discusión, repaso, proyecto, etc.
   - Los selectores deben cubrir varias aristas de la clase, sin complicar el flujo: pocos campos, claros, con valores por defecto sensatos.
5. stemOS **genera la clase** a partir del PDF y las instrucciones: estructura por minutos, objetivos, explicación, ejemplos, actividades y cierre.

## 11. Qué genera Teacher LAB por cada clase

Por cada clase generada, producir todo esto:

1. **La clase completa**: guion/plan de clase por minutos, con objetivos, desarrollo, ejemplos y actividades.
2. **Cuestionario basado en la clase**: preguntas para practicar durante o después de la clase.
3. **Cuestionario de evaluación de la misma clase**: **5 o 10 preguntas** (elegible por el maestro) sobre los temas vistos en clase, con respuestas correctas para el maestro.
4. **Dos formatos de salida**: virtual (dentro de la plataforma, para dar la clase y resolver los cuestionarios ahí) **o para imprimir en PDF** (clase y cuestionarios listos para imprimir).

## 12. Reglas para Teacher LAB

- Auditar primero cómo stemOS maneja hoy usuarios, roles, archivos y generación de contenido con IA. Si no hay roles de maestro, proponer el mínimo necesario sin rehacer el sistema de usuarios.
- El PDF que sube el maestro es **su material**: usarlo solo para generar su clase y sus cuestionarios. No mezclarlo con otros contenidos ni exponerlo a otros usuarios salvo que el maestro lo decida.
- No inventar contenido del PDF: la clase y las preguntas salen del archivo subido y de las instrucciones del maestro. Si el PDF no se puede leer o no trae suficiente contenido, decirlo claro en vez de inventar.
- Las preguntas del cuestionario de evaluación deben cubrir los temas vistos en clase y tener una sola respuesta correcta clara. Marcar la respuesta correcta solo en la vista del maestro.
- Mantener la misma UI y estilos de stemOS. Mobile-first, WCAG 2.1 AA.
- No desplegar a producción sin que el dueño lo pida.

## 13. Entregables de la Fase 2

1. Sección Teacher LAB: subir PDF + instrucciones + selectores (tema, duración en minutos, nivel, idioma, formato/énfasis).
2. Generación de la clase completa a partir del PDF y las instrucciones.
3. Cuestionario de práctica + cuestionario de evaluación de 5 o 10 preguntas, con respuestas para el maestro.
4. Salida virtual en plataforma y salida en PDF para imprimir.
5. Lista `CONTENIDO PENDIENTE DEL DUEÑO` para Teacher LAB (límites de archivo, quién puede usarlo, etc.).

## 14. Preguntas para el dueño (Teacher LAB)

- ¿Cualquier usuario puede usar Teacher LAB, o solo maestros con un rol?
- ¿Tamaño máximo del PDF y cuántas clases puede generar un maestro?
- ¿El cuestionario de evaluación por defecto es de 5 o de 10 preguntas?
- ¿El PDF para imprimir lleva el logo de stemOS y el nombre del maestro?

---

# Fase 3: Mejoras al Modo Audio y a la app (revisión del dueño, 2 dic 2026)

El dueño revisó la v7.0.3 en producción y le gustó. Pidió estas mejoras:

## 15. Voz más natural (no robótica)

- El TTS actual (Piper TTS) suena robótico, sin pausas, frío y muy directo.
- Quiere replicar en stemOS una voz más real, como la voz en español que usa Muse para sus mensajes de voz (voz "Helio", del sistema de Muse).
- **Investigar primero:** verificar si esa voz está disponible con acceso libre o licencia que permita usarla en stemOS. Si no está disponible o no se puede licenciar, **no afirmar que se usó**; en ese caso mejorar Piper TTS: prosodia y pausas naturales (pausas entre frases, entonación, ritmo), y elegir la voz Piper más natural disponible en el proyecto.
- No inventar una integración con un proveedor de voz que no existe en el proyecto.

## 16. El audio sigue sonando al salir de la página

- El usuario debe poder **salir de la página / navegar a otra sección y que el audio siga sonando** en segundo plano desde el navegador.
- Revisar la tecnología que ya tiene el dueño en sus otros proyectos del mini PC (**hopradio** y **SERGRadio**, en `/home/yepzhi/projects/hopradio` y `/home/yepzhi/projects/SERGRadio`) para reutilizar el enfoque de reproducción continua en segundo plano que ya usan, si aplica al navegador. No copiar código sin revisar licencias ni estructura; adaptar el patrón, no pegarlo a ciegas.
- Debe funcionar al minimizar o cambiar de sección dentro de la app, sin cortar el audio.

## 17. Verificar que el alumno sí escuchó todo el audio

- Agregar un sistema que verifique que la persona **escuchó el audio completo**, no solo que le dio play.
- Ideas a implementar (elegir la que mejor encaje con el código actual): seguimiento de posición real escuchada (no solo tiempo de reproducción), marcas de escucha por segmentos, y solo marcar "escuchado completo" cuando se cubrió el audio entero (con tolerancia pequeña por saltos de ±15 s).
- Si el usuario salta partes grandes sin escucharlas, eso debe reflejarse: no se marca como completo.

## 18. El Modo Audio no libera de las actividades

- Reafirmar y verificar: el Modo Audio **no exime al alumno de hacer todas las actividades** que se tienen que hacer en el teléfono (quizzes, ejercicios, evaluaciones).
- La UI debe dejarlo claro en todo momento (por ejemplo, badge "Quiz pendiente" visible) y el progreso del track no llega al 100% sin esas actividades.

## 19. Arreglos de UI en la app

- **Menú / botón cerrar:** el menú queda un poco arriba y el botón de cerrar debe ser de **color rojo** y estar bien ubicado, sin quedar cortado ni flotando fuera de lugar.
- **Modo Audio con lista de pendientes:** en el Modo Audio debe haber visible un **"todo" / lista de pendientes** (qué lecciones faltan por escuchar y qué actividades con pantalla faltan).
- **Simplificar los niveles en los módulos:** arriba de los módulos salen todos los niveles (A1, A2, B1, B2, C1, C2) aunque el alumno solo esté en A1, y ocupan mucho espacio. Mostrar **solo el nivel actual del alumno** y colapsar/ocultar los demás (accesibles bajo demanda, no siempre visibles). Simplificar la información que se muestra en esa zona.

## 20. Entrega de la Fase 3

1. Voz: investigación de disponibilidad + mejora de naturalidad (pausas/prosodia) con la mejor opción disponible.
2. Reproducción en segundo plano al salir de la página o cambiar de sección.
3. Verificación de escucha completa por segmentos.
4. Confirmación visible de que el Modo Audio no exime de actividades.
5. UI: botón cerrar rojo bien ubicado, lista de pendientes en Modo Audio, niveles simplificados (solo el actual visible).
6. Verificación con pruebas, **commit y push a `main` para desplegar a producción** (Cloudflare, como en la Fase 1 y 2), y verificación en vivo en `https://stemos.org`.

---

# Fase 4: Placement Test — evaluador de Speaking y Writing (Ruta A, todo local)

Aprobada por el dueño el 2 dic 2026. Implementar el diseño propuesto por Antigravity (sesión c54238d3-941f-402b-87b6-8fb3714d9e80) con estos ajustes del dueño:

- **Ruta A, todo local, sin fallback a ninguna API paga.** Nada de Azure, Speechace ni ELSA. Si algo falla, degradación local o bandera provisional, nunca una API comercial.
- **Peso de Speaking reducido** porque Whisper no mide pronunciación fonética fina (solo inteligibilidad, fluidez básica y producción oral). El resto del peso se redistribuye entre las demás competencias; el nivel final sigue con la regla de techo productivo.
- **Whisper en RAM, no en VRAM**, para no estorbar a Qwen (faster-whisper o whisper.cpp en CPU, modelo small.en o base.en int8).
- **Writing evaluado por Qwen local** (qwen36-yzai:latest) con rúbrica MCER y prompt de examinador estricto, salida JSON.
- **Speaking:** 4 ítems (2 Read Aloud + 2 Short Answer), transcripción con faster-whisper + evaluación de la transcripción con Qwen; WER/WPM en Read Aloud; máximo 2 intentos de grabación; opción "Continuar sin micrófono".
- **Writing:** 2 prompts (1 corto A1–A2 + 1 medio B1–B2), contador de palabras visible y **bloqueo de paste**.
- **Duración total: 30–45 minutos**, examen corto. Corregir primero el bug de contrato (assignedLevel/totalScore vs level/score/summary).
- Verificación con pruebas, **commit y push a `main` para desplegar a producción** (Cloudflare), y verificación en vivo en `https://stemos.org`.

---

# Fase 5: Certificados del Placement Test (Solicitud, Autorización Master, Firma Criptográfica y Plantilla stemOS)

Aprobada por el dueño el 3 dic 2026. Implementa el flujo completo de emisión de certificados verificables al concluir el Placement Test, con despliegue directo a producción en `https://stemos.org`:

1. **Botón "Solicitar certificado" y estado en tiempo real (`placement.html` + Firestore)**:
   - Al terminar el Placement Test (`#screen-results`), el estudiante cuenta con el botón **Solicitar certificado**.
   - La solicitud registra en Firestore (`certificate_requests/{folio}`) y en caché local los datos reales del resultado: folio del examen, nombre del estudiante, correo/matrícula, institución/clase inscrita, nivel MCER obtenido, puntajes de las 5 competencias (Grammar, Listening, Reading, Writing, Speaking), fecha del examen y estado (`pendiente` / `aprobado` / `rechazado`).
   - El estudiante visualiza el estado actualizado de su solicitud en la misma pantalla de resultados (y al retomar su folio), pudiendo descargar su PDF oficial en cuanto quede aprobada o volver a solicitar si fue rechazada.
   - La solicitud se canaliza al maestro/administrador de la clase o administrador general. Por el momento, el único usuario autorizado para aprobar o rechazar la emisión es el dueño **`yepzhi@gmail.com`** (usuario **Master** de la plataforma), con bandejas integradas en `admin.html` y `teacher.html`.

2. **Lógica Webcert portada con firma criptográfica y verificación (`content/stemos_certificates.js` + `worker.js`)**:
   - Auditado el entorno local: no existe un repositorio standalone llamado `webcert`; las fuentes encontradas en la mini PC son `/home/yepzhi/projects/SocialApp/webcert.html` (versión base PDF-lib) y `/home/yepzhi/projects/yepzhiweb/hub/webcert.html` + `workers/webcert-api/index.js` (versión completa con firma criptográfica SHA-256/HMAC, QR y metadatos W3C Open Badges 3.0).
   - Se porta la lógica criptográfica y de generación PDF client-side (`pdf-lib` + `qrcode`) a `content/stemos_certificates.js` y al Edge Worker (`worker.js` en `/api/credentials/sign` y `/api/credentials/verify`), soportando firma HMAC-SHA256 cuando existe secreto en el servidor y firma determinista `webcert-sha256` verificable de extremo a extremo.

3. **Eliminación total del QR secundario (`mailto:`) y verificación única en `stemos.org/verify`**:
   - Se elimina por completo el QR secundario que generaba correos electrónicos (`mailto:`).
   - Cada certificado incluye un **único código QR** y enlace verificable que apunta exclusivamente a `https://stemos.org/verify` (`verify.html`), donde se valida la autenticidad criptográfica del folio, estudiante, nivel MCER, las 5 competencias, fecha y autorizador.

4. **Nueva plantilla PDF oficial con identidad visual stemOS (sin azules, sin plantilla Richmond)**:
   - Plantilla vectorial generada desde cero con `pdf-lib` en formato horizontal Letter (`792 × 612 pt`), usando la paleta oficial stemOS **sin colores azules**: verde esmeralda profundo (`#064e3b` / `#059669`), acentos ámbar/oro (`#d97706` / `#f59e0b`), obsidiana (`#111827`) y papel marfil (`#fcfdfc`).
   - Incluye nombre del estudiante, nivel MCER, puntaje global y desglose de 5 competencias, fecha del examen y de emisión, folio verificable, firma autorizada (`Alberto Yépiz · Usuario Master stemOS`) y el único QR hacia `https://stemos.org/verify`.

5. **Despliegue y verificación en vivo**:
   - Suite de regresión dedicada (`scripts/test_placement_certificates.cjs`) + suites existentes.
   - Commit en español y `git push origin main` para desplegar vía Cloudflare, con verificación en vivo sobre `https://stemos.org`.


