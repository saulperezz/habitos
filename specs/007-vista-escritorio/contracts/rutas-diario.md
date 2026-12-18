# Contrato: rutas del Diario en móvil y escritorio

**Funcionalidad**: `007-vista-escritorio` · **Requisitos**: FR-040 a FR-047 · **Decisión**:
[research D12](../research.md#d12-diario-rutas-combinadas-y-un-solo-guardado-por-página)

No hay rutas nuevas: todo es `/notes` con los parámetros de la 006 (`d`, `w`, `vista`). La función
pura `resolverDiario({ d, w, vista }, hoy)` (`saas/src/features/notes/rutas.ts`) devuelve lo que se
ve en cada vista; `notes/page.tsx` solo la llama y pide las notas necesarias. Cada fila de este
contrato es un caso de `tests/notes-rutas.test.ts`.

## 1. Normalización

| Parámetro | Válido si | Si no es válido |
|---|---|---|
| `d` | `isValidDay(d)` | Se ignora: la derecha es hoy |
| `w` | `isValidDay(w)`; se usa `startOfWeek(w)` | Se ignora: la semana de la derecha |
| `vista` | `semana` o `anteriores` | Se ignora |

- `lunesActual = startOfWeek(hoy)`.
- Una semana posterior a la actual (por `w` o por un `d` futuro) se muestra como la semana actual:
  la columna izquierda nunca enseña días futuros (FR-042).

## 2. Vista del móvil (FR-046)

Mismo resultado que hoy para todas las URL que produce el móvil. Lo único nuevo es el **orden**:
`d` se mira antes que `w`, para que una URL combinada del escritorio enseñe el día en el móvil.

| Orden | Condición | Vista del móvil (componente actual) |
|---|---|---|
| 1 | `vista=anteriores` | Lista de semanas (`PastWeeksList`) |
| 2 | `d` válido y `d > hoy` | «Aún no ha llegado» (`DiaFuturo`) |
| 3 | `d` válido y `d < lunesActual` | Día de una semana pasada (`DiaFijo`) |
| 4 | `d` válido (semana en curso) | Día (`DiaDeLaSemana`) |
| 5 | `w` válido y `startOfWeek(w) < lunesActual` | Semana pasada (`SemanaPasada`) |
| 6 | `vista=semana`, o `w` válido de la semana en curso o posterior | Semana en curso (`SemanaActual`) |
| 7 | Ninguna | Hoy (`HoyDiario`) |

Antes, la fila 5 iba delante de la 3 y la 4. Solo cambia algo si la URL lleva a la vez `w` y `d`,
cosa que el móvil nunca genera.

## 3. Vista de escritorio (FR-041 a FR-043, FR-045)

| URL | Columna derecha (`der`) | Columna izquierda (`izq`) | Día marcado a la izquierda |
|---|---|---|---|
| `/notes` | Hoy | Semana en curso | Hoy |
| `/notes?d=<día>` | `<día>` (futuro: «Aún no ha llegado») | Semana de `<día>` | `<día>` |
| `/notes?vista=semana` | Hoy | Semana en curso | Hoy |
| `/notes?w=<lunes>` | Hoy | Semana de `<lunes>` | Hoy si está en esa semana; si no, ninguno |
| `/notes?vista=anteriores` | Hoy | Lista de semanas | — |
| `/notes?w=<lunes>&d=<día>` | `<día>` | Semana de `<lunes>` | `<día>` si está en esa semana; si no, ninguno |
| `/notes?vista=anteriores&d=<día>` | `<día>` | Lista de semanas | — |

- «Hoy» se distingue en la columna izquierda siempre que esté en la semana visible (FR-043).
- El día marcado va invertido (`aria-current="date"`), como el día elegido del calendario.

## 4. Enlaces del escritorio (FR-044)

Todos son `<Link>` de Next: cada paso añade una entrada al historial y «Atrás» deshace el último.

| Control | Destino |
|---|---|
| Un día de la columna izquierda | `/notes?d=<día>` |
| Flecha ‹ / › de la semana | `/notes?w=<lunes>&d=<der>` (› desactivada en la semana en curso) |
| «Ver notas anteriores» | `/notes?vista=anteriores&d=<der>` |
| Una semana de la lista | `/notes?w=<lunes>&d=<der>` |
| «‹ Esta semana» | `/notes?w=<lunes actual>&d=<der>` (siempre la semana actual; conserva el día de la derecha) |

`<der>` es siempre el día de la columna derecha, así que ningún paso por la izquierda cambia el día
que se está leyendo (US4-3).

Los enlaces del móvil no cambian (`/notes?w=<lunes>`, `/notes?vista=semana`, `/notes?d=<día>`…):
por eso la lista de semanas y la cabecera de la semana se pintan dos veces, una con cada juego de
enlaces, y solo se ve una.

## 5. Sin conexión

`public/sw.js` no cambia. Guarda `/notes`, `/notes?vista=semana` y `/notes?d=<día>` de lunes a hoy;
el escritorio usa esas mismas URL al elegir un día de la semana en curso. Las URL combinadas
(`?w=…&d=…`, `?vista=anteriores&d=…`) muestran sin conexión la copia de `/notes`, igual que `?w=` en
el móvil (I13 de la 006).
