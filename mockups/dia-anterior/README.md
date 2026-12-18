# 008 · Día anterior: mockups

Rama `008-dia-anterior`. Diseño estático, antes de la especificación. Tres formas de pasar de Hoy a
Ayer (A, B y C), la ficha con las rachas bien calculadas y el día del Calendario con los hábitos de
solo lectura. Estética «Tablero», tokens sin cambios, móvil primero, con la vista de escritorio de
la 007. El fallo de las rachas está diagnosticado en [`racha-diagnostico.md`](racha-diagnostico.md).

## Cómo verlo

Abre `index.html`. `?tema=claro|oscuro`; `?carril=texto|atenuado` (escritorio, Ayer);
`?medir=1` (marca el control con una línea discontinua). Las rutas:

| Ruta | Qué enseña |
|---|---|
| `#hoy/base` | Hoy de la 006 con estos datos, sin control (referencia para medir el espacio) |
| `#hoy/A-hoy`, `#hoy/B-hoy`, `#hoy/C-hoy` | Hoy con cada opción. «Menjar»: el 17 sin marcar, el 18 pendiente → racha **0** |
| `#hoy/A-ayer`, `B-ayer`, `C-ayer` | Ayer (17). «Menjar» sin marcar: el día que se ve, pendiente, no corta → racha **3** |
| `#hoy/A-ayer-marcado`, … | Ayer con «Menjar» marcado el 17 → racha **4** |
| `#hoy/A-hoy-despues`, … | Hoy con el 17 y el 18 marcados → racha **5** |
| `#ficha/antes`, `hoy-marcado`, `despues` | Ficha de «Menjar»: **0 y 3** · **1 y 3** (sin el 17, con el 18) · **5 y 5** |
| `#calendario/pasado` | Martes 15: hechos (uno archivado después) y «Sin hacer» |
| `#calendario/ayer`, `hoy`, `futuro` | Jueves 17 · viernes 18 (con «Marcar en Hoy») · martes 22 (sin hábitos) |

Todo se puede usar: marcar y desmarcar en Hoy y en Ayer recalcula las rachas al momento con el mismo
cálculo (`rachaActual` y `mejorRacha` en `dia-anterior.js`, el módulo único que propone la 008).

**Datos de ejemplo** (hoy, viernes 18/12/2026): «Menjar» hecho los días 5, 6, 9, 10, 11, 14, 15 y 16
(mejor racha 3), con el hueco del 17. «Sin pantallas» se creó el 16, así que el 15 no aparece en el
Calendario. «20 flexiones» se archivó el 16 y aparece el 15 como hecho, con la etiqueta «Archivado».

## Cómo está hecho

Carga `tokens.css`, `app/app.css`, `app/app.js` y `escritorio/ronda2/*` **sin modificarlos**, y
sustituye en `dia-anterior.js` las funciones globales `inicial`, `preparar`, `pantallaHoy`,
`pantallaCalendario`, `hojaFicha` y `hojaSesion` (esta última, para la hoja de la opción C).
`dia-anterior.css` solo añade lo nuevo. `capturar.js` hace todas las capturas y comprobaciones
(Playwright MCP, `browser_run_code` con `filename`).

## Las tres opciones

Reglas comunes (entrevista, Q5):
- Ayer no se confunde con Hoy: «Ayer» en grande con la fecha, banda «Estás marcando ayer» con
  «Volver a Hoy» siempre a la vista y «Hechos ayer» en el marcador.
- Se vuelve siempre a Hoy.
- En Ayer solo hay hábitos.
- En escritorio la rejilla no salta.

| | A. Conmutador «Ayer \| Hoy» | B. Flechas junto a la fecha | C. «Marcar ayer» y hoja |
|---|---|---|---|
| Espacio que quita en Hoy a 360 px (primera fila de hábitos frente a la 006) | **66 px**, todos los días | **0 px** | **0 px** |
| Cómo se entra | Un toque en «Ayer» | «‹» junto a la fecha | «Marcar ayer» en la fila de la fecha, encima del marcador |
| Cómo se vuelve | «Hoy», «Volver a Hoy» o atrás | «›», «Volver a Hoy» o atrás | ✕, «Volver a Hoy», velo, deslizar o atrás |
| Qué cambia en Hoy | Una fila nueva | Dos flechas en la cabecera; la de «›» desactivada | Un botón en la cabecera |
| Cómo se distingue Ayer | Pantalla entera en Ayer y banda | Igual que A | Una hoja encima de Hoy, titulada «Ayer», con su propio marcador |
| Escritorio | Fila propia (320 px) entre la cabecera y la franja; la banda ocupa el sitio del aviso del repaso | Sin fila nueva; la banda, igual que en A | Diálogo de 430 px de la 007: Hoy no cambia debajo y no hace falta decidir el carril de tareas |
| Riesgos | Ocupa sitio a diario para algo ocasional | «‹» sugiere que se puede ir más atrás (en Ayer se desactiva) | A 360 px la cabecera queda justa (fecha, botón y engranaje: 330 de 332 px). Si con la fuente real no cabe, el botón pasaría a decir «Ayer» |

En escritorio, **A y B con la cabecera de altura fija** (64 px), para que nada baje al pasar a Ayer.
Las dos variantes del carril de tareas en Ayer:
- `texto`: «Las tareas están en Hoy», recomendada;
- `atenuado`: las tareas de hoy en gris, sin poder tocarlas.

Volver «atrás» sin poner Ayer en la URL, como se acordó en la entrevista:
- **A y B**: `pushState` con `{ vista: 'ayer' }` y la misma URL.
- **C**: el paso en el historial es el de abrir la hoja, como en cualquier diálogo.

En el mockup se usa el hash porque es estático.

### Elegida: **A** (2026-12-18), con el carril «Las tareas están en Hoy» en escritorio

La recomendación era C (abajo, para el registro); se elige A por ser la más evidente.

#### Recomendación original: C

1. **No quita espacio**: Hoy queda igual que en la 006, más un botón en la cabecera.
2. **Es la que más separa los dos días**: lo de ayer vive en una hoja con título, marcador y vuelta
   propios. Al cerrarla estás en Hoy sin ninguna duda, y la pantalla de Hoy no cambia de estado.
3. **Es la que menos toca lo que ya existe**:
   - no hace falta la banda;
   - la rejilla de escritorio no se mueve;
   - no hay que decidir el carril de tareas;
   - «atrás» cierra la hoja como cualquier diálogo, también en el iPhone instalado, que tiene ✕ y
     «Volver a Hoy».

La segunda opción sería **B**. **A** es la más evidente, pero cuesta 66 px todos los días.

## Capturas

`capturas/<vista>-<tema>-<ancho>.png`, en claro y oscuro a 360, 390 y 1280:
- `00-hoy-006`;
- `{A,B,C}-1-hoy`, `-2-ayer`, `-3-ayer-marcado` y `-4-hoy-despues`;
- `F-1-ficha-antes`, `F-2-ficha-hoy-marcado` y `F-3-ficha-despues`;
- `K-1-calendario-pasado`, `K-2-calendario-ayer`, `K-3-calendario-hoy` y `K-4-calendario-futuro`;
- solo a 1280, `A-2-ayer-carril-atenuado`;
- `medir-{A,B,C}-360`, con el control marcado.

Para revisar primero:
- `medir-A-360`, `medir-B-360`, `medir-C-360`;
- `B-2-ayer-claro-360` y `C-2-ayer-claro-390`;
- `A-2-ayer-claro-1280` y `C-2-ayer-oscuro-1280`;
- `F-1-ficha-antes-claro-390`;
- `K-1-calendario-pasado-claro-1280` y `K-2-calendario-ayer-claro-390`.

## Comprobaciones

| Comprobación | Resultado |
|---|---|
| Desplazamiento horizontal y zonas pulsables de menos de 44×44, en 21 vistas × 3 tamaños × 2 temas (el carril atenuado, solo a 1280) | **Ninguno** |
| Errores de JavaScript | Ninguno |
| Rachas de «Menjar» (Hoy 0 → Ayer 3 → Ayer marcado 4 → Hoy 5; ficha 0/3, 1/3, 5/5) | Coinciden con lo acordado |

## Decisiones de la entrevista (para la spec)

| | Decisión |
|---|---|
| Q1 | Módulo único y puro de rachas. El servidor solo envía las fechas hechas de cada hábito, y Hoy no puede tardar más que ahora. La mejor racha usa todo el historial y puede bajar. No se corrige nada en la base de datos. Tests: el caso «Menjar», «ayer sin hacer», «hoy pendiente no corta» y marcar o desmarcar ayer sin conexión |
| Q2 | Opción A: todas las fechas (YAGNI). El módulo no sabe de dónde vienen las fechas. **research.md de la 008**: pasar a «ventana de 400 días + resumen SQL del historial anterior (mejor racha cerrada y días seguidos hasta el borde)» si los datos comprimidos de Hoy superan 100 KB |
| Q3 | La racha sale solo de las fechas hechas, importadas incluidas, sin mirar `created_at` ni el archivado. Un día sin marca corta la racha, aunque el hábito estuviera archivado. Al desarchivar, la racha empieza de nuevo y la mejor conserva lo anterior |
| Q4 | Ayer = Hoy − 1, día natural en la zona horaria del perfil, sin corte. El repaso conserva su corte de las 04:00 |
| Q5 | Mockups de A, B y C con las cinco reglas. Atrás: `pushState` sin cambiar la URL, `history.back()` al volver con el control, y al cargar se ignora y limpia el estado `ayer`. iPhone instalado: control visible siempre. Escritorio sin saltos, con dos variantes del carril. Cada fila de Ayer muestra la racha hasta ayer |
| Q6 | Ayer solo marca y desmarca. Muestra los hábitos activos en el orden de Hoy, la racha hasta ayer y «x/y Hechos ayer». El nombre no hace nada, y sin hábitos activos no hay control. **Aceptado**: un hábito archivado hoy ya no se puede marcar en ayer |
| Q7 | El trigger del repaso no se toca. Desde Ayer, el repaso de ayer solo se completa entre las 00:00 y las 04:00, con la misma regla en el cliente. No hay repasos retroactivos y se acepta el caso de la sincronización tardía. Test: entre las 00:00 y las 04:00, marcar todo en Ayer y volver a Hoy hace desaparecer el aviso del repaso |
| Q8 | La copia local guarda un conjunto de fechas por hábito y aplica la cola, incluidos los marcados de ayer. Cada marca de la cola lleva su fecha absoluta. La API no se restringe. Las copias anteriores a la 008 usan `recientes` hasta conectar. Tests: marcar a las 23:59 sin conexión y sincronizar al día siguiente; marcar y desmarcar varias veces sin conexión; copia anterior a la 008 sin racha inflada |
| Q9 | Calendario, días pasados: los marcados (también los archivados después, con etiqueta) y, como «sin hacer», los activos con `created_at` igual o anterior al día. En hoy y ayer, «Marcar en Hoy». En días futuros no hay hábitos. Solo con conexión. **Aceptado**: antes del 09/11 solo se ven las marcas importadas |
| Q10 | Sin cambios en la base de datos ni en la API. Ficha con el mismo diseño y datos del módulo. Las vencidas no se abren en Ayer. «¡Ayer completo!». Tab en orden visual, sin atajos nuevos |
| Cierre | En Ayer, el día que se ve no corta la racha si está pendiente. «Menjar»: Ayer con el 17 sin marcar → 3; al marcarlo → 4; Hoy con el 18 pendiente → 4; con el 18 marcado → 5 (mejor 5). Va también a los tests |

## Correcciones tras la elección (2026-12-18)

1. **Un único estado entre Ayer y Hoy.** Antes, cada cambio de ruta rehacía los datos y lo marcado en
   Ayer se perdía al volver a Hoy. Ahora los conjuntos de fechas se crean una vez por carga de página
   (`fechasDe()` en `dia-anterior.js`). Lo marcado en Ayer se ve en Hoy, en la fila y en la ficha: el 17
   hecho en «Últimos 14 días» y la racha hasta ayer y la mejor racha actualizadas. `capturar.js` lo
   comprueba: marcar «Meditar» en Ayer da racha 2 → Hoy 2 → ficha 2/2 con el jueves hecho, en los tres
   tamaños y los dos temas (`G-1-…`, `G-2-…`, `G-3-…`). También comprueba los números de «Menjar» en
   cada estado.
2. **La rueda dentada de Ajustes vuelve a ser la de siempre** en la barra lateral, la misma de la 007 y de la
   app, también activa con la pastilla amarilla. Se había sustituido por otro icono sin motivo.

## Para la spec (además de la tabla de decisiones)

- **Requisito explícito: un único estado.** Lo marcado o desmarcado en Ayer se ve al volver a Hoy, en la
  fila (racha) y en la ficha («Últimos 14 días», racha y mejor racha), y al revés. Test e2e: marcar en
  Ayer → volver a Hoy → la fila y la ficha muestran el 17 hecho y la racha correcta. Otro test igual
  **sin conexión**.
- **Regla: no cambiar nada de lo que ya existe** (iconos incluidos: la rueda dentada de Ajustes, en
  cabecera y barra lateral, activa o no) salvo lo necesario para la 008.
- research.md de la 008: el criterio para pasar a «ventana + resumen» (Q2).
