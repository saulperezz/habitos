# Modelo de datos: 008 · Día anterior

## Base de datos: sin cambios (confirmado)

La 008 **no añade ni modifica** tablas, columnas, restricciones, políticas RLS, funciones, disparadores
ni migraciones (FR-024). Solo lee lo que ya existe:

| Tabla | Uso en la 008 | Cambio |
|---|---|---|
| `habits` | Hábitos activos (Hoy, Ayer) y todos, archivados incluidos (día del Calendario) | Ninguno |
| `habit_logs` (`habit_id`, `day`; PK `(habit_id, day)`) | Todas las fechas hechas de cada hábito (Hoy, paginado) y las del día elegido (Calendario). Marcar en Ayer inserta o borra una fila del día de ayer con la acción de siempre | Ninguno |
| `review_sessions` | El trigger `auto_complete_review` la sigue rellenando igual (D8) | Ninguno |

Los datos guardados son correctos (diagnóstico): basta con recalcular. No se corrige ninguna fila
(FR-007).

## Valores derivados (nunca guardados)

| Valor | Definición | Dónde |
|---|---|---|
| Racha actual de un día `d` | Desde `d` si está hecho; si no, desde `d − 1`; `d − 1` sin hacer → 0 (FR-002) | `rachaActual(hechos, d)` en `src/lib/rachas.ts` |
| Mejor racha | Secuencia más larga de días seguidos del conjunto (FR-003); puede bajar | `mejorRacha(hechos)` |
| «x/y Hechos ayer» | Hábitos activos con `ayer ∈ hechos` / hábitos activos | `TodayView` en vista Ayer |

## Tipos del cliente (no persistentes salvo la copia local)

### `HabitoHoy` / `HabitoArchivado` (`src/lib/offline/overlay.ts`)

| Campo | Desde la 008 | Notas |
|---|---|---|
| `id`, `name`, `description`, `position` | Igual | |
| `archivedAt` (archivados) | Igual | |
| `hechos?: Day[]` | **Nuevo**: todas las fechas hechas hasta `today` incluido, ordenadas | Única fuente de rachas, de «hecho hoy/ayer» y de «Últimos 14 días» |
| `done?`, `streakBefore?`, `recientes?`, `mejorAntes?` | **Ya no se envían** | Se conservan opcionales solo para leer copias anteriores a la 008 |

Reglas de lectura (`hechosDe(h)`, D4):
- con `hechos`: ese conjunto;
- sin `hechos` (copia anterior a la 008): `recientes ∪ (done ? {today} : ∅)`. Nunca se usa
  `streakBefore`. La mejor racha de esas copias es `max(mejorAntes ?? 0, mejorRacha(conjunto))`.

### `DatosHoy`

Sin campos nuevos: `today`, `timezone`, `habits`, `archived`, `tasks`, `reviewDue` y
`reviewCompleted` siguen igual. La copia de IndexedDB (`copias`, clave `[userId, 'hoy']`) guarda
estos datos tal cual. **Sin cambio de versión de IndexedDB.**

### Marca pendiente (`Operacion` de tipo `habit.log`, `src/lib/offline/queue.ts`)

Sin cambios: `{ tipo: 'habit.log', entityId, datos: { day, done } }`. `day` es la fecha absoluta de
la vista al tocar (hoy en Hoy, `vista.dia` en Ayer). La fusión por `(entityId, day)` (la última gana)
ya existe. Lo que cambia es cómo se aplica: `aplicarPendientesHoy` la aplica sea cual sea el día
(antes solo si `day === today`).

### Estado de la vista Ayer (`TodayView`, solo en memoria)

| Estado | Tipo | Transiciones |
|---|---|---|
| `vista` | `{ dia: Day } \| null` | `null` → `{ dia: hoy − 1 }` al tocar «Ayer» (más `pushState` sin URL). `{…}` → `null` con cualquier `popstate` (atrás, «Hoy» o «Volver a Hoy» vía `history.back()`) o al cambiar el día (medianoche, más el aviso). Al montar es siempre `null` y se limpia `history.state.vista` |
| optimista | `{ id, dia, hecho }[]` | Una entrada por toque, en Hoy o en Ayer, sobre el mismo conjunto; se descarta al llegar *props* nuevos o al entrar la operación en la cola |

### Hábitos del día del Calendario (`listHabitsDelDia`, solo en servidor)

`{ hechos: { id, name, archivado: boolean }[]; sinHacer: { id, name }[] }` para un día `≤ hoy`:
- **hechos**: los hábitos con fila en `habit_logs` ese día, archivados incluidos;
- **sin hacer**: los activos sin fila cuya fecha de alta, en la zona del perfil, es `≤ día`.

Orden por `position` y luego por `created_at`.
