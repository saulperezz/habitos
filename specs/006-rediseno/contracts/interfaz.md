# Contrato: interfaz (pantallas, rutas y comportamiento)

**Funcionalidad**: `006-rediseno` · **Referencia visual**: `mockups/app/` y `mockups/capturas/ronda2/`

La estética sale de los tokens (research D1–D3). Este contrato fija qué pantalla y qué estado
corresponde a cada captura, y el comportamiento que no se ve en una imagen.

## 1. Estructura común

- **Sin cabecera global.** Cada pantalla lleva su `.cabecera` (46 px = `--cabecera-h`): la fecha o
  el título, y el botón de Ajustes (44×44) envuelto en `NeedsConnection` (FR-007: Hoy, Tareas,
  Calendario y la semana del Diario; la vista de día lleva ‹ y la fecha). Arriba hay una franja fija
  del color del fondo de alto `env(safe-area-inset-top)` (`.franja-sup`), para que el contenido no
  pase bajo la isla dinámica.
- **Barra inferior** (`bottom-nav.tsx`):
  - es negra (`bg-tinta`) y mide 60 px más la zona segura;
  - tiene 4 pestañas, Hoy, Tareas, Calendario y Diario, y la activa lleva la pastilla amarilla;
  - Calendario sin conexión se ve `.apagado` con «Necesita conexión».
- **Estado de red** (`PastillaEstado`): «Sin conexión», «Sincronizando…» o «N cambios pendientes»,
  bajo la cabecera (capturas `14`, `15`).
- **Avisos breves** (`AvisoBreve`): fijos sobre la barra. Los usan los descartes de la 005 (`16`) y
  «Deshacer» al archivar (`23`).
- **`html[data-escribiendo]`**: oculta (`visibility: hidden`) la barra, los avisos y la pastilla
  (research D10).
- **Hojas** (`HojaInferior`, un `<dialog>`): velo, asa y esquinas de 28 px, y suben con
  `--duracion-hoja`. Se cierran con un botón, tocando fuera, deslizando desde el asa o con Esc; el
  motivo llega a `onCerrar`.
- **Temas**: claro u oscuro según `prefers-color-scheme`.

## 2. Pantallas y capturas

| Captura | Ruta / estado | Notas |
|---|---|---|
| `01`, `02` | Cualquier pantalla al abrir, con 1 o 3 vencidas | `VencidasHoja` (§3) |
| `03` | Hoja de vencidas tras «Todavía no» | Hoy, Mañana y Otro día (`input type=date min=hoy`) |
| `10` | `/today` con 6 hábitos y 3 marcados | Marcador «3/6» (`text-cifra`), barra de progreso, tarjeta del repaso si toca, filas, «Tareas de hoy» con «Ver todas» |
| `11` | — | Variante B (baldosas) **no se implementa**; la aprobada es la A |
| `12` | `/today` con todo hecho | Estado «todo hecho» del prototipo |
| `13` | `/today` sin hábitos | Estado vacío con sugerencias y «Nuevo hábito» |
| `14`, `15`, `16` | `/today` sin conexión, sincronizando, cambio descartado | Mismo comportamiento que la 005 |
| `17` | `/today`, sección «Archivados» desplegada | Recuperar o borrar |
| `20`–`23` | Ficha del hábito (hoja) | Ver, editar, confirmar borrado con «Archivar» como alternativa, aviso «Deshacer» |
| `24` | Nuevo hábito (hoja) | Nombre (40) y descripción (120) |
| `30`–`32` | `/review` | Pantalla completa sin barra: inicio, pregunta («Sí, cumplido» / «Saltar», «N de M»), fin con resumen |
| `40`–`44` | `/tasks` | Lista, crear, edición en línea, plegables «No finalizadas» y «Completadas recientemente», vacía («Nada pendiente. ¡Bien hecho!») |
| `50`–`52` | `/calendar` | Mes con marcas de tareas y nota, día seleccionado (pendientes y no finalizadas), bloqueo sin conexión |
| `60` | `/notes` | Hoy en vista de día |
| `61` | `/notes?vista=semana` | Semana como texto corrido |
| `62`, `63` | `/notes` con teclado abierto, nota larga | Barra oculta, cursor con 2 líneas de margen |
| `64` | `/notes?d=<futuro>` | «Aún no ha llegado» |
| `65` | `/notes?w=<lunes pasado>` | Semana pasada |
| `66` | `/notes?vista=anteriores` | Lista de semanas |
| `70`–`73` | `/settings` | Normal, avisos activados, sin conexión (atenuado + «Necesita conexión»), confirmar cierre de sesión |
| `80`, `81` | `/login` | Entrar y error de entrada |
| `82` | `error.tsx` del grupo `(app)` | Pantalla de error |

## 3. Hoja de tareas vencidas

Ver research D8.

- **Título**:
  - con varias, «Tareas vencidas» y «N de M» con puntos;
  - con una, «Tienes una tarea vencida», sin progreso.
- **Tarjeta**: título de la tarea, cuándo vencía y «¿La terminaste?».
- **Botones**:
  - «Sí»;
  - «No la terminé»;
  - «Todavía no», que despliega Hoy, Mañana y Otro día;
  - «Ahora no, decidiré luego».
- Tras cada respuesta pasa a la siguiente, y tras la última se cierra sin aplazar.
- Nunca se abre mientras el editor del Diario tiene el foco; espera a que se salga del Diario.
- **Cierre a medias**: cualquier cierre sin haber respondido todas aplaza la hoja (FR-033).
  - Cuenta también ocultar la página con la hoja abierta.
- **Zonas táctiles**: todos los botones miden al menos 44 px de alto. Una respuesta es un toque, y
  «Otro día» son tres (SC-006).

## 4. Hoy

- **`Fila`**: el círculo (botón, `aria-pressed`, 60 px de ancho) marca o desmarca. El nombre
  (botón) abre la ficha. La racha (`text-racha`) va a la derecha. La descripción no se ve en la
  lista.
- **Marcar**: la fila entera pasa a `bg-hecho` en menos de 100 ms (optimista con `escribir()`).
  - El marcador y la barra se actualizan.
  - Si con eso quedan todos hechos y hoy es el día del repaso, la tarjeta del repaso desaparece y
    no vuelve aunque se desmarque.
- **Tareas de hoy**: pendientes con fecha hasta hoy. Las vencidas se destacan con la etiqueta en
  peligro del prototipo. El cuadro (26 px, en una zona de 56 px) completa la tarea.
- **Al final**: «Nuevo hábito», en una fila con borde discontinuo, y «Archivados», plegable.
- Con 6 hábitos, el título de la primera tarea de hoy se ve sin desplazar a 360×780 y 390×844
  (SC-003).

## 5. Tareas

- **Pendientes**: en el orden actual, con fecha y hora. Las vencidas van destacadas.
- **Crear**: con la barra «Nueva tarea» del prototipo, que despliega título, nota, fecha y hora.
- **Editar**: tocar el título edita en línea (`41`, `42`); se guarda al pulsar «Guardar» y al salir
  del campo.
- **«No finalizadas»**: plegable, con las 20 más recientes. Cada una tiene «Reabrir» (vuelve a
  pendientes con su fecha y hora) y borrar.
- **«Completadas recientemente»**: plegable, con las 20 más recientes, como ahora.

## 6. Diario

Ver research D10 y `mockups/diario-implementacion.md`.

- **Vista de día**:
  - Cabecera fija con la fecha (`text-lg`), ‹ volver a la semana y el estado de guardado debajo,
    discreto.
  - El campo no tiene recuadro y el hueco táctil que queda debajo pone el cursor al final.
  - El placeholder solo aparece en hoy.
- **Semana**: texto corrido, cada nota con solo su fecha encima.
  - No salen los días sin nota (salvo hoy) ni los futuros.
  - Se navega con ‹ › y con «Ver notas anteriores».
- **Día pasado**: se edita directamente, sin «Editar/Hecho».
- **Día futuro**: muestra «Aún no ha llegado» y no tiene campo.
- **Garantías**:
  - con el teclado abierto, la barra nunca se ve;
  - el cursor queda a unas 2 líneas sobre el teclado;
  - si se arrastra para releer, la vista no se devuelve al cursor hasta que se escribe o se mueve
    el cursor.

## 7. Repaso

- Pantalla completa, sin barra inferior ni cabecera común. La barra y la pastilla se ocultan según
  la ruta, desde el layout.
- Pregunta **solo** por los hábitos sin marcar del día del repaso: «N de M», con los botones «Sí,
  cumplido» (negro) y «Saltar».
- **Fin**: el resumen cuenta los marcados de antes como hechos (FR-051).
- **Sin hábitos por preguntar**: el repaso ya está hecho por el disparador, y la pantalla muestra
  el fin directamente.
- Sin conexión sigue necesitando conexión (005).

## 8. Ajustes, Entrar y error

- **Ajustes**, en tarjetas:
  - Cuenta (correo y cerrar sesión).
  - Avisos (activar y aviso de prueba).
  - Repaso (hora y activado) y zona horaria.
  - Copia de seguridad (exportar e importar, con el recordatorio en amarillo).
  - Borrar cuenta.
- **Ajustes sin conexión**: la página se abre desde la caché. Todo lo que necesita red se ve
  `.apagado` con «Necesita conexión»; cerrar sesión, como en la 005.
- **Entrar y error**: «Mis Hábitos» y la estética del prototipo. Los mensajes de error van en
  `.error-campo`.
