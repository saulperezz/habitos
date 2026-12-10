# Contrato: cambios en `/api/v1` y en las Server Actions

**Funcionalidad**: `006-rediseno` · **Datos**: [data-model.md](../data-model.md)

Lo siguiente no cambia (`src/lib/server/api.ts`, 005):

- la autenticación;
- el formato de error `{ error: { code, message } }`;
- el límite de 120 peticiones por minuto;
- la cabecera opcional `X-Habitos-Usuario`, que da `401` si no coincide con la sesión.

Las Server Actions equivalentes llaman a las mismas funciones de `queries.ts` (constitución I).

Todas las rutas y formatos actuales se mantienen (spec, Supuestos «API»).

---

## PATCH /api/v1/tasks/:id: campo nuevo `unfinished`

PATCH parcial, como hasta ahora. Campo nuevo opcional:

```json
{ "unfinished": true }
```

| Cuerpo | Efecto en la fila |
|---|---|
| `{ "unfinished": true }` | `unfinished_at = now()`, `done_at = null` («No la terminé») |
| `{ "unfinished": false }` | `unfinished_at = null`: vuelve a pendientes con su fecha y hora («Reabrir») |
| `{ "done": true }` | `done_at = now()`, `unfinished_at = null` (también desde no finalizada) |
| `{ "done": false }` | `done_at = null`; `unfinished_at` no cambia |
| `{ "dueDate": "2026-12-11" }` | Cambia la fecha y conserva `due_time` («Todavía no» → Hoy, Mañana u Otro día) |
| `{ "done": true, "unfinished": true }` | `400 bad_request` («Una tarea no puede estar completada y no finalizada») |

- Respuesta: `200 { data: Task }`, con `unfinished_at` incluido.
- Si la tarea no existe o es de otra cuenta, `404`: la cola la descarta con el aviso de «borrada en
  otro dispositivo» (005).
- Repetir el mismo PATCH deja la fila igual, salvo la marca de tiempo, como ya pasa con `done`.

Server Action: `updateTaskAction(id, { unfinished })`, en `features/tasks/actions.ts`, con el mismo
tipo ampliado.

## GET /api/v1/tasks?status=unfinished

`GET /api/v1/tasks?status=pending|done|unfinished&limit=50&cursor=…`

| `status` | Lista |
|---|---|
| `pending` (por defecto) | Pendientes, sin las no finalizadas. Orden de siempre. Máximo 500. |
| `done` | Completadas por `done_at desc`. Cursor. Sin cambios. |
| `unfinished` (**nuevo**) | No finalizadas por `unfinished_at desc`. Cursor, igual que `done`. |

Respuesta: `{ data: { items: Task[], nextCursor: string | null } }`.

## PATCH /api/v1/me: campo nuevo `overdueSnoozedDay`

```json
{ "overdueSnoozedDay": "2026-12-10" }
```

- Pone `profiles.overdue_snoozed_day`. Un disparador SQL lo guarda como
  `greatest(valor anterior, enviado)`: nunca retrocede. Es idempotente.
- El día es el **día natural** de hoy en la zona del perfil, que calcula el cliente.
- Respuesta: `200 { data: Profile }`, con `overdue_snoozed_day`.
- Si el día no es una fecha válida, `400`.
- `GET /api/v1/me` devuelve también `overdue_snoozed_day`.

Server Action nueva: `snoozeOverdueAction(day: string)`, en `features/profile/actions.ts`. Llama a
`updateProfile(db, userId, { overdueSnoozedDay })` y **no** llama a `revalidatePath`, para que no
se repinte el layout ni se reabra nada.

## POST /api/v1/review: sin cambios

Sigue aceptando `answer: "yes" | "no" | "skip"` (FR-050). La pantalla del repaso solo envía `yes` y
`skip`.

El repaso automático no tiene ruta: lo hace el disparador `habit_logs_auto_review` al insertar el
último registro del día (`PUT /api/v1/habits/:id/logs/:day`, la Server Action de marcar o
`record_review_answer`). Así, `GET /api/v1/review?day=…` devuelve `completed: true` en cuanto se
marca el último hábito del día.

## GET /api/v1/export y POST /api/v1/import: formato ampliado

- La ruta, el límite de tamaño (4 MiB) y las respuestas no cambian.
- `export` añade `noFinalizada` y `noFinalizadaEn` a las tareas no finalizadas; `import` los lee
  (research D7 y data-model §4).
- `version` sigue siendo `2`.

## Cola sin conexión: operaciones

| Operación | Petición |
|---|---|
| `task.update { unfinished }` | `PATCH /api/v1/tasks/{id}` `{ "unfinished": true \| false }` |
| `overdue.snooze { day }` | `PATCH /api/v1/me` `{ "overdueSnoozedDay": day }` |

Las dos llevan `X-Habitos-Usuario`. La clasificación de respuestas, los reintentos y los avisos
siguen el contrato `specs/005-sin-conexion/contracts/api-v1-cola.md`.
