# Investigación (fase 0): Vista de escritorio de Mis Hábitos

**Rama**: `007-vista-escritorio` | **Fecha**: 2026-12-17 | **Plan**: [plan.md](plan.md)

Cada decisión sigue el formato **Decisión / Motivo / Alternativas descartadas**. Las referencias a
código son de `saas/` salvo que se diga otra cosa. Las referencias visuales son de
`mockups/escritorio/ronda2/` (y `ronda1/c/` para Hoy).

No queda ningún «NEEDS CLARIFICATION»: todo lo que la spec no fijaba se decide aquí. Las decisiones
que la persona tenía que confirmar quedaron confirmadas el 2026-12-18 (ver «Decisiones confirmadas»
al final).

---

## D1. Un único punto de corte, en píxeles, para CSS y JavaScript

**Decisión**:

- En `src/app/globals.css`, dentro de `@theme static`, se fijan los puntos de corte de Tailwind en
  píxeles: `--breakpoint-lg: 1024px` y `--breakpoint-xl: 1280px`. Así `lg:` y `xl:` generan
  `@media (width >= 1024px)` y `(width >= 1280px)`, exactamente lo mismo que las reglas a mano de
  `escritorio.css`.
- En JavaScript, `src/lib/escritorio.ts` exporta las dos consultas (`ESCRITORIO =
  '(min-width: 1024px)'`, `CARRIL = '(min-width: 1280px)'`) y el gancho `useEsEscritorio()`
  (`useSyncExternalStore` sobre `matchMedia`; en el servidor y en la primera hidratación vale
  `false`).
- Nadie más escribe `1024` ni `1280` a mano en el código de la app.

**Motivo**: los puntos de corte por defecto de Tailwind 4 van en `rem` (`64rem`, `80rem`). Con un
tamaño de letra del navegador distinto de 16 px, `lg:` y `@media (min-width: 1024px)` dejarían de
coincidir y habría anchos con barra lateral y barra inferior a la vez (caso límite «1023 y
1024 px»). Hoy no hay ninguna clase `sm:`/`md:`/`lg:`/`xl:` en `saas/src`, así que redefinirlos no
cambia nada existente.

**Alternativas descartadas**:

- Usar solo `@media` en CSS y ninguna variante `lg:`: obliga a inventar una clase por cada
  elemento que solo se oculta o se muestra.
- Dejar los `rem` de Tailwind y escribir el CSS propio también en `rem`: `matchMedia` y las
  capturas se piensan en píxeles, y la constitución (principio VI) habla de 1024 px.

## D2. Dónde vive el CSS de escritorio y cómo se vigila el principio VI

**Decisión**:

- Archivo nuevo `src/app/escritorio.css`, importado en `globals.css` justo después de
  `tablero.css` y dentro de `@layer components`, para que a igual especificidad gane al estilo del
  móvil sin `!important`. Las medidas de distribución (`--ancho-lateral: 220px`,
  `--ancho-contenido: 1120px`, `--margen-escritorio: 32px`, `--hueco-columnas: 28px`,
  `--ancho-carril: 290px`, `--ancho-racha: 64px`) se declaran ahí, dentro de la media query, como
  en `mockups/escritorio/ronda2/comun.css`.
- **Todo** `escritorio.css` va dentro de `@media (min-width: 1024px)` o `(min-width: 1280px)`, con
  dos excepciones, ambas para marcado que solo existe por esta funcionalidad:
  1. ocultar el marcado propio del escritorio (`display: none`);
  2. envoltorios nuevos que por debajo de 1024 px no forman caja (`display: contents`).
- En los componentes se usan `lg:`/`xl:` para lo que solo cambia en escritorio, y `hidden lg:…`
  para el marcado solo de escritorio. `tablero.css` y el resto de `globals.css` **no se tocan**,
  salvo el `@import` nuevo y los dos puntos de corte de D1.
- **Prueba de guarda** (Vitest, `tests/escritorio-css.test.ts`): lee `escritorio.css`, quita los
  comentarios, recorre los bloques y falla si hay alguna regla fuera de esas dos media queries
  que no sea exactamente `display: none` o `display: contents`. Comprueba también que
  `globals.css` importa `escritorio.css` después de `tablero.css` y que fija los dos puntos de
  corte en `px`.

**Motivo**: la guarda corre en la CI en cada fase, sin sesión, y protege el principio VI mucho
antes de la prueba de capturas (D18), que necesita la sesión de la persona. Un archivo aparte
también deja ver en un solo sitio todo lo que cambia en escritorio, como en los mockups.

**Alternativas descartadas**:

- Meter las reglas de escritorio al final de `tablero.css`: mezcla las dos vistas y la guarda
  tendría que adivinar qué reglas son nuevas.
- Todo con `lg:` en los componentes: las rejillas de Hoy, Tareas, Calendario y Repaso (áreas de
  rejilla, container query, `:has()`) son ilegibles en clases y no se pueden comparar con los
  mockups.

## D3. Dos piezas pintadas en el servidor; JavaScript solo tras una acción

**Decisión**:

- Lo que es distinto en móvil y escritorio se pinta **en el servidor las dos veces** (o se pinta
  una vez con envoltorios que solo actúan en escritorio) y se muestra u oculta con CSS (spec,
  «Discrepancias con los mockups»). La pieza que no toca lleva `display: none`, así que no se ve,
  no entra en el Tab y no la leen los lectores de pantalla (FR-002).
- `useEsEscritorio()` solo decide cosas que ocurren **después** de una acción del usuario: qué
  pieza del formulario de tarea se monta al abrirlo (D8), si el diálogo de tarea se abre con
  `showModal()` y adónde va el foco al abrir un diálogo (D6). Al hidratar, todos los formularios
  están cerrados, así que el servidor y el cliente pintan lo mismo.

**Motivo**: sin parpadeo ni desajuste de hidratación al cargar, y el móvil recibe el mismo HTML
visible que antes.

**Alternativas descartadas**: decidir la vista con JavaScript al pintar, como hacen los mockups:
el servidor no conoce el ancho, y la primera pintura saldría mal en una de las dos vistas.

## D4. Marco de escritorio: barra lateral, ancho y avisos

**Decisión**:

- **`src/components/barra-lateral.tsx`** (`BarraLateral`, cliente por `usePathname`): `<nav
  aria-label="Principal" className="lateral hidden lg:flex">` con «Mis Hábitos» como texto, la
  misma lista de pestañas que `bottom-nav.tsx` (se saca a una constante compartida `PESTANAS` en
  `src/components/pestanas.ts`) y Ajustes al pie, separado. Calendario va envuelto en
  `NeedsConnection` con «Necesita conexión» visible, como en la barra inferior (FR-013). Activa:
  misma regla que la barra inferior, más `/settings` para Ajustes; `aria-current="page"` y la
  pastilla amarilla en el icono (FR-011).
- Se monta en `src/app/(app)/layout.tsx` dentro de `SalvoEnRepaso`, así que el Repaso no la tiene
  (FR-050). Entrar está en el grupo `(auth)`, que no usa ese layout.
- Como hay dos `<nav aria-label="Principal">` en el DOM, solo uno visible a cada ancho, no hay
  dos puntos de referencia a la vez para el lector de pantalla.
- CSS (`escritorio.css`, desde 1024 px), copiado de `ronda2/comun.css`:
  - `.barra`, `.franja-sup` y el engranaje (`.cabecera a[href="/settings"]`) → `display: none`
    (FR-009, FR-012); `--zona-sup` y `--zona-inf` valen `0px`.
  - `html:has(.lateral) body { padding-left: var(--ancho-lateral) }`, así Entrar, que no tiene
    barra lateral, no se desplaza.
  - `main.pantalla`: `max-width: calc(1120px + 2 × 32px)`, centrado en el espacio a la derecha de
    la barra, `padding: 28px 32px 56px` (FR-014). Las pantallas con vista propia ponen su rejilla
    encima.
  - `.avisos { left: var(--ancho-lateral); bottom: 24px }`: abajo y centrados en el área de
    contenido (FR-015), salvo en el Diario (D14). La pastilla de red no cambia de sitio: ya está
    bajo la cabecera de cada pantalla.
  - Hover plano de `ronda2/comun.css` y `pantallas.css`, dentro de `@media (hover: hover)`
    (FR-008).

**Motivo**: es el marco aprobado, y reutilizar las pestañas y `NeedsConnection` evita una segunda
lógica de «necesita conexión».

**Alternativas descartadas**: convertir la barra inferior en lateral con CSS: es negra, va abajo y
tiene otro marcado (icono encima del texto, sin «Mis Hábitos» ni Ajustes).

## D5. «Saltar al contenido»

**Decisión**:

- `src/components/saltar-al-contenido.tsx` (cliente): `<a href="#contenido" className="saltar
  hidden lg:block">Saltar al contenido</a>`, el **primer** hijo que se pinta en el layout de
  `(app)`, antes de la barra lateral, y dentro de `SalvoEnRepaso`. Por debajo de 1024 px tiene
  `display: none`, así que no entra en el Tab (FR-018).
- Desde 1024 px, `.saltar` está fuera de la vista (`position: fixed; top: -100px`) y con
  `:focus-visible` baja a `top: 8px; left: 8px; z-index` por encima de todo, con el anillo de foco
  normal (FR-016).
- Al activarlo (`onClick` con `preventDefault`), busca el primer `h1` **visible** dentro de `main`
  (`checkVisibility()`), le pone `tabindex="-1"` si no lo tiene y le da el foco. Así el `h1` admite
  el foco sin entrar en el orden del Tab, y en el Diario se elige el `h1` de la pieza visible.
- **Hoy no tiene `h1`**: `Cabecera` pinta la fecha como `<p className="fecha">`. Pasa a ser
  `<h1 className="fecha">`. El aspecto no cambia (Tailwind ya anula los estilos de `h1` y la clase
  manda), pero el móvil gana un encabezado para el lector de pantalla. Confirmado: es un cambio
  invisible por debajo de 1024 px; la prueba de capturas de D18 comprueba que no se ve.

**Motivo**: un enlace con `href` funciona aunque falle el JavaScript; el `onClick` asegura que el
foco acaba en el título y no solo el punto de partida de la navegación (que varía según el
navegador).

**Alternativas descartadas**: `href="#contenido"` con un `id` en `main` y sin JavaScript: Chrome y
Safari mueven el punto de partida del Tab, pero no el foco, y la spec pide el foco en el `h1`.

## D6. Diálogos: la misma `HojaInferior`, centrada desde 1024 px

**Decisión**: no se crea un componente nuevo. `src/components/ui/hoja-inferior.tsx` ya es un
`<dialog>` con `showModal()` (foco atrapado, Esc y capa superior nativos, FR-071). Cambios:

1. **CSS** (`escritorio.css`, de `ronda2/comun.css`): `dialog.hoja` centrado en la ventana
   (`top: 50%; left: 50%; translate: -50% -50%`), 430 px (`--ancho-max`), esquinas en los cuatro
   lados, `max-height: calc(100dvh - 64px)` con desplazamiento interno, sin asa (`.hoja-agarre {
   display: none }`) y sin animación de subida. El `::backdrop` ya cubre toda la ventana (FR-070).
2. **Velo**: `onPointerDown` hoy cuenta como «fuera» arriba, a la izquierda y a la derecha de la
   caja. Se añade **debajo** (`e.clientY > caja.bottom`). En el móvil la hoja está pegada abajo y
   ese caso no puede darse, así que el móvil no cambia.
3. **Foco al abrir, solo desde 1024 px** (FR-071, US7-4): tras `showModal()`, si
   `matchMedia(ESCRITORIO)`: el primer `input`, `textarea` o `select` visible y no desactivado; si
   no hay, el propio `<dialog>` (ya tiene `tabIndex={-1}` y se lee por su título). Por debajo de
   1024 px se conserva el comportamiento actual (el `autoFocus` de cada formulario y, si el foco
   cae en un botón, el diálogo), para no cambiar el móvil (FR-004).
4. **Foco al cerrar**: `HojaInferior` guarda `document.activeElement` antes de `showModal()`. Al
   desmontar, tras `close()`, si el foco ha quedado en `body` y el elemento guardado sigue
   conectado y visible, se le devuelve el foco. Si ya no es visible (se ha cruzado el ancho y el
   botón que la abrió está en la pieza oculta), se enfoca el elemento visible con el mismo
   `data-abre` (atributo que llevan los botones que abren hojas, p. ej. `data-abre="nuevo-habito"`);
   si tampoco hay, el `h1` visible (FR-062).
5. **Cruzar los 1024 px con un diálogo abierto** (FR-072): no hace nada; es el mismo elemento y
   solo cambia el CSS. La única excepción es el diálogo de tarea (D8).

Todas las hojas de la app pasan así a ser diálogos en escritorio: ficha del hábito (con sus modos),
nuevo hábito, confirmar borrado de archivado, tareas vencidas (`vencidas-hoja.tsx`, sin cambios de
lógica: sigue sin abrirse mientras se escribe en el Diario, FR-073) y cerrar sesión.

**Motivo**: un solo componente probado en la 006, sin dependencias, y el móvil sigue igual.

**Alternativas descartadas**:

- Un componente `Dialogo` aparte para escritorio: habría que pintar dos veces cada hoja y repartir
  su estado; justo lo que FR-072 quiere evitar.
- Atrapar el foco con código propio, como los mockups: `showModal()` ya lo hace (spec,
  «Discrepancias»).

## D7. Estado compartido de los formularios duplicados

**Decisión**: módulo nuevo `src/lib/borradores.ts`, un almacén en memoria del navegador (sin
`localStorage`), con una parte pura y un gancho:

- **Parte pura** (`aplicar(estado, accion)`), probada en Vitest. Cada borrador tiene una clave
  (`tarea:nueva:<pantalla>`, `tarea:editar:<id>`, `habito:nuevo`) y guarda:
  - `abierto` (sí o no) y el orden en que se abrió;
  - `valores` (los campos del formulario, tal cual se escriben);
  - `idAlta`: el id del alta, **generado al abrir** con `randomId()` y conservado hasta cerrar;
  - `enviando` (sí o no);
  - en la edición de tarea, `antes` y `enviado` (lo que hoy guardan `useState` y `useRef` en
    `EditarTarea`), para que el «guardar al salir» siga enviando solo lo que falte;
  - `campo`: el `name` del último campo que tuvo el foco.
- **Acciones**: `abrir(clave, inicial)` (si ya está abierto, no lo reinicia), `cambiar(clave,
  parcial)`, `enfocar(clave, campo)`, `empezarEnvio(clave)` (devuelve `null` si ya hay un envío en
  curso), `terminarEnvio(clave, ok)` y `cerrar(clave)` (lo borra).
- **Gancho** `useBorrador(clave)` con `useSyncExternalStore`: la pieza del móvil y la del
  escritorio leen y escriben el mismo borrador, así que lo escrito, si está abierto y si se está
  enviando sobreviven a que una pieza se desmonte y la otra se monte (FR-062).
- **Envío sin duplicados** (FR-063): el alta usa siempre `idAlta`, no un id nuevo en el envío. Si
  el envío se dispara dos veces (una en cada pieza, o reenviado por la cola de la 005), la
  operación tiene el mismo `entityId` y el alta es idempotente desde la 005. `empezarEnvio` evita
  además el segundo envío mientras dura el primero. El resultado se aplica al almacén, no al
  componente, así que se cierra el formulario aunque la pieza que envió ya no esté montada.
- **Vida del borrador**: se borra al cerrar o al terminar bien el envío. No se guarda en el
  dispositivo: un recargar pierde lo escrito en un formulario de alta, como hoy (la spec no pide
  más; el Diario tiene su propio guardado).

**Motivo**: es lo mínimo que cubre FR-062 y FR-063 sin datos nuevos, y la parte pura se prueba en
la CI sin navegador.

**Alternativas descartadas**:

- Un contexto de React por pantalla: el diálogo de tarea se abre desde Tareas, el carril de Hoy y
  el día del calendario, y el estado tiene que sobrevivir al desmontaje de la pieza que lo creó.
- Guardar los borradores en `localStorage`: no lo pide la spec y añade limpieza por cuenta (YAGNI).

## D8. «Nueva tarea» y «Editar tarea»: lista en el móvil, diálogo en escritorio

**Decisión**:

- **Componentes**:
  - `TaskForm` (`src/components/task-form.tsx`) y `EditarTarea` (en `task-item.tsx`) pasan a
    leer y escribir su borrador con `useBorrador`. Su marcado y su CSS no cambian.
  - Nuevo `src/components/dialogo-tarea.tsx` (`DialogoTarea`): una `HojaInferior` con título
    «Nueva tarea» o «Editar tarea» y los mismos `CamposTarea`, validaciones y botones que el
    formulario del móvil (FR-031). Se monta una vez por pantalla que tiene tareas (Tareas, Hoy y
    Calendario) y muestra el borrador de tarea abierto más reciente.
- **Qué se monta**:
  - Cerrado: la barra «Añadir tarea…» y las filas, igual que ahora, en las dos vistas.
  - Abierto y **por debajo de 1024 px**: el formulario en la lista (alta) o en la fila (edición),
    como en la 006 (FR-032).
  - Abierto y **desde 1024 px**: el formulario de la lista no se despliega (la barra se queda) y se
    abre `DialogoTarea` (FR-031).
  - Al **cruzar** los 1024 px con el borrador abierto, se desmonta una pieza y se monta la otra
    con los mismos valores; el foco vuelve al `campo` guardado en la pieza visible o, si no
    existe, al primer campo y, si no, al `h1` (FR-062).
- **Desde dónde se abre en escritorio**: la barra «Añadir tarea» de Tareas; «Añadir tarea» del
  carril de Hoy (botón nuevo, solo de escritorio: en el móvil, Hoy no tiene formulario de tarea);
  la barra del día del calendario, con ese día como fecha fija; y el título de cualquier tarea
  (edición).
- **Hoy en el móvil**: como Hoy no tiene formulario de alta en el móvil, si se cruza a menos de
  1024 px con «Nueva tarea» abierto desde el carril, el diálogo sigue abierto como hoja inferior,
  igual que los demás diálogos (FR-072). Confirmado.
- **Cerrar el diálogo de tarea**: «Cancelar» y ✕ cierran (en la edición descartan solo lo que no
  se haya guardado, como «Cancelar» en la 006, I19). Esc y el velo, con algo escrito o cambiado,
  no cierran, como las hojas de hábito (I11 de la 006); sin cambios, cierran. Nada depende de
  perder el foco: el alta se guarda al enviar y la edición al pulsar «Guardar» (principio IV).
- **Varias ediciones abiertas** (solo posible en el móvil, donde cada fila se edita en línea): al
  pasar a escritorio, el diálogo enseña la abierta más recientemente; las demás siguen abiertas en
  el almacén y reaparecen en su fila al volver al móvil.

**Motivo**: es lo que pide la spec (FR-031, FR-032, FR-062) con un único lugar para el estado.

**Alternativas descartadas**: montar las dos piezas a la vez y ocultar una con CSS, como «Nuevo
hábito»: el diálogo modal oculto seguiría siendo modal y dejaría inerte el resto de la página.

## D9. «Nuevo hábito» y «Archivados» en dos copias

**Decisión**:

- `HabitManager` (`today/habit-manager.tsx`) pasa a ser controlado: recibe `archivadosAbierto`,
  `onAlternarArchivados` y `onBorrar` de `TodayView`, que tiene ese estado una sola vez. Se pinta
  dos veces: la copia del móvil en su sitio actual con `lg:hidden`, y la de escritorio dentro de
  `div.gestionar-escritorio` (`hidden lg:block`), justo después de los hábitos, para que el DOM y
  el Tab vayan hábitos → gestionar → tareas en escritorio (FR-022). El enlace «Hacer el repaso
  ahora» (I9 de la 006) se pinta también en las dos copias.
- La hoja «Nuevo hábito» y la de confirmar borrado se pintan **una sola vez** en `TodayView`, fuera
  de las copias. Lo escrito vive en el borrador `habito:nuevo` (D7) y el alta usa su `idAlta`.
- Los botones que abren hojas llevan `data-abre` («nuevo-habito», «borrar-archivado:<id>») para
  devolver el foco a la copia visible (D6.4).

**Motivo**: la spec pide dos copias con estado compartido; con la hoja única no hace falta nada más
para que el diálogo sobreviva al cambio de ancho.

**Alternativas descartadas**: una sola copia recolocada con `order` o áreas de rejilla: el orden
visual y el del Tab dejarían de coincidir.

## D10. Hoy (dirección C)

**Decisión** (CSS de `ronda1/c/escritorio.css` = `ronda2/hoy.css`):

- `TodayView` añade tres envoltorios que por debajo de 1024 px son `display: contents`:
  `.bloque-resumen` (marcador y repaso), `.bloque-habitos` (la lista) y `.bloque-tareas` (título
  y lista de «Tareas de hoy»). Desde 1024 px forman la rejilla «cab / res / hab / gest / tar» y,
  desde 1280 px, el carril de 290 px (FR-020, FR-023).
- La lista lleva `style={{ '--filas-habitos': Math.ceil(n / 2) }}`. La variable no la usa ninguna
  regla por debajo de 1024 px.
- Dos columnas con `@container habitos (min-width: 600px)` sobre `.bloque-habitos`, rellenas por
  columnas con `grid-auto-flow: column` (FR-021). El DOM sigue en el orden de la lista, así que el
  Tab va columna izquierda → derecha.
- Nombres y títulos a dos líneas con `line-clamp: 2` y `title` con el texto completo en `Fila` y
  `TaskItem` (FR-024). La racha con `min-width: var(--ancho-racha)` y sin encogerse (FR-025).
- El carril tiene un «Añadir tarea» solo de escritorio (D8) y el resto de su contenido es el mismo
  `TaskItem`.

## D11. Tareas y Calendario

**Decisión**:

- **Tareas**: `TasksView` envuelve la barra y los grupos en `.tareas-principal` y los dos
  plegables en `.tareas-carril` (los dos `display: contents` por debajo de 1024 px). Rejilla de
  `ronda2/pantallas.css`; el carril baja debajo entre 1024 y 1279 px (FR-030). Sin filtros.
- **Calendario**: el mes en `.cal-mes` y el día elegido (`.dia-lista`, ya existe) en el carril;
  celdas de 80 px de alto (FR-033). Sin conexión, el mes ocupa todo el ancho (`:has()`), FR-035.
- **«Añadir tarea…» del carril** (FR-034): el `placeholder` de un `input` no se puede cambiar con
  CSS. En la barra del día del calendario se pintan dos `input` de solo lectura: el de siempre con
  `xl:hidden`, y otro con «Añadir tarea…» y `hidden xl:block`. Solo se ve uno y solo uno entra en
  el Tab. En el móvil sigue el de siempre.

**Alternativas descartadas**: cambiar el `placeholder` con `useMediaQuery`: el servidor pintaría el
texto largo y cambiaría al hidratar a 1280 px o más.

## D12. Diario: rutas combinadas y un solo guardado por página

**Decisión**:

- **Rutas** (FR-040 a FR-046; tabla completa en [contracts/rutas-diario.md](contracts/rutas-diario.md)):
  función pura nueva `resolverDiario({ d, w, vista }, hoy)` en `src/features/notes/rutas.ts` que
  devuelve a la vez:
  - `movil`: lo que hoy decide `notes/page.tsx` (anteriores, día futuro, día fijo, semana pasada,
    día de la semana en curso, semana en curso u hoy), con la regla de FR-046: con
    `vista=anteriores`, la lista; si no, con `d` válido, ese día; si no, como ahora;
  - `escritorio`: `der` (el día `d` o hoy) e `izq` (la lista de anteriores, la semana `w` o la
    semana de `der`);
  - y los constructores de enlaces del escritorio: `hrefDia(d)`, `hrefSemana(lunes, d)`,
    `hrefAnteriores(d)`, `hrefEstaSemana(d)` (FR-044).

  `notes/page.tsx` llama a `resolverDiario` y pide al servidor solo las notas que necesitan las dos
  vistas. Las pruebas de Vitest cubren cada fila de la tabla y los parámetros inválidos.
- **Pintado**: una sola pieza cliente nueva, `notes/diario-vista.tsx` (`DiarioVista`), recibe los
  datos de las dos vistas y pinta:
  - `div.diario-escritorio`, la rejilla de escritorio, con la columna izquierda nueva
    (`notes/semana-lateral.tsx`, `hidden lg:block`: flechas, días con fecha y extracto, «Ver notas
    anteriores», o la lista de semanas con «‹ Esta semana») y, a la derecha, el editor de `der`;
  - si la vista del móvil **es** el editor de `der` (`/notes` o `?d=` válido), no hay más: el
    envoltorio es `display: contents` por debajo de 1024 px y el editor, que se pinta una sola vez,
    se ve en el móvil como ahora;
  - si no (semana, semana pasada, lista de anteriores o `?vista=semana`), además se pinta la pieza
    del móvil de ahora (`SemanaActual`, `SemanaPasada`, `PastWeeksList`) con `lg:hidden`, y el
    envoltorio lleva `hidden lg:grid`.
- **Un solo `useNoteSaver` por página**: hoy cada vista del Diario llama a `useNoteSaver`, y nunca
  hay dos montadas a la vez. En escritorio, con `?vista=semana` o `?vista=anteriores`, la semana
  del móvil (oculta) y el editor del escritorio estarían montados juntos, con dos guardados que
  reintentan las mismas notas pendientes con bases distintas (riesgo de conflictos falsos,
  principio IV). Por eso `DiarioVista` llama **una vez** a `useNoteSaver` (y a `useCopia('diario')`
  y `useDia`) y pasa el resultado a las piezas, que dejan de llamarlos. `use-note-saver.ts`,
  `pending-store.ts` y `lib/offline/diary.ts` no cambian (FR-047).
- **Extractos de la columna izquierda**: salen del mismo guardado (`saver.valueOf(día)`), así que
  el extracto del día que se está escribiendo se actualiza al escribir.
- **Historial**: todos los cambios de día, semana y lista son `<Link>` de Next, que añaden una
  entrada al historial; «Atrás» deshace el último paso (FR-044, US4-6). Cambiar de día desmonta el
  editor, que ya guarda al desmontar (`flush`), además del borrador local síncrono (FR-047).
- **Sin conexión**: `sw.js` **no cambia**. Las URL que guarda (`/notes`, `?vista=semana`, `?d=` de
  la semana en curso) son las mismas que usa el escritorio para elegir un día; las combinadas
  (`?w=…&d=…`, `?vista=anteriores&d=…`) muestran sin conexión la copia de `/notes`, como ya pasa
  en el móvil con `?w=` (I13 de la 006).

**Motivo**: rutas sin cambios en el móvil y probadas en la CI; un solo guardado elimina el único
riesgo de pérdida o conflicto nuevo de esta funcionalidad.

**Alternativas descartadas**:

- Rutas nuevas (`/notes/[día]`): la spec lo prohíbe (FR-045) y obligaría a tocar `sw.js`.
- Dejar dos `useNoteSaver` montados: ver arriba.
- Decidir con JavaScript qué pieza montar: D3.

## D13. `html[data-teclado]`: teclado en pantalla en escritorio

**Decisión**:

- `TecladoDiario` (`src/components/teclado-diario.tsx`) sigue poniendo `html[data-escribiendo]`
  como ahora. Además, cada vez que mide el teclado (`medirTeclado`, al entrar en el campo y en
  `visualViewport` `resize`), pone o quita `html[data-teclado]` según la función pura nueva
  `hayTeclado({ alto, altoVisible, desplazamiento, escala })`: hay teclado si `escala` está entre
  0,99 y 1,01 (no es un zoom con los dedos) y `alto − altoVisible − desplazamiento > 120 px`. Se
  quita en `mostrarBarra()`, junto a `data-escribiendo`.
- CSS, solo desde 1024 px (`escritorio.css`):
  - `html[data-escribiendo]:not([data-teclado])` vuelve a mostrar los avisos y la pastilla de red
    (`visibility: visible`) y anula el `padding-bottom` extra de `main`. La barra lateral nunca se
    oculta (no está en la regla de `data-escribiendo`). Así, con teclado físico, nada se esconde
    (FR-048).
  - Con `html[data-escribiendo][data-teclado]` (p. ej. iPad en horizontal con teclado en
    pantalla) se mantiene la regla del móvil: avisos y pastilla ocultos, margen para el teclado y
    `mantenerCursor`, que ya deja unas 2 líneas sobre él. La barra lateral sigue visible.
- Por debajo de 1024 px ninguna regla lee `data-teclado`: el móvil no cambia.

**Motivo**: reutiliza la medida de `visualViewport` que ya funciona en el iPhone; la función pura
se prueba en Vitest.

**Alternativas descartadas**: `navigator.virtualKeyboard`: no existe en Safari. Detectar el iPad
por el agente de usuario: no dice si el teclado está abierto. **Riesgo aceptado**: no hay iPad
real para probarlo (spec, Supuestos).

## D14. Los avisos no tapan el texto del Diario

**Decisión**: en `/notes`, desde 1024 px, los avisos breves se colocan abajo **sobre la columna
izquierda** (la de la semana, 290 px), no centrados en el área de contenido:
`html:has(.diario-escritorio) .avisos { left: calc(var(--ancho-lateral) +
var(--margen-escritorio)); right: auto; width: var(--ancho-carril); padding: 0 }`. El texto está en
la columna derecha, así que ningún aviso lo tapa, escriba donde escriba (FR-049). En el resto de
pantallas siguen centrados (FR-015). Confirmado: no está en los mockups.

**Motivo**: el texto del Diario crece con la página y una capa fija centrada lo taparía en algún
momento. Desplazar el cursor por encima del aviso no basta para lo que ya está escrito.

**Alternativas descartadas**: dejarlos centrados y añadir margen al final del texto: solo protege
la última línea. Ocultarlos mientras se escribe: lo prohíbe FR-048.

## D15. Repaso

**Decisión**:

- `ReviewFlow` añade, solo para escritorio, la vista de dos zonas de `ronda2/pantallas.css`:
  `div.repaso-esc` con la cabecera (contador y ✕), y `div.repaso-zonas` con la lista (`ul` de
  290 px) y la zona derecha (portada, pregunta o final). Por debajo de 1024 px los envoltorios no
  forman caja y la lista tiene `display: none`; las piezas que solo cambian de tamaño se ajustan
  con CSS (`h1` a 3 rem, botones en dos columnas de 430 px). Sin barra de segmentos en escritorio.
- **Estado nuevo**: `saltados` (los hábitos respondidos con «Saltar»), para pintar «Saltado» en la
  lista. Nada cambia en lo que se envía (FR-053).
- **Lista**: `<ul aria-label="Hábitos del día">` con `li` (no botones): hecho, saltado, actual
  (`aria-current="step"`) y pendiente (FR-051). Su orden y tamaño no cambian al empezar.
- **Foco en todas las anchuras** (FR-081): `useEffect` sobre `[paso, i]` → en cada pregunta, foco
  en «Sí, cumplido»; en el final, en «Volver a Hoy». La portada no mueve el foco. Es el único
  cambio permitido por debajo de 1024 px.

## D16. Ajustes

**Decisión**:

- `settings/page.tsx` envuelve Cuenta, Repaso diario y Avisos en `.ajustes-izq`, y Copia de
  seguridad y Zona peligrosa en `.ajustes-der` (`display: contents` por debajo de 1024 px). El
  orden del DOM ya es ese, así que el Tab va izquierda → derecha (FR-060). Rejilla de
  `ronda2/pantallas.css`; la cabecera con «‹ Hoy» lleva `lg:hidden`.
- Botones de la copia con `white-space: nowrap` desde 1024 px (FR-061).
- **Texto de la copia según el dispositivo**: hoy dice siempre «…guardar en Archivos o iCloud.» y
  lo pinta el servidor. Se pintan dos textos: el actual con `lg:hidden` (el móvil no cambia) y, con
  `hidden lg:inline`, el de escritorio, que elige el cliente con el `isIOS()` que ya existe en
  `export-backup.tsx`: iOS (iPad en horizontal) → el de Archivos; los demás → «Se descarga un
  archivo en tu carpeta de descargas. Guárdalo en un lugar seguro.». En el servidor y antes de
  hidratar, el de escritorio usa el texto de los demás. Así lo hacían los mockups
  (`textosDispositivo()`, «solo a partir de 1024 px»).
- «Para recibir avisos en iPhone…» ya sale solo en iOS sin instalar (`unsupported-ios` en
  `push-settings.tsx`): no cambia.

**Motivo**: un Android a 360 px no debe cambiar de texto (FR-004); la spec decía «en los demás» sin
acotar el ancho (corregido en la spec tras `/speckit-analyze`, hallazgo H1).

## D17. Entrar y Error

**Decisión**: solo CSS. Entrar (`.entrar`, grupo `(auth)`, sin barra lateral) centrado también en
vertical, como en `ronda2/pantallas.css`. Error (`error.tsx`, dentro de `(app)`) se pinta dentro de
`main.pantalla`, así que ya tiene la barra lateral y la columna; se le da `max-width:
var(--ancho-max)` y se centra en el área de contenido (FR-090). La pestaña activa es la de la ruta
que ha fallado (la barra lateral no sabe que hay un error).

## D18. Pruebas

**Decisión**: tres niveles, todos escritos **antes** del código que prueban.

1. **Vitest (CI, sin sesión)**, en `tests/`:
   - `escritorio-css.test.ts`: la guarda del principio VI (D2).
   - `borradores.test.ts`: el almacén de D7 (abrir no reinicia, `idAlta` estable, doble envío,
     cerrar, foco).
   - `notes-rutas.test.ts`: `resolverDiario` y los enlaces (cada fila de
     [contracts/rutas-diario.md](contracts/rutas-diario.md), parámetros inválidos y semanas sin
     `d`).
   - `teclado.test.ts`: `hayTeclado` (sin teclado, teclado, zoom con los dedos, ventana pequeña).
   - `hoy-columnas.test.ts`: reparto por columnas (la mitad redondeada hacia arriba).
2. **Playwright (`@playwright/test`, local, con sesión)**, en `saas/e2e/`: dependencia de desarrollo
   nueva (ver «Seguimiento de complejidad» del plan).
   - **Cuentas**: `prueba1` para las capturas (solo lectura) y `prueba2` para las pruebas que
     escriben. Las credenciales van en `saas/.env.e2e.local` (ya cubierto por `.env*.local` en
     `.gitignore`); `e2e/auth.setup.ts` entra con contraseña y guarda la sesión en `e2e/.auth/`
     (ignorada por git).
   - **`movil-capturas.spec.ts`** (SC-001, FR-004): cada pantalla y diálogo a 360×780 y 390×844, en
     claro y oscuro, con `toHaveScreenshot` (`animations: 'disabled'`, `maxDiffPixels: 0`). Las
     capturas de referencia se generan **contra `master`** (una copia de trabajo de `master`
     compilada y servida en otro puerto) y se comparan contra la rama. Para que las dos pasadas vean
     los mismos datos, la prueba **bloquea toda escritura** (`page.route`: aborta cualquier
     petición que no sea `GET`, Server Actions incluidas) y suprime la hoja de vencidas con su marca
     de `localStorage`, salvo en la captura de la propia hoja. Las referencias contienen datos de la
     cuenta y cambian cada día: van a `e2e/capturas-master/`, ignorada por git.
   - **`geometria.spec.ts`** (SC-003, FR-003, casos límite): de 360 a 1536 px, sin desplazamiento
     horizontal y sin zonas interactivas menores de 44×44 (con la regla del `::after` de las chips,
     como `mockups/escritorio/ronda2/capturar.js`); a 1023 px barra inferior y sin barra lateral, a
     1024 px lo contrario.
   - **`escritorio.spec.ts`**, las seis pruebas de FR-102: (a) «Saltar al contenido»; (b) las URL
     del Diario en escritorio y una combinada en el móvil; (c) «Nueva tarea» y «Nuevo hábito» de
     1280 a 900 y vuelta, sin perder texto ni foco y con un solo alta al enviar mientras se cruza;
     (d) cada diálogo con el teclado; (e) el repaso entero con el teclado; (f) los avisos no tapan
     el texto del Diario (se inserta un aviso con la clase real en el contenedor `.avisos` y se
     comparan las cajas). Escriben solo en `prueba2`, con títulos `e2e-<fecha-hora>`, y borran lo
     que crean.
   - No corre en la CI (necesita sesión): se ejecuta en la última fase. La CI sí compila, revisa
     tipos y pasa el linter sobre `e2e/`.
3. **Comprobación visual con el MCP de Playwright** (constitución): cada pantalla y diálogo a
   1280×800 en claro y oscuro frente a `mockups/escritorio/ronda2/capturas/` (SC-002, FR-100), y el
   recorrido en la vista previa de Vercel a 360 y 430 px (FR-101).

**Motivo**: la spec pide pruebas repetibles (FR-102) y una comparación del móvil sin ninguna
diferencia (SC-001). A ojo no se ve un píxel; con `toHaveScreenshot` contra `master`, con los
mismos datos y en el mismo momento, sí. En la 006 se descartó `@playwright/test` porque se
comparaba con un prototipo con otros datos; aquí se compara la app consigo misma.

**Alternativas descartadas**:

- Solo el MCP de Playwright con un guion, como los mockups: no se puede volver a ejecutar desde
  `npm`, y las pruebas con teclado de FR-102 son largas de repetir a mano.
- Montar Supabase en la CI con datos de prueba: exigiría secretos y una base de datos para la CI;
  la constitución no lo pide.
- `jsdom` y Testing Library para probar componentes en Vitest: más dependencias, y lo que importa
  aquí (anchos, foco real, `<dialog>`, `visualViewport`) no lo reproduce `jsdom`.

## D19. Lo que no cambia

**Decisión**: ninguna migración, ninguna ruta de `/api/v1`, ninguna Server Action nueva, ni
`public/sw.js`, ni `public/sin-conexion.html`, ni la app antigua de la raíz. `features/*/queries.ts`
no cambia (salvo el módulo puro nuevo `features/notes/rutas.ts`, que no consulta nada). La cola de
la 005 y el *overlay* no cambian: los borradores de D7 son estado de interfaz.

**Motivo**: la spec lo exige («Sin cambios en la base de datos», FR-063) y nada del diseño lo
necesita: el alta idempotente con id del cliente ya existe desde la 005.

---

## Decisiones confirmadas (2026-12-18)

- **D5** (fecha de Hoy como `h1`, también en el móvil, sin cambio visual), **D8** («Nueva tarea» del
  carril de Hoy sigue como hoja inferior al estrechar, con lo escrito intacto), **D14** (avisos del
  Diario sobre la columna izquierda) y **D18** (`@playwright/test` como dependencia de desarrollo):
  confirmadas.
- **M1**: FR-090 ya no dice «Hoy activo». En Error, la barra lateral marca la pestaña de la ruta que
  ha fallado, o ninguna si no corresponde (es lo que da `activa(pathname, href)`).
- **M2**: FR-071, foco en el primer campo solo desde 1024 px; por debajo se queda el comportamiento
  actual (FR-004).
- **M3**: D14 aceptada; FR-015 actualizado.
- **M4**: «‹ Esta semana» lleva a `/notes?w=<lunes actual>&d=<der>`: la semana actual, conservando el
  día (spec FR-044 y contrato de rutas §4 actualizados).
- **M5**: SC-008 se queda como comprobación manual en T073.
- **L1, L2 y L3**: aceptados tal como estaban propuestos (sin cambios en los documentos).

## Paso 0 de la implementación: cobertura de la spec por las tareas (2026-12-18)

Cada FR y cada SC tiene al menos una tarea, salvo dos huecos menores (nada CRITICAL), que se cubren
con la tarea más conservadora posible:

- **FR-073 / US7-6** (hoja de tareas vencidas como diálogo centrado en escritorio): ninguna tarea la
  probaba en escritorio. Se añade **T013a** (fase 2): prueba de Playwright con las mismas reglas de
  diálogo que T013; se salta si la cuenta no tiene vencidas. La hoja ya usa `HojaInferior`, así que
  no necesita código nuevo.
- **FR-007** (sin atajos de teclado propios): es una ausencia. Se añade a **T066** la comprobación
  de que el código nuevo no registra manejadores globales de `keydown`/`keyup` nuevos.
- FR-009 y FR-053 son reglas de conservación sin tarea propia: las cubren T020, T056 y T057.

## Decisiones tomadas durante la implementación

- **escritorio.css sin `@layer`** (fase 2): D2 decía «dentro de `@layer components`», pero la guarda de
  T008 exige que todo vaya dentro de las media queries. Las reglas van sin capa: una regla sin capa
  gana siempre a `tablero.css` (que está en `@layer components`) y a las utilidades de Tailwind, así
  que se obtiene lo mismo sin `!important`.
- **Diálogo centrado con `inset: 0; margin: auto`** (fase 2) en lugar de `top: 50%; translate`: centra
  en los dos ejes con la caja nativa del `<dialog>` modal y no deja el diálogo en una posición
  medio-píxel.
- **`id="contenido"` en `main`** (fase 2): el enlace «Saltar al contenido» apunta a `#contenido` aunque
  falle el JavaScript; es un atributo invisible por debajo de 1024 px.
- **Foco al cerrar un diálogo solo desde 1024 px** (fase 2): el respaldo (si el foco ha quedado en
  `body`) solo actúa en escritorio, para no cambiar nada del móvil (FR-004).
- **T013a usa `prueba1`** (fase 2), que es la cuenta con tareas vencidas (quickstart §0).
- **Almacén de borradores con fábrica** (fase 2): `crearAlmacen(nuevoId)` es la parte pura y se prueba
  en Vitest; `borradores` es la instancia de la aplicación.

- **Fase 3**: `.gestionar-escritorio` se pinta también con 0 hábitos si hay archivados (la copia del
  móvil los enseña, así que la de escritorio no puede perderlos). Las dos copias de la gestión
  comparten estado en `TodayView` (archivados abierto y borrado); el diálogo de borrar se pinta una vez.
- **Fase 3**: la grilla de Hoy tiene un área `red` para la pastilla de red (no estaba en el
  mockup, que no la dibuja); sin pastilla ocupa 0 px. Los selectores por pantalla usan
  `main.pantalla:has(> .bloque-tareas)` en lugar de `[data-vista]`, que solo existe en los mockups.
- **Fase 4**: el botón «Añadir tarea» del carril de Hoy abre el borrador con la fecha de hoy ya
  puesta (es el carril de «Tareas de hoy»); se puede cambiar en el diálogo.
- **Fase 4**: `edicion`/`alta` comparten `FormularioTarea`; la edición guarda su «enviado» en el
  almacén (`fijarEnviado`, `fijarError`, añadidos con prueba) y mantiene «guardar al salir» solo en
  la lista del móvil. La tarea en edición se guarda en un mapa en memoria de `envio-tarea.ts` para
  que el diálogo pueda enviarla y borrarla.
- **Fase 4**: al cambiar de día en el calendario se cierra el borrador del día anterior, como antes
  (la barra se remontaba con `key`).
- **Fase 4**: `TasksView` y la página del calendario devuelven un fragmento en lugar de `<div>`, para
  que cabecera, columna y carril sean hijos directos de `main` (la rejilla); sin estilos propios, el
  móvil no cambia.

- **Fase 5**: `page.tsx` pide siempre las notas de la semana en curso (es la copia del dispositivo y
  `useCopia` la guarda: pasarle una lista sin ellas la vaciaría) y, además, las de la semana de la
  izquierda y las del día de la derecha si caen fuera. Las notas de semanas pasadas no pasan por
  `useCopia` (como antes, no tenían copia).
- **Fase 5**: `resolverDiario` se llama en el cliente (`DiarioVista`) con el día que da `useDia`, así
  que si pasa la medianoche con la página abierta, la derecha y la izquierda siguen a «hoy» como antes
  seguía `HoyDiario`. `page.tsx` la llama también para saber qué rangos pedir.
- **Fase 5**: en escritorio hay dos `h1` visibles en el Diario («Diario» y la fecha del día).
  «Saltar al contenido» va al primero. No se cambia el `h1` de la fecha para no tocar el móvil.
- **Fase 5**: la pastilla de red del Diario se pinta una vez arriba (bajo «Diario») en escritorio; la
  del editor del móvil queda envuelta en `contents lg:hidden`.
- **Fase 5**: el guardado ya no se remonta al cambiar de día (antes cada `?d=` remontaba su
  `useNoteSaver`). Los temporizadores, el borrador local y `flush` son los mismos; el editor sí se
  remonta por día (`key`).
- **Fase 5**: T050, la comprobación a mano del móvil, no se puede hacer sin sesión: queda para la fase 9.

- **Fase 6**: no hay `div.repaso-esc` aparte: `.repaso-pantalla` (que ya existe en el móvil) hace de
  contenedor de 1120 px en escritorio. Los envoltorios nuevos son `.repaso-zonas` y `.repaso-der`
  (`display: contents` por debajo de 1024 px). Los botones quedan dentro de `.repaso-der`, junto al
  texto, y en el móvil siguen siendo hermanos del cuerpo, como antes.
- **Fase 6**: el foco de FR-081 se aplica también al montar si el repaso ya está hecho (entrar
  directamente en el final): «Volver a Hoy» recibe el foco. La portada no lo mueve.
- **Fase 6**: «saltados» es estado solo de interfaz; se vacía al repetir el repaso.

- **Fase 7**: el texto de la copia por dispositivo usa `useSyncExternalStore` con `isIOS` (servidor y
  primera pintura: el de descargas), para no desajustar la hidratación; en el móvil se ve siempre el
  texto de antes (`lg:hidden`).
- **Fase 7**: «‹ Hoy» se oculta con `lg:hidden` en la cabecera de Ajustes; el contenedor pasa de `div` a
  fragmento para que las columnas sean hijas directas de `main.pantalla`.

## Resultados de la validación (fase 9)

Hechos con la rama compilada en el puerto 3000, `master` en el 3100 y las cuentas `prueba1` y `prueba2`.

- **T070 (SC-001, FR-004)**: las 87 capturas del móvil (360×780 y 390×844, claro y oscuro) son idénticas a
  las de `master` (`maxDiffPixels: 0`). Las referencias se regeneraron todas el mismo día porque las
  primeras eran de otro estado de datos (repaso hecho). Se ajustaron los selectores de `movil-capturas`
  a los botones reales de `master` («Añadir», «Editar <título>») y la ficha se acotó a `main`, porque en
  la rama el primer `ul li a` era el de la barra lateral oculta.
- **T071 (SC-003 a SC-007)**: `geometria` y `escritorio`, 111 pasan y 2 se saltan por diseño (sin cambios
  pendientes no hay diálogo de «Cerrar sesión»; sin vencidas la hoja de vencidas). Ajustes de las pruebas,
  no de la app: el Tab en un `<dialog>` modal pasa un paso por el navegador (`body`) antes de volver al
  primer control (FR-071); `/review` es de pantalla completa en el móvil y la tableta también en `master`;
  el selector de archivos `.sr-only` no cuenta como objetivo táctil; «Traer datos» es un `label.btn`.
  «Cerrar sesión como diálogo» bloquea las escrituras (sin cambios pendientes cerraba la sesión de verdad
  y la revocaba). `prueba2` no tiene notas: el Diario siembra y borra las suyas. El repaso queda
  «completado» en el servidor y la app no lo reabre desde la portada: `reiniciarRepaso` (autorizado)
  pone `completed_at` a null y `answers` a `{}` solo en la fila de hoy de `prueba2`, con su sesión (RLS)
  y tras comprobar que el usuario es `prueba2`; se llama al empezar las dos pruebas de Repaso.
- **T072 (SC-002, FR-100)**: comparadas a 1280×800 en claro y oscuro (y a 1024×768 las de carril) Hoy,
  Tareas, Calendario, Diario, Repaso (portada y pregunta), Ajustes y los diálogos de ficha, nuevo hábito,
  nueva tarea, editar tarea y vencidas, con `mockups/escritorio/ronda2/capturas/`. Coinciden en marco,
  columnas, carril, diálogos y colores; cambian solo los datos. Dos diferencias anotadas: en Ajustes
  «Exportar copia» y «Traer datos» van apilados (estructura de `master`; FR-061 solo pide una línea cada
  uno) y el aviso de repaso de Hoy depende de la hora de repaso de la cuenta (en `prueba1` es 22:00).
  Capturas en `saas/.playwright-mcp/` (`cmp-*` es mockup a la izquierda, rama a la derecha).
- **T073 (quickstart §4, a mano, en ordenador)**: hover, sin conexión (pastilla, Calendario bloqueado,
  enlace apagado), Diario con teclado físico (escribir, cambiar de día sin esperar, nada se pierde) y
  textos de Ajustes, todo bien. SC-008: marcar un hábito y completar una tarea a 1280 px se ve al instante.
- **T074 (vista previa de Vercel)**: recorrido completo en ordenador a 1280 px y a 360 y 430 px en modo
  dispositivo, bien. En iPhone: teclado del Diario como antes, apertura con conexión, modo avión con la
  semana y el día anterior del Diario, día del calendario con una tarea completada y aviso de prueba, bien.
  **iPad sin probar (riesgo aceptado)**: el texto de Ajustes para iOS solo se comprobó con el agente de
  usuario de un iPad en Playwright.
- **Fuera de alcance (feature 008)**: ver y editar el día anterior desde Hoy y ver los hábitos marcados
  de días anteriores en el calendario.
