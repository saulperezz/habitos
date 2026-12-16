# Contrato: interfaz de escritorio (marco, pantallas, diálogos y teclado)

**Funcionalidad**: `007-vista-escritorio` · **Referencia visual**: `mockups/escritorio/ronda2/`
(`capturas/`) y, para Hoy, `mockups/escritorio/ronda1/c/` · **Decisiones**: [research.md](../research.md)

Este contrato fija qué marcado, clases y comportamiento tiene cada pantalla a partir de 1024 px, y
qué **no** puede cambiar por debajo. Los nombres de clase son los de los mockups, para que la
comparación sea directa.

## 1. Reglas comunes

| Regla | Contrato |
|---|---|
| Puntos de corte | `lg` = 1024 px (escritorio), `xl` = 1280 px (carril). En `@theme` en px; en JavaScript, `ESCRITORIO` y `CARRIL` de `src/lib/escritorio.ts` (D1) |
| CSS de escritorio | Solo en `src/app/escritorio.css` dentro de `@media (min-width: 1024px \| 1280px)`, o con `lg:`/`xl:`. Fuera de las media queries, solo `display: none` (marcado propio) y `display: contents` (envoltorios nuevos). Lo vigila `tests/escritorio-css.test.ts` (D2) |
| Marcado propio del escritorio | `display: none` por debajo de 1024 px: no se ve, no entra en el Tab, no lo lee el lector de pantalla (FR-002) |
| 431–1023 px | Vista móvil en la columna de 430 px centrada, con barra inferior (FR-003). Ninguna regla nueva actúa en ese tramo |
| 360–430 px | Igual que en `master`, píxel a píxel, salvo el foco del Repaso (FR-004, FR-081). Lo vigila `e2e/movil-capturas.spec.ts` |
| Tokens | Los de la 006. Solo medidas de distribución nuevas: `--ancho-lateral` 220, `--ancho-contenido` 1120, `--margen-escritorio` 32, `--hueco-columnas` 28, `--ancho-carril` 290, `--ancho-racha` 64 (FR-005) |
| Zonas y foco | 44×44 px como mínimo; foco con el anillo actual (`:focus-visible`); sin atajos propios (FR-006, FR-007) |
| Hover | Cambio de fondo plano, solo dentro de `@media (hover: hover)` (FR-008) |
| Zonas seguras | `--zona-sup` y `--zona-inf` valen `0px` desde 1024 px; `.franja-sup` oculta (FR-009) |

## 2. Marco (layout de `(app)`)

Orden del DOM dentro del layout (el móvil no cambia: lo nuevo está oculto):

```text
<a class="saltar">Saltar al contenido</a>      ← nuevo, solo ≥1024, salvo en /review
<nav class="lateral" aria-label="Principal">  ← nuevo, solo ≥1024, salvo en /review
<div class="franja-sup">                       ← oculto ≥1024
<main class="pantalla">…</main>
<div class="avisos">                           ← ≥1024: abajo, centrado en el área de contenido
<nav class="barra" aria-label="Principal">     ← oculto ≥1024
```

| Elemento | ≥ 1024 px |
|---|---|
| `.lateral` | Fija a la izquierda, 220 px, superficie con línea a la derecha. «Mis Hábitos» (texto), Hoy, Tareas, Calendario, Diario; Ajustes al pie separado. Activa: pastilla amarilla en el icono y `aria-current="page"`. Calendario sin conexión: apagado con «Necesita conexión» visible (FR-010 a FR-013) |
| Cabeceras | Sin el engranaje de Ajustes (`.cabecera a[href="/settings"]`) (FR-012) |
| `main.pantalla` | Hasta 1120 px de contenido + 32 px de margen a cada lado, centrado a la derecha de la barra (FR-014) |
| `.avisos` | Abajo (24 px) y centrados en el área de contenido; en `/notes`, sobre la columna izquierda (D14) |
| Pastilla de red | Donde está: bajo la cabecera de cada pantalla (FR-015) |
| Cambio de pantalla desde la barra | El foco se queda en el enlace pulsado (FR-017) |

**«Saltar al contenido»** (FR-016, FR-018): primer elemento del Tab desde 1024 px; invisible hasta
tener el foco; con el foco, arriba a la izquierda, por encima de todo y con el anillo normal. Enter
→ el foco pasa al primer `h1` visible de `main` (`tabindex="-1"`). Hoy pasa su fecha a `h1` (D5).

## 3. Pantallas

En cada fila, «DOM» es el orden del marcado, que es también el del Tab y el visual.

| Pantalla | ≥ 1024 px | ≥ 1280 px | DOM / Tab | Captura |
|---|---|---|---|---|
| Hoy | Franja (`.bloque-resumen`: marcador + repaso); hábitos (`.bloque-habitos`, dos columnas si su ancho ≥ 600 px, rellenas por columnas); `.gestionar-escritorio`; tareas de hoy debajo | Tareas de hoy en el carril de 290 px | Cabecera → franja → hábitos (columna izquierda, luego derecha) → gestionar → tareas | `hoy-*`, `hoy-vacio-*`, `ronda1/c/capturas/hoy-*` |
| Tareas | `.tareas-principal` (barra «Añadir tarea» y grupos Vencidas, Hoy, Próximos días, Sin fecha); `.tareas-carril` (plegables) debajo | Carril a la derecha; el hueco bajo el carril se queda | Principal → carril | `tareas-*`, `tareas-vacia-*`, `tareas-plegables-*` |
| Calendario | `.cal-mes` (celdas de 80 px, número y marcas); `.dia-lista` debajo | Día en el carril; sin conexión, el mes a todo el ancho | Mes → día | `calendario-*`, `calendario-sin-conexion-*` |
| Diario | `.diario-escritorio`: columna izquierda de 290 px fija (`sticky`) + derecha a `68ch + 8px` que crece con la página | — | Días → texto | `diario-*`, `diario-larga-*`, `diario-anteriores-*` |
| Repaso | Sin barra lateral; `.repaso-esc` de 1120 px centrado en la ventana: contador y ✕; `.repaso-zonas`: lista (290 px) y zona derecha centradas en vertical; sin segmentos | — | ✕ → zona derecha (la lista no es interactiva) | `repaso-*`, `repaso-pregunta-*`, `repaso-fin-*` |
| Ajustes | Título, pastilla, `.ajustes-izq` (Cuenta, Repaso diario, Avisos) y `.ajustes-der` (Copia de seguridad, Zona peligrosa); sin «‹ Hoy»; botones de la copia sin partir | Los dos botones de la copia, juntos | Izquierda entera → derecha | `ajustes-*`, `ajustes-avisos-*` |
| Entrar | Sin barra lateral; columna de 430 px centrada en la ventana, también en vertical | — | Igual que el móvil | `entrar-*` |
| Error | Con barra lateral (activa la pestaña de la ruta); columna de 430 px centrada en el área de contenido | — | Igual que el móvil | `error-*` |

Detalles por pantalla:

- **Hoy** (FR-020 a FR-026): `--filas-habitos` = ⌈n/2⌉ en la lista; nombres y títulos de tarea a
  dos líneas con «…» y `title`; racha de 64 px como mínimo. «Nuevo hábito» y «Archivados» en dos
  copias con estado compartido (D9). El carril tiene «Añadir tarea», que abre el diálogo de tarea.
- **Calendario** (FR-034): la barra del día dice «Añadir tarea…» desde 1280 px y «Añadir tarea para
  este día…» entre 1024 y 1279 px (dos `input`, uno visible) (D11).
- **Diario**: rutas en [rutas-diario.md](rutas-diario.md). La derecha tiene arriba la fecha y el
  estado de guardado; sin el «‹» de la vista de día (la semana ya está a la izquierda). Un solo
  `useNoteSaver` por página (D12).
- **Repaso** (FR-050 a FR-053, FR-081): lista con hecho (fila amarilla con ✓), saltado (círculo
  vacío, nombre gris, «Saltado»), actual (borde de 2 px, negrita, `aria-current="step"`) y
  pendiente. Portada: fecha, «Es hora del repaso» a 3 rem, descripción y, 24 px debajo, «Empezar» y
  «Ahora no». Pregunta: nombre a 3 rem, descripción a 60ch, «Sí, cumplido» y «Saltar» iguales en
  430 px. Final: «El repaso de hoy ya está hecho», «X de N cumplidos», «Volver a Hoy» y «Repetir el
  repaso».
- **Ajustes** (FR-061): texto de la copia en escritorio según `isIOS()`: iOS → «…guardar en Archivos
  o iCloud.»; los demás → «Se descarga un archivo en tu carpeta de descargas. Guárdalo en un lugar
  seguro.». Por debajo de 1024 px, el texto de siempre (D16).

## 4. Diálogos (FR-070 a FR-073)

Todas las hojas son la misma `HojaInferior` (`<dialog>` con `showModal()`):

| Aspecto | < 1024 px (sin cambios) | ≥ 1024 px |
|---|---|---|
| Forma | Hoja inferior con asa | 430 px, centrada en la ventana, esquinas en los cuatro lados, sin asa, con ✕ |
| Alto | Hasta la zona segura superior | Hasta `100dvh − 64px` (32 px arriba y abajo), desplazamiento interno |
| Velo | Toda la ventana | Toda la ventana, barra lateral incluida |
| Cerrar | Botón, tocar fuera, deslizar, Esc | ✕, velo (también por debajo de la caja), Esc |
| Foco al abrir | Como ahora (`autoFocus` del formulario) | Primer campo; si no hay, el propio diálogo (ningún botón marcado) |
| Foco dentro | Atrapado (nativo) | Atrapado (nativo) |
| Foco al cerrar | Vuelve al que la abrió | Vuelve al que la abrió; si ya no se ve, al equivalente visible (`data-abre`) o al `h1` |
| Cruzar 1024 px abierta | Sigue abierta; solo cambia la forma | Ídem |

Hojas afectadas: ficha del hábito (ver, editar, confirmar borrado), nuevo hábito, confirmar borrado
de un archivado, tareas vencidas, cerrar sesión y el diálogo de tarea nuevo.

**Diálogo de tarea** (`DialogoTarea`, FR-031, FR-062, FR-063): solo existe abierto y desde 1024 px.
Título «Nueva tarea» o «Editar tarea», mismos campos y validaciones que el formulario del móvil. Se
abre desde la barra de Tareas, «Añadir tarea» del carril de Hoy, la barra del día del calendario
(con esa fecha) y el título de una tarea. Al cruzar los 1024 px con el formulario abierto, pasa de la
lista al diálogo o al revés con el mismo borrador; desde el carril de Hoy, sigue como hoja inferior
(D8).

## 5. Estado compartido y atributos

| Nombre | Dónde | Para qué |
|---|---|---|
| `useBorrador(clave)` | `src/lib/borradores.ts` | Borradores de «Nueva tarea», «Editar tarea» y «Nuevo hábito» compartidos por la pieza del móvil y la del escritorio (D7); ver [data-model.md](../data-model.md) |
| `data-abre="<qué>"` | Botones que abren una hoja | Devolver el foco al equivalente visible tras cruzar el ancho (D6) |
| `html[data-escribiendo]` | `TecladoDiario` (006) | Sin cambios: oculta barra inferior, avisos y pastilla mientras se escribe en el Diario |
| `html[data-teclado]` | `TecladoDiario` (nuevo) | Hay teclado en pantalla. Desde 1024 px, sin él, `data-escribiendo` no oculta nada (FR-048); con él, rige la regla del móvil. Por debajo de 1024 px ninguna regla lo lee (D13) |

## 6. Lo que no cambia

Rutas, API `/api/v1`, Server Actions, base de datos, `public/sw.js`, `sin-conexion.html`, la cola y el
*overlay* de la 005, `use-note-saver.ts`, la lógica de la hoja de vencidas y la app antigua (D19).
