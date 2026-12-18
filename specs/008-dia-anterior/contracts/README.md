# Contratos: 008 · Día anterior

## API REST `/api/v1`: sin cambios (confirmado)

Ninguna ruta, parámetro, cuerpo, respuesta ni código de error cambia (FR-024). Se comprobaron todas:

| Ruta | ¿La toca la 008? |
|---|---|
| `GET/POST /api/v1/habits` | No. Sigue usando `listHabits(db, range?)`, que no cambia. La consulta nueva de Hoy es otra función (`listHabitsConHechos`). |
| `PATCH/DELETE /api/v1/habits/[id]` | No |
| `PUT/DELETE /api/v1/habits/[id]/logs/[day]` | No. Ya acepta cualquier día; la 008 no la restringe (Q8). |
| `PUT /api/v1/habits/reorder` | No |
| `GET/POST /api/v1/tasks`, `PATCH/DELETE /api/v1/tasks/[id]` | No |
| `GET/PUT /api/v1/notes/[day]`, `GET/POST /api/v1/review`, `GET/PATCH/DELETE /api/v1/me`, `GET /api/v1/export`, `POST /api/v1/import` | No |

Existe un fallo que la 008 no arregla, porque cambiaría las respuestas de la API: `GET
/api/v1/habits?from&to` puede devolver fechas incompletas si el rango pasa de 1000 filas
(`max_rows`, research D2).

## Contratos internos (para los tests)

### `src/lib/rachas.ts`

```ts
type Hechos = ReadonlySet<Day>;
rachaActual(hechos: Hechos, dia: Day): number   // FR-002
mejorRacha(hechos: Hechos): number              // FR-003
```

Casos que fijan el contrato (`tests/rachas.test.ts`), con «Menjar» = {5, 6, 9, 10, 11, 14, 15, 16}
de diciembre de 2026:

| Conjunto | Llamada | Resultado |
|---|---|---|
| {14, 15, 16, 18} | `rachaActual(·, 18)` / `mejorRacha(·)` | 1 / 3 |
| Menjar | `rachaActual(·, 18)` / `mejorRacha(·)` | 0 / 3 |
| Menjar | `rachaActual(·, 17)` (Ayer, pendiente) | 3 |
| Menjar ∪ {17} | `rachaActual(·, 17)` / `rachaActual(·, 18)` | 4 / 4 |
| Menjar ∪ {18} | `rachaActual(·, 18)` / `mejorRacha(·)` | 1 / 3 |
| Menjar ∪ {17, 18} | `rachaActual(·, 18)` / `mejorRacha(·)` | 5 / 5 |
| Menjar ∪ {17, 18} − {17} | `mejorRacha(·)` (baja) | 3 |
| ∅ | ambas | 0 |

### Datos de Hoy (*props* del servidor a `TodayView`, y copia local)

`DatosHoy` con `habits[i].hechos: Day[]` y `archived[i].hechos: Day[]`; sin `done`, `streakBefore`,
`recientes` ni `mejorAntes` (ver [data-model.md](../data-model.md)). Las copias anteriores se siguen
leyendo con las reglas de `hechosDe`.

### Acción de servidor

`toggleHabitAction(habitId, day, done)`: sin cambios de firma ni de validación. Ayer la llama con
`day = vista.dia`.
