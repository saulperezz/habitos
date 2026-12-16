# Vista de escritorio · ronda 2: todas las pantallas y diálogos

Rama `007-vista-escritorio`. Diseño estático, antes de la especificación. Parte de la **dirección C**
aprobada en la ronda 1 (Hoy) y añade Tareas, Calendario, Diario, **Repaso y Ajustes** con vista de
escritorio; Entrar y Error como columna móvil centrada; y todos los diálogos. La marca, los tokens y
las medidas del móvil no cambian.

> **Ronda 2b (2026-12-17)**: tras revisar la ronda 2, Repaso y Ajustes pasan a tener vista de
> escritorio propia (antes eran columna móvil centrada). Ver «Decisiones de la ronda 2b». Tareas,
> Calendario y Diario se quedan como estaban, salvo el texto del carril del Calendario.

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
- `pantallas.css`: Tareas, Calendario, Diario, Ajustes, Repaso, diálogo de tarea y pantallas en
  columna.
- `escritorio.js`: reúne `ronda1/comun.js` y `ronda1/c/c.js` y añade lo nuevo. Envuelve funciones de
  `app.js` (`render`, `filaTarea`, `pantallaTareas`, `pantallaDiario`, `pantallaRepaso`,
  `abrirTeclado`). **Solo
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
| Q10 | ~~Ajustes~~ y Error con barra lateral (Hoy activo en Error) y columna de 430 px centrada en el área de contenido. Ajustes: **sustituido en la ronda 2b** (vista propia); se mantiene que no lleva «‹ Hoy» | `[data-vista="ajustes"] .pantalla > .cabecera { display: none }` |
| Q11 | ~~Repaso~~ y Entrar sin barra lateral, columna de 430 px centrada en la ventana; Entrar centrado también en vertical. Repaso: **sustituido en la ronda 2b** (vista propia, sigue sin barra lateral) | `comun.css`, `.entrar { justify-content: center }` |
| Q12 | Estados extra: Hoy vacío, Tareas vacía y con plegables, Calendario sin conexión, Diario con nota larga y en notas anteriores, Repaso en sus tres pasos | Ver «Capturas» |

## Decisiones de la ronda 2b (Repaso, Ajustes y textos)

| | Decisión | Cómo se aplica |
|---|---|---|
| — | Repaso y Ajustes tienen vista de escritorio propia; Entrar y Error siguen como columna centrada | — |
| Q1 | La lista del Repaso tiene **todos los hábitos del día**: hecho (marcado antes en Hoy o «Sí, cumplido»), saltado, actual y pendiente. Como en la app real, solo se pregunta por los que no estaban marcados, y el contador cuenta esas preguntas («2 de 3») | `listaRepaso()` y `preguntas()` en `escritorio.js`. El prototipo de la 006 preguntaba por los seis; en escritorio se sigue a la app (`saas/…/review-flow.tsx`) |
| Q2 | Filas compactas en el lenguaje de Hoy: hecho = fila amarilla con ✓; saltado = círculo vacío, nombre en gris y «Saltado»; pendiente = círculo vacío; actual = borde de 2 px y negrita. Solo informa: no son botones | `.repaso-lista` |
| Q3 | 1120 px como máximo, centrado en la ventana; arriba el contador y el ✕; debajo, lista (290 px) y pregunta, centradas en vertical; sin la barra de segmentos | `.repaso-esc`, `.repaso-zonas` |
| Q4 | Pregunta a 3 rem (el tamaño de «Mis Hábitos» en Entrar); antetítulo y descripción igual que en el móvil, la descripción a unos 60 caracteres | `.repaso-esc .repaso-cuerpo h1` |
| Q5 | «Sí, cumplido» y «Saltar» justo debajo del texto (24 px), uno al lado del otro, iguales, 430 px entre los dos; el aviso de conexión debajo | `.repaso-esc .repaso-botones` |
| Q6 | La **portada usa las mismas dos zonas**: la lista a la izquierda (los hechos marcados, ninguno actual) y, a la derecha, fecha, «Es hora del repaso» a 3 rem, descripción y, a 24 px, «Empezar» y «Ahora no». La derecha no repite la lista. Al empezar, la lista se queda quieta y solo cambia la derecha | Portada negra a todo el ancho; filas sin hacer en tinta |
| Q7 | Final con las mismas dos zonas: la lista con los estados finales (ninguno actual); a la derecha «El repaso de hoy ya está hecho», «X de 6 cumplidos» y, debajo, «Volver a Hoy» y «Repetir el repaso», sin las pastillas de resultado | — |
| Q8 | **Sin atajos propios**: el foco va a «Sí, cumplido» en cada pregunta, así Enter = sí y Tab + Enter = saltar | `render()` en `escritorio.js` |
| Duda final | En la pantalla final, el foco va a «Volver a Hoy», igual que a «Sí, cumplido» en cada pregunta. Solo a partir de 1024 px | `render()` en `escritorio.js` |
| Q9 | Ajustes con barra lateral y tarjetas en dos columnas rellenas por columnas, desde 1024 px: izquierda Cuenta, Repaso diario y Avisos; derecha Copia de seguridad y Zona peligrosa. Título arriba, pastilla de red debajo, 1120 px como máximo | `.ajustes-izq`, `.ajustes-der` |
| Q10 | Textos que no dependen del dispositivo, los de la app real: Avisos «Recibe un aviso a las 21:30 si aún no has hecho el repaso.» / «Avisos activados en este dispositivo»; cerrar sesión «…en este dispositivo…». Solo la copia cambia según el dispositivo: iPhone y iPad «…guardar en Archivos o iCloud.»; los demás «Se descarga un archivo en tu carpeta de descargas. Guárdalo en un lugar seguro.» «Para recibir avisos en iPhone…» solo en iOS sin instalar | `textosDispositivo()` en `escritorio.js`, solo a partir de 1024 px |
| Q11 | «Añadir tarea…» solo en el carril del Calendario (≥ 1280 px); entre 1024 y 1279, el texto completo, que cabe | `calendario()` en `escritorio.js` |
| Duda 2 | El hueco bajo el carril de Tareas con los plegables cerrados se queda | — |
| Duda 4 | Día elegido del Diario invertido, como en el calendario | — |

**El móvil también debe decir «este dispositivo»** (en la app ya lo dice). En el prototipo de la 006
pone «iPhone»; aquí no se cambia por debajo de 1024 px para que el 390 siga idéntico al de la 006.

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
- **Botones de la copia de seguridad a 1024 px**: la columna de Ajustes mide 10 px menos que la
  tarjeta del móvil y «Exportar copia» y «Traer datos» se partían en dos líneas. En escritorio no se
  corta su texto, así que pasan a una línea cada uno (la fila ya tenía `flex-wrap`). A 1280 o más
  van juntos.
- **Repaso, ejemplo al entrar en `#repaso/pregunta`**: con los datos de ejemplo hay tres preguntas
  (Meditar, Inglés y Pantallas); entrando directamente se ve la segunda con la primera saltada, para
  mostrar los cuatro estados. Desde «Empezar» se empieza por la primera.

## Capturas

En `capturas/`, con el nombre `<pantalla o diálogo>-<tema>-<ancho>.png`.

- **Estado principal** (1024, 1280, 1366, 1440 y 1536 en claro; 1280 y 1440 en oscuro): `hoy`,
  `tareas`, `calendario`, `diario`, `ajustes`, `repaso`, `entrar`, `error`; diálogos `dlg-ficha`,
  `dlg-nuevo-habito`, `dlg-tarea-nueva`, `dlg-tarea-editar`, `dlg-vencidas` (tres vencidas),
  `dlg-cerrar-sesion`.
- **Estados extra** (1024 y 1280 en claro; 1280 en oscuro): `hoy-vacio`, `tareas-vacia`,
  `tareas-plegables`, `calendario-sin-conexion`, `diario-larga`, `diario-anteriores`,
  `repaso-pregunta`, `repaso-fin`, `dlg-ficha-editar`, `dlg-ficha-borrar`, `dlg-vencidas-1`,
  `dlg-vencidas-reprogramar`, `dlg-tarea-dia` (día 15 del calendario → «Añadir»), `ajustes-avisos`
  (ronda 2b).
- **Ronda 2b**: se han vuelto a capturar solo las vistas que cambian: `repaso`, `ajustes`,
  `dlg-cerrar-sesion` y `calendario` (matriz completa); `repaso-pregunta`, `repaso-fin`,
  `ajustes-avisos` y `dlg-tarea-dia` (extra). El resto son de la ronda 2 y no cambian.
- **390×844** en claro de cada pantalla y diálogo principal (`*-claro-390.png`).

Para revisar primero (ronda 2b): `repaso-claro-1280`, `repaso-pregunta-claro-1280`,
`repaso-fin-claro-1280`, `repaso-pregunta-oscuro-1280`, `repaso-claro-1024`, `ajustes-claro-1280`,
`ajustes-claro-1024`, `ajustes-avisos-oscuro-1280`, `calendario-claro-1280`.

## Comprobaciones de la ronda 2b

| Comprobación | Resultado |
|---|---|
| Desplazamiento horizontal y zonas < 44×44 en `repaso`, `ajustes`, `dlg-cerrar-sesion`, `calendario` (× 7 tamaños) y `repaso-pregunta`, `repaso-fin`, `ajustes-avisos`, `dlg-tarea-dia` (× 3) | **Ninguno** |
| 390×844, claro y oscuro, las 27 rutas | **54 de 54 idénticas píxel a píxel** a la 006 en la última pasada. En una pasada anterior salió distinta `dlg-vencidas-1` en oscuro: repetida cuatro veces, la ronda 2 salió idéntica las cuatro, y la propia 006 una vez salió distinta de sí misma (inestabilidad del prototipo, no del escritorio) |
| Repaso con teclado | Portada: Beber, Caminar y Leer hechos; el resto pendiente. Tras «Empezar», «1 de 3 Meditar», «2 de 3 Inglés», «3 de 3 Pantallas», siempre con el foco en «Sí, cumplido». Enter, Tab + Enter y Enter → final «5 de 6 cumplidos», con Inglés como saltado. La lista no se mueve al empezar |
| Tab en Ajustes a 1024 y 1280 | Cuenta → Repaso diario → Avisos → Copia de seguridad → Zona peligrosa (izquierda entera, luego derecha) |
| «Añadir tarea…» del Calendario | 1024: texto completo, cabe (205 de 598 px). 1280 y 1440: «Añadir tarea…», cabe (106 de 148 px) |
| Lo de la ronda 2 (diálogos con teclado, orden del Tab en Tareas, Calendario y Diario) | Igual: todo bien |
| Errores de JavaScript | Ninguno |

## Comprobaciones de la ronda 2 (sin cambios)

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

- **Repaso**: la app real ya pregunta solo por los hábitos sin marcar; el prototipo de la 006 no. Si
  el móvil se rehace, conviene igualarlo.
- **Foco en el Repaso también en el móvil**: llevar a la spec que el foco vaya a «Sí, cumplido» en
  cada pregunta y a «Volver a Hoy» en el final también por debajo de 1024 px. En estos mockups solo
  se hace en escritorio, para no tocar el móvil de la 006.
- **Textos según el dispositivo**: la copia de seguridad necesita saber si es iPhone o iPad
  (`export-backup.tsx` ya lo detecta); los demás textos son iguales en todos.

## Dudas abiertas

Las de la ronda 2 están resueltas (ronda 2b): «Añadir tarea…» en el carril; el hueco bajo el carril
de Tareas se queda; el Repaso tiene vista propia con «Empezar» junto al texto; el día elegido del
Diario, invertido.

Ninguna. **Los mockups de escritorio quedan aprobados (2026-12-17).**
