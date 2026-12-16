# Modelo de datos: Vista de escritorio de Mis Hábitos

**Funcionalidad**: `007-vista-escritorio` | **Plan**: [plan.md](plan.md)

## Base de datos

**Sin cambios.** Ninguna migración, tabla, columna, política, función ni disparador nuevo. Las
entidades son las de la 006 (hábitos y sus marcas, tareas, notas del diario, perfil). El alta sin
duplicados (FR-063) usa el id generado en el cliente y el alta idempotente que ya existen desde la
005. Tampoco cambian la API `/api/v1`, las Server Actions, la cola sin conexión, IndexedDB ni las
cachés del service worker.

Solo se añade **estado de interfaz en el navegador**, que no se guarda en ningún sitio.

## Borrador de formulario (`src/lib/borradores.ts`)

Lo comparten la pieza del móvil y la del escritorio de un mismo formulario (FR-062, FR-063,
research D7). Vive en memoria; se pierde al recargar la página.

| Campo | Tipo | Notas |
|---|---|---|
| `clave` | `string` | `tarea:nueva:<pantalla>` (`tareas`, `hoy`, `calendario`), `tarea:editar:<idTarea>` o `habito:nuevo` |
| `abierto` | `boolean` | Si el formulario está abierto en alguna pieza |
| `abiertoEn` | `number` | Contador creciente al abrir; el diálogo de tarea enseña el mayor |
| `valores` | `ValoresTarea` o `{ name, description }` | Lo escrito, tal cual (`title`, `note`, `dueDate`, `dueTime` en tareas) |
| `fechaFija` | `Day \| null` | Solo `tarea:nueva:calendario`: el día elegido |
| `idAlta` | `string \| null` | Id del alta, generado al abrir con `randomId()`; `null` en la edición |
| `antes` | campos de la tarea | Solo en la edición: cómo estaba al abrir (hoy, `useState` de `EditarTarea`) |
| `enviado` | campos de la tarea | Solo en la edición: lo último enviado (hoy, `useRef` de `EditarTarea`) |
| `enviando` | `boolean` | Hay un envío en curso |
| `error` | `string \| null` | Último error del envío; el formulario sigue abierto con lo escrito |
| `campo` | `string \| null` | `name` del último campo con el foco, para devolverlo tras cruzar el ancho |

**Reglas** (cada una, un caso de `tests/borradores.test.ts`):

1. `abrir` crea el borrador con `idAlta` nuevo (en las altas) y `abierto: true`. Si ya estaba
   abierto, **no** lo reinicia: conserva valores, `idAlta` y `campo`.
2. `cambiar` mezcla los campos dados en `valores`; no toca `idAlta`.
3. `empezarEnvio` devuelve el `idAlta` (o los cambios de la edición) y pone `enviando`; si ya
   estaba `enviando`, devuelve `null` y no hace nada (FR-063).
4. `terminarEnvio(ok)`: con `ok`, cierra y borra el borrador (o, en la edición, actualiza
   `enviado`); sin `ok`, quita `enviando`, guarda `error` y deja todo lo escrito.
5. `cerrar` borra el borrador. Un alta ya enviada a la cola no se anula al cerrar.
6. Dos borradores con claves distintas no se tocan entre sí.

**Transiciones**:

```text
(sin borrador) --abrir--> abierto --cambiar/enfocar--> abierto
abierto --empezarEnvio--> enviando --terminarEnvio(ok)--> (sin borrador)
                                    --terminarEnvio(error)--> abierto (con error)
abierto --cerrar--> (sin borrador)
```

## Estado del Diario en la URL

No es estado nuevo: son los parámetros de la 006 (`d`, `w`, `vista`), que el escritorio combina. La
interpretación completa está en [contracts/rutas-diario.md](contracts/rutas-diario.md).

| Campo | Origen | Uso |
|---|---|---|
| `der` | `d` válido o hoy | Día de la columna derecha (editor) |
| `izq` | `vista=anteriores`, `w` válido o la semana de `der` | Columna izquierda: lista de semanas o una semana (nunca posterior a la actual) |
| `movil` | Las mismas tres, con el orden de FR-046 | La vista del móvil |

## Ancho de la ventana

`useEsEscritorio()` (`src/lib/escritorio.ts`): `true` desde 1024 px, por `matchMedia`; `false` en el
servidor y en la primera hidratación. Solo se usa tras una acción del usuario (abrir un formulario
o un diálogo) (research D3).

## Teclado en pantalla

`html[data-teclado]`, que pone `TecladoDiario` mientras se escribe en el Diario si
`hayTeclado({ alto, altoVisible, desplazamiento, escala })` es cierto: `escala` entre 0,99 y 1,01 y
`alto − altoVisible − desplazamiento > 120` (research D13). Se quita al dejar de escribir.
