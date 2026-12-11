---
description: "Lista de tareas del rediseño «Tablero» de Mis Hábitos"
---

# Tareas: Rediseño «Tablero» de Mis Hábitos

**Entrada**: documentos de diseño de `specs/006-rediseno/`

**Requisitos previos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/api-v1.md](contracts/api-v1.md),
[contracts/interfaz.md](contracts/interfaz.md), [quickstart.md](quickstart.md)

**Pruebas**: se piden de forma explícita: unitarias de la lógica nueva (vencidas, «Ahora no», repaso
automático), `tests/db.test.ts` para la migración y comprobación visual con el MCP de Playwright
(research D14, quickstart §2 y §5). Las pruebas de cada bloque se escriben antes que el código y
deben fallar primero.

**Organización**: por historia de usuario de la spec. Todas las rutas son relativas a `saas/`.
`mockups/` es solo referencia: **no se modifica**.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: puede hacerse en paralelo (archivo distinto y sin dependencias pendientes).
- **[USn]**: historia de usuario de la spec a la que pertenece.

---

## Fase 1: Preparación (estética común)

**Propósito**: tokens, tipografía y nombre de la app, que usan todas las pantallas.

- [x] T001 Pasar `mockups/tokens.css` a `src/app/globals.css` (research D1): sustituir la paleta actual (`--bg`, `--accent`…) y poner en `@theme static { … }` los tokens con espacio de nombres de Tailwind (`--color-*`, `--font-sans`, `--text-*`, `--font-weight-*`, `--radius-*`, `--shadow-*`, `--ease-*`, `--spacing`) y en `:root` el resto (`--font-stretch-*`, `--espacio-*`, `--duracion-*`, `--alto-*`, `--ancho-max`, `--zona-*`, `--z-*`); oscuro con `@media (prefers-color-scheme: dark) { :root { … } }` fuera de capas (no `data-tema`); copiar `prefers-reduced-motion`; `--barra-h: var(--alto-barra)` y `--cabecera-h: 46px`; comprobar si `font-stretch-*` acepta valores del tema y, si no, crear `@utility ancho-cifra`, `ancho-titulo` y `ancho-texto`
- [x] T002 Reescribir en `src/app/globals.css` las utilidades `card`, `btn-*` e `input` como `@utility` con los tokens nuevos (`.btn` negro, amarillo, peligro y fantasma, `.campo`, `.apagado`, `.error-campo`, `.franja-sup`), siguiendo `mockups/app/app.css`; las superficies son planas, sin sombras ni degradados decorativos (FR-002)
- [x] T003 Cargar Archivo en `src/app/layout.tsx` con `next/font/google` (`{ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' }`), poner la clase de la variable en `<html>` y hacer que `--font-sans` en `src/app/globals.css` use `var(--font-archivo)` con las fuentes del sistema de respaldo (research D2)
- [x] T004 [P] Cambiar el nombre a «Mis Hábitos» en `metadata` (`title` con plantilla `%s · Mis Hábitos`, `applicationName`, `appleWebApp.title`) y `themeColor` a `#e6e8ec` (claro) y `#111216` (oscuro) en `src/app/layout.tsx`, y `name`/`short_name` en `src/app/manifest.ts` (FR-004, research D13)

---

## Fase 2: Base (bloquea todas las historias)

**Propósito**: migración única, tipos, validación, consultas de tareas compartidas, cola y overlay de
«no finalizada», y los cuatro componentes `ui/` con la estructura común de `(app)`.

**⚠️ CRÍTICO**: ninguna historia empieza hasta terminar esta fase.

### Pruebas de base de datos (escribir primero; deben fallar)

- [x] T005 Añadir a `tests/db.test.ts` el bloque «006 tasks.unfinished_at» (quickstart §2.1–2.3): las tareas pendientes y completadas previas quedan con `unfinished_at` nulo; un `update` que deja `done_at` y `unfinished_at` con valor falla por `tasks_done_or_unfinished`; pasar de pendiente a no finalizada, de no finalizada a completada (borrando `unfinished_at` en la misma sentencia) y reabrir funciona; RLS: BOB no ve ni modifica las no finalizadas de ALICE
- [x] T006 Añadir a `tests/db.test.ts` el bloque «006 profiles.overdue_snoozed_day» (quickstart §2.4): repetir el mismo día deja el mismo valor; un día anterior no lo hace retroceder (`greatest`); BOB no puede cambiar el perfil de ALICE; `export_backup()` no contiene el campo
- [x] T007 Añadir a `tests/db.test.ts` el bloque «006 repaso automático» (quickstart §2.5): marcar el último hábito activo del día crea o completa `review_sessions` de ese día conservando `answers`; los archivados no cuentan; desmarcar después no borra `completed_at`; un `completed_at` previo no se pisa; marcar un día fuera de la ventana `[(now() at tz − 4 h)::date, (now() at tz)::date]` no crea repaso (calcular la ventana con `now() at time zone` en la propia prueba, porque `now()` no se puede fijar en PGlite); `claim_due_reminders` ya no elige a ese usuario ese día; importar con `import_legacy_backup` una copia con historial antiguo completo no crea repasos; cuando el último hábito del día se marca con «Sí, cumplido» dentro del propio repaso (`record_review_answer` con `yes`, antes de llamar a completar), el repaso queda completado y conserva las respuestas guardadas
- [x] T008 Añadir a `tests/db.test.ts` el bloque «006 copia de seguridad» (quickstart §2.6): `export_backup()` añade `"noFinalizada": true` y `"noFinalizadaEn"` (ms) solo a las no finalizadas, con `"hecha": false`, y deja igual el resto; importar esa copia en otra cuenta conserva el estado; una copia antigua sin el campo se importa como antes; una tarea con `hecha: true` y `noFinalizada: true` queda completada; importar dos veces no duplica; `version` sigue siendo `2`

### Migración

- [x] T009 Crear `supabase/migrations/20261210000000_rediseno.sql` con `tasks.unfinished_at timestamptz` (nula por defecto), `constraint tasks_done_or_unfinished check (done_at is null or unfinished_at is null)` (sin `not valid`) e índice `tasks_unfinished_idx on public.tasks (user_id, unfinished_at desc) where unfinished_at is not null`; sin tocar `tasks_time_needs_date` ni el límite de 10 000 filas (data-model §1.1)
- [x] T010 En `supabase/migrations/20261210000000_rediseno.sql`, añadir `profiles.overdue_snoozed_day date` (nula por defecto) y el disparador `profiles_overdue_snooze_monotonic` (`before update of overdue_snoozed_day on public.profiles`) que hace `new.overdue_snoozed_day := greatest(old.overdue_snoozed_day, new.overdue_snoozed_day)`, con `set search_path = ''` (data-model §1.2)
- [x] T011 En `supabase/migrations/20261210000000_rediseno.sql`, crear `public.auto_complete_review()` (`returns trigger`, `security invoker`, `set search_path = ''`) y el disparador `habit_logs_auto_review` (`after insert on public.habit_logs for each row`): con `local_now = now() at time zone profiles.timezone`, si `new.day between (local_now - interval '4 hours')::date and local_now::date` y no queda ningún hábito con `archived_at is null` del usuario sin registro en `new.day`, `insert into review_sessions (user_id, day, completed_at) values (new.user_id, new.day, now()) on conflict (user_id, day) do update set completed_at = coalesce(review_sessions.completed_at, excluded.completed_at)`; sin disparador en `delete` (data-model §1.3, FR-052)
- [x] T012 En `supabase/migrations/20261210000000_rediseno.sql`, redefinir con `create or replace` `export_backup()` (añade `noFinalizada`/`noFinalizadaEn` solo a las no finalizadas, `hecha: false`) e `import_legacy_backup(jsonb)` (una tarea **nueva** con `noFinalizada: true` y sin `hecha: true` se inserta con `unfinished_at` = `noFinalizadaEn` o `now()` si falta o no es válido; las reconocidas por `uuid` o título + `creadaEn` no se tocan; `version` ≤ 2), partiendo de `supabase/migrations/20261110120000_backup_export.sql` y repitiendo sus `grant`/`revoke` (research D7)
- [x] T013 Ejecutar `npx vitest run tests/db.test.ts` y dejar en verde los bloques de T005–T008 y todos los anteriores

### Tipos, validación y consultas compartidas

- [x] T014 [P] Añadir `unfinished_at: string | null` a `tasks` y `overdue_snoozed_day: string | null` a `profiles` (`Row`, `Insert`, `Update`) en `src/lib/db/types.ts`
- [x] T015 [P] Añadir a `tests/validation.test.ts`: `taskUpdate` acepta `{ unfinished: true|false }` y rechaza `{ done: true, unfinished: true }` con «Una tarea no puede estar completada y no finalizada»; `taskListQuery` acepta `status: 'unfinished'`; `profileUpdate` acepta `overdueSnoozedDay` válido y rechaza un día mal formado
- [x] T016 Ampliar `src/lib/validation.ts`: `taskUpdate.unfinished: z.boolean().optional()` con el `refine` de exclusión de T015; `taskListQuery.status: z.enum(['pending', 'done', 'unfinished'])`; `profileUpdate.overdueSnoozedDay: dayParam.optional()`; `reviewAnswer` sin cambios (sigue aceptando `yes`, `no` y `skip`)
- [x] T017 Ampliar `src/features/tasks/queries.ts` (data-model §2): `listPendingTasks` añade `.is('unfinished_at', null)`; nueva `listUnfinishedTasks(db, limit = 20, cursor?)` paginada por `(unfinished_at desc, id desc)` como `listDoneTasks`; nueva `listOverdueCandidates(db, today)` = pendientes con `due_date <= today` en el orden de `listPendingTasks`; `updateTask` trata `unfinished` (`true` → `unfinished_at = now()`, `done_at = null`; `false` → `unfinished_at = null`) y `done: true` también pone `unfinished_at = null`, todo en la misma sentencia; `isOverdue` devuelve `false` si `unfinished_at`
- [x] T018 Aceptar `status=unfinished` en `src/app/api/v1/tasks/route.ts` (con `listUnfinishedTasks` y la misma respuesta `{ items, nextCursor }`) y comprobar que `src/app/api/v1/tasks/[id]/route.ts` devuelve `unfinished_at` y responde `400` con `done` + `unfinished` (contracts/api-v1.md)
- [x] T019 Ampliar el tipo de `updateTaskAction` en `src/features/tasks/actions.ts` con `unfinished?: boolean`

### Sin conexión: «no finalizada» en la cola y el overlay

- [x] T020 [P] Añadir a `tests/offline-queue.test.ts`: `task.update { unfinished }` sobre un alta pendiente se envía aparte (como `done`, regla 4 de `compactar`); `aPeticion` lo traduce a `PATCH /api/v1/tasks/{id}` con `{ unfinished }` y `X-Habitos-Usuario`
- [x] T021 [P] Añadir a `tests/offline-overlay.test.ts`: `aplicarPendientesTareas` mueve una tarea entre `pending`, `done` y `unfinished` (pendiente ↔ no finalizada ↔ completada); una copia antigua de `tareas` sin `unfinished` se lee como `[]`
- [x] T022 Aceptar `unfinished` en `task.update` en `src/lib/offline/queue.ts` (`compactar` lo trata como `done`; `aPeticion` lo incluye en el PATCH) y en `validarCambio` de `src/lib/offline/client.ts`
- [x] T023 Ampliar `src/lib/offline/overlay.ts`: `DatosTareas` gana `unfinished: Task[]` (`[]` si la copia es anterior) y `aplicarPendientesTareas` aplica `unfinished` y `done` moviendo la tarea entre las tres listas

### Componentes compartidos y estructura común (research D3, interfaz §1)

- [x] T024 [P] Crear `src/components/ui/fila.tsx` (`Fila`) a partir de `.fila`, `.marcar`, `.circulo`, `.abrir` y `.racha` de `mockups/app/app.css`: dos botones reales, el círculo (60 px de ancho, `aria-pressed`, marca o desmarca) y el nombre (abre la ficha); la racha a la derecha (`text-racha`); toda la fila en `bg-hecho` cuando está marcada; zonas táctiles ≥ 44×44 (FR-006, FR-012)
- [x] T025 [P] Crear `src/components/ui/hoja-inferior.tsx` (`HojaInferior`) sobre un `<dialog>` nativo con `showModal()`: velo, asa y esquinas de 28 px; sube con `--duracion-hoja`; se cierra con botón, tocando fuera, deslizando hacia abajo desde el asa (*pointer events*) o con Esc, y llama a `onCerrar(motivo)` con `'boton' | 'fuera' | 'deslizar' | 'escape'`
- [x] T026 [P] Crear `src/components/ui/aviso-breve.tsx` (`AvisoBreve`) a partir de `.avisos`/`.aviso`, fijo sobre la barra, con acción opcional («Deshacer»); sustituye la pila de `src/components/offline-banner.tsx` conservando su contexto (`avisos`, `cerrarAviso`) y los textos de la 005
- [x] T027 [P] Crear `src/components/ui/pastilla-estado.tsx` (`PastillaEstado`) a partir de `.estado-red`/`.giro`: lee `useOffline()` y muestra «Sin conexión», «Sincronizando…» o «N cambios pendientes» bajo la cabecera (capturas `14`, `15`)
- [x] T028 [P] Reestilar `src/components/bottom-nav.tsx`: barra negra (`bg-tinta`) de 60 px más la zona segura, 4 pestañas (Hoy, Tareas, Calendario, Diario) con la pastilla amarilla en la activa; Calendario sin conexión `.apagado` con «Necesita conexión»
- [x] T029 [P] Reestilar `src/components/needs-connection.tsx` con `.apagado` y el texto «Necesita conexión» del prototipo, sin cambiar su lógica
- [x] T030 Rehacer `src/app/(app)/layout.tsx`: quitar la cabecera global «Habitos», añadir la franja superior `.franja-sup`, montar `PastillaEstado`, `AvisoBreve` (en lugar de `OfflineBanner`) y `BottomNav` dentro de `OfflineProvider`, conservando `PushSync`; borrar `src/components/offline-banner.tsx` si deja de usarse; crear `src/components/ui/cabecera.tsx` (`Cabecera`: fecha o título y botón de Ajustes de 44×44 en `NeedsConnection`), que usan Hoy, Tareas, Calendario, la semana del Diario y la pantalla de error (FR-007)
- [x] T031 Ejecutar `npm run typecheck && npm test` y corregir lo que haya roto la base (SC-005)

**Punto de control**: base lista; las historias pueden empezar.

---

## Fase 3: Historia 1 — Hoy y la ficha del hábito (P1) 🎯 MVP

**Objetivo**: Hoy con marcador, filas, tareas de hoy y ficha en hoja inferior, con la estética nueva.

**Prueba independiente**: con 6 hábitos y tareas para hoy, abrir `/today` a 360×780 y 390×844 en claro
y oscuro, comparar con `10`, `12`–`17` y `20`–`24`, marcar y desmarcar y recorrer la ficha.

### Pruebas de la historia 1

- [x] T032 [P] [US1] Añadir a `tests/offline-overlay.test.ts`: `DatosHoy.tasks` se lee como `[]` en una copia antigua; Hoy aplica la cola de tareas (`aplicarPendientesTareas`) a `tasks` (una tarea creada o completada sin conexión aparece o desaparece al momento)

### Implementación de la historia 1

- [x] T033 [US1] Ampliar `DatosHoy` en `src/lib/offline/overlay.ts` con `tasks: Task[]` (`[]` si la copia es anterior) y aplicarle la cola de tareas en `hoyConPendientes`
- [x] T034 [US1] Pedir en `src/app/(app)/today/page.tsx` las tareas de hoy con `listOverdueCandidates(db, today)` en el mismo `Promise.all` y pasarlas a `TodayView` dentro de `DatosHoy` (research D9)
- [x] T035 [US1] Rehacer `src/app/(app)/today/today-view.tsx` con la estética nueva: `Cabecera` con la fecha y el botón de Ajustes (FR-007), marcador «N/M» en `text-cifra` con barra de progreso proporcional, tarjeta negra «Es hora del repaso» si toca, hábitos con `Fila` (sin descripción), sección «Tareas de hoy» con las vencidas destacadas (`isOverdue`, etiqueta en peligro), cuadro de 26 px en zona de 56 px que completa con `task.update { done }` por `escribir()`, y «Ver todas» hacia `/tasks` (FR-010–FR-013)
- [x] T036 [US1] Añadir a `src/app/(app)/today/today-view.tsx` los estados «todo hecho» (`12`) y «sin hábitos» con sugerencias y «Nuevo hábito» (`13`), y la sección «Tareas de hoy» vacía del prototipo (FR-015)
- [x] T037 [US1] Rehacer `src/app/(app)/today/habit-manager.tsx`: «Nuevo hábito» como fila con borde discontinuo que abre `HojaInferior` con nombre (40) y descripción (120) (`24`); «Archivados» plegable con recuperar y borrar (`17`) (FR-014)
- [x] T038 [US1] Crear la ficha del hábito en `src/app/(app)/today/ficha-habito.tsx` dentro de `HojaInferior`: nombre, descripción, racha y últimos 14 días (hecho / no hecho); editar nombre y descripción con la validación actual (`21`); tocar el nombre en `Fila` la abre sin marcar ni desmarcar (FR-020, FR-021)
- [x] T039 [US1] Archivar desde la ficha en `src/app/(app)/today/ficha-habito.tsx`: el hábito sale de Hoy y aparece `AvisoBreve` «Hábito archivado · Deshacer» que lo devuelve con su historial; cada aviso deshace solo su propio archivado; sin conexión va por la cola como cualquier cambio (FR-022, `23`)
- [x] T040 [US1] Borrar desde la ficha en `src/app/(app)/today/ficha-habito.tsx` con confirmación que avisa de que se pierde el historial y ofrece «Archivar» como alternativa (`22`, FR-023)
- [x] T041 [US1] Comprobar con `npm run build && npm start` y el MCP de Playwright las capturas `10`, `12`–`17` y `20`–`24` a 390×844 y 360×780 en claro y oscuro, y SC-003 (`getBoundingClientRect().top` del título de la primera tarea < `innerHeight − alto de la barra` con 6 hábitos); guardar en `.playwright-mcp/006/` y corregir diferencias (quickstart §5)

**Punto de control**: Hoy y la ficha funcionan solos, con y sin conexión.

---

## Fase 4: Historia 2 — Diario y el teclado (P1)

**Objetivo**: Diario en vista de día, semana como texto corrido, barra oculta al escribir y cursor
siempre visible, sin perder texto.

**Prueba independiente**: capturas `60`–`66` y quickstart §5.4; validación definitiva en iPhone
(quickstart §6).

### Implementación de la historia 2

- [x] T042 [P] [US2] Añadir a `src/app/globals.css` las reglas de `html[data-escribiendo]`: `visibility: hidden` en la barra inferior, los avisos breves y la pastilla de estado fija, y `main { padding-bottom: calc(var(--teclado) + 4rem) }` mientras se escribe (FR-076)
- [x] T043 [P] [US2] Crear `src/components/teclado-diario.tsx` siguiendo `mockups/diario-implementacion.md` (research D10): `focusin`/`focusout` en `[data-diario-campo]` ponen y quitan `html[data-escribiendo]` (se quita al cerrar el teclado, cuando `visualViewport.height ≥ innerHeight − 1`, o a los 600 ms de respaldo); `--teclado = innerHeight − vv.height − vv.offsetTop` en `visualViewport.resize`; `mantenerCursor(textarea)` mide con una copia invisible (`div` con la misma fuente, ancho y `pre-wrap` hasta `selectionEnd`) y desplaza con `window.scrollBy` sin `smooth` para dejar unas 2 líneas sobre el teclado y no quedar bajo la cabecera fija; se llama en `input`, en `selectionchange` (solo con foco y selección colapsada, una vez por `requestAnimationFrame`) y en `visualViewport` `resize`/`scroll`; si la persona arrastra para releer no se recoloca hasta el siguiente `input` o `selectionchange`
- [x] T044 [US2] Montar `TecladoDiario` una vez en `src/app/(app)/layout.tsx`
- [x] T045 [P] [US2] En `src/app/(app)/notes/note-field.tsx`: marcar el campo con `data-diario-campo`, quitar el recuadro, guardar y restaurar `scrollY` al ajustar el alto (`height = auto` → `scrollHeight`) y recalcular `FILL_MIN_HEIGHT` con `--cabecera-h`/`--barra-h` nuevos; sin tocar `src/app/(app)/notes/use-note-saver.ts` ni `src/features/notes/pending-store.ts`
- [x] T046 [US2] Crear `src/app/(app)/notes/dia-diario.tsx` (`DiaDiario`): cabecera fija con la fecha (`text-lg`), ‹ volver a la semana y `SaveStatus` discreto debajo; el campo con `useNoteSaver` (guardado ~400 ms, `keepalive`, fusión sin cambios); hueco táctil bajo el texto que pone el cursor al final (FR-072); placeholder solo en hoy; un día futuro muestra «Aún no ha llegado» sin campo (FR-075)
- [x] T047 [P] [US2] Crear `src/app/(app)/notes/semana-texto.tsx` (`SemanaTexto`): `Cabecera` «Diario» con el botón de Ajustes (FR-007); notas como texto corrido, cada una con solo su fecha encima; sin días sin nota salvo hoy, sin días futuros; tocar una abre `?d=`; flechas ‹ › y «Ver notas anteriores» (FR-073)
- [x] T048 [US2] Rehacer las rutas de `src/app/(app)/notes/page.tsx` (research D10): `/notes` = hoy en vista de día; `?vista=semana`; `?w=<lunes>`; `?d=<día>` (pasado editable, futuro con «Aún no ha llegado» en vez de ignorarlo); `?vista=anteriores`
- [x] T049 [US2] Quitar «Editar/Hecho» de `src/app/(app)/notes/past-week.tsx` (o sustituirlo por `SemanaTexto`) y borrar `src/app/(app)/notes/current-week.tsx` si deja de usarse (FR-074)
- [x] T050 [P] [US2] Reestilar `src/app/(app)/notes/week-header.tsx`, `src/app/(app)/notes/past-weeks-list.tsx` y `src/app/(app)/notes/save-status.tsx` con los tokens y los estados de la 005 (FR-071)
- [x] T051 [US2] Actualizar en `tests/notes-weeks.test.ts` y `tests/offline-diary.test.ts` solo lo que cambie a propósito por las rutas nuevas y la ausencia de «Editar/Hecho» (SC-005), sin tocar las pruebas del guardado
- [x] T052 [US2] Comprobar con el MCP de Playwright `60`–`66` en las cuatro variantes y quickstart §5.4 (tocar el hueco deja el cursor al final; con foco, `html[data-escribiendo]` puesto y barra con `visibility: hidden`; al quitar el foco, la barra vuelve)

**Punto de control**: Diario completo en escritorio; queda la validación en iPhone (fase final).

---

## Fase 5: Historia 3 — Tareas vencidas al abrir (P2)

**Objetivo**: hoja inferior que pregunta por las vencidas una a una, con «Ahora no» sincronizado en
la cuenta y funcionamiento sin conexión.

**Prueba independiente**: quickstart §4 y §3.2; capturas `01`–`03`.

### Pruebas de la historia 3 (escribir primero; deben fallar)

- [x] T053 [P] [US3] Crear `tests/tasks-vencidas.test.ts`: `isOverdue` (FR-030: fecha anterior a hoy sin hora; hoy con hora pasada sí y con hora futura no; hoy sin hora no; sin fecha nunca; no finalizada nunca); `vencidasParaPreguntar` (orden de la más antigua a la más reciente, sin las ya preguntadas hoy con «Todavía no», aplicando la cola); `debePreguntar` (falso si `aplazadaEl` es hoy, si hay un `overdue.snooze` de hoy en la cola o si la marca local es hoy; verdadero si el aplazamiento es de ayer)
- [x] T054 [P] [US3] Añadir a `tests/offline-queue.test.ts`: `overdue.snooze` se compacta quedándose solo la última sin enviar; `aPeticion` da `PATCH /api/v1/me` con `{ overdueSnoozedDay: day }` y `X-Habitos-Usuario`; `validarCambio` rechaza un día mal formado; un `400` se descarta con el aviso genérico

### Implementación de la historia 3

- [x] T055 [P] [US3] Escribir `overdue_snoozed_day` desde `overdueSnoozedDay` en `updateProfile` de `src/features/profile/queries.ts` (lo usa `PATCH /api/v1/me` sin cambiar `src/app/api/v1/me/route.ts`) y crear `snoozeOverdueAction(day)` en `src/features/profile/actions.ts`, **sin** `revalidatePath`
- [x] T056 [US3] Añadir la operación `overdue.snooze` (`entityId: null`, `datos: { day }`, etiqueta «Tareas vencidas») a `src/lib/offline/queue.ts` (`compactar` como `habit.reorder`; `aPeticion` → `PATCH /api/v1/me`; `clasificar` sin 404) y a `validarCambio` de `src/lib/offline/client.ts` con `dayParam`
- [x] T057 [US3] Añadir a `src/lib/offline/overlay.ts` las funciones puras `vencidasParaPreguntar(datos, cola, ahora, preguntadas)` y `debePreguntar(datos, cola, marcaLocal, hoy)`, y el tipo de la vista `vencidas` `{ today, timezone, tareas: Task[], aplazadaEl: Day | null }` (data-model §3.2)
- [x] T058 [US3] Crear `src/app/(app)/vencidas-hoja.tsx` (`VencidasHoja`) con `HojaInferior` (research D8, interfaz §3): `useCopia('vencidas', …)` con los *props* del layout; evalúa al montar y en `visibilitychange → visible` tras estar oculta (no al navegar ni al repintar el layout); título «Tareas vencidas» con «N de M» y puntos, o «Tienes una tarea vencida» sin progreso; tarjeta con título, cuándo vencía y «¿La terminaste?»; «Sí» → `task.update { done: true }` (`done_at` es la hora de la respuesta con conexión y la del envío sin ella, historia 3 escenario 3), «No la terminé» → `task.update { unfinished: true }`, «Todavía no» → Hoy, Mañana u Otro día (`<input type="date" min={hoy}>`) con `task.update { dueDate }` que conserva la hora, y guarda el id en `habitos:vencidas-preguntadas:<userId>` (`{ dia, ids }`); todo con `escribir()`; tras la última se cierra sin aplazar; botones ≥ 44 px; la hoja **nunca** se abre mientras el editor del Diario (`[data-diario-campo]`) tiene el foco: la apertura queda pendiente hasta salir del Diario (FR-031)
- [x] T059 [US3] En `src/app/(app)/vencidas-hoja.tsx`, `aplazar()`: cualquier cierre que no sea responder la última («Ahora no, decidiré luego», deslizar, tocar fuera, Esc, y `pagehide`/`visibilitychange → hidden` con la hoja abierta) guarda el día natural (`todayIn(timezone)`, no el corte de las 04:00) en `localStorage` `habitos:vencidas-aplazadas:<userId>` y luego `escribir({ op: 'overdue.snooze', accion: snoozeOverdueAction })` (FR-033)
- [x] T060 [US3] Montar `VencidasHoja` en `src/app/(app)/layout.tsx` dentro de `OfflineProvider`, pidiendo `listOverdueCandidates(db, today)` y pasando `{ tareas, today, timezone, aplazadaEl: profile.overdue_snoozed_day, generadoEn }`
- [x] T061 [P] [US3] Borrar `habitos:vencidas-aplazadas:<userId>` y `habitos:vencidas-preguntadas:<userId>` al cerrar sesión en `src/components/sign-out-button.tsx`, junto a lo que ya borra (data-model §3.3)
- [x] T062 [US3] Comprobar con el MCP de Playwright `01`–`03` en las cuatro variantes y recorrer quickstart §4 y §3.2 (sin conexión, «Ahora no» no vuelve al recargar ni en otra ventana privada tras sincronizar)

**Punto de control**: la hoja de vencidas funciona sola, con y sin conexión.

---

## Fase 6: Historia 4 — Tareas con «No finalizadas» y edición en línea (P2)

**Objetivo**: Tareas con la estética nueva, edición en línea y las secciones plegables «No
finalizadas» y «Completadas recientemente».

**Prueba independiente**: capturas `40`–`44`; quickstart §3.1.

### Implementación de la historia 4

- [x] T063 [US4] Pedir en `src/app/(app)/tasks/page.tsx` las no finalizadas con `listUnfinishedTasks(db, 20)` junto a las 20 completadas y pasarlas en `DatosTareas.unfinished`
- [x] T064 [US4] Rehacer `src/app/(app)/tasks/tasks-view.tsx`: `Cabecera` «Tareas» con el botón de Ajustes (FR-007); barra «Nueva tarea» que despliega título, nota, fecha y hora (FR-041); pendientes con fecha y hora en el orden actual y vencidas destacadas (FR-040); plegables «No finalizadas» y «Completadas recientemente» (20 más recientes cada una, FR-043); vacío «Nada pendiente. ¡Bien hecho!» (FR-045)
- [x] T065 [P] [US4] Reestilar `src/components/task-item.tsx`: tocar el título edita en línea título, nota, fecha y hora, y guarda al pulsar «Guardar» y al salir del campo por `escribir()` (FR-042); en las no finalizadas, «Reabrir» (`task.update { unfinished: false }`) y borrar (FR-044)
- [x] T066 [P] [US4] Reestilar `src/components/task-form.tsx` con `.campo` y los botones nuevos, sin cambiar la validación
- [x] T067 [US4] Comprobar con el MCP de Playwright `40`–`44` en las cuatro variantes y quickstart §3.1 («No la terminé» sin conexión pasa al momento a «No finalizadas» y sigue así tras sincronizar y recargar)

**Punto de control**: Tareas funciona sola; junto con la historia 3, el ciclo vencida → no finalizada → reabrir está completo.

---

## Fase 7: Historia 5 — Repaso a pantalla completa y repaso automático (P2)

**Objetivo**: repaso a pantalla completa solo con los hábitos sin marcar, «Sí, cumplido» y «Saltar»,
y tarjeta oculta al completar el día.

**Prueba independiente**: capturas `30`–`32`; quickstart §3.3; el repaso automático en el servidor
ya está probado en T007.

### Pruebas de la historia 5 (escribir primero; deben fallar)

- [x] T068 [P] [US5] Añadir a `tests/offline-overlay.test.ts` las pruebas de `repasoPendiente(datos, diaRepaso, hechoLocal)`: tarjeta oculta cuando todos los hábitos de Hoy están marcados y el día de Hoy es el día del repaso; no vuelve al desmarcar si `hechoLocal` es ese día; entre las 00:00 y las 04:00 (día de Hoy ≠ día del repaso) marcar todo no la oculta; sin conexión se calcula igual con la cola aplicada

### Implementación de la historia 5

- [x] T069 [US5] Añadir `repasoPendiente(datos, diaRepaso, hechoLocal)` a `src/lib/offline/overlay.ts` y usarla en `src/app/(app)/today/today-view.tsx` para la tarjeta «Es hora del repaso», recordando en el componente el día ya hecho mientras el servidor confirma con `reviewCompleted` (research D6, FR-052)
- [x] T070 [US5] Rehacer `src/app/(app)/review/review-flow.tsx` a pantalla completa (sin barra ni cabecera común): pregunta solo por los hábitos sin marcar del día del repaso con «N de M»; «Sí, cumplido» (negro) envía `yes` y «Saltar» envía `skip`; sin botón «No»; el resumen final cuenta como hechos los ya marcados; sin hábitos por preguntar muestra el fin directamente (FR-050, FR-051, `30`–`32`)
- [x] T071 [US5] Ajustar `src/app/(app)/review/page.tsx` para pasar los hábitos ya marcados del día del repaso (regla de las 04:00, FR-053) y ocultar la barra inferior y la pastilla en `/review` desde el layout, según la ruta (`usePathname` en un componente cliente que monta `src/app/(app)/layout.tsx`); sin reglas CSS globales ni atributos en `<html>`
- [x] T072 [US5] Comprobar con el MCP de Playwright `30`–`32` en las cuatro variantes y quickstart §3.3 (marcar los 6 hábitos sin conexión oculta la tarjeta al momento; tras sincronizar, `GET /api/v1/review?day=<hoy>` da `completed: true`)

**Punto de control**: repaso completo y repaso automático visibles en Hoy.

---

## Fase 8: Historia 6 — Calendario, Ajustes, Entrar y error (P3)

**Objetivo**: pantallas ocasionales con la estética nueva, calendario sin hábitos y Ajustes sin
conexión.

**Prueba independiente**: capturas `50`–`52`, `70`–`73` y `80`–`82`; quickstart §3.4–3.6.

### Pruebas de la historia 6 (escribir primero; deben fallar)

- [x] T073 [P] [US6] Actualizar `tests/sw.test.ts`: `PANTALLAS` = `['/today', '/tasks', '/notes', '/settings']`; cachés `habitos-estaticos-v2`, `habitos-paginas-v2` y `habitos-respaldo-v2`; `activate` borra las `v1`; el título del aviso `push` es «Mis Hábitos»

### Implementación de la historia 6

- [x] T074 [US6] Actualizar `public/sw.js` (research D11, D13): `PANTALLAS` con `/settings`; versiones de caché a `v2` (estáticos, páginas y respaldo); en el manejador `push` cambiar **solo** el literal `'Habitos'` por `'Mis Hábitos'`, sin tocar ninguna otra línea de `push` ni de `notificationclick`; el comentario de la primera línea también dice «Mis Hábitos»
- [x] T075 [P] [US6] Reestilar `public/sin-conexion.html` con los colores de los tokens (claro y oscuro con `prefers-color-scheme`) y `<title>Sin conexión · Mis Hábitos</title>`
- [x] T076 [P] [US6] Rehacer `src/app/(app)/calendar/page.tsx` sin hábitos (sin `listHabits` ni `HabitChecklist`): cada celda marca solo si tiene tareas y si tiene nota; `Cabecera` «Calendario» con el botón de Ajustes (FR-007); el día seleccionado muestra sus tareas pendientes **y las no finalizadas** (estas con el estilo «No finalizada» de Tareas, FR-061) y un acceso a `/notes?d=<día>`; sin conexión sigue el bloqueo «Necesita conexión» (FR-060, FR-061, `50`–`52`); borrar `src/components/habit-checklist.tsx` si deja de usarse
- [x] T077 [P] [US6] Rehacer `src/app/(app)/settings/page.tsx` en tarjetas (Cuenta, Avisos, Repaso y zona horaria, Copia de seguridad con el recordatorio en amarillo, Borrar cuenta) y envolver en `NeedsConnection` lo que necesita red: activar avisos, aviso de prueba, exportar, importar, el formulario del repaso y la zona horaria, y borrar la cuenta; cerrar sesión sin cambios de lógica (FR-080, FR-081, `70`–`73`)
- [x] T078 [P] [US6] Reestilar `src/app/(app)/settings/push-settings.tsx`, `src/app/(app)/settings/export-backup.tsx`, `src/app/(app)/settings/import-backup.tsx`, `src/app/(app)/settings/profile-form.tsx`, `src/app/(app)/settings/delete-account.tsx` y `src/components/sign-out-button.tsx` con los botones y campos nuevos, sin cambiar su lógica
- [x] T079 [P] [US6] Rehacer `src/app/(auth)/login/page.tsx` y `src/app/(auth)/login/login-form.tsx` con «Mis Hábitos» y la estética del prototipo, con los errores en `.error-campo` (`80`, `81`)
- [x] T080 [P] [US6] Rehacer `src/app/(app)/error.tsx` (`82`), `src/app/not-found.tsx` y `src/app/page.tsx` con la estética nueva y «Mis Hábitos» (FR-082, SC-008)
- [x] T081 [US6] Comprobar con el MCP de Playwright `50`–`52`, `70`–`73` y `80`–`82` en las cuatro variantes y recorrer quickstart §3.4 y §3.5 (Ajustes desde la caché sin conexión; cachés `v2` en *Cache Storage*, sin `v1`; Archivo en `/_next/static/media/`) (validado el 2026-12-11: avisos en Ajustes, error de contraseña y entrada correcta comprobados en el iPhone; la pantalla de error genérica no se pudo provocar y se acepta revisada solo en el código y en las capturas)

**Punto de control**: todas las historias funcionan por separado.

---

## Fase 9: Acabado y validación final

**Propósito**: controles de la CI, comprobación visual completa y validación en iPhone.

- [x] T082 [P] Buscar en `src/` y `public/` textos visibles con «Habitos» sin «Mis» (sin contar `X-Habitos-Usuario`, las claves `habitos:` ni los nombres de caché) y corregirlos (SC-008)
- [x] T083 [P] Buscar en `src/` restos de la paleta y utilidades antiguas (`--bg`, `--accent`, `text-accent`, `btn-primary`…) y sustituirlos por los tokens nuevos
- [x] T084 Ejecutar `npm run lint && npm run typecheck && npm test && npm run build` y dejarlo todo en verde (quickstart §1, SC-005)
- [x] T085 Recorrer quickstart §5 completo con el MCP de Playwright: todas las filas de `contracts/interfaz.md` §2 (salvo `11`, variante B no implementada) a 390×844 y 360×780 en claro y oscuro, y las medidas de §5.3 (sin desplazamiento horizontal, SC-003, zonas táctiles ≥ 44×44, SC-008); medir en el build de producción local el tiempo entre tocar el círculo de un hábito y que la fila se ponga amarilla (objetivo < 100 ms, SC-002) y anotar el resultado en `research.md` (validado el 2026-12-11: medidas y capturas en local; avisos en Ajustes, error de contraseña y entrada correcta comprobados en el iPhone; la pantalla de error genérica no se pudo provocar y se acepta revisada solo en el código y en las capturas)
- [x] T086 Validar el Diario en un iPhone real con la vista previa de Vercel (quickstart §6, SC-004, SC-007); si hay tirones o el cursor queda tapado, aplicar el plan B de research D10 detrás de `mantenerCursor` en `src/components/teclado-diario.tsx` y repetir §6 (validado el 2026-12-11 en el iPhone, app de pantalla de inicio y cuenta real: con el teclado, la barra inferior no aparece nunca, ni al deslizar; el texto queda siempre por encima del teclado al escribir, al pulsar salto de línea repetidamente, al pegar textos largos y al ir al final de una nota larga. No hizo falta el plan B (D10))
- [x] T087 Confirmar quickstart §3.6 en un dispositivo: el aviso de prueba sigue llegando, su título es «Mis Hábitos», al tocarlo se abre la app como antes y `git diff master -- saas/public/sw.js` solo cambia, dentro de `push`, la línea del título (validado el 2026-12-11 en el iPhone: el aviso de prueba llega con el título «Mis Hábitos»)
- [x] T088 Recorrer quickstart §7 (escenarios de aceptación de las historias 1–6 en la vista previa de Vercel y «Comprobación de Constitución» del plan) antes de abrir el PR a `master` (validado el 2026-12-11 en el iPhone con la vista previa de Vercel: escenarios de aceptación de las historias 1–6 (Hoy y ficha, archivar y deshacer, tareas vencidas con «No la terminé» y «Ahora no, decidiré luego», repaso automático, sin conexión y sincronización) en claro y oscuro, iguales que los mockups)

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Preparación (fase 1)**: sin dependencias.
- **Base (fase 2)**: depende de la fase 1 (los componentes `ui/` usan los tokens). **Bloquea todas
  las historias.**
- **Historias (fases 3–8)**: dependen de la fase 2. Pueden ir en paralelo o en orden de prioridad
  (P1 → P2 → P3).
- **Acabado (fase 9)**: depende de las historias que se quieran entregar.

### Dependencias entre historias

- **US1 (P1)**: solo la base.
- **US2 (P1)**: solo la base. Comparte `src/app/(app)/layout.tsx` con US3 (T044 y T060) y
  `src/app/globals.css` con la fase 1: hacer esas tareas una detrás de otra.
- **US3 (P2)**: solo la base (`unfinished`, `listOverdueCandidates` y la cola están en la fase 2).
  Se puede probar sin US4: «No la terminé» se comprueba en `GET /api/v1/tasks?status=unfinished`.
- **US4 (P2)**: solo la base.
- **US5 (P2)**: la base; T069 toca `today-view.tsx`, así que va después de T035 (US1).
- **US6 (P3)**: solo la base.

### Dentro de cada historia

- Las pruebas se escriben primero y fallan antes de implementar.
- Datos y lógica pura → componentes → pantallas → comprobación visual.
- Las tareas del mismo archivo van una detrás de otra (`migración` T009–T012, `db.test.ts`
  T005–T008, `overlay.ts`, `layout.tsx`).

### Oportunidades de paralelismo

- Fase 1: T004 junto a T001–T003.
- Fase 2: T014, T015, T020, T021 y los componentes T024–T029 a la vez, una vez hechos
  T009–T013 para los que dependen del esquema.
- Con la base hecha, US1, US2, US4 y US6 pueden ir a la vez; US3 y US5 se coordinan en
  `layout.tsx`, `overlay.ts` y `today-view.tsx`.

---

## Ejemplo de paralelismo: base

```text
Tarea: "T024 Crear src/components/ui/fila.tsx"
Tarea: "T025 Crear src/components/ui/hoja-inferior.tsx"
Tarea: "T026 Crear src/components/ui/aviso-breve.tsx"
Tarea: "T027 Crear src/components/ui/pastilla-estado.tsx"
Tarea: "T028 Reestilar src/components/bottom-nav.tsx"
```

## Ejemplo de paralelismo: historia 3

```text
Tarea: "T053 Crear tests/tasks-vencidas.test.ts"
Tarea: "T054 Ampliar tests/offline-queue.test.ts con overdue.snooze"
Tarea: "T055 overdue_snoozed_day en features/profile/queries.ts y snoozeOverdueAction"
```

## Ejemplo de paralelismo: historia 6

```text
Tarea: "T076 Calendario sin hábitos"
Tarea: "T077 Ajustes en tarjetas con NeedsConnection"
Tarea: "T079 Entrar"
Tarea: "T080 Error, not-found y página raíz"
```

---

## Estrategia de implementación

### Primero el MVP (historia 1)

1. Fase 1: preparación.
2. Fase 2: base (migración incluida, con `db.test.ts` en verde).
3. Fase 3: historia 1 (Hoy y ficha).
4. **Parar y validar**: capturas `10`–`24` y SC-003. La app ya tiene la estética nueva en su pantalla
   principal.

### Entrega por partes

1. Preparación + base → todo lo nuevo del servidor está listo y probado.
2. US1 → Hoy (MVP).
3. US2 → Diario (la otra P1; arregla el fallo del teclado).
4. US3 + US4 → vencidas y «No finalizadas».
5. US5 → repaso.
6. US6 → pantallas ocasionales y `sw.js`.
7. Acabado → validación visual completa, iPhone y PR.

Cada historia se puede comprobar sola sin romper las anteriores.

---

## Notas

- [P] = archivos distintos y sin dependencias pendientes.
- Nada de `mockups/` se modifica.
- Sin dependencias npm nuevas.
- Cualquier cambio de BD va en `20261210000000_rediseno.sql` con su prueba en `tests/db.test.ts`.
- Hacer commit tras cada tarea o grupo lógico; terminar los mensajes con la línea `Co-Authored-By`.
