# Vista de escritorio · ronda 2: todas las pantallas y diálogos

Rama `007-vista-escritorio`. Diseño estático, antes de la especificación. Parte de la **dirección C**
aprobada en la ronda 1 (Hoy) y añade Tareas, Calendario y Diario con vista de escritorio; Ajustes,
Repaso, Entrar y Error como columna móvil centrada; y todos los diálogos. La marca, los tokens y las
medidas del móvil no cambian.

## Cómo verla

Abre `index.html` con una ventana de al menos 1024 px. `?tema=claro|oscuro` fuerza el tema. Las
rutas son las del prototipo de la 006 (`#hoy`, `#tareas`, `#calendario`, `#diario`, `#ajustes`,
`#repaso`, `#entrar`, `#error`, `#ficha`, `#nuevo-habito`, `#tareas/crear`, `#tareas/editar`,
`#abrir/vencidas-3`, `#ajustes/cerrar-sesion`… y sus estados). Todo es navegable: la barra
lateral, marcar, abrir y cerrar diálogos con ratón o teclado, cambiar de semana en el Diario.

## Cómo está hecha

- Carga `tokens.css`, `app/app.css` y `app/app.js` **sin modificarlos**. `ronda1/` tampoco se toca.
- `comun.css`: copia de `ronda1/comun.css` con los cambios de esta ronda (diálogo centrado en la
  ventana y sin asa, engranaje oculto en todas las cabeceras, Repaso y Entrar sin barra lateral).
- `hoy.css`: copia sin cambios de `ronda1/c/escritorio.css` (Hoy, dirección C).
- `pantallas.css`: Tareas, Calendario, Diario, diálogo de tarea y pantallas en columna.
- `escritorio.js`: reúne `ronda1/comun.js` y `ronda1/c/c.js` y añade lo nuevo. Envuelve funciones de
  `app.js` (`render`, `filaTarea`, `pantallaTareas`, `pantallaDiario`, `abrirTeclado`). **Solo
  actúa a partir de 1024 px**: por debajo llama a las originales, así que a 390 px no hay ningún
  marcado de escritorio y el móvil es el de la 006. Al cruzar los 1024 px se vuelve a pintar.
- Todo el CSS que cambia el aspecto está dentro de `@media (min-width: 1024px)` (principio VI).
- `capturar.js`: todas las capturas y comprobaciones (Playwright MCP, `browser_run_code` con
  `filename`).

## Decisiones de la entrevista (ronda 2)

| | Decisión | Cómo se aplica |
|---|---|---|
| Q1 | Tareas como Hoy: columna principal con «Añadir tarea» y Vencidas / Hoy / Próximos días; carril de 290 px con «No finalizadas» y «Completadas recientemente» a partir de 1280 px, debajo entre 1024 y 1279 | `.tareas-principal`, `.tareas-carril` |
| Q2 | Sin filtros: los grupos ordenan | — |
| Q3 | El formulario de tarea (crear y editar) se abre en un diálogo centrado | `.hoja-tarea`, «Nueva tarea» / «Editar tarea», mismo contenido que el formulario del móvil. También desde Hoy y desde el día del calendario |
| Q4 | Calendario: el mes en la columna principal, celdas de unos 80 px con número y marcas (sin títulos); el día elegido en el carril de 290 px a partir de 1280, debajo entre 1024 y 1279 | `.cal-mes`, `.dia-lista`, `.celda { min-height: 80px }` |
| Q5 | Hoy elegido por defecto | Ya lo hace la 006 (`calDia: HOY`) |
| Q6 | Diario, izquierda: columna fija de 290 px con las flechas de semana, hoy y los días con nota (sin futuros), cada uno con fecha y extracto de dos líneas; hoy seleccionado al entrar | `.diario-izq` (`position: sticky`), `.dia-item`; el elegido, invertido como el día elegido del calendario |
| Q7 | «Ver notas anteriores» al pie de la columna izquierda; abre ahí la lista de semanas con «‹ Esta semana»; al elegir semana, la derecha sigue con el día que tenía | `izqAnteriores()` en `escritorio.js` |
| Q8 | Diario, derecha: fecha y estado de guardado arriba; el texto en el fondo «papel», a unos 68 caracteres; crece con la página; sin teclado simulado | `.diario-der { max-width: calc(68ch + 8px) }`, `.teclado-sim { display: none }`, `abrirTeclado` no actúa |
| Q9 | Todos los diálogos de 430 px, mismo contenido que en el móvil, sin asa, con ✕; Esc, ✕ y velo cierran; foco atrapado y de vuelta al que lo abrió; desplazamiento interno con 32 px de margen; velo sobre toda la ventana; **diálogo centrado en la ventana** | `comun.css` (`.hoja`), `escritorio.js` (sección 6) |
| Q10 | Ajustes y Error con barra lateral (Ajustes activo; Hoy activo en Error) y columna de 430 px centrada en el área de contenido; sin «‹ Hoy» en Ajustes | `[data-vista="ajustes"] .pantalla > .cabecera { display: none }` |
| Q11 | Repaso y Entrar sin barra lateral, columna de 430 px centrada en la ventana; portada del Repaso negra a todo el ancho; Entrar centrado también en vertical | `comun.css`, `.entrar { justify-content: center }` |
| Q12 | Estados extra: Hoy vacío, Tareas vacía y con plegables, Calendario sin conexión, Diario con nota larga y en notas anteriores, Repaso en sus tres pasos | Ver «Capturas» |

Además, por coherencia con lo ya decidido (no son decisiones nuevas):

- El **engranaje** se oculta en todas las cabeceras (Tareas, Calendario, Diario y Error usan la misma
  cabecera que Hoy), porque Ajustes está en la barra lateral.
- **Nombres y títulos de tarea** a dos líneas como máximo con «…» y `title` también en Tareas y
  Calendario, como en Hoy.
- **Hover** con fondo plano también en las celdas del calendario, los días del Diario, la nota del
  día y la barra «Añadir tarea».
- Los modos de la ficha (ver, editar, borrar) siguen dentro del mismo diálogo; la confirmación de
  borrar va dentro de la ficha, como en el móvil.
- **Foco al abrir un diálogo**: si tiene campos, el primero; si no, el propio diálogo (así el lector
  de pantalla lee el título y ningún botón queda marcado de antemano).

## Capturas

En `capturas/`, con el nombre `<pantalla o diálogo>-<tema>-<ancho>.png`.

- **Estado principal** (1024, 1280, 1366, 1440 y 1536 en claro; 1280 y 1440 en oscuro): `hoy`,
  `tareas`, `calendario`, `diario`, `ajustes`, `repaso`, `entrar`, `error`; diálogos `dlg-ficha`,
  `dlg-nuevo-habito`, `dlg-tarea-nueva`, `dlg-tarea-editar`, `dlg-vencidas` (tres vencidas),
  `dlg-cerrar-sesion`.
- **Estados extra** (1024 y 1280 en claro; 1280 en oscuro): `hoy-vacio`, `tareas-vacia`,
  `tareas-plegables`, `calendario-sin-conexion`, `diario-larga`, `diario-anteriores`,
  `repaso-pregunta`, `repaso-fin`, `dlg-ficha-editar`, `dlg-ficha-borrar`, `dlg-vencidas-1`,
  `dlg-vencidas-reprogramar`, `dlg-tarea-dia` (día 15 del calendario → «Añadir»).
- **390×844** en claro de cada pantalla y diálogo principal (`*-claro-390.png`).

Para revisar primero: `tareas-claro-1280`, `tareas-claro-1024`, `calendario-claro-1280`,
`calendario-claro-1024`, `diario-claro-1280`, `diario-anteriores-oscuro-1280`,
`dlg-tarea-editar-claro-1280`, `dlg-ficha-claro-1280`, `ajustes-claro-1280`, `entrar-claro-1280`,
`repaso-claro-1440`.

## Comprobaciones (última pasada de `capturar.js`)

| Comprobación | Resultado |
|---|---|
| Desplazamiento horizontal y zonas < 44×44 en las 14 vistas principales × 7 tamaños y las 13 extra × 3 | **Ninguno**. Las chips miden 40 px a la vista y su `::after` lleva la zona táctil a 44 px, igual que en la 006 y en la app (`saas/src/app/tablero.css`); el comprobador lo tiene en cuenta |
| Diálogos a partir de 1024 px | 430 px de ancho, centrados en la ventana y con al menos 32 px de margen arriba y abajo, en todos |
| 390×844, claro y oscuro, página entera | **52 de 52 idénticas píxel a píxel** al prototipo de la 006 (con animaciones detenidas: la de `repaso/fin` hace que la propia 006 no salga igual dos veces) |
| Teclado a 1280: editar tarea, nueva tarea, ficha (abierta con Enter), nuevo hábito, tarea desde Hoy, tarea del día, cerrar sesión | En todos: el foco entra en el diálogo, el Tab no sale, Esc cierra y el foco vuelve al control que lo abrió |
| Tarea desde el día 15 del calendario | Fecha «Mar 15 dic» marcada y botón «Añadir tarea» |
| Orden del Tab a 1024 y 1280 | Tareas: principal → carril. Calendario: mes → día. Diario: días → texto. Igual que el orden visual |
| Errores de JavaScript | Ninguno |

## Pendiente para la spec y el plan

- En la app, el formulario de tarea se pinta **en la lista** en el móvil y **en un diálogo** en
  escritorio. En el mockup lo decide `escritorio.js` según el ancho; en la app no puede depender de
  JavaScript al pintar en el servidor, así que habrá que renderizar las dos piezas y ocultar la que no
  toca con `display: none` (como «Nuevo hábito» y «Archivados» en Hoy), o abrir el diálogo solo al
  hacer clic.
- Lo mismo con el Diario: en escritorio es una vista compuesta (semana + día) que en el móvil son
  rutas distintas. Habrá que decidir en el plan cómo se reparten las rutas (`/diario`,
  `/diario/[fecha]`…) para que las dos vistas usen las mismas.
- Los diálogos atrapan el foco y lo devuelven con código propio del mockup; en la app conviene usar
  `<dialog>` con `showModal()` o una pieza probada.

## Dudas abiertas

- **«Añadir tarea para este día…» en el carril del Calendario**: a 1280 px y más, el texto de ejemplo
  se corta («Añadir tarea para est…») porque el carril mide 290 px y el botón «Añadir» ocupa su
  sitio. No lo he cambiado (mismo contenido que el móvil). Opciones: dejarlo, acortar el texto en
  escritorio («Añadir tarea…») o dejar solo el botón. Ver `calendario-claro-1280`.
- **Carril de Tareas a 1280 px o más**: con los dos plegables cerrados, el carril es corto y queda
  hueco debajo (`tareas-claro-1280`). Es lo acordado en Q1-B; lo señalo por si se prefiere otra cosa.
- **Repaso a 1440×900**: la columna de 430 px a pantalla completa deja el botón «Empezar» muy abajo
  y lejos del texto (`repaso-claro-1440`). Es la columna móvil tal cual (Q11).
- **Día elegido en el Diario**: lo he marcado invertido (fondo de texto), como el día elegido del
  calendario. Es una consecuencia de reutilizar ese estilo, no una decisión de la entrevista.
