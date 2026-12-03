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

