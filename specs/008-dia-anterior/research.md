# Research: 008 · Día anterior

Decisiones del plan, leídas contra el código de `saas/` el 2026-12-19 (Next 16.4.5). Cada una:
decisión, justificación y alternativas descartadas. Las rutas son relativas a `saas/`.

---

## D1. Rachas: un módulo puro único

**Decisión**: nuevo módulo `src/lib/rachas.ts`, sin dependencias salvo `addDays` de `lib/dates`:

```ts
export type Hechos = ReadonlySet<Day>;
/** FR-002: desde `dia` si está hecho; si no, desde el anterior; anterior sin hacer → 0. */
export function rachaActual(hechos: Hechos, dia: Day): number;
/** FR-003: la secuencia más larga de todo el conjunto. */
export function mejorRacha(hechos: Hechos): number;
```

- `rachaActual` es el `currentStreak` actual con otro nombre: la tolerancia «el día de referencia
  pendiente no corta» es correcta **si el día de referencia es el que se ve** (hoy en Hoy, ayer en
  Ayer). El fallo no estaba en la función, sino en llamarla con `yesterday` desde
  `today/page.tsx:32` y sumar después `done` encima.
- Sustituye y elimina:
  - `currentStreak` y `longestStreak` de `lib/dates.ts` (solo los usa `today/page.tsx`). Sus tests
    de `tests/dates.test.ts` pasan a `tests/rachas.test.ts` con los casos nuevos.
  - `streakBefore` y `mejorAntes` calculados en `today/page.tsx`: el servidor ya no calcula rachas;
    envía `hechos`.
  - `racha = streakBefore + (done ? 1 : 0)` en `today-view.tsx:183` y `ficha-habito.tsx:31`, y el
    `Math.max(habit.mejorAntes, racha)` de `ficha-habito.tsx:88`: la fila y la ficha llaman a
    `rachaActual(hechos, hoy)` y `mejorRacha(hechos)`.
  - El arrastre de `avanzarDia` (`overlay.ts:62,66`: `streakBefore + 1` y `Math.max` sobre
    `mejorAntes`): al cambiar de día solo cambia `today`, y las rachas se recalculan con el mismo
    conjunto (D4).
  - «Últimos 14 días» de la ficha (`Ultimos14`) lee el mismo conjunto en vez de `recientes`.
- El módulo no sabe de dónde vienen las fechas (servidor, copia o cola): recibe un conjunto ya
  completo. Eso deja la puerta abierta a D3 sin tocar el cálculo.

**Justificación**: FR-001 pide un solo cálculo. Hoy hay tres (servidor, copia, ficha) que derivan
unos números de otros; dos de ellos arrastran el valor inflado. Con un conjunto y dos funciones puras
no hay nada que arrastrar.

**Alternativas descartadas**:
- Corregir solo la llamada (`currentStreak(days, today)` y quitar el `+ done`): arregla «Menjar»,
  pero deja el `Math.max` (la mejor racha no podría bajar, contra FR-003) y el arrastre de
  `avanzarDia`.
- Calcular las rachas en SQL: cambia la base de datos (FR-024) y no sirve sin conexión.

## D2. La consulta de todas las fechas hechas

**Decisión**: nueva función `listHabitsConHechos(db, hasta: Day)` en `src/features/habits/queries.ts`,
usada solo por `today/page.tsx`. Lee los hábitos activos como `listHabits` y **todas** sus filas de
`habit_logs` con `day <= hasta`, **paginando** con `.range()` de 1000 en 1000, ordenando por
`(habit_id, day)`, hasta recibir una página incompleta. `listHabits` no cambia, así que la API
tampoco (FR-024).

**Hallazgo**: `supabase/config.toml` tiene `max_rows = 1000`, que también es el valor por defecto en
Supabase alojado. La consulta actual de Hoy (`listHabits` con 365 días y `.limit(100 * 400)`) se
corta en silencio a 1000 filas: con 9 hábitos marcados a diario se pasaría de 1000 filas en unos
110 días. Hoy no pasa (28 filas en la cuenta principal), pero con «todo el historial» pasaría antes.
De ahí la paginación. **El mismo límite afecta a `GET /api/v1/habits?from&to`**. No se toca en la
008 porque la API no cambia (FR-024), pero queda anotado como fallo existente para otra funcionalidad.

**Rendimiento (FR-008)**: con menos de 1000 filas es una única petición, igual que ahora (misma
tabla, mismo índice por la clave primaria `(habit_id, day)`, sin filtro inferior). Solo hay más
peticiones a partir de 1000 filas, que es justo donde la consulta actual da datos incompletos.

**Alternativas descartadas**:
- Subir `max_rows`: es configuración del proyecto alojado, afecta a todas las consultas y no se
  versiona con el código.
- Una función SQL que devuelva un array de fechas por hábito: es un cambio de base de datos (FR-024).

## D3. Criterio de los 100 KB y la alternativa «ventana + resumen»

**Criterio (FR-009)**: se pasa a «ventana + resumen» cuando **la respuesta de Hoy, comprimida con
gzip, supere 100 KB** en la cuenta real más grande. Se mide la petición de navegación a `/today` (el
HTML con la carga RSC incrustada, que es donde viajan los `hechos`) con
`Accept-Encoding: gzip`, en la vista previa de Vercel. La medida se anota en la validación de la
008 (quickstart, paso V7) y se repite cuando algún usuario importe historial grande.

**Estimación**: cada fecha ocupa unos 13 bytes en JSON (`"2026-12-14",`); un hábito hecho a diario
suma unos 4,7 KB por año sin comprimir, y gzip comprime muy bien fechas consecutivas (en torno a
10:1). 100 KB comprimidos son del orden de 150–200 «años-hábito» (por ejemplo, 15 hábitos diarios
durante 10 años). La cuenta principal está hoy por debajo de 1 KB. YAGNI: no se implementa la
alternativa.

**Diseño de la alternativa (solo documentado)**:
- El servidor envía las fechas de una ventana de **400 días** (más de un año, para que «Últimos 14
  días», la racha actual habitual y el Calendario del año en curso no dependan del resumen) y, por
  hábito, un **resumen del historial anterior al borde** `B = hoy − 400`:
  - `mejorCerrada`: la racha más larga que termina antes de `B − 1` (no toca el borde);
  - `seguidosHastaBorde`: días seguidos hechos que terminan exactamente en `B − 1` (0 si `B − 1`
    no está hecho).
- El resumen lo calcula una función SQL nueva (`security invoker`, RLS, prueba en
  `tests/db.test.ts`), en una migración nueva. Por eso es otra funcionalidad: la 008 no cambia la
  base de datos.
- El módulo amplía su entrada sin cambiar el cálculo de dentro: `Historial = { hechos: Hechos;
  antes?: { borde: Day; mejorCerrada: number; seguidosHastaBorde: number } }`.
  - `rachaActual`: si la racha llega a `B`, suma `seguidosHastaBorde`.
  - `mejorRacha`: `max(mejorCerrada, mayor racha de la ventana, racha que empieza en B +
    seguidosHastaBorde)`.
- Sin conexión, la copia guarda también el resumen. Una marca de la cola anterior a `B` (imposible
  desde la interfaz, que solo marca hoy y ayer) se ignoraría para el resumen hasta la siguiente
  carga.

## D4. Sin conexión: conjunto de fechas en la copia y cola de cualquier día

**Decisión**:
- `HabitoHoy` y `HabitoArchivado` (`lib/offline/overlay.ts`) ganan `hechos?: Day[]`: todas las
  fechas hechas hasta `today` incluido. `done`, `streakBefore`, `recientes` y `mejorAntes` dejan de
  enviarse. Los tipos los conservan como opcionales solo para leer copias anteriores.
- **`aplicarPendientesHoy` (overlay.ts:147)**: un `habit.log` de **cualquier día** añade o quita ese
  día del conjunto del hábito, también si es archivado. Ya no se descartan los que no son de
  `datos.today`. La cola ya guarda la fecha absoluta en cada marca (`datos.day`, `queue.ts:12`), y
  `queue.ts:93-96` ya fusiona por `(hábito, día)`: marcar y desmarcar varias veces deja la última.
- **`avanzarDia`**: solo cambia `today` (y pone `reviewDue` y `reviewCompleted` a `false`, como
  ahora). Ni `done` ni las rachas se arrastran: salen del conjunto.
- **Selectores**: helpers puros en `overlay.ts`, `hechosDe(h)` (conjunto efectivo) y
  `hechoEl(h, dia)`. La interfaz no lee `done` en ningún sitio.
- **Copias anteriores a la 008** (sin `hechos`), al leerlas: `hechosDe` construye el conjunto con
  `recientes ∪ (done ? {today} : ∅)` y **no usa nunca `streakBefore`**, que es el valor inflado.
  - La racha que sale puede quedarse corta (como mucho 14 días), pero nunca inflada.
  - La mejor racha de esas copias es `max(mejorAntes, mejorRacha(conjunto))`. `mejorAntes` es fiable
    en la copia porque se guardan los *props* del servidor, calculados con `longestStreak` sobre las
    fechas anteriores a hoy, y el `Math.max` inflado solo ocurría al pintar. Es la única excepción
    al «nada de máximos sobre valores derivados» (FR-001), solo para copias antiguas y hasta
    conectar (FR-019).
  - Al conectar, los *props* nuevos (con `hechos`) son más recientes y `elegirCopia` los prefiere.
- **IndexedDB**: sin cambio de versión. Las copias son objetos JSON y el campo nuevo es opcional.

**Tests (FR-020)**, en `tests/offline-overlay.test.ts`:
- marcar a las 23:59 del 17 sin conexión y aplicar con `hoyConPendientes(…, '2026-12-18')`: el 17
  queda hecho y el 18 no;
- marcar, desmarcar y volver a marcar ayer y hoy: el conjunto y las rachas siguen a la última
  operación;
- copia anterior a la 008 con `streakBefore` inflado (3 con el 17 vacío): la racha mostrada es la de
  `recientes`, 0;
- marcar ayer sin conexión cambia la racha de Hoy y de Ayer.

**Alternativas descartadas**: subir la versión de IndexedDB y borrar las copias antiguas. Se
perdería la copia con la que se abre la app sin conexión justo después de actualizar.

## D5. Vista Ayer: estado compartido con Hoy

**Decisión**: Ayer no es una ruta. Es un estado de `TodayView`, `vista: { dia: Day } | null`, donde
`dia` es la fecha de ayer **fijada al entrar**. Hoy y Ayer pintan la misma lista de hábitos, que sale
de un único `visto = hoyConPendientes(copia, cambios, hoy)` más un único `useOptimistic` cuyas
entradas son `{ id, dia, hecho }`, que aplican al conjunto. Hoy lee `hechoEl(h, hoy)` y
`rachaActual(h, hoy)`; Ayer, `hechoEl(h, vista.dia)` y `rachaActual(h, vista.dia)`. La ficha recibe el
mismo hábito. Marcar en Ayer llama a la misma `escribir` con `{ day: vista.dia }` y la misma acción
`toggleHabitAction(id, vista.dia, done)`, que ya acepta cualquier día.

Así FR-017 se cumple por construcción: hay un solo dato. Con conexión, la acción revalida y llegan
*props* nuevos; sin conexión, la operación entra en `cambios` y `aplicarPendientesHoy` la aplica
(D4). En los dos casos, Hoy la ve al volver.

**Estructura**: piezas nuevas en `app/(app)/today/`: `conmutador-dia.tsx` («Ayer | Hoy»),
`banda-ayer.tsx` y el carril «Las tareas están en Hoy». `TodayView` decide qué secciones pinta
según `vista`: en Ayer, ni tareas, ni vencidas, ni repaso, ni gestión. La fila de hábito (`Fila`)
recibe `soloMarcar` para que el nombre no abra la ficha.

**Alternativas descartadas**: una ruta `/today/ayer` o `?dia=`. Pone Ayer en la URL (contra la
decisión Q5) y duplicaría el estado entre dos páginas, que es justo el fallo de la primera versión de
los mockups.

## D6. Atrás sin cambiar la URL, con el enrutador de Next 16

**Comprobado en `node_modules/next/dist/client/components/app-router.js` (16.4.5)**:
- Next parchea `history.pushState`. Si se llama sin URL, copia `__NA` y el árbol interno al estado
  nuevo y no navega (`copyNextJsInternalHistoryState`, líneas 128–137 y 287–296). Se puede usar.
- En `popstate`, Next hace `traverse` con el árbol guardado y la misma URL: restaura sin pedir nada
  al servidor (líneas 61–71).
- **Riesgo encontrado**: después de una acción de servidor o un `router.refresh()`, `HistoryUpdater`
  hace `replaceState` con `preserveCustomHistoryState: false` (`app-router-state.js:438`) y **borra
  nuestras claves del estado de la entrada actual**. Marcar en Ayer revalida, así que la entrada de
  Ayer pierde `{ vista: 'ayer' }` al primer toque.

**Decisión**: la verdad es el estado de React, no `history.state`.
1. Al entrar: `history.pushState({ vista: 'ayer' }, '')`, sin URL, y `setVista({ dia: ayer })`.
2. `popstate` con `vista` puesta (atrás del sistema): `setVista(null)` **sin mirar el contenido del
   estado**. Con Ayer abierto, cualquier `popstate` significa salir de Ayer. Así da igual que Next
   haya borrado la clave.
3. «Hoy» y «Volver a Hoy»: `history.back()`. El `popstate` de 2 cierra la vista: un solo camino de
   salida.
4. Al montar `TodayView`: si `history.state?.vista === 'ayer'` (recarga, restauración de pestaña,
   volver desde otra pantalla), `history.replaceState` quitando la clave. La vista empieza siempre en
   Hoy (FR-014).
5. Si se navega a otra pantalla desde Ayer, la entrada de Ayer queda en el historial. Al volver con
   atrás se monta Hoy (paso 4), y un segundo atrás repite Hoy: es inofensivo y se acepta.

Test e2e: entrar en Ayer, marcar (dispara la revalidación), pulsar atrás del navegador → Hoy, la URL
sin cambios y sin recarga completa (se comprueba con una marca en `window` que sobrevive).

**Alternativas descartadas**: el hash (`#ayer`) cambia la URL (Q5); y no tocar el historial deja el
gesto de atrás del iPhone instalado saliendo de la app, cuando en Ayer se espera volver a Hoy.

## D7. Medianoche con Ayer abierto (FR-038)

**Decisión**: se reutiliza `useDia` (`components/use-dia.ts`), que ya comprueba cada 60 s y al volver
a la pestaña (`visibilitychange`), en la zona del perfil, y ya hace `router.refresh()` si hay
conexión. Con Ayer abierto, cuando el día calculado pasa a ser distinto de `vista.dia + 1`, se cierra
Ayer por el camino de D6 (`history.back()`) y se llama a `avisar({ texto: 'Ha empezado un nuevo día.
Estás en Hoy.' })`.

- **Fecha fija al marcar**: cada toque en Ayer usa `vista.dia`, fijado al entrar, nunca
  `addDays(hoy, -1)` calculado en el momento. Un toque a las 23:59:59 que se envía a las 00:00:01
  guarda el 17, igual que Hoy ya hace con `today` (research D11 de la 005).
- **Comprobación en cada marcado en Ayer** (ajuste del 2026-12-19): además de la comprobación cada
  60 s y al volver a la app, cada toque en Ayer comprueba el día con `todayIn(timezone, new Date())`.
  La marca se envía **primero**, con `vista.dia` (FR-038: va al día que se ve). Justo después, si el
  día ha cambiado (`todayIn(…) !== addDays(vista.dia, 1)`), la vista vuelve a Hoy por el camino de D6
  y sale el aviso. Así desaparece el hueco de hasta 60 s en el que se podía seguir marcando un
  «ayer» que ya es anteayer: como mucho entra ese único toque, en el día que se veía.
- La comprobación se hace en una función pura, `diaCambiado(vistaDia, hoyAhora)`, con test, y la
  usan el temporizador, `visibilitychange` y el toque. El cierre y el aviso van en un único
  `salirDeAyer({ aviso: true })`, para no cerrar dos veces si coinciden dos de las tres.

Tests (e2e con `page.clock`):
- Ayer abierto a las 23:59, marcar, avanzar a las 00:01 sin tocar nada → vuelve a Hoy (temporizador
  o `visibilitychange`), sale el aviso y la operación lleva el día del 17.
- Ayer abierto, avanzar el reloj a las 00:00:30 (antes de la comprobación de 60 s) y marcar → la marca
  lleva el día del 17 y, justo después, la vista vuelve a Hoy con el aviso.

## D8. Repaso desde Ayer (FR-021)

**Regla del trigger** (`auto_complete_review`, migración `20261210000000_rediseno.sql`): al insertar
un log del día `d`, si `d` está entre `(ahora_local − 4 h)::date` y `ahora_local::date` y todos los
hábitos activos tienen log ese día, completa el repaso del día `d`.

**Decisión**: el trigger no se toca. En el cliente, `todoMarcado(datos, diaRepaso)` pasa a mirar los
conjuntos (`habits.every(h => hechoEl(h, diaRepaso))`) en vez de exigir `datos.today === diaRepaso`.
`diaRepaso` ya se calcula como ahora (`hora < '04:00' ? hoy − 1 : hoy`, `today-view.tsx`).
- Entre las 00:00 y las 04:00, `diaRepaso` es ayer: marcar todo en Ayer da `todoMarcado` verdadero,
  se guarda en `repasoHecho` y, al volver a Hoy, el aviso ya no sale. Coincide con lo que hace el
  trigger al recibir el último log.
- A partir de las 04:00, `diaRepaso` es hoy: lo marcado en Ayer no completa nada, igual que el
  trigger (no hay repasos retroactivos).
- Efecto en Hoy, que se acepta: antes, entre las 00:00 y las 04:00, `todoMarcado` era siempre falso
  porque `today ≠ diaRepaso`; ahora es verdadero si ayer quedó todo hecho, que es lo mismo que ya
  sabe el servidor.

Test: hora 01:30, Ayer con todos marcados → `repasoPendiente` falso en Hoy; a las 05:00, lo mismo no
cambia el aviso.

## D9. Calendario: hábitos del día elegido, solo lectura

**Decisión**: nueva `listHabitsDelDia(db, dia)` en `features/habits/queries.ts`, que hace dos
lecturas en paralelo:
- `habits` (`id, name, position, created_at, archived_at`, todos, archivados incluidos);
- `habit_logs` (`habit_id`) con `day = dia`.

Devuelve `{ hechos: {id, name, archivado}[], sinHacer: {id, name}[] }`:
- **hechos**: los hábitos con log ese día (archivados con la etiqueta «Archivado»);
- **sin hacer**: los activos sin log cuya fecha de alta, **pasada a la zona del perfil**, es igual o
  anterior a `dia` (`todayIn(timezone, new Date(created_at)) <= dia`).

Se ordena por `position` y luego por `created_at`, como Hoy. `calendar/page.tsx` la añade al
`Promise.all` existente con tareas y notas, solo si `dia <= hoy`. En días futuros no se consulta.

- La página ya es de servidor y sin conexión el Calendario muestra `BloqueoSinConexion`, así que
  «solo con conexión» sale solo.
- En hoy y ayer se pinta «Marcar en Hoy» (enlace a `/today`), y en hoy los no hechos dicen
  «Pendiente» (FR-022, `K-2`, `K-3`).
- Escritorio: el bloque va en el panel del día, según `K-*` a 1280 px, con estilos solo bajo
  `@media (min-width: 1024px)`.
- Las dos lecturas pasan por RLS con la sesión del usuario. La API no cambia.

**Alternativas descartadas**: reutilizar los `hechos` de Hoy (otra página, otra carga) o pedir el
mes entero. Solo se ve un día, y la consulta por `day =` es la más pequeña.

## D10. Teclado del iPhone: una sola pieza para todos los campos

**Situación**: `components/teclado-diario.tsx` (montado una vez en `app/(app)/layout.tsx`) solo
reacciona a `[data-diario-campo]`: pone `html[data-escribiendo]` (que ya oculta `.barra`, los avisos
y la pastilla de red en `globals.css:189-195`) y `--teclado`, y mantiene el cursor a la vista con
`visualViewport`. Los demás campos no lo activan, así que la barra inferior aparece encima del
teclado cuando iOS desplaza el área visible (`mockups/diario-implementacion.md`, §2).

**Decisión**: se renombra y generaliza a `components/teclado.tsx` (`Teclado`), en el mismo sitio del
layout. Sigue siendo **una sola pieza** que escucha `focusin` y `focusout` en `document`:
- **Qué cuenta como campo de texto**: `textarea`, `[contenteditable]` e `input` sin `readOnly` de
  tipo `text`, `search`, `email`, `url`, `tel`, `password`, `number` o sin tipo. Quedan fuera `date`,
  `time`, `checkbox`, `file` y `select` (supuesto de la spec) y las barras de solo lectura. Se decide
  en una función pura `esCampoDeTexto(el)`, con test unitario. Cualquier campo nuevo entra sin tocar
  nada (FR-030).
- **Barra**: la misma regla para todos: `data-escribiendo` mientras el foco está en un campo de
  texto. Al cambiar de campo no se quita, porque el `focusin` del siguiente llega antes de que venza
  la espera de cierre: sin parpadeo. Al salir, la barra vuelve cuando el teclado ha bajado (lógica
  actual de `alSalir`). El CSS de `globals.css` no cambia. En escritorio sigue la regla de la 007
  (`escritorio.css:587-593`): barra lateral siempre, y avisos ocultos solo con
  `html[data-teclado]`.
- **Campo a la vista, dos modos**:
  - Diario (`[data-diario-campo]`): exactamente el `mantenerCursor` de ahora (línea del cursor con 2
    líneas de margen y bajo `.dia-cabeza`). El código se mueve sin cambiar.
  - El resto: `mantenerCampo(el)`. Tras cada cambio de `visualViewport` y al enfocar, si el borde
    inferior del campo (en un `textarea`, la línea del cursor, con la medida de `rectCursor` que ya
    existe) queda por debajo de `vv.offsetTop + vv.height − 16 px`, o por encima de la cabecera o
    de la parte alta de la hoja, se desplaza **el contenedor desplazable más cercano** (la hoja
    `<dialog>` con `overflow-y: auto` o la ventana) lo justo.
- **Dos valores de `data-escribiendo`** (revisión del análisis): `"diario"` en `[data-diario-campo]`
  y `"campo"` en el resto. El CSS de `globals.css` usa la presencia del atributo, así que no cambia,
  y el Diario sigue exactamente igual.
- **Avisos que no se pierden**: los avisos breves duran 6 s (`AVISO_MS` en
  `components/offline-provider.tsx`) y con `data-escribiendo` están ocultos. En el Diario eso ya era
  así y se mantiene. Con `data-escribiendo="campo"`, el temporizador de un aviso no empieza a contar
  hasta que se quita el atributo. Así un «No se pudo guardar» que llega mientras se escribe una
  tarea se ve entero al cerrar el teclado (principio IV).
- **El campo desaparece con el foco**: al guardar una tarea o un hábito, el formulario se desmonta
  con el campo enfocado, y Safari (y Chrome) no lanzan `focusout`. Hoy solo el Diario se protege de
  esto, con la limpieza de `note-field.tsx:34`, que no se toca. La pieza compartida lo cubre para
  todos: mientras `data-escribiendo` esté puesto, en cada `resize` y `scroll` de `visualViewport` y
  con un `MutationObserver` sobre `document.body` (`childList`, `subtree`), si
  `document.activeElement` ya no es un campo de texto conectado, se llama a `mostrarBarra()`.
- **Hojas inferiores** (`dialog.hoja`, ancladas con `inset: auto 0 0 0`): con el teclado abierto
  quedarían detrás. Mientras se escribe se anclan sobre el teclado: `html[data-escribiendo]
  dialog.hoja { bottom: var(--teclado); max-height: calc(100dvh - var(--teclado) - var(--zona-sup) -
  12px) }`. `--teclado` ya se mide. Esto cubre «Nueva tarea» de Hoy en el móvil (la hoja del
  informe), la edición de un hábito en la ficha y «Nuevo hábito».
- **Sin cambio de aspecto**: no cambia nada sin teclado, y con él solo se oculta la barra (ya
  pasaba en el Diario) y la hoja sube con el teclado.

**Verificación**: test unitario de `esCampoDeTexto` y de la elección de contenedor. Lo que hace iOS
de verdad solo se puede comprobar en el iPhone (FR-031, quickstart V3), campo por campo del
inventario. Playwright no emula el teclado de iOS.

**Alternativas descartadas**:
- `interactive-widget=resizes-content` o `navigator.virtualKeyboard`: no funcionan en Safari de iOS
  (`diario-implementacion.md`, §2).
- Poner `data-diario-campo` en cada campo o crear un componente por formulario: es la «copia por
  pantalla» que FR-029 prohíbe, y los campos nuevos se quedarían fuera.

## D11. «Otro día» en escritorio

**Por qué no abre ahora**: en `campos-tarea.tsx:67-70` y `vencidas-hoja.tsx:225-237`, «Otro día»
es un `<label class="chip">` con un `<input type="date">` invisible (`opacity: 0`) que ocupa todo el
botón (`tablero.css:162-163`).
- En el móvil, tocar un campo de fecha abre el selector del sistema.
- En el ordenador (Chrome y Edge), un clic en el campo solo enfoca sus partes (día, mes, año). El
  calendario se abre con el icono, que aquí es invisible, o con Alt+↓. Al teclear se cambian partes
  invisibles. Por eso «no abre nada».

**Decisión**: una pieza compartida, `components/ui/elegir-fecha.tsx` (`ChipOtroDia`), que sustituye
el `<label>` de los dos sitios con el mismo marcado y las mismas clases:
- Por debajo de 1024 px (`useEsEscritorio()` falso) se comporta como ahora: mismo marcado, sin
  manejadores nuevos. El móvil queda igual (FR-036).
- En escritorio:
  - `onClick` y `onKeyDown` (Intro o Espacio) en el campo llaman a `input.showPicker()`, dentro de
    un `try`. Hace falta un gesto del usuario, y el clic o la tecla lo son. `showPicker` existe en
    Chrome y Edge 99+, Firefox 101+ y Safari 16+.
  - Respaldo, si `showPicker` no existe o lanza un error: el campo pasa a verse como un
    `<input type="date">` normal, en el sitio del chip y con el foco. Se puede usar con ratón (su
    icono) y con teclado (flechas en cada parte y Alt+↓). Al elegir o al pulsar Esc vuelve a ser
    chip.
- El valor y la etiqueta no cambian: `fechaCorta(dueDate)` ya pinta «dom 20 dic», y el CSS pone la
  mayúscula: «Dom 20 dic» (FR-033).
- **Vencidas**: igual. La tarea se reprograma solo con una fecha completa y no anterior a hoy (la
  condición `value >= hoy` ya existe). Una fecha a medio teclear tiene un año de menos de 4 cifras o
  un valor vacío, así que nunca cumple la condición.
- **Sitios**: Nueva tarea (hoja y diálogo) y Editar tarea comparten `CamposTarea`, más las vencidas.
  Nueva tarea del Calendario no tiene selector (`fechaFija`). Hábitos: sin fecha ni hora. Hora de la
  tarea y hora del repaso: campos visibles que ya funcionan, sin cambios (FR-035).
- Sin librerías nuevas (FR-034).

**Test e2e (FR-037)** a 1280×800: abrir «Nueva tarea», pulsar «Otro día», comprobar que se llamó a
`showPicker` (espía en `HTMLInputElement.prototype.showPicker`, porque Playwright no puede manejar el
calendario nativo), poner la fecha con `fill` en el campo y guardar: la tarea tiene esa fecha y el
botón decía «Dom 20 dic». Otro caso borra `showPicker` del prototipo: aparece el campo visible y se
elige la fecha solo con teclado.

**Alternativas descartadas**: una librería de calendario (YAGNI, FR-034) o un calendario propio (más
código, accesibilidad que mantener, y otro aspecto distinto del móvil).

## D12. Pruebas e2e con y sin conexión

Las pruebas nuevas van en `e2e/dia-anterior.spec.ts`, con la autenticación de `e2e/auth.setup.ts` y
datos sembrados en una cuenta de prueba («Menjar» y «Meditar» con las fechas de los mockups,
relativas al día de la prueba). Sin conexión se usa `context.setOffline(true)` después de cargar
Hoy, como el modo sin conexión de la 005 (copia, cola y service worker). Casos: FR-017 (con y sin
conexión), atrás de D6, medianoche de D7 (`page.clock`), repaso de D8 y «Otro día» de D11 a
1280×800.

## D13. Decisiones tomadas durante la implementación

Lo que los documentos no fijaban y se resolvió con lo más conservador (lo que menos cambia lo que ya
existe y nunca arriesga una marca ni lo escrito).

**Rachas y copia sin conexión (fases 2, 3, 5)**
- `listHabitsConHechos(db, hasta, { incluirArchivados })` devuelve activos y archivados en una sola
  lectura paginada (M6); `today/page.tsx` los separa por `archived_at`. `listHabits` y la API no cambian.
- Los campos `done` y `streakBefore` de `HabitoHoy` siguen siendo **opcionales**, solo para leer copias
  guardadas antes de la 008: una copia así se lee como `recientes ∪ (done ? {today})` y `streakBefore`
  **no se usa nunca** (FR-005). Las copias nuevas solo llevan `hechos`.
- `hechosDe(h, today)`, `hechoEl(h, dia, today)` y `mejorDe(h, today)` reciben `today` para poder leer
  esas copias antiguas. `mejorDe = max(mejorAntes ?? 0, mejorRacha(conjunto))`.
- `aplicarPendientesHoy` aplica un `habit.log` de **cualquier día**, también a archivados, y
  `todoMarcado` ya no exige `today === diaRepaso`.
- `marcar` envuelve `escribir` en `try/catch`: si el servidor falla, la marca se deshace y sale «No se
  pudo guardar. Inténtalo de nuevo.» (FR-013).

**Ayer (fases 4 y 8)**
- La banda de Ayer reutiliza las clases de `.repaso` (mismo marcado, mismos colores). `.bloque-resumen`
  lleva `min-height: 60px` en escritorio y el botón «Volver a Hoy» es compacto: así el bloque no cambia
  de alto entre Hoy y Ayer (FR-016).
- El título de Ayer lleva la fecha sin coma («Ayer · Jueves 17 de diciembre»), como los mockups.
- `diaCambiado(vistaDia, hoyAhora)` es `hoyAhora > addDays(vistaDia, 1)`: un reloj que va hacia atrás
  no cierra Ayer. El cierre se dispara desde un efecto sobre `today` (temporizador y `visibilitychange`
  de `useDia`) y desde cada marca, **después** de lanzarla.

**Teclado (fase 6)**
- La lógica va en `lib/teclado.ts` (`esCampoDeTexto`, `modoEscritura`, `sigueEscribiendo`,
  `contenedorDesplazable`) y `lib/avisos.ts` (`cerrarAvisoCuandoToque`): funciones puras sobre la forma
  mínima de un elemento, porque Vitest corre sin DOM. El comportamiento real lo cubre Playwright y el
  iPhone (V3).
- Pasar de un campo de texto a otro (`focusout` con `relatedTarget` de texto) no quita `data-escribiendo`.
- El anclaje de las hojas sobre el teclado va solo por debajo de 1024 px.

**«Otro día» (fase 7)**
- El campo de respaldo se cierra con Intro, Esc o al perder el foco, **no** al cambiar el valor: con el
  teclado un campo de fecha dispara `change` en cada parte, y cerrarlo en el primero lo dejaría invisible
  a medio teclear.
- `data-activo` se pinta `"true"` (como antes de la 008).

**Calendario (fase 9)**
- `listHabitsDelDia` devuelve además `lista`, con hechos y sin hacer en el orden de Hoy, porque los
  mockups `K-*` los intercalan por `position` (un archivado queda donde le toca).
- La API no permite fijar `created_at`: no se puede sembrar un hábito antiguo en el e2e. La regla «alta
  en la zona del perfil ≤ día» la cubre `tests/habits-queries.test.ts` (con el caso de las 23:30 UTC), y
  el e2e comprueba que todo lo que no está hecho en un día pasado dice «Sin hacer».

**Pruebas**
- En los e2e de medianoche se usa `clock.fastForward` y no `runFor`: con `runFor` el aviso de 6 s
  también vencería dentro del mismo salto.
- La comprobación de T049 se hace contra `npm run build` + `npm start` y no `npm run dev` (el service
  worker no se registra en dev).
- T037 (cola a las 23:59, marcar/desmarcar, copia antigua) ya estaba en verde antes de escribir código
  nuevo: lo cubrieron T013 y T028, como preveía la tarea.
