# Investigación (fase 0): Rediseño «Tablero» de Mis Hábitos

**Rama**: `006-rediseno` | **Fecha**: 2026-12-10 | **Plan**: [plan.md](plan.md)

Cada decisión sigue el formato **Decisión / Motivo / Alternativas descartadas**. Las referencias a
código son de `saas/` salvo que se diga otra cosa.

---

## D1. Tokens de diseño en Tailwind v4

**Decisión**:

- El bloque `:root` de `mockups/tokens.css` pasa a `src/app/globals.css` y sustituye a los colores
  actuales (`--bg`, `--accent`…) y a sus utilidades (`card`, `btn-primary`…), que se reescriben con
  los nombres nuevos. Se reparte así:
  - **En `@theme static { … }`**: lo que tiene espacio de nombres de Tailwind, es decir `--color-*`,
    `--font-sans`, `--text-*`, `--font-weight-*`, `--radius-*`, `--shadow-*`, `--ease-*` y
    `--spacing`. Generan utilidades (`bg-hecho`, `text-texto-2`, `rounded-fila`, `shadow-hoja`,
    `font-cifra`, `ease-salida`…). Con `static`, Tailwind emite todas las variables aunque ninguna
    clase las use, y el CSS propio y los `style` en línea pueden leerlas con `var()`.
  - **En `:root` normal**: lo que no tiene espacio de nombres, es decir `--font-stretch-*`,
    `--espacio-*`, `--duracion-*`, `--alto-*`, `--ancho-max`, `--zona-*` y `--z-*`.
- `--cabecera-h` y `--barra-h` se conservan, porque las usan `note-field.tsx` y `offline-banner.tsx`,
  pero ahora apuntan a los tokens: `--barra-h: var(--alto-barra)` (60 px) y `--cabecera-h: 46px`
  (`.cabecera` del prototipo, `min-height: 46px`). Ya no hay cabecera global con «Habitos»: cada
  pantalla lleva la suya (fecha y botón de Ajustes), como en el prototipo.
- **Modo oscuro**: el prototipo usa `:root[data-tema="oscuro"]` para poder cambiarlo a mano en las
  capturas. En la app es `@media (prefers-color-scheme: dark) { :root { … } }`, fuera de capas, con
  las mismas variables. Tailwind emite `@theme` dentro de `@layer theme`, y una regla sin capa le
  gana, así que el oscuro sobrescribe sin `!important`. No se añade selector de tema (spec, Supuestos).
- `prefers-reduced-motion` se copia tal cual.
- `themeColor` del `viewport` en `layout.tsx` pasa a `#e6e8ec` (claro) y `#111216` (oscuro).

**Motivo**: `tokens.css` ya está escrito con los nombres de Tailwind v4, así que copiarlo es casi
literal. Separar lo que no tiene espacio de nombres evita depender de cómo trata Tailwind las
variables desconocidas dentro de `@theme`.

**Alternativas descartadas**:

- Mantener `--bg`/`--accent` como alias de los nuevos: dejaría dos paletas vivas.
- `@theme inline` como ahora: no hace falta, porque los valores son literales y el oscuro se
  resuelve redefiniendo las mismas variables.

**A comprobar al implementar**: si `font-stretch-*` admite valores del tema. Si no los admite, se
usan `font-stretch-[var(--font-stretch-cifra)]` o tres utilidades `@utility` (`ancho-cifra`,
`ancho-titulo`, `ancho-texto`).

## D2. Tipografía Archivo con `next/font`

**Decisión**: en `src/app/layout.tsx`, `Archivo` de `next/font/google` con
`{ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' }` y la clase de
la variable en `<html>`. `--font-sans` usa `var(--font-archivo)` con las fuentes del sistema como
respaldo.

**Motivo**:

- `next/font` descarga la fuente **al compilar** y la sirve desde `/_next/static/media/`. En
  ejecución no hay ninguna petición a Google, que sería un tercero no permitido (constitución II).
- El service worker ya guarda `/_next/static/` (`estatico()`, y `calentar()` incluye `media/`), así
  que la fuente también funciona sin conexión.
- No es una dependencia npm nueva: `next/font` viene con Next.

**Alternativas descartadas**:

- `@fontsource-variable/archivo`: es una dependencia nueva, y `next/font` hace lo mismo.
- Enlazar Google Fonts en el `<head>`: el navegador pediría la fuente a un tercero.

**Consecuencia**: `npm run build` necesita red para descargar la fuente, lo que ya ocurre en Vercel
y en la CI.

## D3. Componentes reutilizables

**Decisión**: cuatro componentes en `src/components/ui/`, sacados del HTML y CSS del prototipo
(`mockups/app/app.css`), con utilidades de Tailwind y los tokens:

| Componente | Prototipo | Uso |
|---|---|---|
| `fila.tsx` (`Fila`) | `.fila`, `.marcar`, `.circulo`, `.abrir`, `.racha` | Hábito en Hoy y en Archivados. Tiene dos botones reales: el círculo (marcar, 60 px de ancho) y el nombre (abrir la ficha). `aria-pressed` en el círculo. |
| `hoja-inferior.tsx` (`HojaInferior`) | `.velo`, `.hoja`, `.asa` | Ficha del hábito, nuevo hábito, tareas vencidas y confirmaciones. Es un `<dialog>` nativo con `showModal()`, que da el foco atrapado, Esc y la capa superior sin librerías. Tiene `onCerrar(motivo)`, con motivo `'boton' \| 'fuera' \| 'deslizar' \| 'escape'`, que la hoja de vencidas necesita (FR-033). Se cierra deslizando hacia abajo desde el asa con *pointer events*. |
| `aviso-breve.tsx` (`AvisoBreve`) | `.avisos`, `.aviso` | Avisos de la 005 (cambio descartado…) y «Hábito archivado · Deshacer». Sustituye la pila de `offline-banner.tsx` y conserva su contexto (`avisos`, `cerrarAviso`). Acepta una acción opcional. |
| `pastilla-estado.tsx` (`PastillaEstado`) | `.estado-red`, `.giro` | «Sin conexión», «Sincronizando…» y «N cambios pendientes» bajo la cabecera, como en las capturas `14` y `15`. Lee `useOffline()` como la `OfflineBanner` actual. |

Los botones (`.btn`, variantes negro, amarillo, peligro y fantasma) y los campos pasan a
`@utility` en `globals.css`, igual que ahora `btn-primary` e `input`.

**Motivo**: estos cuatro elementos se repiten en varias pantallas (la hoja en cinco sitios). El
resto (marcador «3/6», tarjeta del repaso, celda del calendario) se usa en una sola pantalla y vive
con ella (YAGNI).

**Alternativas descartadas**:

- Una librería de componentes o de hojas (Radix, Vaul): sería una dependencia nueva, y `<dialog>`
  ya cubre accesibilidad y foco.
- Un sistema de variantes (cva): es una dependencia nueva para cuatro variantes de botón.

## D4. Tareas «no finalizadas»: dato mínimo

**Decisión**: columna nueva `tasks.unfinished_at timestamptz` (nula por defecto) en una migración
nueva, con:

- la restricción `tasks_done_or_unfinished check (done_at is null or unfinished_at is null)`, para
  que los estados sean excluyentes en SQL (constitución II);
- el índice `tasks_unfinished_idx on (user_id, unfinished_at desc) where unfinished_at is not null`,
  igual que `tasks_done_idx`.

Los estados quedan así:

| Estado | `done_at` | `unfinished_at` |
|---|---|---|
| Pendiente | nulo | nulo |
| Completada | fecha | nulo |
| No finalizada | nulo | fecha |

**Compatibilidad con los datos actuales**: todas las filas tienen `unfinished_at` nulo, así que las
pendientes y las completadas no cambian. La restricción se cumple en todas las filas existentes y
`tasks_time_needs_date` no se toca. No hace falta `not valid`.

**Consultas** (`features/tasks/queries.ts`):

- `listPendingTasks` añade `.is('unfinished_at', null)`. El índice parcial `tasks_pending_idx`
  (`where done_at is null`) sigue sirviendo, y el filtro extra descarta pocas filas.
- Nueva `listUnfinishedTasks(db, limit = 20)`. Tareas muestra las 20 «Completadas recientemente», y
  las no finalizadas usan el mismo criterio (spec, Supuestos «Recientes»), ordenadas por
  `unfinished_at desc`.
- `updateTask` acepta `unfinished?: boolean`:
  - `true` pone `unfinished_at = now()` y `done_at = null`;
  - `false` (reabrir) pone `unfinished_at = null`;
  - `done: true` también pone `unfinished_at = null`.

  Se hace en la misma sentencia `update`, así que la restricción nunca salta.
- Zod `taskUpdate` añade `unfinished: z.boolean().optional()` y rechaza `done: true` junto con
  `unfinished: true`.
- `isOverdue` no cambia la regla (FR-030), solo descarta también las no finalizadas.

**API** (`/api/v1`): `PATCH /api/v1/tasks/{id}` con `{"unfinished": true|false}`, un PATCH parcial
como los demás. `GET /api/v1/tasks?status=unfinished` lista las no finalizadas con la misma
paginación por cursor que `done`. Ver [contracts/api-v1.md](contracts/api-v1.md).

**Sin conexión (005)**:

- No hay tipo de operación nuevo: es un `task.update` con `datos.unfinished`, y `aPeticion` ya lo
  traduce a un PATCH parcial con `X-Habitos-Usuario`.
- Compactación (regla 4 de `compactar`): igual que `done`, `unfinished` no forma parte del alta, así
  que se envía aparte si la tarea se creó sin conexión.
- `aplicarPendientesTareas` (`overlay.ts`) mueve la tarea entre pendientes, completadas y no
  finalizadas. `DatosTareas` gana `unfinished: Task[]`, que vale `[]` si la copia de IndexedDB es
  anterior.
- «Gana el último cambio» sigue siendo campo a campo. Si un dispositivo marca una tarea como no
  finalizada y otro como completada, gana la última petición, y como cada una pone las dos columnas,
  la tarea queda coherente.

**Copia de seguridad**: ver D7.

**Alternativas descartadas**:

- `status text check (status in ('pending','done','unfinished'))`: duplica `done_at` y obliga a
  migrar todas las filas y a mantener los dos campos coherentes. No aporta nada sobre una marca de
  tiempo, que además sirve para ordenar las «recientes».
- Guardar «no finalizada» como completada con una marca: rompería «Completadas recientemente», la
  exportación (`hecha: true` mentiría) y el calendario.

## D5. «Ahora no» de las vencidas: aplazamiento por cuenta

**Decisión**: columna nueva `profiles.overdue_snoozed_day date` (nula por defecto): el último día
en que se aplazó la hoja en la cuenta. La hoja no aparece si su valor es el día de hoy.

- **Escritura**: `PATCH /api/v1/me` con `{"overdueSnoozedDay": "AAAA-MM-DD"}`, la misma ruta y la
  misma `updateProfile` de ahora, más un campo en `profileUpdate` (`dayParam`). La Server Action es
  `snoozeOverdueAction(day)` en `features/profile/actions.ts`.
- **Idempotente y sin retrocesos**: un disparador `before update of overdue_snoozed_day on profiles`
  hace `new.overdue_snoozed_day := greatest(old.overdue_snoozed_day, new.overdue_snoozed_day)`.
  - Repetir el mismo PATCH da el mismo resultado.
  - Un aplazamiento viejo que llega tarde desde la cola de un dispositivo sin conexión no puede
    deshacer el de hoy de otro dispositivo.
  - Como el único cambio posible es «aplazar hasta hoy», «gana el último cambio» y «gana el día más
    reciente» coinciden en todo caso real. Solo difieren en el reenvío tardío, donde
    `greatest` evita volver a preguntar hoy. La regla vive en SQL (constitución II).
- **Sin conexión (005)**:
  - Operación nueva de la cola `overdue.snooze`, con `entityId: null`, `datos: { day }` y
    etiqueta «Tareas vencidas», que se envía como `PATCH /api/v1/me` con `X-Habitos-Usuario`.
  - Compactación: como `habit.reorder`, la nueva descarta las `overdue.snooze` sin enviar (basta la
    última).
  - `validarCambio` la valida con `dayParam`.
  - Además, el dispositivo guarda el día en `localStorage` (`habitos:vencidas-aplazadas:<userId>`),
    para no volver a preguntar aunque la página venga de la caché del service worker con datos de
    antes del aplazamiento.
- **Qué día**: el **día natural** en la zona del perfil (`todayIn(timezone)`), **no** el día con el
  corte de las 04:00. Lo exigen FR-033 («hasta el día siguiente (día natural en la zona horaria del
  usuario)») y la constitución IV, que reserva la regla de las 04:00 para el repaso.
  Confirmado por la persona (10-12-2026): día natural, no el corte de las 04:00.
- **No va en la copia exportada**:
  - Es un estado de uso de un solo día. Al importarlo en otra cuenta o días después no significa
    nada, y si se importara el de hoy podría ocultar la hoja sin que la persona lo haya decidido.
  - La app original no tiene ese concepto.
  - Perderlo solo hace que la hoja vuelva a preguntar una vez.
  - `export_backup()` lee de `profiles` solo `review_enabled` y `review_time`, así que no hay que
    cambiar nada para excluirlo. Se deja comprobado en `db.test.ts`.

**Alternativas descartadas**:

- **Columna en `review_sessions`**: esa tabla va por **día del repaso** (regla de las 04:00), no
  por día natural. Además `export_backup()` exporta todas sus filas como `repasos`: aplazar las
  vencidas crearía «repasos» vacíos que se exportarían y que `import_legacy_backup` insertaría en
  otra cuenta. También obligaría a una RPC para insertar la fila sin respuestas.
- **Tabla nueva `overdue_snoozes(user_id, day)`**: necesita RLS, políticas, límite de filas y
  limpieza, y solo importa el último día.
- **Solo en el dispositivo**: no cumple la aclaración de la spec (en toda la cuenta).

## D6. Repaso automático al completar el día

**Decisión**: se marca **en el servidor**, con un disparador `after insert on habit_logs` que llama
a `public.auto_complete_review()`:

```text
si new.day está entre el día del repaso de ahora (now() en la zona del perfil − 4 h)
   y el día natural de ahora (now() en la zona del perfil),
y todos los hábitos activos (archived_at is null) del usuario tienen registro en new.day:
   insert into review_sessions (user_id, day, completed_at) values (new.user_id, new.day, now())
   on conflict (user_id, day) do update
     set completed_at = coalesce(review_sessions.completed_at, excluded.completed_at)
```

**Motivo**:

- **Los avisos de la 004 lo ven sin cambios**: `claim_due_reminders` ya descarta a quien tiene
  `review_sessions.completed_at` no nulo para el día del repaso (corte de las 04:00). No se toca la
  Edge Function ni la service role.
- **Cubre todos los caminos**: Server Action, la cola de la 005 que se vacía al volver la conexión
  (`PUT /api/v1/habits/{id}/logs/{day}`), API de terceros y el «Sí, cumplido» del propio repaso
  (`record_review_answer` inserta en `habit_logs`). Si se hiciera en TypeScript, habría que
  repetirlo en cada camino o en la cola.
- **Irreversible, sin código extra (FR-052)**: el disparador solo existe en `insert`. Desmarcar
  (`delete`) no hace nada, y `coalesce` no pisa un `completed_at` anterior.
- **Encaja con el corte de las 04:00**:
  - Se completa el repaso **del día marcado** (`new.day`), sea cual sea la hora del último marcado.
  - Entre las 00:00 y las 04:00, Hoy ya muestra el día natural nuevo (D+1) mientras el repaso sigue
    siendo D. Marcar todo D+1 completa el repaso de D+1, no el de D (spec, Casos límite).
  - La ventana `[día del repaso, hoy]` hace que marcar días antiguos (la importación de historial o
    un futuro editor de días pasados) no cree repasos en el pasado. Por eso `import_legacy_backup`
    no llena `review_sessions` de filas nuevas al importar historial.
- Se hace con `security invoker` y RLS: el disparador escribe en `review_sessions` del mismo
  `user_id`, que es el del usuario que inserta.

**En la interfaz** (respuesta en menos de 100 ms, sin esperar al servidor): la tarjeta «Es hora del
repaso» se oculta en cuanto todos los hábitos de Hoy están marcados y el día de Hoy es el día del
repaso. Es una función pura `repasoPendiente(datos, diaRepaso)` en `overlay.ts`, que funciona igual
sin conexión. Si después se desmarca uno, la tarjeta no vuelve: el componente recuerda el día que ya
quedó hecho, mientras el servidor confirma con `reviewCompleted`.

**Repaso a pantalla completa** (FR-050, FR-051), sin cambios de datos:

- `ReviewFlow` pregunta solo por los hábitos sin marcar del día del repaso.
- «Sí, cumplido» envía `yes`; «Saltar» envía `skip`, que no guarda nada.
- Al terminar llama a `completeReview` como ahora.
- `reviewAnswer` sigue aceptando `no`.

**Alternativas descartadas**:

- **Marcarlo solo en el cliente** (Server Action al marcar el último): no lo vería un marcado que
  llega por la cola de la 005 o por la API, y el aviso podría llegar igualmente.
- **Calcularlo en `claim_due_reminders`** («no avisar si todos están marcados»): no lo deja hecho,
  así que la tarjeta volvería al desmarcar (contradice FR-052). Además obliga a redefinir una
  función de la 004 que usa un rol propio.
- **Disparador sin ventana de días**: la importación de una copia con meses de historial completo
  crearía cientos de repasos «hechos» que nadie hizo.

## D7. Copia de seguridad con «no finalizada»

**Decisión**: en la migración nueva se redefinen `export_backup()` e `import_legacy_backup()` con
`create or replace`. Ninguna migración aplicada se edita.

- **Exportar**: cada tarea de `habitos_tareas` lleva dos campos **opcionales** nuevos, que solo
  aparecen si la tarea está no finalizada:
  - `"noFinalizada": true`;
  - `"noFinalizadaEn": <milisegundos>`, el mismo formato que `hechaEn`.

  En esas tareas, `"hecha"` es `false`. Las demás tareas se exportan exactamente igual que ahora.
- **App original (`index.html`)**: ignora los campos que no conoce, así que una tarea no finalizada
  aparece allí como **pendiente**. Es la degradación segura: la tarea no se oculta ni se da por
  hecha. La app original no se toca (constitución, «App antigua congelada»).
- **Importar**:
  - Una tarea **nueva** con `noFinalizada: true` se inserta con
    `unfinished_at = noFinalizadaEn` (o `now()` si falta o no es válido) y `done_at = null`.
  - Si trae a la vez `hecha: true`, gana `hecha`. Es un archivo manipulado, y la restricción
    impide los dos estados a la vez.
  - Las tareas reconocidas (por `uuid` o por título + `creadaEn`) no se modifican, como ahora.
  - Las copias sin el campo (todas las existentes) se importan igual que hoy.
  - `version` sigue siendo `2`: el formato solo añade campos opcionales, y subirla haría que la
    importación actual rechazara las copias nuevas («versión más nueva»).
- `legacyBackup` (Zod) no cambia: valida `habitos_tareas` como `unknown[]`.

**Alternativas descartadas**:

- Exportar las no finalizadas como `hecha: true`: la app original y una reimportación las darían por
  completadas, es decir, se perdería el estado.
- Una lista aparte `habitos_no_finalizadas`: la app original no la vería, y las tareas
  desaparecerían de allí.

## D8. Hoja de tareas vencidas: cuándo y con qué datos

**Decisión**: componente cliente `VencidasHoja` en `src/app/(app)/layout.tsx`, dentro de
`OfflineProvider`, que aparece en cualquier pantalla al abrir la app.

- **Datos**:
  - El layout (Server Component) ya llama a `requireSession()`, que trae `profile`. Además pide las
    pendientes con fecha hasta hoy (`listOverdueCandidates(db, today)`, que es `listPendingTasks`
    con `due_date <= today`).
  - Pasa al cliente `{ tareas, today, timezone, aplazadaEl: profile.overdue_snoozed_day }` y
    `generadoEn`.
  - El cliente usa `useCopia('vencidas', …)`, una vista nueva del almacén `copias`, que no necesita
    cambiar la versión de IndexedDB porque la clave es `[userId, vista]`.
  - Encima aplica la cola (`aplicarPendientesTareas` y las `overdue.snooze`) y comprueba la marca de
    `localStorage`.
  - Así funciona sin conexión con la página de la caché.
- **Cuándo se evalúa**: al montar el layout, es decir al arrancar o al recargar, y en
  `visibilitychange` → `visible` tras haber estado oculta. **No** al navegar ni cuando
  `revalidatePath` vuelve a pintar el layout, para no abrirla mientras se usa la app (spec, «Abrir
  la app»).
- **Qué tareas**: `isOverdue(t, hoy, horaActual)` con el reloj del dispositivo en la zona del
  perfil (`useDia`/`nowTimeIn`), ordenadas de la más antigua a la más reciente (el orden de
  `listPendingTasks`).
  - Se excluyen las que ya se preguntaron hoy en este dispositivo con «Todavía no»
    (`localStorage habitos:vencidas-preguntadas:<userId>` = `{ dia, ids }`). Es el caso límite de
    «reprogramada a Hoy con la hora ya pasada»: no se vuelve a preguntar ese día.
- **Respuestas** (siempre con `escribir()` de la 005):
  - «Sí» → `task.update { done: true }`.
  - «No la terminé» → `task.update { unfinished: true }`.
  - «Todavía no» → `task.update { dueDate }`, que conserva `due_time` porque `updateTask` solo lo
    borra si se borra la fecha. El campo de «Otro día» es `<input type="date" min={hoy}>`.
- **Cierre**: cualquier cierre que no sea responder la última, es decir «Ahora no», deslizar, tocar
  fuera o Esc, llama a `aplazar()`. Ese paso guarda en `localStorage` y luego
  `escribir({ op: overdue.snooze, accion: snoozeOverdueAction })`.
  - «Cerrar la app con la hoja abierta» se cubre con `pagehide` / `visibilitychange → hidden`:
    mientras la hoja esté abierta, se aplaza en ese momento.
  - La Server Action puede no llegar a salir antes de que se cierre la página. Como el aplazamiento
    ya está en `localStorage` del dispositivo, ahí no vuelve a preguntar. Si `escribir()` no llegó a
    encolarlo, la cuenta no lo sabrá y otro dispositivo preguntará una vez más. Es aceptable: no se
    pierde ningún dato del usuario.
- **Prioridad**: si la hoja de vencidas está abierta, la tarjeta del repaso sigue en Hoy debajo (no
  se abre ninguna otra hoja).

**Momento de «completada»**: con conexión, `done_at` es la hora de la respuesta. Sin conexión es la
hora en que la cola la envía, como cualquier tarea completada en la 005. No se añade `doneAt` a la
API (YAGNI). Se anota como diferencia conocida con el escenario 3 de la historia 3.

**Alternativas descartadas**:

- Pedir `/api/v1/tasks` desde el cliente al volver a primer plano: necesita red y duplica lo que ya
  da la copia.
- Abrir la hoja solo en Hoy: la spec dice «al abrir la app», en cualquier pantalla.

## D9. Hoy con tareas de hoy

**Decisión**: `today/page.tsx` añade `listPendingTasks` filtrada a `due_date <= today`, en el mismo
`Promise.all`. `DatosHoy` gana `tasks: Task[]`, que vale `[]` si la copia de IndexedDB es anterior.

- Hoy aplica los cambios de tareas de la cola con `aplicarPendientesTareas`, así que una tarea
  creada o completada sin conexión se ve al momento.
- Las vencidas van destacadas con `isOverdue`, y «Ver todas» lleva a `/tasks`.
- Completar una tarea desde Hoy es un `task.update { done }`, igual que en Tareas.

**Motivo**: FR-013 y SC-003. Reutilizar la misma consulta y el mismo *overlay* evita una segunda
lógica de tareas.

**Alternativa descartada**: leer la copia `tareas` desde Hoy, que no existiría si la persona aún no
ha abierto Tareas en ese dispositivo.

## D10. Diario según `mockups/diario-implementacion.md`

**Decisión**:

- **Rutas**:
  - `/notes` abre **hoy** en la vista de día.
  - `/notes?vista=semana` es la semana actual como texto corrido.
  - `/notes?w=<lunes>` es una semana pasada.
  - `/notes?d=<día>` es un día. Un día pasado se edita directamente; un día futuro muestra «Aún no
    ha llegado» (hoy `page.tsx` ignora `?d=` futuro; pasa a mostrar el aviso).
  - `/notes?vista=anteriores` es la lista de semanas, como ahora.
  - `sw.js` sigue guardando solo `/notes` sin query, que ahora es el día de hoy y es lo que hace
    falta sin conexión.
- **Componentes**:
  - `DiaDiario` (nuevo): cabecera fija con la fecha y `SaveStatus` debajo, el campo y el hueco
    táctil que pone el cursor al final.
  - `SemanaTexto` sustituye a `CurrentWeek` y `PastWeek` en lectura: notas como texto corrido, y
    tocar una abre `?d=`.
  - `PastWeek` pierde «Editar/Hecho» (FR-074).
  - `week-header.tsx` y `past-weeks-list.tsx` se reestilan.
- **Guardado sin cambios**: `use-note-saver.ts` (copia síncrona en `pending-store`, envío 400 ms
  después, `keepalive` al ocultar, reintentos cada 15 s), `pending-store.ts`, `lib/offline/diary.ts`
  y la fusión en SQL (`save_note`). El Diario solo cambia de presentación: los componentes nuevos
  llaman al mismo `useNoteSaver`.
- **Teclado** (`src/components/teclado-diario.tsx`, montado una vez en el layout):
  - `focusin`/`focusout` en `[data-diario-campo]` ponen y quitan `html[data-escribiendo]`. Se
    quita al cerrar el teclado, cuando `visualViewport.height ≥ innerHeight − 1`, o a los 600 ms
    como respaldo.
  - CSS: `html[data-escribiendo]` oculta con `visibility: hidden` la barra inferior, los avisos y
    la pastilla de estado fija.
  - `--teclado` = `innerHeight − vv.height − vv.offsetTop`, actualizado en `visualViewport.resize`,
    y `main` lleva `padding-bottom: calc(var(--teclado) + 4rem)` mientras se escribe.
  - `mantenerCursor(textarea)`:
    - mide con una copia invisible (`div` con la misma fuente, ancho y `pre-wrap` hasta
      `selectionEnd`);
    - desplaza con `window.scrollBy` sin `smooth` para dejar unas 2 líneas sobre el teclado y no
      quedar bajo la cabecera fija;
    - se llama en `input`, en `selectionchange` (solo con el foco y la selección colapsada, una vez
      por `requestAnimationFrame`) y en `visualViewport` `resize`/`scroll` (con
      `requestAnimationFrame`);
    - si la persona arrastra para releer, no se recoloca hasta el siguiente `input` o
      `selectionchange`.
  - `note-field.tsx`: al ajustar el alto (`height = auto` → `scrollHeight`) guarda y restaura
    `scrollY`, para que la pantalla no salte.
- **Plan B**, solo si en el iPhone hay tirones: el editor del día pasa a un contenedor
  `position: fixed; top: vv.offsetTop; height: vv.height` con desplazamiento propio, y el `body`
  queda bloqueado mientras se escribe. El cursor se calcula contra ese contenedor. Se implementa
  detrás de la misma interfaz (`mantenerCursor`), así que cambiar de plan no toca el guardado. Se
  decide en la validación en el iPhone (quickstart §6).
  **Resultado (2026-12-11)**: el plan B no hizo falta.

**Motivo**: la guía ya está probada en el prototipo (20/20 líneas con 57–58 px de margen) y explica
el fallo actual de iOS (la barra fija aparece al desplazarse el *visual viewport*).

**Alternativas descartadas**:

- `interactive-widget=resizes-content` o `navigator.virtualKeyboard`: no funcionan en Safari de
  iOS.
- `scrollIntoView`: no deja margen y en iOS se calcula contra el *layout viewport*.
- Recolocar la barra con `transform`: es justo lo que la deja pegada encima del teclado.

## D11. Ajustes sin conexión y service worker

**Decisión**:

- `public/sw.js`:
  - `PANTALLAS` pasa a `['/today', '/tasks', '/notes', '/settings']`, así que `calentar()` también
    guarda Ajustes (FR-081).
  - Las versiones de caché suben: `habitos-estaticos-v2` y `habitos-paginas-v2` (`activate` borra
    las `v1`). `RESPALDO` también pasa a `v2` porque `sin-conexion.html` cambia de estética.
  - En `push` solo cambia el literal del título a «Mis Hábitos» (ver D13); su lógica y
    `notificationclick` no se tocan.
- Ajustes sin conexión:
  - Las secciones que necesitan red quedan envueltas en `NeedsConnection` con
    `.apagado` + «Necesita conexión». Son activar avisos, aviso de prueba, exportar, importar, el
    formulario del repaso y la zona horaria, y borrar la cuenta.
  - Cerrar sesión se comporta como en la 005 (`sign-out-button.tsx` no cambia de lógica).
- `tests/sw.test.ts` se actualiza para la lista de pantallas y los nombres de caché.

**Alternativa descartada**: guardar Ajustes en una copia de IndexedDB. La página entera con
«Necesita conexión» basta, porque en Ajustes no se edita nada sin conexión.

## D12. Calendario sin hábitos

**Decisión**:

- `calendar/page.tsx` deja de llamar a `listHabits` y quita `HabitChecklist`. Cada celda indica si
  tiene tareas y si tiene nota (FR-060).
- El día seleccionado muestra sus tareas y un acceso a `/notes?d=<día>` (FR-061).
- El calendario sigue necesitando conexión, como en la 005.
- Si `components/habit-checklist.tsx` deja de usarse, se borra; Hoy usa `Fila`.

## D13. Nombre «Mis Hábitos» (FR-004)

**Decisión**: «Mis Hábitos» en:

- `metadata` (`title`, `applicationName`, `appleWebApp.title`) de `src/app/layout.tsx`;
- `src/app/manifest.ts` (`name`, `short_name`);
- la pantalla Entrar;
- `public/sin-conexion.html`;
- la pantalla de error.

La copia exportada ya usa `"app": "mis-habitos"` y el nombre de archivo `mis-habitos-AAAA-MM-DD.json`.

**Avisos push** (aprobado por la persona el 10-12-2026): el título de las notificaciones es
`'Habitos'` dentro del manejador `push` de `sw.js`. Se cambia **solo ese literal**
(`'Habitos'` → `'Mis Hábitos'`); no cambia ninguna otra línea de `push` ni de `notificationclick`.
quickstart §3.6 comprueba que el aviso de prueba sigue llegando y ya muestra «Mis Hábitos».

## D14. Pruebas y comprobación visual

**Decisión**:

- **Unitarias (Vitest)**, sin dependencias nuevas:
  - `tests/tasks-vencidas.test.ts` (nuevo): `isOverdue` con la regla de FR-030 (fecha pasada, hoy
    con hora pasada o futura, sin fecha, no finalizada). Selección y orden de la hoja. Exclusión de
    las ya preguntadas hoy. Decisión de mostrar según `aplazadaEl`, la marca local y la cola
    (`overdue.snooze`).
  - `tests/offline-queue.test.ts` (ampliado): `overdue.snooze` (compactación «se queda la última»,
    `aPeticion` → `PATCH /api/v1/me`, `validarCambio`); `task.update { unfinished }` sobre un alta
    pendiente.
  - `tests/offline-overlay.test.ts` (ampliado): `aplicarPendientesTareas` con `unfinished`
    (pendiente ↔ no finalizada ↔ completada); copias antiguas sin `unfinished`/`tasks`;
    `repasoPendiente` (tarjeta oculta al completar el día, sin volver al desmarcar, corte de las
    04:00).
  - `tests/validation.test.ts` (ampliado): `taskUpdate` con `unfinished`, que rechaza `done` y
    `unfinished` a la vez; `profileUpdate` con `overdueSnoozedDay`.
  - `tests/sw.test.ts` (actualizado).
- **`tests/db.test.ts`** (PGlite con todas las migraciones):
  - `unfinished_at`: los datos previos siguen igual; la restricción de exclusión; las consultas de
    pendientes y no finalizadas; reabrir; RLS.
  - `overdue_snoozed_day`: idempotente, `greatest`, solo el propio perfil, no sale en
    `export_backup`.
  - Repaso automático: completa al marcar el último; desmarcar no lo deshace; no completa días fuera
    de la ventana; el corte de las 04:00 con `now()` simulado; `claim_due_reminders` ya no avisa
    ese día; la importación de historial no crea repasos.
  - Copia: ida y vuelta con `noFinalizada`; una copia antigua sin el campo; una copia con
    `hecha` + `noFinalizada`.
  - `now()` en PGlite no se puede fijar. Las pruebas del corte de las 04:00 eligen zonas horarias
    cuya hora local actual cae a uno u otro lado del corte, o calculan la ventana con
    `now() at time zone` en la propia prueba.
- **Visual (MCP de Playwright)**, contra `mockups/capturas/ronda2/`:
  - `npm run build && npm start` en local con la cuenta de pruebas.
  - Cada estado a 390×844 y 360×780, en claro y oscuro (`browser_emulate_media` con
    `colorScheme`).
  - Comparación lado a lado: estructura, textos, colores y jerarquía (SC-001).
  - Las capturas de la app van a `saas/.playwright-mcp/` (ignorada por git) y no se suben.
- **iPhone real** para el Diario (SC-004), porque Playwright no reproduce el *visual viewport* de
  iOS.

**Alternativa descartada**: añadir `@playwright/test` con comparación de píxeles. Sería una
dependencia nueva, y los datos de las capturas no son los de la app (se admiten diferencias de
datos), así que la comparación tiene que ser visual.

---

## Decisiones tomadas durante la implementación

Cada una (I1–I27) es una **Decisión de implementación (aceptada)**, revisada el 2026-12-11.

- **I1 · Estilos como clases en `src/app/tablero.css`** (capa `components`), pasadas de
  `mockups/app/app.css` con sus mismos nombres (`.btn amarillo`, `.fila`, `.hoja`…), en lugar de
  `@utility` de Tailwind. Así la comparación con el prototipo es directa.
- **I2 · Ajustes en el Diario**: el engranaje está en la vista de semana; la vista de día lleva ‹ y
  la fecha, como la captura `60`.
- **I3 · Hoja de vencidas**: el botón dice siempre «Ahora no, decidiré luego», también cuando solo
  hay una tarea (el prototipo ponía «Ahora no» en ese caso).
- **I4 · Estado de red**: `PastillaEstado` se monta desde `Cabecera` (y en las pantallas sin ella),
  no desde el layout, para que quede debajo de la cabecera como en las capturas `14` y `15`. Con
  conexión solo cuenta la cola, no el texto del Diario que se está escribiendo.
- **I5 · Cola sin conexión**: si dos ediciones seguidas de una tarea dicen «completada» y «no
  finalizada», gana la última y la otra se quita; enviadas juntas el servidor rechazaría el cambio
  entero y se perdería también el texto editado.
- **I6 · Barra inferior sin conexión**: «Necesita conexión» de Calendario queda solo para el lector
  de pantalla; a la vista se muestra apagado, como en el prototipo.
- **I7 · Ficha del hábito**: «tu mejor racha» se calcula sobre el último año, que es lo que Hoy ya
  pide. En una copia sin conexión anterior a la 006 no se muestran ni la mejor racha ni los 14 días,
  en vez de enseñar ceros.
- **I8 · Reordenar hábitos**: el prototipo no lo tiene; para no perder la función, «Subir» y «Bajar»
  están en la edición de la ficha.
- **I9 · Repaso fuera de hora**: se conserva el enlace «Hacer el repaso ahora» al final de Hoy
  cuando aún no toca y no está hecho.
- **I10 · Borrar un hábito archivado**: cada fila de «Archivados» tiene una papelera con
  confirmación, además de «Recuperar».
- **I11 · Formularios con texto sin guardar**: en las hojas de nuevo hábito y de edición, tocar
  fuera, deslizar o Esc no cierran si hay algo escrito; hace falta «Cerrar» o «Cancelar».
- **I12 · Deshacer al eliminar una tarea**: vuelve a crearla (con otro identificador) con su título,
  nota, fecha, hora y estado.
- **I13 · Diario sin conexión**: el service worker guarda `/notes` sin query, que ahora es la vista de
  día de hoy. Sin conexión, `?vista=semana`, `?w=` y `?d=` muestran esa copia (la fecha de la
  cabecera dice que es hoy). Antes la copia era la semana en curso, así que sin conexión ya no se
  pueden releer los días anteriores de la semana. No se amplía `sw.js`, que en esta funcionalidad
  solo cambia título, rutas guardadas y versión de caché.
  **Cambiado antes de cerrar (2026-12-11)**: sin conexión se vuelve a releer la semana, como en la
  005. `sw.js` guarda además `/notes?vista=semana` y `/notes?d=<día>` de lunes a hoy (según la fecha
  del dispositivo), tanto al calentar como al visitarlas, y las cachés pasan a `v3`; `push` y
  `notificationclick` no cambian. Esos días usan la copia del Diario del dispositivo, así que enseñan
  lo último guardado. `?w=`, `?vista=anteriores` y los días de otras semanas siguen mostrando la
  copia de hoy. Comprobado en el build de producción local con el servidor parado; no en el iPhone.
- **I14 · Estado de guardado en la semana**: en la vista de semana, «Guardando…» / «Sin guardar»
  sale junto a «Ver notas anteriores».
- **I15 · Hoja de vencidas con datos de otro dispositivo**: al volver a primer plano se evalúa con lo
  último que sabe este dispositivo, sin pedirlo antes al servidor. Si la tarea se respondió en otro
  dispositivo y la app no se ha vuelto a cargar, puede preguntarse otra vez, y la respuesta nueva
  sustituye a la anterior.
- **I16 · Hoja de vencidas y Diario**: si toca preguntar mientras se escribe, se pregunta al salir
  de `/notes`. «Vencía hoy a las HH:MM» para las de hoy con la hora ya pasada.
- **I17 · Tareas sin fecha**: el prototipo agrupa en Vencidas, Hoy y Próximos días, y todas sus
  tareas tienen fecha. Las que no la tienen van en un cuarto grupo, «Sin fecha», para que no
  desaparezcan.
- **I18 · Alta de tarea**: como en el prototipo, el formulario sale con «Hoy» elegido (antes salía
  sin fecha).
  **Cambiado antes de cerrar (2026-12-11)**: la tarea nueva sale «Sin fecha» por defecto, con «Hoy» y
  «Mañana» a un toque. En el calendario sigue llevando la fecha del día elegido.
- **I19 · Guardar al salir**: la edición en línea guarda cuando el foco sale del formulario entero y
  sigue abierta. «Cancelar» descarta solo lo que no se haya guardado ya. Sin título no se guarda.
- **I20 · Entrada al repaso**: con preguntas pendientes se abre la pantalla negra de inicio (`30`).
  Si el repaso ya está hecho se abre el final, venga o no del aviso, con «Repetir el repaso» solo si
  queda algún hábito sin marcar. Si al entrar ya están todos marcados, se llama a `completeReview`.
- **I21 · Desmarcar sin conexión**: marcar el último hábito y desmarcarlo antes de que se envíe nada
  deja la cola sin ese marcado, así que el servidor nunca ve el día completo. La tarjeta sigue
  oculta mientras Hoy siga abierto, pero puede volver al recargar.
  **Aceptada como riesgo conocido.**
- **I22 · Calendario**: las marcas de cada día cuentan solo las pendientes; la lista del día enseña
  las pendientes y las no finalizadas, no las completadas (antes salían todas).
  **Cambiado antes de cerrar (2026-12-11)**: la lista del día vuelve a enseñar también las
  completadas, con su estilo de hecho. Las marcas siguen contando solo las pendientes.
- **I23 · Ajustes**: el repaso y la zona horaria conservan su botón «Guardar» (el prototipo no lo
  tiene, pero la lógica no cambia). «Cerrar sesión» con cambios sin enviar confirma en una hoja.
- **I24 · `sin-conexion.html`**: el texto ya no cita los ajustes entre lo que necesita conexión.
- **I25 · Pruebas del service worker**: las cachés esperadas pasan a `v2`, se precargan cuatro
  pantallas y el caso «sección sin copia» usa `/calendar`, porque `/settings` ahora se guarda.
- **I26 · Engranaje sin conexión**: el botón de Ajustes deja de desactivarse sin conexión, porque
  Ajustes ya se abre desde la caché (FR-081).
- **I27 · Borrar hábito**: la confirmación pone «Borrar hábito» en una fila y «Archivar» y
  «Cancelar» debajo (el prototipo no tiene «Archivar», pero FR-023 lo pide).

## Resultados de la comprobación con sesión (2026-12-11, build de producción local)

- **SC-002 (C3)**: 10 toques en el círculo de un hábito; la fila cambia de color entre 10 y 35 ms
  (objetivo < 100 ms). Medido en el navegador de escritorio, no en el iPhone.
- **SC-003**: con 6 hábitos, el título de la primera tarea queda a 610 px (límite: 784 px a
  390×844 y 720 px a 360×780).
- Sin desplazamiento horizontal ni zonas táctiles menores de 44×44 en Hoy, Tareas, Calendario,
  Diario (hoy, semana y anteriores), Ajustes y Repaso.
- Quickstart §3.1–§3.5 y §4: correctos. «Otra ventana» se simuló borrando la marca local, y el
  «esta noche» de §3.3 cambiando la zona horaria de la cuenta de pruebas.
- **Diferencias con el prototipo que se mantienen**: botón «Guardar» en el repaso diario (I23);
  texto del aviso de cambio descartado (el de la 005); «Cerrar sesión» sin conexión se desactiva
  (005); orden de tareas del mismo día.
- **Sin comprobar**: `71` (en local no hay clave de avisos), `81` (haría falta escribir una
  contraseña) y `82` (no hay forma de provocar el error sin cambiar código).
