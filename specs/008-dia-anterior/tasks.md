---
description: "Lista de tareas de la 008 · Día anterior"
---

# Tareas: Día anterior, rachas bien calculadas y dos arreglos de formularios

**Entrada**: `specs/008-dia-anterior/` (spec.md con FR-038, plan.md, research.md D1–D12 con el ajuste
de D7, data-model.md, contracts/README.md, quickstart.md)

**Pruebas**: pedidas (spec FR-006, FR-017, FR-020, FR-021, FR-037 y la petición del usuario). En cada
fase, **las pruebas van primero y DEBEN fallar** antes de implementar. Se ejecuta la prueba, se
comprueba que falla por la razón esperada (no por un error de sintaxis o de importación) y se anota
en el commit.

**Organización**: por historias de usuario de la spec (US1–US7). La fase 2 contiene lo que bloquea
US1–US5. US6 (teclado) y US7 («Otro día») son independientes y pueden hacerse en cualquier momento
tras la fase 1. **Las tareas manuales, y las que necesitan que el usuario inicie sesión en la vista
previa o en el iPhone, van todas en la fase 11.**

Todas las rutas son relativas a `saas/`. Solo se toca `saas/`.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: se puede hacer en paralelo (archivos distintos, sin depender de tareas sin terminar)
- **[USn]**: historia de usuario de spec.md
- **[MANUAL]**: la hace el usuario a mano (iPhone, sesión en la vista previa)

---

## Fase 1: Preparación

**Propósito**: datos de prueba y referencias visuales antes de cambiar nada.

- [X] T001 Crear `e2e/datos-dia-anterior.ts` con `sembrar(request, hoy)` y `limpiar(request)` para la
  cuenta `prueba2`, que es la que escribe. Usa la API existente con la sesión de
  `e2e/.auth/prueba2.json`: `POST /api/v1/habits`, `PUT /api/v1/habits/{id}/logs/{day}` y
  `PATCH /api/v1/habits/{id}` para archivar. Crea los hábitos con el prefijo `e2e-008`:
  - «Menjar» con H−13, H−12, H−9, H−8, H−7, H−4, H−3 y H−2, sin H−1 ni H;
  - «Meditar» con H−2;
  - «20 flexiones» con H−3, y archivado.

  H es `hoyEn(cuenta.timezone)` de `e2e/utilidades.ts`. `limpiar` borra todos los hábitos con el
  prefijo. Ver quickstart, «Requisitos previos».
- [X] T002 Comprobar que existen las referencias de `master` de `e2e/movil-capturas.spec.ts` en
  `e2e/capturas-master/`. Si faltan, generarlas desde `master` con `npm run e2e:referencias`, como en
  el quickstart §2 de la 007. Hacer también capturas con el MCP de Playwright a 360×780, 390×844 y
  1280×800 de los formularios de tarea y hábito (nueva tarea en Hoy, Tareas y Calendario; editar
  tarea; nuevo hábito; editar hábito; vencidas → «Otro día»), del Diario (día) y de Ajustes, y guardarlas en
  `specs/008-dia-anterior/capturas-antes/`. Son la referencia de las pantallas sin mockups nuevos
  (constitución, comprobación visual).
  **Medida de FR-008 / SC-005 (M1):** con `npm run build` + `npm start` desde `master`, medir el tiempo
  de servidor de `/today` con `prueba2` (5 cargas, mediana; cabecera `Server-Timing` o tiempo hasta
  el último byte del HTML con la caché de la ruta vacía) y anotarla en
  `specs/008-dia-anterior/validacion.md` como «base».

**Punto de control**: hay datos de prueba sembrables y referencias de «antes».

---

## Fase 2: Fundamentos (bloquea US1–US5)

**Propósito**: el módulo único de rachas, la consulta de todas las fechas y el conjunto `hechos` en
los datos de Hoy (research D1, D2 y D4).

### Pruebas primero (DEBEN fallar)

- [X] T003 [P] Crear `tests/rachas.test.ts` con la tabla completa de `contracts/README.md` («Menjar» =
  {5, 6, 9, 10, 11, 14, 15, 16} de diciembre de 2026). Casos:
  - {14, 15, 16, 18} → 1 y 3;
  - Menjar en el 18 → 0 y 3;
  - Menjar en el 17 (Ayer, pendiente) → 3;
  - ∪ {17} → 4 en el 17 y 4 en el 18;
  - ∪ {18} → 1 y 3;
  - ∪ {17, 18} → 5 y 5;
  - quitar el 17 → la mejor baja a 3;
  - ∅ → 0;
  - racha de hace más de un año más larga que las demás → `mejorRacha` la incluye;
  - cambio de mes y de año (31/12 → 01/01);
  - **M5 (FR-004):** hábito desarchivado con hueco mientras estuvo archivado → la racha empieza de
    nuevo y la mejor racha conserva la anterior.

  Falla porque `src/lib/rachas.ts` no existe.
- [X] T004 [P] Crear `tests/habits-queries.test.ts` con un doble de `db` (cadena `from().select()…`
  que registra las llamadas a `.range(desde, hasta)`) para `listHabitsConHechos(db, hasta)`:
  - páginas de 1000, 1000 y 3 filas → 2003 fechas repartidas por hábito, ordenadas, y 3 llamadas a
    `.range` (0–999, 1000–1999, 2000–2999);
  - 999 filas → 1 llamada;
  - exactamente 1000 → 2 llamadas (la segunda, vacía);
  - sin hábitos → ninguna consulta a `habit_logs`;
  - **M6:** con `{ incluirArchivados: true }` devuelve también los archivados (con `archivedAt`) y sus
    fechas, paginadas igual; sin la opción, solo los activos;
  - solo `day <= hasta`, y orden `(habit_id, day)` (research D2).

  Falla porque la función no existe.
- [X] T005 [P] Ampliar `tests/offline-overlay.test.ts` con `hechosDe(h)` y `hechoEl(h, dia)`:
  - con `hechos` devuelve ese conjunto;
  - sin `hechos` (copia anterior a la 008) devuelve `recientes ∪ (done ? {today} : ∅)` y **nunca**
    usa `streakBefore` (caso: `streakBefore: 3`, `recientes` sin H−1 → `rachaActual` 0);
  - `mejorDe(h)` en copias antiguas es `max(mejorAntes ?? 0, mejorRacha(conjunto))` (research D4).

  Falla porque los helpers no existen.

### Implementación

- [X] T006 Crear `src/lib/rachas.ts` con `type Hechos = ReadonlySet<Day>`,
  `rachaActual(hechos, dia)` (FR-002: desde `dia` si está hecho; si no, desde `dia − 1`; `dia − 1`
  sin hacer → 0) y `mejorRacha(hechos)` (FR-003). Solo depende de `addDays` de `src/lib/dates.ts`.
  T003 pasa a verde.
- [X] T007 Quitar `currentStreak` y `longestStreak` de `src/lib/dates.ts` y sus tests de
  `tests/dates.test.ts`, que ya cubre `tests/rachas.test.ts` (research D1).
- [X] T008 Añadir `listHabitsConHechos(db, hasta: Day)` en `src/features/habits/queries.ts`:
  - hábitos activos como `listHabits`, o también los archivados con `{ incluirArchivados: true }` (M6);
  - `habit_logs` (`habit_id, day`) con `day <= hasta` y `in('habit_id', …)`, ordenados por
    `habit_id` y `day`, paginando con `.range(i, i + 999)` hasta recibir una página de menos de 1000
    filas;
  - devuelve `HabitWithLogs[]`, cada hábito con sus `days` ordenados.

  `listHabits` no cambia (FR-024). T004 pasa a verde.
- [X] T009 En `src/lib/offline/overlay.ts`:
  - añadir `hechos?: Day[]` a `HabitoHoy` y `HabitoArchivado`;
  - dejar `done`, `streakBefore`, `recientes` y `mejorAntes` como opcionales, documentados como
    «solo copias anteriores a la 008»;
  - añadir los helpers puros `hechosDe(h, today)`, `hechoEl(h, dia, today)` y `mejorDe(h, today)`
    según data-model.md, «Reglas de lectura».

  T005 pasa a verde.
- [X] T010 En `src/app/(app)/today/page.tsx`:
  - sustituir `listHabits(db, { from: addDays(today, -365), to: today })` por
    `listHabitsConHechos(db, today)`;
  - enviar en cada hábito `hechos: h.days` en vez de `done`, `streakBefore`, `recientes` y
    `mejorAntes`;
  - en los archivados, enviar también sus `hechos` con `listHabitsConHechos(db, today, { incluirArchivados: true })` (M6, decidido);
  - quitar los imports de `currentStreak` y `longestStreak`.

**Punto de control**: `npm test` en verde; Hoy recibe `hechos`; aún nadie calcula con ellos.

---

## Fase 3: Historia 1 · Rachas correctas (P1) 🎯 MVP

**Objetivo**: la fila de Hoy y la ficha muestran los números del cálculo único: «Menjar» 1 y 3 en el
caso real, y 0/3, 1/3 y 5/5 en los estados de los mockups.

**Prueba independiente**: con los datos de T001, Hoy y la ficha antes y después de marcar hoy, con y
sin conexión.

### Pruebas primero (DEBEN fallar)

- [X] T011 [P] [US1] En `tests/offline-overlay.test.ts`:
  - `avanzarDia` solo cambia `today` y pone `reviewDue` y `reviewCompleted` a `false`, sin tocar
    `hechos`. Caso: Menjar con H hecho, avanzar a H+1 → `rachaActual(hechosDe(h), H+1)` = la racha
    hasta H, nunca `streakBefore + 1`;
  - `hoyConPendientes` con un `habit.log` de hoy añade y quita el día del conjunto.

  Falla porque `avanzarDia` aún arrastra `streakBefore` y `mejorAntes`.
- [X] T012 [P] [US1] Crear `e2e/dia-anterior.spec.ts` (cuenta `prueba2`, `sembrar` y `limpiar` de T001
  en `beforeEach` y `afterEach`) con el caso «Rachas en Hoy» a 390×844 y 1280×800:
  - la fila de «Menjar» dice 0;
  - la ficha dice 0 y 3;
  - al marcar hoy, la ficha dice 1 y 3;
  - al recargar, sigue en 1 y 3.

  Falla porque hoy la app muestra `streakBefore + done`.

### Implementación

- [X] T013 [US1] En `src/lib/offline/overlay.ts`:
  - `avanzarDia` solo cambia `today`, `reviewDue` y `reviewCompleted`;
  - `aplicarPendientesHoy` aplica `habit.log` sobre `hechos`, por ahora solo para `today`; los demás
    días llegan en T028;
  - `habit.create` crea el hábito con `hechos: []`;
  - al desarchivar se conservan sus `hechos`.

  T011 pasa a verde.
- [X] T014 [US1] En `src/app/(app)/today/today-view.tsx`:
  - el `useOptimistic` pasa a entradas `{ id, dia, hecho }` aplicadas sobre `hechosDe(h)` (research
    D5);
  - la fila usa `hechoEl(h, today)` y `rachaActual(hechosDe(h), today)` en vez de `h.done` y
    `h.streakBefore + (h.done ? 1 : 0)` (línea 183);
  - el marcador «x/y» cuenta con `hechoEl`.
- [X] T015 [US1] En `src/app/(app)/today/ficha-habito.tsx`:
  - racha = `rachaActual(hechosDe(habit), today)`;
  - mejor racha = `mejorDe(habit, today)`, sin el `Math.max(habit.mejorAntes, racha)` de la línea 88;
  - `Ultimos14` lee el conjunto en vez de `recientes` y `hecho`.

  El aspecto de la ficha no cambia (FR-023). T012 pasa a verde.

**Punto de control**: US1 completa. «Menjar» da 1 y 3 en el caso real; la ficha y la fila coinciden.

---

## Fase 4: Historia 2 · Marcar ayer desde Hoy (P1)

**Objetivo**: conmutador «Ayer | Hoy», vista Ayer según los mockups `A-*`, atrás sin cambiar la URL
y repaso desde Ayer (research D5, D6 y D8).

**Prueba independiente**: entrar en Ayer, marcar y desmarcar, volver a Hoy por los tres caminos, a
360, 390 y 1280 px.

### Pruebas primero (DEBEN fallar)

- [X] T016 [P] [US2] En `e2e/dia-anterior.spec.ts`, caso «Ayer», a 360×780, 390×844 y 1280×800:
  - el conmutador se ve con «Hoy» activo;
  - «Ayer» muestra el título, la fecha de H−1, la banda «Estás marcando ayer» con «Volver a Hoy» y
    «x/y Hechos ayer»;
  - no hay tareas, vencidas, repaso, «Nuevo hábito», «Archivados» ni «20 flexiones»;
  - «Menjar» dice 3, al marcarlo 4, y al tocar su nombre no se abre la ficha;
  - con todos marcados sale «¡Ayer completo! Todos los hábitos, hechos.»;
  - a 1280, el carril dice «Las tareas están en Hoy. Aquí solo se marcan los hábitos de ayer.»
  - **M2 (FR-011):** con `page.clock` a la 01:30, el título de Ayer muestra el día natural anterior
    (H−1), no anteayer como el repaso;
  - **M3 (FR-013):** con `page.route` rechazando la Server Action de marcar, la marca vuelve atrás y
    sale el aviso de error;
  - **M4 (FR-016):** a 1280, `boundingBox` de la cabecera (64 px) y de la primera fila de hábitos en
    Hoy y en Ayer: coinciden;
  - **L4:** un hábito creado en la propia prueba (hoy) aparece en Ayer.
- [X] T017 [P] [US2] En `e2e/dia-anterior.spec.ts`, caso «Atrás con Ayer abierto» (research D6):
  - poner `window.__sinRecarga = true`;
  - entrar en Ayer, marcar «Menjar», que dispara la revalidación y borra el estado propio de Next;
  - `page.goBack()` → se ve Hoy, `page.url()` no ha cambiado en ningún momento y
    `window.__sinRecarga` sigue en `true`;
  - repetir saliendo con «Hoy» y con «Volver a Hoy»;
  - recargar estando en Ayer → se abre Hoy y `history.state.vista` ya no existe.
- [X] T018 [P] [US2] En `tests/offline-overlay.test.ts`, `todoMarcado(datos, diaRepaso)` sobre los
  conjuntos (research D8):
  - a la 01:30 (`diaRepaso` = H−1), todos con H−1 en `hechos` → verdadero, y `repasoPendiente` →
    falso;
  - a las 05:00 (`diaRepaso` = H), lo mismo no cuenta.

  Falla porque `todoMarcado` exige `datos.today === diaRepaso`.
- [X] T019 [P] [US2] En `e2e/dia-anterior.spec.ts`, caso «Repaso desde Ayer» (FR-021) con
  `page.clock` a la 01:00 y el repaso activo en `prueba2`: con el aviso del repaso visible, marcar
  todo en Ayer y volver a Hoy → el aviso ha desaparecido.

### Implementación

- [X] T020 [US2] En `src/lib/offline/overlay.ts`, cambiar `todoMarcado` a
  `habits.length > 0 && habits.every(h => hechoEl(h, diaRepaso, datos.today))`. `repasoPendiente`
  no cambia. T018 pasa a verde.
- [X] T021 [P] [US2] Crear `src/app/(app)/today/conmutador-dia.tsx` («Ayer | Hoy», con
  `aria-pressed`, 44×44) y `src/app/(app)/today/banda-ayer.tsx` («Estás marcando ayer» + «Lo que
  marques cuenta para el {fecha larga}» + «Volver a Hoy»). Copiar el marcado, los textos y las
  clases de `mockups/dia-anterior/dia-anterior.js` (opción A), con los tokens existentes.
- [X] T022 [US2] En `src/app/(app)/today/today-view.tsx`:
  - estado `vista: { dia: Day } | null` (data-model.md);
  - el conmutador solo con hábitos activos (FR-010);
  - en Ayer:
    - título «Ayer» con la fecha;
    - banda;
    - marcador «x/y Hechos ayer» y «¡Ayer completo!»;
    - lista de los activos en el orden de Hoy, con `hechoEl(h, vista.dia)` y
      `rachaActual(hechosDe(h), vista.dia)`;
    - `Fila` con una prop nueva `soloMarcar`, para que el nombre no haga nada, en
      `src/components/ui/fila.tsx`;
    - nada de tareas, vencidas, repaso ni gestión (FR-012);
  - marcar en Ayer llama a `escribir` con `{ day: vista.dia }` y a
    `toggleHabitAction(h.id, vista.dia, done)`;
  - el repaso usa `repasoHecho` como ahora (D8).
- [X] T023 [US2] Historial en `src/app/(app)/today/today-view.tsx` (research D6):
  - al entrar, `history.pushState({ vista: 'ayer' }, '')` sin URL;
  - un oyente de `popstate` que, con Ayer abierto, hace `setVista(null)` sin mirar el estado;
  - «Hoy» y «Volver a Hoy» llaman a `history.back()`;
  - al montar, `replaceState` quita `vista` si estaba.

  Todo en una única función `salirDeAyer({ aviso })`, que reutilizará T030.
- [X] T024 [US2] Estilos en `src/app/tablero.css` (móvil) y `src/app/escritorio.css` (solo bajo
  `@media (min-width: 1024px)`):
  - conmutador y banda según `A-*` a 360, 390 y 1280;
  - a 1280, fila propia de 320 px entre la cabecera y la franja, cabecera de 64 px fija, banda en el
    sitio del aviso del repaso y carril con el texto (FR-016);
  - claro y oscuro con variables CSS;
  - Tab en orden visual con el foco visible (FR-015).

  T016, T017 y T019 pasan a verde.

**Punto de control**: US2 completa con conexión; atrás y recarga vuelven siempre a Hoy.

---

## Fase 5: Historia 3 · Un solo estado entre Ayer y Hoy (P1)

**Objetivo**: lo marcado en Ayer se ve al momento en la fila y en la ficha de Hoy, y al revés, con y
sin conexión (FR-017).

### Pruebas primero (DEBEN fallar)

- [X] T025 [P] [US3] En `e2e/dia-anterior.spec.ts`, caso «Estado único con conexión», a 390×844 y
  1280×800:
  - «Meditar» sin H−1: marcarlo en Ayer y volver a Hoy → la fila muestra 2 y la ficha 2 y 2, con el
    día de H−1 hecho en «Últimos 14 días», sin recargar;
  - desmarcarlo en Ayer → Hoy lo refleja;
  - marcar hoy en Hoy, entrar en Ayer y volver → sigue marcado.
- [X] T026 [P] [US3] En `e2e/dia-anterior.spec.ts`, caso «Estado único sin conexión»: cargar Hoy,
  `context.setOffline(true)` y repetir T025. Además, al volver la conexión
  (`setOffline(false)`) y recargar, la marca está en el servidor con el día H−1 (comprobado con
  `GET /api/v1/habits?from=H-1&to=H-1`). Falla porque `aplicarPendientesHoy` descarta los marcados
  que no son de hoy (`overlay.ts:147`).
- [X] T027 [P] [US3] En `tests/offline-overlay.test.ts`: `hoyConPendientes` con un `habit.log` de H−1
  (`done: true`) añade H−1 al conjunto y cambia `rachaActual` en H y en H−1; con `done: false` lo
  quita.

### Implementación

- [X] T028 [US3] En `src/lib/offline/overlay.ts`, `aplicarPendientesHoy` aplica `habit.log` de
  **cualquier** día: quitar `if (op.datos.day !== datos.today) continue;` (línea 147) y añadir o
  quitar `op.datos.day` en `hechos`, también para los archivados y también sobre el conjunto de una
  copia antigua (vía `hechosDe`). T026 y T027 pasan a verde.

**Punto de control**: US3 completa; los dos e2e de FR-017 en verde.

---

## Fase 6: Historia 6 · El teclado del iPhone no saca la barra inferior (P1)

**Objetivo**: una sola pieza para todos los campos de texto; el Diario, igual (research D10).
Independiente de las fases 2 a 5.

### Pruebas primero (DEBEN fallar)

- [X] T029 [P] [US6] En `tests/teclado.test.ts`, `esCampoDeTexto(el)` (con `happy-dom` o `jsdom`, el
  entorno que ya use Vitest):
  - verdadero para `textarea`, `[contenteditable]` e `input` de tipo `text`, `search`, `email`,
    `url`, `tel`, `password`, `number` o sin tipo;
  - falso para `date`, `time`, `checkbox`, `radio`, `file`, `select` y cualquier `input` con
    `readOnly` (las barras de `task-form.tsx`).

  Añadir `contenedorDesplazable(el)`: devuelve la `dialog.hoja` más cercana con `overflow-y: auto`,
  o la ventana. Añadir también `modoEscritura(el)`: `'diario'` para `[data-diario-campo]`, `'campo'`
  para el resto de campos de texto y `null` para los demás. Y `sigueEscribiendo(activo)`: falso si
  `activo` es `null`, no está conectado o no es un campo de texto (research D10, «El campo
  desaparece con el foco»).

  En `tests/offline-client.test.ts` (o el archivo de pruebas de `offline-provider` que corresponda):
  un aviso emitido con `data-escribiendo="campo"` sigue en la lista pasados 6 s y se cierra 6 s
  después de quitar el atributo; con `data-escribiendo="diario"`, se cierra a los 6 s como ahora.
  Falla porque nada de esto existe.

### Implementación

- [X] T030 [US6] Crear `src/components/teclado.tsx` (`Teclado`) a partir de
  `src/components/teclado-diario.tsx`:
  - `esCampoDeTexto` y `contenedorDesplazable` exportadas y puras;
  - `data-escribiendo`, `--teclado`, `data-teclado` y la espera de cierre se activan con **cualquier**
    campo de texto;
  - en `[data-diario-campo]` se mantiene `mantenerCursor` sin cambiar una línea;
  - en el resto, `mantenerCampo(el)`: el borde inferior del campo (o la línea del cursor en un
    `textarea`, con `rectCursor`) queda por encima de `vv.offsetTop + vv.height − 16 px` y por
    debajo de la cabecera o de la parte alta de la hoja, desplazando el contenedor de
    `contenedorDesplazable`.

  Además:
  - `data-escribiendo` vale `"diario"` o `"campo"` según `modoEscritura`;
  - mientras está puesto, si `sigueEscribiendo(document.activeElement)` es falso (comprobado en cada
    `resize` y `scroll` de `visualViewport` y con un `MutationObserver` sobre `document.body`), se
    llama a `mostrarBarra()`. La limpieza propia de `note-field.tsx:34` no se toca;
  - en `src/components/offline-provider.tsx`, el temporizador de `AVISO_MS` de cada aviso empieza
    cuando `document.documentElement.dataset.escribiendo !== 'campo'`. Con `"diario"`, igual que
    ahora.

  Borrar `teclado-diario.tsx` y cambiar el import y el montaje en `src/app/(app)/layout.tsx`. Revisar
  que `vencidas-hoja.tsx` y `notes/dia-diario.tsx`, que miran `data-diario-campo`, siguen igual.
  T029 pasa a verde.
- [X] T031 [US6] En `src/app/tablero.css`, hojas con teclado:
  `html[data-escribiendo] dialog.hoja { bottom: var(--teclado); max-height: calc(100dvh -
  var(--teclado) - var(--zona-sup) - 12px) }`. No cambia nada sin teclado. En escritorio se mantiene
  la regla de la 007 (`escritorio.css:587-593`): barra lateral siempre, y avisos ocultos solo con
  `html[data-teclado]`.
- [X] T032 [US6] Comprobar con Playwright (MCP) a 390×844 que, al enfocar cada campo de texto del
  inventario de FR-030, `html` tiene `data-escribiendo`, y que al pasar de Título a Nota no
  desaparece en ningún momento (sin parpadeo). Comprobar también que los campos de fecha y hora no lo
  ponen. Comprobar además:
  - guardar una tarea con el foco en Nota → `data-escribiendo` desaparece y la barra vuelve;
  - en el Diario, `data-escribiendo="diario"`, y `e2e/movil-capturas.spec.ts` de `/notes` sin
    diferencias.

  El comportamiento real con el teclado de iOS se valida en T057.

**Punto de control**: una sola pieza para todos los campos; el Diario, sin cambios de código en su
camino.

---

## Fase 7: Historia 7 · «Otro día» abre un calendario en el ordenador (P1)

**Objetivo**: `ChipOtroDia` con `showPicker()` y su respaldo en escritorio; el móvil, igual (research
D11). Independiente de las fases 2 a 6.

### Pruebas primero (DEBEN fallar)

- [X] T033 [P] [US7] En `e2e/dia-anterior.spec.ts`, caso «Otro día a 1280×800» (FR-037), con un
  espía en `HTMLInputElement.prototype.showPicker` puesto con `addInitScript`:
  - Hoy → «Nueva tarea» → clic en «Otro día» → se ha llamado a `showPicker`;
  - `fill` del campo de fecha con el próximo domingo → el botón dice «Dom {d} {mes}» y está activo;
  - Guardar → la tarea aparece en ese día en `/calendar?d=…` y en `GET /api/v1/tasks`;
  - el mismo flujo llegando a «Otro día» con Tab y pulsando Intro, y luego Espacio.
- [X] T034 [P] [US7] En `e2e/dia-anterior.spec.ts`, caso «Otro día sin showPicker»:
  - `addInitScript` borra `showPicker` del prototipo;
  - a 1280×800, clic en «Otro día» → aparece un `input[type=date]` visible con el foco;
  - se elige la fecha solo con teclado y se guarda.

  Además:
  - editar tarea y vencidas → «Todavía no» → «Otro día» también llaman a `showPicker`;
  - en las vencidas, una fecha a medio teclear no reprograma la tarea;
  - a 390×844, «Otro día» no llama a `showPicker` y el marcado es idéntico al de antes.

### Implementación

- [X] T035 [US7] Crear `src/components/ui/elegir-fecha.tsx` (`ChipOtroDia`), con props `valor`,
  `etiqueta`, `min?` y `onElegir(dia)`:
  - por debajo de 1024 px (`useEsEscritorio()` falso), el mismo
    `<label class="chip">` + `<input type="date">` de ahora, sin manejadores nuevos;
  - en escritorio, `onClick` y `onKeyDown` (Intro y Espacio, con `preventDefault`) llaman a
    `input.showPicker()` dentro de un `try`;
  - si `showPicker` no existe o lanza un error, se muestra un `<input type="date">` visible en el
    sitio del chip, con el foco, que vuelve a ser chip al elegir o con Esc;
  - sin librerías nuevas (FR-034).
- [X] T036 [US7] Usar `ChipOtroDia` en `src/components/campos-tarea.tsx` (líneas 67–70: la etiqueta
  `otra ? fechaCorta(dueDate) : 'Otro día'` y `poner`) y en `src/app/(app)/vencidas-hoja.tsx`
  (líneas 225–237: `min={hoy}` y reprogramar solo si `value >= hoy`, como ahora). T033 y T034 pasan
  a verde.

**Punto de control**: «Otro día» funciona con ratón y teclado en escritorio; el móvil queda igual.

---

## Fase 8: Historia 4 · Sin conexión y cambio de día (P2)

**Objetivo**: cada marca en su día real, también a las 23:59 sin conexión y con la medianoche en
Ayer; las copias antiguas nunca inflan la racha (research D4 y D7, con el ajuste de comprobar en
cada marcado).

### Pruebas primero (DEBEN fallar)

- [X] T037 [P] [US4] En `tests/offline-overlay.test.ts` (FR-020):
  - marcar a las 23:59 del 17 sin conexión (cola con `{ day: '2026-12-17' }`) y aplicar
    `hoyConPendientes(…, '2026-12-18')` → el 17 hecho y el 18 no;
  - marcar, desmarcar y volver a marcar ayer y hoy (con la fusión de `queue.ts`) → el conjunto y las
    rachas siguen a la última operación de cada día;
  - copia anterior a la 008 con `streakBefore: 3` y sin H−1 en `recientes`, avanzada un día → racha
    0, nunca 4.
- [X] T038 [P] [US4] En `tests/offline-overlay.test.ts` (o un archivo nuevo, `tests/dia-ayer.test.ts`),
  `diaCambiado(vistaDia, hoyAhora)` (research D7):
  - `('2026-12-17', '2026-12-18')` → falso;
  - `('2026-12-17', '2026-12-19')` → verdadero;
  - con cambio de mes y de año.

  Falla porque no existe.
- [X] T039 [P] [US4] En `e2e/dia-anterior.spec.ts`, caso «Medianoche con Ayer abierto, sin tocar»
  (FR-038), con `page.clock` a las 23:59 de H:
  - entrar en Ayer y marcar;
  - `clock.runFor` hasta las 00:01 → vuelve a Hoy con el aviso «Ha empezado un nuevo día. Estás en
    Hoy.»;
  - la marca está en H−1 (`GET /api/v1/habits?from=…`);
  - repetir con `visibilitychange`: ocultar la página antes de las 00:00 y mostrarla después.
- [X] T040 [P] [US4] En `e2e/dia-anterior.spec.ts`, caso «Medianoche: comprobación en el marcado»
  (ajuste de D7):
  - Ayer abierto;
  - `clock.setFixedTime` a las 00:00:30 del día siguiente, antes de la comprobación de 60 s;
  - marcar → la marca va al día que se veía y, justo después, la vista vuelve a Hoy con el aviso.
  - Repetir sin conexión: la operación de la cola lleva ese día.

### Implementación

- [X] T041 [US4] Crear `diaCambiado(vistaDia, hoyAhora)` (pura) en `src/lib/offline/overlay.ts`.
  T038 pasa a verde.
- [X] T042 [US4] En `src/app/(app)/today/today-view.tsx`:
  - con Ayer abierto, observar el día de `useDia`, que ya comprueba cada 60 s y con
    `visibilitychange`;
  - en cada toque en Ayer, justo después de lanzar la marca con `vista.dia` (tras el optimista), **sin
    esperar a la respuesta**, comprobar `diaCambiado(vista.dia, todayIn(timezone, new Date()))` (M7);
  - en los dos casos, `salirDeAyer({ aviso: true })` (de T023), que hace `history.back()` y
    `avisar({ texto: 'Ha empezado un nuevo día. Estás en Hoy.' })` una sola vez, aunque coincidan
    dos comprobaciones.

  T039 y T040 pasan a verde, y T037 debería estar ya en verde por T013 y T028. Si no lo está,
  corregir aquí.

**Punto de control**: ninguna marca cae en otro día; FR-020 y FR-038 en verde.

---

## Fase 9: Historia 5 · Hábitos en el día del Calendario (P2)

**Objetivo**: bloque de hábitos de solo lectura en el día elegido (research D9, mockups `K-*`).

### Pruebas primero (DEBEN fallar)

- [X] T043 [P] [US5] En `tests/habits-queries.test.ts`, `listHabitsDelDia(db, dia, timezone)` con el
  doble de `db`:
  - hechos: los hábitos con log ese día, archivados incluidos y marcados como `archivado`;
  - sin hacer: los activos sin log con alta (en la zona del perfil) `<= dia`; un hábito creado a las
    23:30 UTC del día anterior en Europe/Madrid cuenta como del día siguiente;
  - orden por `position` y luego por `created_at`.
- [X] T044 [P] [US5] En `e2e/dia-anterior.spec.ts`, caso «Calendario» a 390×844 y 1280×800:
  - H−3: «20 flexiones» hecho con «Archivado», los activos sin log como «Sin hacer», y nada se puede
    tocar;
  - H−1 y H: «Marcar en Hoy» lleva a `/today`, y en H los no hechos dicen «Pendiente»;
  - un día futuro: sin bloque;
  - sin conexión: el Calendario sigue bloqueado como ahora.

### Implementación

- [X] T045 [US5] Añadir `listHabitsDelDia(db, dia, timezone)` en `src/features/habits/queries.ts`
  (data-model.md, «Hábitos del día del Calendario»): dos lecturas en paralelo, `habits` (`id, name,
  position, created_at, archived_at`) y `habit_logs` (`habit_id`, `day = dia`). La fecha de alta se
  pasa con `todayIn(timezone, new Date(created_at))`. T043 pasa a verde.
- [X] T046 [US5] En `src/app/(app)/calendar/page.tsx`:
  - añadir `listHabitsDelDia` al `Promise.all` de tareas y notas, solo si `selected <= today`;
  - pintar el bloque «Hábitos · x de y hechos» con la lista de solo lectura (círculo, nombre,
    «Archivado», «Sin hacer» o «Pendiente») y, si `selected >= today − 1`, «Marcar en Hoy»
    (`<Link href="/today" className="btn suave ancho">`);
  - marcado y textos de `mockups/dia-anterior/dia-anterior.js` (líneas 260–282).
- [X] T047 [US5] Estilos del bloque en `src/app/tablero.css` y, para el panel del día a 1280, en
  `src/app/escritorio.css` (solo bajo `@media (min-width: 1024px)`), según `K-*` en claro y oscuro.
  T044 pasa a verde.

**Punto de control**: el Calendario muestra el historial de hábitos del día sin poder cambiarlo.

---

## Fase 10: Pulido y comprobaciones automáticas

**Propósito**: lo que no depende de una persona: CI, capturas, regresión visual y documentación.

- [X] T048 Ejecutar en `saas/` `npm run lint && npm run typecheck && npm test && npm run build` y
  corregir hasta que todo pase.
- [X] T049 Ejecutar `npx playwright test` completo (los e2e nuevos y los de la 007: `escritorio`,
  `geometria` y `movil-capturas`) contra `npm run dev` en local, con las cuentas de
  `.env.e2e.local`.
  Diferencias admitidas, cada una explicada en el commit; cualquier otra es un fallo (FR-025):
  - **El conmutador «Ayer | Hoy» en Hoy.** En `movil-capturas`, y en `escritorio` y `geometria`
    solo las medidas verticales de Hoy que mueve la fila de 320 px. Las posiciones relativas de la
    rejilla no cambian.
  - **El bloque de hábitos del Calendario** en el día elegido.
  - **Los números de racha de la fila de Hoy y de la ficha** de `prueba1`, solo donde el arreglo los
    corrige. Hay que comprobar cada número nuevo con `rachaActual` y `mejorRacha` sobre las fechas de
    `GET /api/v1/habits?from&to` de esa cuenta.

  Regenerar solo esas referencias.
- [X] T050 [P] Capturas con el MCP de Playwright a 360×780, 390×844 y 1280×800, en claro y oscuro, de
  Hoy, Ayer, Ayer marcado, Hoy después, la ficha (antes, hoy marcado y después) y el Calendario
  (H−3, H−1, H y un día futuro).
  - Compararlas con `mockups/dia-anterior/capturas/` (`A-*`, `F-*` y `K-*`).
  - Comprobar que la rueda dentada de Ajustes es la de siempre, en la cabecera móvil y en la barra
    lateral, activa o no (FR-025).
  - Guardarlas en `specs/008-dia-anterior/capturas/`.
- [X] T051 [P] Capturas con el MCP de Playwright de los formularios de tarea y hábito (sin teclado), de
  «Otro día», del Diario (día) y de Ajustes (también tocados por la pieza del teclado) a 360×780,
  390×844 y 1280×800, comparadas con `capturas-antes/` de T002. Deben ser
  idénticas, salvo el campo de respaldo de «Otro día» cuando se abre.
- [X] T052 [P] Comprobar en local, con DevTools (Network, `Accept-Encoding: gzip`), el tamaño
  comprimido de `/today` con `prueba2` y anotarlo en `specs/008-dia-anterior/validacion.md`. La
  medida definitiva con la cuenta real es T061. **Repetir también la medida de tiempo de servidor de
  T002** (mismo método, 5 cargas, mediana) en la rama. Falla si empeora más de un 20 % **o** más de
  50 ms, lo que sea mayor (para que el ruido no dé falsos fallos).
- [X] T053 Revisar la Comprobación de Constitución de `plan.md` contra lo implementado:
  - estilos de escritorio solo a partir de 1024 px;
  - cero archivos en `supabase/migrations/`;
  - `src/app/api/v1/` sin cambios (`git diff master -- src/app/api supabase` vacío).

  Crear `specs/008-dia-anterior/validacion.md` con los resultados de T048 a T053.

**Punto de control**: todo lo automático está en verde y documentado. Falta solo lo manual.

---

## Fase 11: Validación manual (el usuario inicia sesión) 🧑

**Propósito**: lo que solo puede comprobar una persona en el iPhone real, o con su cuenta en la
vista previa de Vercel (quickstart). Requiere que la rama esté desplegada en la vista previa. Los
resultados se anotan en `specs/008-dia-anterior/validacion.md`.

- [x] T054 [MANUAL] Quickstart **V1** en el iPhone (app instalada): rachas y Ayer con conexión, pasos
  1–9.
- [x] T055 [MANUAL] Quickstart **V2** en el iPhone: Ayer sin conexión (modo avión), estado único, y
  la cola enviada al volver.
- [ ] T056 [MANUAL] Quickstart **V4** en el iPhone: cambio de día con Ayer abierto, sin tocar y
  marcando justo después de las 00:00. Con aviso, y la marca en el día que se veía.
  **Sin probar a mano** (2026-12-19): cubierto por los e2e (T040), riesgo aceptado; se comprobará en
  el uso real. No se da por superada.
- [x] T057 [MANUAL] Quickstart **V3** en el iPhone, **teclado en todos los campos** (FR-031): la tabla
  campo por campo (Hoy → «Nueva tarea», Tareas, edición en línea, Calendario, «Nuevo hábito», editar
  hábito, Diario y Ajustes → Borrar cuenta), en la app instalada **y** en Safari. Anotar ✅ o ❌ por
  celda. Cualquier ❌ abre una tarea de corrección en T030 o T031.
- [ ] T058 [MANUAL] Quickstart **V5** en el iPhone: el repaso entre las 00:00 y las 04:00 desde Ayer.
  **Sin probar a mano** (2026-12-19): cubierto por los e2e de repaso, riesgo aceptado; se comprobará
  en el uso real. No se da por superada.
- [x] T059 [MANUAL] Quickstart **V6** en el iPhone: el Calendario en H−3, H−1, H, un día futuro y sin
  conexión.
- [x] T060 [MANUAL] Quickstart **V8 y V9** en el ordenador, con la sesión en la vista previa: «Otro
  día» en Chrome y en Firefox o Safari (nueva tarea, editar y vencidas), y el escritorio de Ayer y
  del Calendario frente a los mockups.
- [x] T061 [MANUAL] Quickstart **V7**: medir el tamaño comprimido de `/today` en la vista previa con
  la cuenta real (copiar la cookie de sesión del navegador al `curl`) y anotarlo. Por debajo de
  102 400 bytes se mantiene «todas las fechas» (FR-009).
- [x] T062 [MANUAL] Recorrido en la vista previa a 360 y 430 px de cada pantalla tocada (Hoy, Ayer,
  ficha, Calendario, formularios de tarea y hábito y Diario) y comprobación de que el móvil no
  empeora (constitución, principio VI).

---

## Dependencias y orden de ejecución

### Entre fases

- **Fase 1** (preparación): sin dependencias.
- **Fase 2** (fundamentos): depende de la 1 (T001 para los e2e). **Bloquea US1–US5.**
- **US1** (fase 3): depende de la 2.
- **US2** (fase 4): depende de US1 (T014: el optimista por `{ id, dia }`).
- **US3** (fase 5): depende de US2 (necesita la vista Ayer).
- **US6** (fase 6) y **US7** (fase 7): dependen solo de la fase 1. Se pueden hacer en paralelo con
  las fases 2 a 5.
- **US4** (fase 8): depende de US2 (T023, `salirDeAyer`) y de US3 (T028).
- **US5** (fase 9): depende solo de la fase 1; comparte `habits-queries.test.ts` con T004. Se puede
  hacer en paralelo con US2 y US3.
- **Fase 10**: depende de todas las historias.
- **Fase 11**: depende de la 10 y del despliegue de la rama en la vista previa.

### Dentro de cada historia

Pruebas (que fallen) → lógica pura (`lib/`, `features/`) → componentes → estilos → pruebas en verde.

### Oportunidades de paralelo

- Fase 2: T003, T004 y T005 a la vez. Después, T006, T008 y T009 tocan archivos distintos.
- Las pruebas de cada historia marcadas con [P] (archivos o casos distintos del mismo `describe`).
- US6 y US7 enteras en paralelo con US1–US3, porque no comparten archivos.
- T050, T051 y T052 a la vez.

### Ejemplo: fase 2 en paralelo

```text
T003 tests/rachas.test.ts          ┐
T004 tests/habits-queries.test.ts  ├─ a la vez, y comprobar que fallan
T005 tests/offline-overlay.test.ts ┘
T006 src/lib/rachas.ts             ┐
T008 features/habits/queries.ts    ├─ a la vez
T009 lib/offline/overlay.ts        ┘
T007, T010                          después
```

## Estrategia de implementación

1. **MVP = fases 1 a 3 (US1)**: arregla el fallo de las rachas, que hoy enseña números falsos. Se
   podría publicar sola.
2. Añadir **US2 + US3** (Ayer con estado único): la funcionalidad pedida.
3. **US6 y US7** (teclado y «Otro día») en cualquier momento: son arreglos independientes.
4. **US4** (cambio de día y sin conexión) y **US5** (Calendario).
5. **Fase 10** (automática) y **fase 11** (manual, con el usuario).

Commits pequeños por tarea o grupo de tareas. Cada fase deja `npm test` en verde, salvo las pruebas
nuevas de la fase siguiente, que fallan a propósito.
