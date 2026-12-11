# Modelo de datos (fase 1): Rediseño «Tablero»

**Plan**: [plan.md](plan.md) · **Decisiones**: [research.md](research.md)

Todos los cambios de esquema van en **una sola migración nueva**,
`saas/supabase/migrations/20261210000000_rediseno.sql`. Ninguna migración aplicada se edita. Las
pruebas están en `saas/tests/db.test.ts`.

## 1. Servidor (Postgres)

### 1.1 `tasks`: estado «no finalizada» (research D4)

| Columna | Tipo | Nueva | Regla |
|---|---|---|---|
| `done_at` | `timestamptz` | no | Completada si no es nula. |
| `unfinished_at` | `timestamptz` | **sí** | No finalizada si no es nula. Nula por defecto. |

- Restricción nueva: `tasks_done_or_unfinished check (done_at is null or unfinished_at is null)`.
- Índice nuevo: `tasks_unfinished_idx on public.tasks (user_id, unfinished_at desc) where unfinished_at is not null`.
- Sin cambios: `tasks_time_needs_date`, la longitud de título y nota, el límite de 10 000 filas,
  RLS (`tasks_owner`) y `tasks_updated_at`.
- **Migración de datos**: ninguna. Todas las filas quedan con `unfinished_at` nulo, así que las
  pendientes y las completadas no cambian.

**Estados y transiciones**:

```text
                 done:true                     unfinished:true
   pendiente ─────────────▶ completada   pendiente ─────────────▶ no finalizada
      ▲  ◀───────────────── (done:false)     ▲  ◀─────────────────  (unfinished:false = «reabrir»)
      │                                      │
      └── no finalizada ── done:true ──▶ completada (unfinished_at se borra en la misma sentencia)
```

- «Vencida» no es un estado guardado. Es una pendiente que cumple `isOverdue` (FR-030).
- Una no finalizada nunca se borra sola (FR-044) y se puede borrar a mano como cualquier tarea.

### 1.2 `profiles`: aplazamiento de la hoja de vencidas (research D5)

| Columna | Tipo | Nueva | Regla |
|---|---|---|---|
| `overdue_snoozed_day` | `date` | **sí** | Último día natural (zona del perfil) en que se aplazó la hoja. Nula por defecto. |

- Disparador `profiles_overdue_snooze_monotonic`
  (`before update of overdue_snoozed_day on public.profiles`): hace
  `new.overdue_snoozed_day := greatest(old.overdue_snoozed_day, new.overdue_snoozed_day)`. Nunca
  retrocede, y repetir el mismo valor da el mismo resultado.
- Se escribe con la política existente `profiles_update` (solo el propio perfil).
- **No se exporta**: `export_backup()` solo lee `review_enabled` y `review_time` del perfil.

### 1.3 `habit_logs` → `review_sessions`: repaso automático (research D6)

- Función `public.auto_complete_review()`: `returns trigger`, `security invoker`,
  `set search_path = ''`.
- Disparador `habit_logs_auto_review` (`after insert on public.habit_logs for each row`).
- Condición, con `tz` = `profiles.timezone` del usuario y `local_now = now() at time zone tz`:
  1. `new.day between (local_now - interval '4 hours')::date and local_now::date`;
  2. no queda ningún hábito activo del usuario (`archived_at is null`) sin registro en `new.day`.
- Efecto: `insert into review_sessions (user_id, day, completed_at) values (new.user_id, new.day, now())`
  con `on conflict (user_id, day) do update set completed_at = coalesce(review_sessions.completed_at, excluded.completed_at)`.
  - Las `answers` existentes no se tocan.
  - Un `completed_at` anterior no se pisa.
- No hay disparador en `delete`: desmarcar no deshace el repaso (FR-052).
- `claim_due_reminders` (004) no cambia: ya excluye a quien tiene `completed_at` en el día del
  repaso.

### 1.4 Funciones redefinidas (`create or replace`)

| Función | Cambio |
|---|---|
| `export_backup()` | Cada tarea no finalizada añade `noFinalizada: true` y `noFinalizadaEn` (ms). Lo demás no cambia (research D7). |
| `import_legacy_backup(jsonb)` | Una tarea **nueva** con `noFinalizada: true` (y sin `hecha: true`) se inserta con `unfinished_at` = `noFinalizadaEn` (o `now()`). Las tareas reconocidas no se modifican. Los permisos (`grant`/`revoke`) se repiten como en `20261110120000_backup_export.sql`. |

## 2. API y validación (TypeScript)

| Esquema (`lib/validation.ts`) | Cambio |
|---|---|
| `taskUpdate` | `unfinished: z.boolean().optional()`. Rechaza `done: true` junto con `unfinished: true` («Una tarea no puede estar completada y no finalizada»). |
| `taskListQuery` | `status: z.enum(['pending', 'done', 'unfinished'])`. |
| `profileUpdate` | `overdueSnoozedDay: dayParam.optional()`. |
| `reviewAnswer` | Sin cambios: sigue aceptando `yes`, `no` y `skip` (FR-050). |

Tipos (`lib/db/types.ts`): `tasks.Row.unfinished_at: string | null` y
`profiles.Row.overdue_snoozed_day: string | null` (con sus `Insert`/`Update`).

Consultas (`features/*/queries.ts`):

| Función | Cambio |
|---|---|
| `tasks.listPendingTasks` | Además, `unfinished_at is null`. |
| `tasks.listUnfinishedTasks(db, limit, cursor?)` | **Nueva**. Pagina por `(unfinished_at desc, id desc)`, como `listDoneTasks`. |
| `tasks.listOverdueCandidates(db, today)` | **Nueva**. Pendientes con `due_date <= today`, en el orden de `listPendingTasks`. La usan el layout (hoja) y Hoy. |
| `tasks.updateTask` | Trata `unfinished`; `done: true` borra `unfinished_at`. |
| `tasks.isOverdue` | Además, `false` si `unfinished_at`. |
| `profile.updateProfile` | Escribe `overdue_snoozed_day`. |

## 3. Cliente: datos sin conexión (005)

### 3.1 Cola (`lib/offline/queue.ts`)

| Tipo | `entityId` | `datos` | Petición | Compactación |
|---|---|---|---|---|
| `task.update` (ampliado) | id de la tarea | `+ unfinished?: boolean` | `PATCH /api/v1/tasks/{id}` | Reglas 3 y 4. Sobre un alta pendiente, `unfinished` (como `done`) se envía aparte. |
| `overdue.snooze` (**nuevo**) | `null` | `{ day: 'AAAA-MM-DD' }` | `PATCH /api/v1/me` con `{ overdueSnoozedDay: day }` | Se queda la última sin enviar (como `habit.reorder`). |

Todas las peticiones llevan `X-Habitos-Usuario`. Con `overdue.snooze`, `clasificar` no puede dar
404 (`/me` siempre existe); un 400 se descarta con el aviso genérico.

### 3.2 Copias (`lib/offline/overlay.ts`, almacén `copias`)

| Vista | Forma | Cambio |
|---|---|---|
| `hoy` | `DatosHoy` | `+ tasks: Task[]` (pendientes con fecha hasta hoy). Las copias antiguas sin `tasks` se leen como `[]`. |
| `tareas` | `DatosTareas` | `+ unfinished: Task[]`. Las copias antiguas se leen como `[]`. |
| `vencidas` (**nueva**) | `{ today, timezone, tareas: Task[], aplazadaEl: Day \| null }` | La escribe `VencidasHoja` con los *props* del layout. |
| `diario` | `DatosDiario` | Sin cambios. |

La base de IndexedDB sigue en `VERSION = 1`: las vistas nuevas son claves nuevas del mismo almacén.

Funciones puras nuevas o ampliadas:

- `aplicarPendientesTareas`: mueve las tareas entre `pending`, `done` y `unfinished`.
- `vencidasParaPreguntar(datos, cola, ahora, preguntadas)`: devuelve las tareas vencidas en orden,
  sin las ya preguntadas hoy.
- `debePreguntar(datos, cola, marcaLocal, hoy)`: comprueba que hay vencidas y que la hoja no está
  aplazada hoy, ni en el servidor, ni en la cola, ni en el dispositivo.
- `repasoPendiente(datos, diaRepaso, hechoLocal)`: la tarjeta del repaso, oculta si están todos
  marcados y el día de Hoy es el día del repaso.

### 3.3 `localStorage` (por cuenta)

| Clave | Valor | Para qué |
|---|---|---|
| `habitos:vencidas-aplazadas:<userId>` | `AAAA-MM-DD` | El dispositivo no vuelve a preguntar hoy aunque la página venga de la caché (D5). |
| `habitos:vencidas-preguntadas:<userId>` | `{ "dia": "AAAA-MM-DD", "ids": [uuid…] }` | No volver a preguntar hoy por una tarea ya respondida con «Todavía no» (caso límite «reprogramada a Hoy con hora pasada»). |
| `habitos:diario:*` (002) | — | Sin cambios (`pending-store.ts`). |

Al cerrar sesión se borran las dos claves nuevas, junto con lo que ya borra la 005 para esa cuenta.

## 4. Copia de seguridad (formato `mis-habitos`, versión 2)

Tarea en `datos.habitos_tareas` (los campos nuevos solo aparecen si la tarea está no finalizada):

```json
{
  "id": 7, "uuid": "…", "titulo": "Llamar al banco", "nota": "", "fecha": "2026-12-08", "hora": "10:00",
  "hecha": false, "hechaEn": null, "creadaEn": 1765180800000,
  "noFinalizada": true, "noFinalizadaEn": 1765353600000
}
```

| Quien lee | Resultado |
|---|---|
| `import_legacy_backup` (saas/) | Una tarea nueva queda no finalizada; una ya existente no se toca. |
| App original (`index.html`) | Ignora `noFinalizada*` y muestra la tarea como pendiente. |
| Copias antiguas sin el campo | Se importan igual que ahora. |

No se exportan `overdue_snoozed_day` ni nada del aplazamiento (research D5).
