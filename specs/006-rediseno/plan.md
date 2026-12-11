# Plan de implementación: Rediseño «Tablero» de Mis Hábitos

**Rama**: `006-rediseno` | **Fecha**: 2026-12-10 | **Especificación**: [spec.md](spec.md)

**Entrada**: especificación de `specs/006-rediseno/spec.md`. Solo se toca `saas/`; `mockups/` es la
referencia visual y no se modifica.

## Resumen

Toda la interfaz de `saas/` pasa a la dirección «Tablero» del prototipo aprobado (`mockups/app/`):

- tokens de `mockups/tokens.css` en `@theme`;
- Archivo con `next/font`;
- cuatro componentes reutilizables: fila, hoja inferior, aviso breve y pastilla de estado.

Se añaden tres mejoras de funcionamiento con el mínimo de datos nuevos, en **una sola migración**:

1. **Tareas «no finalizadas»**: columna `tasks.unfinished_at`, excluyente con `done_at` por una
   restricción SQL.
   - Se usa con un PATCH parcial (`{ unfinished }`) y entra en la cola de la 005 como un
     `task.update` más.
   - La copia exportada añade los campos opcionales `noFinalizada` y `noFinalizadaEn`. La app
     original los ignora y muestra la tarea como pendiente.
2. **Hoja de tareas vencidas**: al abrir la app pregunta por las vencidas.
   - «Ahora no» se guarda por cuenta en `profiles.overdue_snoozed_day` (día natural). Un disparador
     lo hace monótono con `greatest`.
   - Se envía con `PATCH /api/v1/me`, como la operación nueva de la cola `overdue.snooze`.
   - No se exporta.
3. **Repaso automático**: un disparador `after insert on habit_logs` da por hecho el repaso de un
   día cuando están marcados todos los hábitos activos de ese día, dentro de la ventana
   `[día del repaso (04:00), hoy]`.
   - El envío de avisos de la 004 (`claim_due_reminders`) ya lo ve sin cambios.
   - Desmarcar no lo deshace.

El Diario sigue `mockups/diario-implementacion.md`:

- vista de día;
- barra oculta mientras se escribe, con `html[data-escribiendo]`;
- cursor con unas 2 líneas de margen gracias a `visualViewport` y una copia invisible para medir;
- plan B descrito.

El guardado de la 002 y la 005 no cambia. `sw.js` añade `/settings` a las pantallas guardadas, sube
la versión de las cachés y cambia el literal del título de los avisos a «Mis Hábitos», sin tocar la
lógica de `push` ni `notificationclick`.

Decisiones y alternativas: [research.md](research.md).

## Contexto técnico

**Lenguaje/versión**: TypeScript 6 (estricto), React 19, SQL (Postgres 15+ de Supabase y PGlite en
las pruebas) y JavaScript plano en `public/sw.js`.

**Dependencias principales**: Next.js 16 App Router, `@supabase/ssr`, `@supabase/supabase-js`,
Zod 4 y Tailwind 4.

- **Sin dependencias npm nuevas.**
- La fuente Archivo llega con `next/font/google`, que es parte de Next: se descarga al compilar y
  se sirve desde `/_next/static/media` (research D2).
- La hoja inferior es un `<dialog>` nativo (D3).

**Almacenamiento**:

- **Supabase Postgres**: la migración nueva `20261210000000_rediseno.sql`:
  - `tasks.unfinished_at`, con su restricción y su índice;
  - `profiles.overdue_snoozed_day`, con su disparador;
  - el disparador `habit_logs_auto_review`;
  - `export_backup()` e `import_legacy_backup()` redefinidas.

  La migración `20261210000000_rediseno` **ya está aplicada** en el proyecto Supabase «habitos».
- **En el dispositivo**: la IndexedDB de la 005 sin subir de versión (vista nueva `vencidas` y
  campos opcionales en `hoy` y `tareas`), dos claves nuevas de `localStorage` por cuenta y las
  cachés `habitos-*-v3`.

**Pruebas**:

- Vitest: unitarias de vencidas, «Ahora no», repaso automático en la interfaz, cola, *overlay*,
  validación y `sw.js`.
- `tests/db.test.ts` (PGlite) para la migración.
- Comprobación visual con el MCP de Playwright contra `mockups/capturas/ronda2/` a 390×844 y
  360×780, en claro y oscuro, con `npm run build && npm start`.
- iPhone real para el Diario.

**Plataforma**: PWA en móvil, sobre todo Safari de iOS como app de pantalla de inicio. Desplegada en
Vercel, con Supabase.

**Tipo de proyecto**: aplicación web (Next.js con API REST `/api/v1`) en `saas/`.

**Objetivos de rendimiento**:

- Cada interacción se ve en menos de 100 ms, con actualización optimista (SC-002).
- Con 6 hábitos, la primera tarea de hoy se ve sin desplazar (SC-003).
- El Diario sigue al cursor sin `smooth`.

**Restricciones**:

- Funciona sin conexión como la 005.
- Perder lo escrito o marcado es inaceptable.
- 360–430 px, zonas seguras de iOS y zonas táctiles de 44 px.
- Claro y oscuro según el sistema.
- Ningún tercero nuevo.

**Escala/alcance**:

- 12 pantallas o estados principales y 37 capturas de referencia (×4 variantes).
- 1 migración y 4 componentes compartidos.
- Unos 40 archivos de `saas/src` tocados, la mayoría de estilo.

## Comprobación de Constitución

*Puerta: superada antes de la fase 0 y revisada tras el diseño de la fase 1.*

| Principio | Cumplimiento |
|---|---|
| **I. Next.js con lógica compartida** | Las páginas siguen siendo Server Components. Solo son de cliente las piezas interactivas: hoja, fila, teclado del diario y vencidas. Las escrituras van por Server Actions (`updateTaskAction`, `snoozeOverdueAction`) o por la cola de la 005 hacia `/api/v1`, y las dos llaman a `features/*/queries.ts`. TypeScript estricto sin excepciones. Sin dependencias nuevas. ✅ |
| **II. Datos privados y seguros** | Las columnas nuevas están en tablas con RLS y políticas de propietario ya existentes. La exclusión entre `done_at` y `unfinished_at` y el `greatest` del aplazamiento se garantizan en SQL. El disparador del repaso es `security invoker`: no se usa la service role en ningún sitio. La fuente se sirve desde el propio dominio: ningún tercero nuevo. El push sigue con contenido genérico. ✅ |
| **III. Móvil primero** | Diseñado y comprobado a 360 y 390 px, con zonas seguras (`--zona-sup`, `--zona-inf`), objetivos de 44 px (`--alto-objetivo`), colores en variables CSS y modo oscuro. Lo principal se hace con un toque: marcar, y responder al repaso y a las vencidas. ✅ |
| **IV. Integridad de datos** | Una migración nueva, compatible con los datos actuales: columnas nulas, sin transformar filas, y las restricciones existentes se respetan. El Diario conserva `pending-store`, el guardado a 400 ms, `keepalive` y la fusión, así que no depende de `onBlur`. La edición en línea de tareas guarda al pulsar «Guardar» y al salir del campo, por la cola. El aplazamiento usa el día natural, porque la regla de las 04:00 es solo del repaso, y el repaso automático la respeta. ✅ |
| **V. Simplicidad** | Dos columnas y un disparador en lugar de tablas nuevas. Solo cuatro componentes compartidos. Sin selector de tema ni variante B de Hoy. ✅ |
| **Restricciones técnicas** | Optimista en menos de 100 ms con reversión y aviso, que es el comportamiento de `escribir()`. Botones y campos reales con etiquetas. Textos y documentación en español. ✅ |
| **App antigua congelada** | No se toca. Su copia sigue siendo importable y la exportada sigue siendo legible por ella, porque los campos nuevos son opcionales. ✅ |
| **Flujo y calidad** | Rama `006-rediseno` con un PR a `master`. `lint`, `typecheck`, `test` y `build`. Validación en la vista previa de Vercel y en un iPhone. Pruebas en `db.test.ts` para todo cambio de BD. ✅ |

**Revisión tras la fase 1**: sin infracciones. Dos puntos se decidieron con la persona (10-12-2026):

1. **Día del aplazamiento**: día natural (cambia a medianoche), como exigen FR-033 y la
   constitución IV (research D5).
2. **Título de las notificaciones**: se cambia solo el literal del título en el manejador `push` de
   `sw.js` (`'Habitos'` → `'Mis Hábitos'`), sin tocar su lógica ni `notificationclick` (research D13).

## Estructura del proyecto

### Documentación (esta funcionalidad)

```text
specs/006-rediseno/
├── spec.md
├── plan.md              # este archivo
├── research.md          # fase 0: D1–D14
├── data-model.md        # fase 1
├── quickstart.md        # fase 1: guía de validación
├── contracts/
│   ├── api-v1.md        # /api/v1, Server Actions y cola
│   └── interfaz.md      # pantallas, capturas y comportamiento
├── checklists/
│   └── requirements.md
└── tasks.md             # fase 2 (/speckit-tasks; no lo crea este comando)
```

### Código fuente (`saas/`)

```text
saas/
├── supabase/migrations/
│   └── 20261210000000_rediseno.sql        # NUEVA: unfinished_at, overdue_snoozed_day, repaso automático,
│                                          #        export_backup / import_legacy_backup redefinidas
├── public/
│   ├── sw.js                              # PANTALLAS + /settings, cachés v2, título «Mis Hábitos» (lógica de push y notificationclick intacta)
│   └── sin-conexion.html                  # estética nueva y «Mis Hábitos»
├── src/
│   ├── app/
│   │   ├── globals.css                    # tokens en @theme static + :root, oscuro, utilidades, data-escribiendo
│   │   ├── layout.tsx                     # Archivo (next/font, wdth), metadata «Mis Hábitos», themeColor
│   │   ├── manifest.ts                    # «Mis Hábitos»
│   │   ├── (app)/
│   │   │   ├── layout.tsx                 # sin cabecera global; VencidasHoja, TecladoDiario, PastillaEstado, AvisoBreve
│   │   │   ├── error.tsx                  # pantalla de error (82)
│   │   │   ├── vencidas-hoja.tsx          # NUEVO: hoja de tareas vencidas (D8)
│   │   │   ├── today/                     # page (+ tareas de hoy), today-view, habit-manager → Fila, ficha en hoja
│   │   │   ├── tasks/                     # page (+ no finalizadas), tasks-view con plegables y edición en línea
│   │   │   ├── calendar/page.tsx          # sin hábitos; tareas + acceso a la nota
│   │   │   ├── review/                    # pantalla completa; solo sin marcar; Sí, cumplido / Saltar
│   │   │   ├── notes/                     # page (rutas D10), dia-diario.tsx NUEVO, semana-texto.tsx NUEVO,
│   │   │   │                              # note-field (scrollY), save-status, week-header, past-weeks-list;
│   │   │   │                              # use-note-saver.ts SIN CAMBIOS
│   │   │   └── settings/                  # tarjetas; NeedsConnection en lo que necesita red
│   │   └── (auth)/login/                  # Entrar (80, 81)
│   ├── components/
│   │   ├── ui/cabecera.tsx                # NUEVO: fecha o título + Ajustes (FR-007)
│   │   ├── ui/fila.tsx                    # NUEVO
│   │   ├── ui/hoja-inferior.tsx           # NUEVO (<dialog>)
│   │   ├── ui/aviso-breve.tsx             # NUEVO (sustituye la pila de offline-banner)
│   │   ├── ui/pastilla-estado.tsx         # NUEVO
│   │   ├── teclado-diario.tsx             # NUEVO: data-escribiendo, --teclado, mantenerCursor (D10)
│   │   ├── bottom-nav.tsx                 # barra negra con pastilla amarilla
│   │   ├── task-item.tsx, task-form.tsx   # estética nueva, «No la terminé» / «Reabrir»
│   │   ├── needs-connection.tsx           # estilo .apagado
│   │   └── habit-checklist.tsx            # se borra si deja de usarse (D12)
│   ├── features/
│   │   ├── tasks/queries.ts, actions.ts   # unfinished, listUnfinishedTasks, listOverdueCandidates
│   │   └── profile/queries.ts, actions.ts # overdueSnoozedDay, snoozeOverdueAction
│   ├── lib/
│   │   ├── validation.ts                  # taskUpdate.unfinished, taskListQuery, profileUpdate.overdueSnoozedDay
│   │   ├── db/types.ts                    # columnas nuevas
│   │   └── offline/                       # queue (overdue.snooze, unfinished), client (validarCambio),
│   │                                      # overlay (unfinished, tasks en hoy, vencidas, repasoPendiente)
│   └── app/api/v1/                        # tasks (status=unfinished), me (overdueSnoozedDay): mismas rutas
└── tests/
    ├── db.test.ts                         # migración nueva (quickstart §2)
    ├── tasks-vencidas.test.ts             # NUEVO
    ├── offline-queue.test.ts, offline-overlay.test.ts, validation.test.ts, sw.test.ts   # ampliados
    └── …                                  # el resto sin cambios
```

**Decisión de estructura**: se mantiene la estructura actual de `saas/`. Hay dos novedades:

- `src/components/ui/`, para los cuatro componentes compartidos del prototipo;
- dos componentes de cliente montados en el layout del grupo `(app)`: `vencidas-hoja.tsx` y
  `teclado-diario.tsx`.

## Orden sugerido (para `/speckit-tasks`)

1. **Base**: tokens, fuente y componentes `ui/`. Barra inferior, pastilla y avisos (sin cambiar la
   lógica de la 005).
2. **Migración y servidor**: SQL, tipos, validación, consultas, acciones y API, más `db.test.ts`.
3. **Cola y overlay**: `overdue.snooze`, `unfinished`, `tasks` en Hoy y `repasoPendiente`, con sus
   pruebas.
4. **Pantallas por prioridad**: Hoy y ficha (P1), Diario (P1), vencidas (P2), Tareas (P2), repaso
   (P2), y calendario, Ajustes, Entrar y error (P3).
5. **`sw.js`** y `sin-conexion.html`.
6. **Validación**: comprobación visual con Playwright (quickstart §5) e iPhone (§6).

## Seguimiento de complejidad

No hay infracciones de la constitución que justificar. Se anota la única lógica de negocio nueva que
vive en SQL en vez de en `queries.ts`:

| Elemento | Por qué hace falta | Alternativa más simple descartada porque |
|---|---|---|
| Disparador `habit_logs_auto_review` (repaso automático en SQL) | Tiene que valer para todos los caminos que marcan un hábito: Server Action, cola de la 005 al reconectar, API de terceros y `record_review_answer`. Y lo tiene que ver `claim_due_reminders` (004) sin cambios. | Hacerlo en `features/habits/queries.ts` obligaría a recalcular en cada camino, y un marcado sin conexión que llega por la cola podría dejar pasar el aviso. Hacerlo dentro de `claim_due_reminders` no lo deja hecho (FR-052) y toca una función de la 004. |
| Disparador `greatest` en `profiles.overdue_snoozed_day` | Hace idempotente el aplazamiento e impide que un reenvío tardío de la cola lo haga retroceder. Además, la regla queda en SQL (constitución II). | Hacerlo en TypeScript no protege de un PATCH directo, y una RPC dedicada es una ruta más para lo mismo. |
