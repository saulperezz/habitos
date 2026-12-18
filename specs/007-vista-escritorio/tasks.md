---
description: "Lista de tareas de la vista de escritorio de Mis Hábitos"
---

# Tareas: Vista de escritorio de Mis Hábitos

**Entrada**: documentos de diseño de `specs/007-vista-escritorio/`

**Requisitos previos**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/interfaz.md](contracts/interfaz.md),
[contracts/rutas-diario.md](contracts/rutas-diario.md), [quickstart.md](quickstart.md)

**Pruebas**: las pide la spec (FR-100 a FR-102, SC-001 a SC-007) y la persona («pruebas primero»).
En cada fase, las pruebas se escriben **antes** que el código y las de Vitest deben fallar primero.
Las de Playwright (`e2e/`) se escriben en la fase que cubren, pero solo se ejecutan en la fase 9,
porque necesitan la sesión de `prueba1` y `prueba2`; en las fases 1–8 la CI solo comprueba que
compilan y pasan el linter.

**Organización**: por historia de usuario. Todas las rutas son relativas a `saas/`. `mockups/` es
solo referencia: **no se modifica**. **Ninguna tarea toca la base de datos**: si alguna parece
necesitarlo, parar y avisar a la persona.

**Cierre de cada fase**: `npm run lint && npm run typecheck && npm test && npm run build` en verde,
un commit pequeño y descriptivo (con la línea `Co-Authored-By` que toque) y `git push` a
`007-vista-escritorio`; la fase no se da por cerrada hasta que la CI (`saas-ci`) esté en verde.

**Regla de oro (principio VI)**: todo el CSS nuevo va en `src/app/escritorio.css` dentro de
`@media (min-width: 1024px)` / `(min-width: 1280px)`, o con `lg:`/`xl:`. Fuera de ellas, solo
`display: none` para marcado propio del escritorio y `display: contents` para envoltorios nuevos.
`tablero.css` no se toca.

## Formato: `[ID] [P?] [Historia] Descripción`

- **[P]**: puede hacerse en paralelo (archivo distinto y sin dependencias pendientes).
- **[USn]**: historia de usuario de la spec a la que pertenece.

---

## Fase 1: Preparación (red de seguridad)

**Propósito**: que cualquier cambio que toque el móvil o salga de las media queries se detecte, antes
de escribir nada de escritorio.

- [x] T001 Añadir `@playwright/test` como dependencia de desarrollo en `package.json` (`npm i -D @playwright/test`), los scripts `"test:e2e": "playwright test"` (sustituye al actual) y `"e2e:referencias": "playwright test movil-capturas --update-snapshots"`, y en `.gitignore` las carpetas `e2e/.auth/`, `e2e/capturas-master/`, `test-results/` y `playwright-report/` (las dos últimas ya están); comprobar que `vitest.config.ts` sigue incluyendo solo `tests/**/*.test.ts` (research D18)
- [x] T002 Crear `playwright.config.ts`: `testDir: 'e2e'`, `testMatch: '*.spec.ts'`, `baseURL` de `process.env.BASE_URL ?? 'http://localhost:3000'`, carga de `.env.e2e.local` con `process.loadEnvFile` si existe, `snapshotPathTemplate: 'e2e/capturas-master/{testFilePath}/{arg}{ext}'`, `expect.toHaveScreenshot: { animations: 'disabled', maxDiffPixels: 0 }`, un proyecto `setup` (`auth.setup.ts`) y los proyectos que dependen de él, solo Chromium, `workers: 1` (las pruebas de `prueba2` escriben)
- [x] T003 Crear `e2e/auth.setup.ts`: entra en `/login` con correo y contraseña de `E2E_PRUEBA1_*` y `E2E_PRUEBA2_*` (modo «Entrar» de `login-form.tsx`), guarda cada sesión en `e2e/.auth/prueba1.json` y `prueba2.json`, y guarda en `e2e/.auth/cuentas.json` el `userId` y la zona horaria de cada una leyendo `GET /api/v1/me`; si faltan las variables, falla con un mensaje que remite a quickstart §0
- [x] T004 Crear `e2e/utilidades.ts`: `bloquearEscrituras(page)` (`page.route('**/*')` que aborta toda petición que no sea `GET`, Server Actions incluidas), `suprimirVencidas(page, cuenta)` (`addInitScript` que pone hoy, en la zona de la cuenta, en `localStorage` `habitos:vencidas-aplazadas:<userId>`), `primerVisible(page, selector)`, `cajasSeCruzan(a, b)`, `ANCHOS_MOVIL` (360×780, 390×844) y `crearTitulo()` (`e2e-<fecha-hora>`)
- [x] T005 [P] [US2] Escribir `e2e/movil-capturas.spec.ts` (SC-001, FR-004) con la cuenta `prueba1`, escrituras bloqueadas y vencidas suprimidas, en 360×780 y 390×844 × claro y oscuro (`colorScheme`), `toHaveScreenshot` de página entera de: `/today`; ficha del primer hábito (ver y editar); nuevo hábito; Archivados desplegado; `/tasks`; barra «Nueva tarea» desplegada; edición en línea de la primera tarea; plegables abiertos; `/calendar`; día de hoy con su formulario desplegado; `/notes`; `?vista=semana`; `?vista=anteriores`; `?d=<mañana>`; `?w=<lunes pasado>`; `/review` (portada y, tras «Empezar», la primera pregunta con el foco quitado con `blur()`, porque FR-081 es la única diferencia permitida); `/settings`; `/calendar` y `/today` sin conexión (`context.setOffline(true)` tras cargar); `/login` sin sesión; y la hoja de vencidas en un contexto sin suprimirla (se salta si `prueba1` no tiene vencidas). Las referencias se generan contra `master` (quickstart §2)
- [x] T006 [P] [US2] Escribir `e2e/geometria.spec.ts` (SC-003, FR-003, casos límite) con `prueba1` y escrituras bloqueadas: para `/today`, `/tasks`, `/calendar`, `/notes`, `/notes?vista=anteriores`, `/review`, `/settings` y `/login`, a 360, 390, 430, 768, 1023, 1024, 1280, 1366, 1440 y 1536 px de ancho: `scrollWidth <= clientWidth` y ningún elemento interactivo visible con zona menor de 44×44 (contando el `::after` de las chips, como `mockups/escritorio/ronda2/capturar.js`); a 1023 px `.barra` visible y `.lateral` oculta; a 1024 px al revés; a 431–1023 px `main` de 430 px como máximo y centrado
- [x] T007 Crear `src/app/escritorio.css` vacío salvo un comentario de cabecera con la regla de oro, importarlo en `src/app/globals.css` justo después de `@import './tablero.css'`, y fijar en `@theme static` de `globals.css` `--breakpoint-lg: 1024px` y `--breakpoint-xl: 1280px` (research D1, D2)
- [x] T008 Escribir `tests/escritorio-css.test.ts` (research D2): lee `src/app/escritorio.css`, quita comentarios y falla si alguna regla está fuera de `@media (min-width: 1024px)` o `(min-width: 1280px)` (también anidadas con `(hover: hover)` o `@container`) salvo que su única declaración sea `display: none` o `display: contents`; comprueba que `globals.css` importa `escritorio.css` después de `tablero.css` y define los dos puntos de corte en `px`. Incluir un caso con CSS de ejemplo inválido para ver que la guarda falla
- [x] T009 Cerrar la fase 1 (lint, typecheck, test, build, commit, push, CI en verde)

**Punto de control**: la guarda corre en la CI; las pruebas de Playwright del móvil están escritas.

---

## Fase 2: Base (bloquea todas las historias)

**Propósito**: los módulos puros que usan varias historias, el marco de escritorio y los diálogos
centrados. Por debajo de 1024 px nada cambia.

**⚠️ CRÍTICO**: ninguna historia empieza hasta terminar esta fase.

### Pruebas (escribir primero; las de Vitest deben fallar)

- [x] T010 [P] Escribir `tests/teclado.test.ts` y `tests/hoy-columnas.test.ts` contra `src/lib/escritorio.ts`: `hayTeclado({ alto, altoVisible, desplazamiento, escala })` es cierto solo con `escala` entre 0,99 y 1,01 y `alto − altoVisible − desplazamiento > 120` (sin teclado, teclado de iPad, zoom con los dedos, ventana redimensionada); `filasPorColumna(n)` = ⌈n/2⌉ con mínimo 1 (0, 1, 5, 6, 20) (data-model, research D10, D13)
- [x] T011 [P] Escribir `tests/borradores.test.ts` contra la parte pura de `src/lib/borradores.ts` (data-model «Borrador de formulario», reglas 1–6): `abrir` crea con `idAlta` y si ya estaba abierto «**no** lo reinicia: conserva valores, `idAlta` y `campo`»; `cambiar` no toca `idAlta`; `empezarEnvio` devuelve `null` si ya está `enviando`; `terminarEnvio(ok)` borra el borrador (en la edición actualiza `enviado`); `terminarEnvio(error)` conserva lo escrito y guarda `error`; `cerrar` borra; dos claves no se tocan; `abiertoEn` crece y el más reciente se puede consultar
- [x] T012 Añadir a `e2e/escritorio.spec.ts` (nuevo, cuenta `prueba2`) la prueba **(a)** de FR-102 (US7-7, SC-006): a 1280×800, en `/today`, `/tasks`, `/calendar`, `/notes` y `/settings`, el primer Tab enfoca «Saltar al contenido», que es visible y está encima de todo (`elementFromPoint`); Enter deja el foco en el `h1` visible de `main`; a 390×844 el primer Tab no lo enfoca; y al pulsar Tareas en la barra lateral el foco queda en ese enlace con `aria-current="page"` (FR-017)
- [x] T013 Añadir a `e2e/escritorio.spec.ts` la prueba **(d)** de FR-102 para las hojas que ya existen (US7-1 a US7-5): ficha del hábito (ver, editar y confirmar borrado), nuevo hábito y cerrar sesión, abiertas con el teclado a 1280×800: 430 px de ancho, centradas en la ventana (±1 px), ≥ 32 px de margen arriba y abajo; el foco entra (primer campo o el propio `<dialog>`, nunca un botón); Tab y Mayús+Tab no salen; Esc, ✕ y un clic en el velo (también por debajo de la caja) cierran; el foco vuelve al control que la abrió

### Implementación

- [x] T013a [US7] Añadir a `e2e/escritorio.spec.ts` la prueba **(d)** para la hoja de tareas vencidas (FR-073, US7-6): a 1280×800, en un contexto sin suprimir las vencidas, mismas reglas de diálogo que T013 (430 px, centrada, foco, Tab atrapado, Esc/✕/velo, foco de vuelta); se salta si la cuenta no tiene vencidas
- [x] T014 Crear `src/lib/escritorio.ts` con `ESCRITORIO = '(min-width: 1024px)'`, `CARRIL = '(min-width: 1280px)'`, `useEsEscritorio()` (`useSyncExternalStore` sobre `matchMedia`; `false` en el servidor), `hayTeclado()`, `filasPorColumna()` y `enfocarVisible(selector)` (primer elemento con `checkVisibility()`); dejar en verde T010 (research D1, D3)
- [x] T015 Crear `src/lib/borradores.ts`: parte pura `aplicar(estado, accion)` y almacén con `abrir`, `cambiar`, `enfocar`, `empezarEnvio`, `terminarEnvio`, `cerrar`, `masReciente(prefijo)` y el gancho `useBorrador(clave)` con `useSyncExternalStore`; `idAlta` con `randomId()` de `features/notes/pending-store.ts`; sin `localStorage`; dejar en verde T011 (research D7, data-model)
- [x] T016 [P] Sacar las pestañas de `src/components/bottom-nav.tsx` a `src/components/pestanas.ts` (`PESTANAS` y la función `activa(path, href)`) sin cambiar el marcado de la barra inferior
- [x] T017 [P] Crear `src/components/barra-lateral.tsx` (`<nav aria-label="Principal" className="lateral hidden lg:flex">`): «Mis Hábitos» como texto, `PESTANAS` con icono y texto en fila, Ajustes al pie separado (`.pie`), activa con `aria-current="page"`, Calendario envuelto en `NeedsConnection` con «Necesita conexión» visible (FR-010, FR-011, FR-013)
- [x] T018 [P] Crear `src/components/saltar-al-contenido.tsx`: `<a href="#contenido" className="saltar hidden lg:block">Saltar al contenido</a>` con `onClick` que hace `preventDefault`, toma el primer `h1` visible de `main`, le pone `tabindex="-1"` si no lo tiene y le da el foco (FR-016, FR-018, research D5)
- [x] T019 Montar `SaltarAlContenido` (primero) y `BarraLateral` dentro de `SalvoEnRepaso` en `src/app/(app)/layout.tsx`, antes de `.franja-sup`; cambiar en `src/components/ui/cabecera.tsx` la fecha de `<p className="fecha">` a `<h1 className="fecha">` sin tocar estilos (research D5)
- [x] T020 Escribir en `src/app/escritorio.css` el marco desde 1024 px, a partir de `mockups/escritorio/ronda2/comun.css`: medidas de distribución (`--ancho-lateral: 220px`, `--ancho-contenido: 1120px`, `--margen-escritorio: 32px`, `--hueco-columnas: 28px`, `--ancho-carril: 290px`, `--ancho-racha: 64px`), `--zona-sup`/`--zona-inf` a `0px`, `.barra` y `.franja-sup` ocultas, engranaje oculto (`.cabecera a[href="/settings"]`), `html:has(.lateral) body { padding-left }`, `.lateral` y `.pie`, `main.pantalla` con 1120 px + 32 px centrado, `.avisos` abajo y centrados en el área de contenido, `.saltar` fuera de la vista salvo con `:focus-visible`, y el hover plano de filas, tareas, plegables y enlaces de la barra dentro de `@media (hover: hover)` (FR-005, FR-008, FR-009, FR-012, FR-014, FR-015)
- [x] T021 Cambiar `src/components/ui/hoja-inferior.tsx` (research D6): (1) el velo cuenta también por debajo de la caja (`e.clientY > caja.bottom`); (2) tras `showModal()`, solo si `matchMedia(ESCRITORIO)`, foco en el primer `input`/`textarea`/`select` visible y activo o, si no hay, en el propio `<dialog>`; por debajo de 1024 px, el comportamiento actual; (3) guardar el elemento con el foco antes de abrir y, al desmontar, si el foco ha quedado en `body`, devolvérselo si sigue conectado y visible, si no al visible con el mismo `data-abre`, y si no al `h1` visible; añadir `data-abre` a los botones que abren hojas en `today/today-view.tsx`, `today/habit-manager.tsx`, `today/ficha-habito.tsx` y `components/sign-out-button.tsx`
- [x] T022 Escribir en `src/app/escritorio.css` el diálogo centrado desde 1024 px, a partir de `ronda2/comun.css`: `dialog.hoja` 430 px centrado en la ventana, esquinas en los cuatro lados, `max-height: calc(100dvh - 64px)` con desplazamiento interno, sin animación de subida, `.hoja-agarre` oculta, sin contorno de foco en el propio diálogo (FR-070, FR-072)
- [x] T023 Escribir en `src/app/escritorio.css` Entrar (`.entrar` centrado también en vertical, sin barra lateral) y Error (`.error-pantalla` con `max-width: var(--ancho-max)` centrado en el área de contenido), a partir de `ronda2/pantallas.css` (FR-090, research D17)
- [ ] T024 Cerrar la fase 2 (lint, typecheck, test, build, commit, push, CI en verde)

**Punto de control**: a 1280 px hay barra lateral, ancho máximo, diálogos centrados y «Saltar al
contenido»; las pantallas aún se ven como columna de 1120 px sin su vista propia.

---

## Fase 3: Historia de usuario 1 — Marco de escritorio y Hoy (Prioridad: P1) 🎯 MVP

**Objetivo**: Hoy en la dirección C (franja, hábitos en dos columnas, gestionar, carril de tareas),
con «Nuevo hábito» y «Archivados» en dos copias con estado compartido.

**Prueba independiente**: con `prueba1`, Hoy a 1024×768, 1280×800 y 1440×900 en claro y oscuro
frente a `ronda2/capturas/hoy-*` y `ronda1/c/capturas/hoy-*`; marcar con ratón y teclado; ficha y
«Nuevo hábito»; a 360 y 390 px, idéntico a `master` (fase 9).

### Pruebas (escribir primero)

- [x] T025 [US1] Añadir a `e2e/escritorio.spec.ts` las comprobaciones de Hoy a 1280×800 (US1-3 a US1-7): con 6 hábitos, los tres primeros en la columna izquierda en orden y los tres siguientes a la derecha (por `boundingBox`); el carril de tareas mide 290 px y está a la derecha; a 1100 px las tareas van debajo de los hábitos; un nombre largo ocupa como mucho dos líneas y tiene `title`; la racha mide ≥ 64 px; marcar con Espacio y Enter con el foco en el círculo cambia `aria-pressed`
- [x] T026 [US7] Añadir a `e2e/escritorio.spec.ts` la parte «Nuevo hábito» de la prueba **(c)** de FR-102 (US7-9, US7-10): a 1280 px abrir «Nuevo hábito», escribir nombre y descripción con el foco en la descripción, `setViewportSize` a 900 y de vuelta a 1280: la hoja sigue abierta, el texto intacto y el foco en la descripción; enviar y cambiar el ancho en el mismo momento crea un solo hábito (se comprueba con `GET /api/v1/habits` y se borra al final)

### Implementación

- [x] T027 [US1] En `src/app/(app)/today/today-view.tsx`, añadir los envoltorios `.bloque-resumen` (marcador y repaso), `.bloque-habitos` (la lista, con `style={{ '--filas-habitos': filasPorColumna(n) }}` en el `ul`) y `.bloque-tareas` (título y lista de «Tareas de hoy»), con `className` que por debajo de 1024 px es `display: contents` (regla en `escritorio.css` fuera de media query, permitida por la guarda) (FR-020, FR-021, research D10)
- [x] T028 [US1] Hacer controlado `HabitManager` en `src/app/(app)/today/habit-manager.tsx` (`archivadosAbierto`, `onAlternarArchivados`, `onBorrar`) y sacar `ConfirmarBorrado` a `TodayView`, que lo pinta una vez; en `today-view.tsx` pintar la copia del móvil en su sitio con `lg:hidden` y la de escritorio en `div.gestionar-escritorio` (`hidden lg:block`) justo después de `.bloque-habitos`, las dos con el enlace «Hacer el repaso ahora» (FR-022, research D9)
- [x] T029 [US1] Pasar `NuevoHabito` (`today/habit-manager.tsx`) al borrador `habito:nuevo` de `useBorrador`: valores, `campo` al enfocar (por `name`), alta con `idAlta` en lugar de `randomId()` en el envío, `empezarEnvio`/`terminarEnvio`; la regla de I11 (con algo escrito, fuera/Esc no cierran) se mantiene; la sugerencia se pasa como valor inicial de `abrir` (FR-062, FR-063, research D7)
- [x] T030 [US1] Añadir `title={nombre}` al nombre en `src/components/ui/fila.tsx` y `title={task.title}` al título en `src/components/task-item.tsx` (FR-024)
- [x] T031 [US1] Estado vacío y «todo hecho» de Hoy en escritorio (FR-026, US1-10): sin hábitos, `today-view.tsx` no pinta `.bloque-habitos` ni las copias de gestionar vacías, y la bienvenida (`.vacio`) queda en la columna principal como en `hoy-vacio-*`; con todo hecho, el marcador completo y la tarjeta del repaso hecho caben en la franja. El botón «Añadir tarea» del carril llega con el diálogo de tarea (T040)
- [x] T032 [US1] Escribir en `src/app/escritorio.css` Hoy a partir de `mockups/escritorio/ronda2/hoy.css`: rejilla «cab / res / hab / gest / tar» desde 1024 px, carril de 290 px desde 1280 px, dos columnas con `@container habitos (min-width: 600px)` y `grid-auto-flow: column`, nombres y títulos a dos líneas con `line-clamp: 2` cortando entre palabras, racha con `min-width: var(--ancho-racha)` y `flex: 0 0 auto`, estado vacío dentro del marco (FR-020 a FR-026)
- [x] T033 [US1] Comprobar a mano en `npm run dev` sin sesión que `/login` a 1280 px es la columna centrada y que nada da errores en la consola; cerrar la fase 3 (lint, typecheck, test, build, commit, push, CI en verde)

**Punto de control**: Hoy tiene su vista de escritorio; el resto de pantallas siguen como columna.

---

## Fase 4: Historia de usuario 3 — Tareas y Calendario con carril (Prioridad: P2)

**Objetivo**: Tareas y Calendario con columna principal y carril, y el diálogo «Nueva tarea» /
«Editar tarea» en escritorio con el borrador compartido con el formulario del móvil.

**Prueba independiente**: a 1024 y 1280 px, `/tasks` y `/calendar` frente a `tareas-*` y
`calendario-*`; crear, editar, completar y reabrir con ratón y teclado; añadir desde un día; sin
conexión.

### Pruebas (escribir primero)

- [x] T034 [US7] Añadir a `e2e/escritorio.spec.ts` la parte «Nueva tarea» de la prueba **(c)** de FR-102 (US7-9, US7-10, SC-007): en `/tasks` a 1280 px abrir «Añadir tarea» (se abre el diálogo), escribir título y nota con el foco en la nota, pasar a 900 px (el formulario aparece en la lista con el mismo texto y el foco en la nota) y volver a 1280 (otra vez el diálogo); enviar mientras se cambia el ancho crea una sola tarea (`GET /api/v1/tasks`), que se borra al final
- [x] T035 [US3] Añadir a `e2e/escritorio.spec.ts` la prueba **(d)** para el diálogo de tarea y las comprobaciones de US3: «Nueva tarea» desde Tareas, desde el carril de Hoy y desde el día 15 del calendario (con «15» como fecha fija), y «Editar tarea» desde un título: mismas reglas de foco y cierre que T013; con cambios, Esc y el velo no cierran y ✕ sí; a 1280 px el carril de `/tasks` y el día de `/calendar` miden 290 px y están a la derecha; la barra del día dice «Añadir tarea…» a 1280 y el texto completo a 1100; el Tab va de la columna principal al carril (FR-036)

### Implementación

- [x] T036 [US3] Pasar `TaskForm` (`src/components/task-form.tsx`) al borrador `tarea:nueva:<pantalla>` (prop nueva `pantalla: 'tareas' | 'hoy' | 'calendario'`): abrir con `abrir()` (con `fechaFija` en el calendario), valores, `campo`, `idAlta` como id del alta y `empezarEnvio`/`terminarEnvio`; si `useEsEscritorio()` es cierto, la barra no se despliega (el borrador se abre y lo enseña el diálogo); por debajo de 1024 px, igual que ahora; `data-abre` en la barra (FR-031, FR-032, FR-062, FR-063, research D8)
- [x] T037 [US3] Pasar `EditarTarea` (`src/components/task-item.tsx`) al borrador `tarea:editar:<id>`, con `antes` y `enviado` en el almacén en lugar de `useState`/`useRef`; el título de la tarea abre el borrador; en escritorio la fila no se transforma en formulario (lo enseña el diálogo); «guardar al salir del formulario» sigue igual en el móvil (I19 de la 006) (FR-031, FR-032, FR-062)
- [x] T038 [US3] Extraer de `task-form.tsx` y `task-item.tsx` las funciones de envío (alta con `idAlta`, edición con `camposCambiadosTarea` y `enviado`) a un módulo común (`src/components/envio-tarea.ts`) que usen la pieza del móvil y el diálogo, para no duplicar reglas
- [x] T039 [US3] Crear `src/components/dialogo-tarea.tsx` (`DialogoTarea`, prop `pantalla`): si `useEsEscritorio()` y hay un borrador de tarea abierto de esa pantalla (`masReciente`), pinta una `HojaInferior` con título «Nueva tarea» o «Editar tarea», `CamposTarea` con los valores del borrador, el error y los botones del formulario del móvil («Añadir tarea»/«Guardar», «Cancelar», y borrar en la edición); Esc y el velo no cierran si hay cambios, ✕ y «Cancelar» sí (descartando solo lo no guardado); con `tarea:nueva:hoy` abierto y por debajo de 1024 px se sigue pintando (como hoja inferior), porque Hoy no tiene formulario en el móvil (research D8)
- [x] T040 [US3] Montar `DialogoTarea` en `tasks/tasks-view.tsx` (`pantalla="tareas"`), `today/today-view.tsx` (`"hoy"`) y `calendar/page.tsx` (`"calendario"`); añadir al carril de Hoy un botón «Añadir tarea» solo de escritorio (`hidden lg:flex`, `data-abre="tarea:nueva:hoy"`) que abre el borrador `tarea:nueva:hoy` (FR-023); tras cruzar los 1024 px, la pieza que se monta devuelve el foco al `campo` del borrador, si no al primer campo y si no al `h1` (FR-062)
- [x] T041 [US3] En `tasks/tasks-view.tsx`, envolver la barra y los grupos en `.tareas-principal` y los dos plegables en `.tareas-carril` (`display: contents` por debajo de 1024 px) (FR-030)
- [x] T042 [US3] En `calendar/page.tsx`, envolver el mes (cabeza, rejilla y leyenda) en `.cal-mes`; en la barra del día (`TaskForm` con `fixedDate`), pintar dos `input` de solo lectura: el de siempre con `xl:hidden` y otro con `placeholder="Añadir tarea…"` y `hidden xl:block` (FR-033, FR-034, research D11)
- [x] T043 [US3] Escribir en `src/app/escritorio.css` Tareas y Calendario a partir de `ronda2/pantallas.css`: rejillas «cab / red / pri / car» y «cab / red / mes / dia», carril desde 1280 px (el hueco bajo el carril se queda), celdas de 80 px, mes a todo el ancho sin conexión (`:has()`), títulos de tarea a dos líneas, diálogo de tarea (`.hoja .formulario.en-linea` sin fondo), y el hover de celdas, nota del día y barra «Añadir tarea» (FR-030, FR-033, FR-035, FR-008)
- [x] T044 [US3] Cerrar la fase 4 (lint, typecheck, test, build, commit, push, CI en verde)

**Punto de control**: Tareas y Calendario con vista propia; crear y editar tareas en diálogo en
escritorio y en la lista en el móvil, con el mismo borrador.

---

## Fase 5: Historia de usuario 4 — Diario con semana y día a la vez (Prioridad: P2)

**Objetivo**: el Diario de escritorio en dos columnas con las URL combinadas, un solo guardado por
página y el teclado en pantalla.

**Prueba independiente**: a 1024 y 1280 px, `/notes` frente a `diario-*`; escribir, cambiar de día y
volver; semanas y «Ver notas anteriores»; cada URL del móvil en escritorio y una combinada en el
móvil.

### Pruebas (escribir primero)

- [x] T045 [P] [US4] Escribir `tests/notes-rutas.test.ts` contra `src/features/notes/rutas.ts` con cada fila de `contracts/rutas-diario.md`: §1 normalización (`d`, `w` y `vista` inválidos; semanas posteriores a la actual se muestran como la actual), §2 vista del móvil en sus siete filas y en orden (incluida `?w=<lunes pasado>&d=<hoy>` → el día), §3 las siete URL del escritorio (`der`, `izq` y día marcado, también «ninguno» cuando la semana no contiene `d`), §4 los cinco enlaces
- [x] T046 [US4] Añadir a `e2e/escritorio.spec.ts` la prueba **(b)** de FR-102 (US4): a 1280 px, cada URL de `contracts/rutas-diario.md` §3 enseña la columna izquierda y la derecha esperadas; ‹, un día, «Ver notas anteriores» y una semana de la lista mantienen el día de la derecha; «Atrás» deshace cada paso; a 390 px, `/notes?w=<lunes pasado>&d=<hoy>` enseña el día de hoy y `/notes?vista=anteriores&d=<hoy>` la lista. Y escribir en hoy, elegir ayer sin esperar y volver: el texto está entero (SC-007; con `prueba2`, borrando después lo escrito)
- [x] T047 [US4] Añadir a `e2e/escritorio.spec.ts` la prueba **(f)** de FR-102 (FR-049): a 1280×800, en `/notes` con una nota larga y el foco al final del texto, insertar con `page.evaluate` un `div.aviso` con texto en el contenedor real `.avisos`; su caja no se cruza con la de la columna derecha (`.diario-der`); y con el foco en el campo, la barra lateral, `[data-estado-red]` y `.avisos` siguen con `visibility: visible` (FR-048)

### Implementación

- [x] T048 [US4] Crear `src/features/notes/rutas.ts` con `resolverDiario({ d, w, vista }, hoy)` → `{ movil, escritorio: { der, izq, marcado } }` y `hrefDia`, `hrefSemana`, `hrefAnteriores`, `hrefEstaSemana`, según `contracts/rutas-diario.md`; dejar en verde T045 (FR-041 a FR-046, research D12)
- [x] T049 [US4] Crear `src/app/(app)/notes/diario-vista.tsx` (`DiarioVista`, cliente) que llama **una sola vez** a `useCopia('diario')`, `useDia` y `useNoteSaver` con todas las notas que necesitan las dos vistas, y pasa el guardado a las piezas; adaptar `notes/dia-diario.tsx` (`HoyDiario`, `DiaDeLaSemana`, `DiaFijo`, `DiaFuturo`, `EditorDia`) y `notes/semana-texto.tsx` (`SemanaActual`, `SemanaPasada`) para que reciban el guardado y el día en lugar de crearlos, **sin cambiar su marcado**; `use-note-saver.ts` no cambia (FR-047, research D12)
- [ ] T050 [US4] Reescribir `src/app/(app)/notes/page.tsx` para llamar a `resolverDiario`, pedir las notas de las dos vistas y pintar `DiarioVista`; comprobar a mano en `npm run dev` que las URL del móvil a 390 px siguen enseñando lo mismo que en `master` **(código hecho; la comprobación a mano necesita sesión y queda para la fase 9: T070/T074)**
- [x] T051 [US4] Crear `src/app/(app)/notes/semana-lateral.tsx` (`hidden lg:block`): con `izq` de semana, `WeekHeader` con los enlaces del escritorio, la lista de días con nota (sin futuros, con hoy siempre que esté en la semana) con fecha y extracto de dos líneas sacado de `saver.valueOf(día)`, el día marcado con `aria-current="date"` e invertido, y «Ver notas anteriores» al pie; con `izq` de lista, «‹ Esta semana» y la lista de semanas con los enlaces del escritorio; dar a `WeekHeader` y `PastWeeksList` una prop de enlaces para pintar las dos versiones sin duplicar marcado (FR-042, FR-043, FR-044)
- [x] T052 [US4] En `DiarioVista`, montar `div.diario-escritorio` con la columna izquierda y el editor de `der` a la derecha (`.diario-der`): si la vista del móvil es ese editor, el envoltorio es `display: contents` por debajo de 1024 px; si no, se pinta además la pieza del móvil con `lg:hidden` y el envoltorio lleva `hidden lg:grid` (research D12)
- [x] T053 [US4] Añadir `html[data-teclado]` en `src/components/teclado-diario.tsx`: en `medirTeclado()` ponerlo o quitarlo según `hayTeclado()` con `innerHeight`, `visualViewport.height`, `offsetTop` y `scale`; quitarlo en `mostrarBarra()` (FR-048, research D13)
- [x] T054 [US4] Escribir en `src/app/escritorio.css` el Diario a partir de `ronda2/pantallas.css`: rejilla de 290 px + texto a `calc(68ch + 8px)`, columna izquierda `sticky` con línea a la derecha, días con extracto a dos líneas y el elegido invertido, cabecera del día sin «‹», hover de días; `html[data-escribiendo]:not([data-teclado])` devuelve `visibility: visible` a `.avisos` y `[data-estado-red]` y quita el `padding-bottom` extra de `main`; y `html:has(.diario-escritorio) .avisos` sobre la columna izquierda (FR-040, FR-043, FR-048, FR-049, research D14)
- [x] T055 [US4] Cerrar la fase 5 (lint, typecheck, test, build, commit, push, CI en verde)

**Punto de control**: el Diario de escritorio funciona con todas las URL y el móvil enseña lo mismo
que antes.

---

## Fase 6: Historia de usuario 5 — Repaso en pantalla completa (Prioridad: P2)

**Objetivo**: el Repaso de escritorio en dos zonas y el foco en «Sí, cumplido» y «Volver a Hoy» en
cualquier anchura.

**Prueba independiente**: a 1024 y 1280 px, `/review` frente a `repaso-*` en sus tres pasos; repaso
entero con el teclado; a 390 px, el foco.

### Pruebas (escribir primero)

- [x] T056 [US5] Añadir a `e2e/escritorio.spec.ts` la prueba **(e)** de FR-102 (US5, SC-005) con `prueba2` (3 hábitos sin marcar y repaso activo): a 1280×800, sin barra lateral; la portada no mueve el foco; Tab hasta «Empezar» y Enter; en cada pregunta el foco está en «Sí, cumplido» y el contador dice «N de 3»; Enter (sí), Tab + Enter (saltar), Enter; en el final el foco está en «Volver a Hoy» y la lista enseña dos hechos y un «Saltado»; la lista no cambia de posición entre la portada y la primera pregunta; repetir a 390×844 solo para el foco. Al terminar, desmarcar con la API lo marcado para dejar la cuenta como estaba

### Implementación

- [x] T057 [US5] En `src/app/(app)/review/review-flow.tsx`, añadir el estado `saltados` (no cambia lo que se envía) y el foco de FR-081: `useEffect` sobre `[paso, i]` que enfoca «Sí, cumplido» en cada pregunta y «Volver a Hoy» en el final (refs en los dos botones); la portada no mueve el foco
- [x] T058 [US5] En `review-flow.tsx`, añadir los envoltorios de escritorio `div.repaso-esc` (contador y ✕) y `div.repaso-zonas` con la lista `<ul className="repaso-lista hidden lg:grid" aria-label="Hábitos del día">` (todos los hábitos del día: hecho con ✓ en fila amarilla, saltado con «Saltado», actual con `aria-current="step"`, pendiente) y la zona derecha (portada, pregunta o final), sin cambiar lo que se ve por debajo de 1024 px (envoltorios `display: contents`, lista oculta) (FR-050, FR-051, FR-052)
- [x] T059 [US5] Escribir en `src/app/escritorio.css` el Repaso a partir de `ronda2/pantallas.css`: 1120 px centrado en la ventana, zonas centradas en vertical, lista de 290 px con sus cuatro estados (también sobre la portada negra), `h1` a 3 rem, descripción a 60ch, botones iguales en 430 px a 24 px del texto, sin barra de segmentos, `.repaso-ok`; y la portada y el final con las mismas dos zonas (FR-050 a FR-052)
- [x] T060 [US5] Cerrar la fase 6 (lint, typecheck, test, build, commit, push, CI en verde)

---

## Fase 7: Historia de usuario 6 — Ajustes en dos columnas (Prioridad: P3)

**Objetivo**: Ajustes con las tarjetas en dos columnas y el texto de la copia según el dispositivo
en escritorio.

**Prueba independiente**: a 1024 y 1280 px, `/settings` frente a `ajustes-*`; Tab izquierda →
derecha; textos en Chrome de escritorio y con agente de iPad.

### Pruebas (escribir primero)

- [ ] T061 [US6] Añadir a `e2e/escritorio.spec.ts` las comprobaciones de Ajustes (US6-1 a US6-4): a 1280 px dos columnas (Cuenta, Repaso diario y Avisos a la izquierda; Copia de seguridad y Zona peligrosa a la derecha, por `boundingBox`), sin «‹ Hoy»; el Tab recorre la izquierda entera antes que la derecha; «Exportar copia» y «Traer datos» en una línea cada uno a 1024 px (alto de una línea); el texto de la copia es «Se descarga un archivo en tu carpeta de descargas. Guárdalo en un lugar seguro.» en Chromium de escritorio y «…guardar en Archivos o iCloud.» con el agente de usuario de un iPad

### Implementación

- [ ] T062 [US6] En `src/app/(app)/settings/page.tsx`, envolver Cuenta, `ProfileForm` y `PushSettings` en `.ajustes-izq` y la copia y `DeleteAccount` en `.ajustes-der` (`display: contents` por debajo de 1024 px) y poner `lg:hidden` en la cabecera con «‹ Hoy» (FR-060)
- [ ] T063 [US6] En `src/app/(app)/settings/export-backup.tsx`, pintar el texto actual con `lg:hidden` y, con `hidden lg:inline`, el de escritorio elegido con `isIOS()` tras hidratar (`useSyncExternalStore`, en el servidor el de «carpeta de descargas»): iOS → «Se descarga un archivo que puedes guardar en Archivos o iCloud.»; los demás → «Se descarga un archivo en tu carpeta de descargas. Guárdalo en un lugar seguro.» (FR-061, research D16)
- [ ] T064 [US6] Escribir en `src/app/escritorio.css` Ajustes a partir de `ronda2/pantallas.css`: rejilla «tit / red / izq der», 1120 px, `.botones-fila .btn { white-space: nowrap }` (FR-060, FR-061)
- [ ] T065 [US6] Cerrar la fase 7 (lint, typecheck, test, build, commit, push, CI en verde)

---

## Fase 8: Pulido sin sesión

**Propósito**: lo transversal que no necesita entrar en la app.

- [ ] T066 [P] Revisar `src/app/escritorio.css` frente a `mockups/escritorio/ronda2/comun.css`, `hoy.css` y `pantallas.css` y `contracts/interfaz.md` §1–§4: que no falte ninguna regla de las pantallas con vista propia, que todas usan tokens y variables (nada de colores literales) que la guarda de T008 sigue en verde, y que el código nuevo no registra manejadores globales de `keydown`/`keyup` nuevos (FR-007)
- [ ] T067 [P] Repasar que ningún archivo de la lista «Sin cambios» de `plan.md` (estructura del proyecto) se ha modificado (`git diff --stat master -- supabase src/app/api src/lib/offline public src/app/(app)/notes/use-note-saver.ts src/app/tablero.css`), y que no hay ninguna migración nueva
- [ ] T068 Actualizar `saas/README.md` con la vista de escritorio (desde 1024 px, pantallas con vista propia) y cómo ejecutar las pruebas de Playwright (`.env.e2e.local`, `e2e:referencias`, `test:e2e`); cerrar la fase 8 (lint, typecheck, test, build, commit, push, CI en verde)

---

## Fase 9: Validación con sesión (necesita a la persona: `prueba1` y `prueba2`)

**Propósito**: todo lo que necesita iniciar sesión o mirar a mano. La persona rellena
`saas/.env.e2e.local` y prepara las cuentas como dice quickstart §0.

- [ ] T069 Preparar las cuentas (quickstart §0) y ejecutar `npx playwright install chromium`; comprobar que `npx playwright test --project=setup` entra con las dos
- [ ] T070 Comparar el móvil con `master` (quickstart §2): copia de trabajo de `master` compilada en el puerto 3100, `npm run e2e:referencias` contra ella y `npm run test:e2e -- movil-capturas` contra la rama; **todas idénticas** a 360×780 y 390×844 en claro y oscuro (SC-001, FR-004, FR-100). Si alguna difiere, corregir y volver a la fase que corresponda
- [ ] T071 Ejecutar `npm run test:e2e -- geometria escritorio` (quickstart §3): las pruebas (a)–(f) de FR-102 y las de geometría en verde (SC-003 a SC-007)
- [ ] T072 Comparar con el MCP de Playwright, a 1280×800 en claro y oscuro (y a 1024×768 las pantallas con carril), cada pantalla y diálogo de `contracts/interfaz.md` §3 y §4 con `mockups/escritorio/ronda2/capturas/` y `ronda1/c/capturas/` (SC-002, FR-100); capturas a `saas/.playwright-mcp/`
- [ ] T073 Comprobaciones a mano de quickstart §4: hover, sin conexión (pastilla, Calendario bloqueado, enlace apagado), Diario con teclado físico (escribir, cambiar de día sin esperar, nada se pierde), textos de Ajustes; medir que marcar un hábito y completar una tarea a 1280 px se ve en menos de 100 ms (SC-008)
- [ ] T074 Recorrer cada pantalla en la vista previa de Vercel de la rama a 360 y a 430 px, y a 1280 px en un ordenador; en el iPhone, el Diario con el teclado como antes (FR-101, quickstart §5)
- [ ] T075 Anotar en `research.md` los resultados (sección «Resultados de la validación», como en la 006) y las decisiones tomadas durante la implementación; commit y push de la documentación

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Fase 1** (preparación): sin dependencias.
- **Fase 2** (base): depende de la 1. **Bloquea todas las historias.**
- **Fase 3** (US1, Hoy): depende de la 2.
- **Fase 4** (US3, Tareas y Calendario): depende de la 2 y de la 3 (T040 añade el botón y el
  diálogo al carril de Hoy).
- **Fase 5** (US4, Diario), **fase 6** (US5, Repaso) y **fase 7** (US6, Ajustes): dependen solo de
  la 2; son independientes entre sí y de la 3 y la 4.
- **Fase 8**: después de todas las historias.
- **Fase 9**: al final; es la única que necesita a la persona.

### Historias

- **US2** (el móvil no cambia) no tiene fase propia: sus pruebas se escriben en la fase 1 (T005,
  T006) y se ejecutan en la 9 (T070); cada fase la protege con la guarda de T008.
- **US7** (diálogos y teclado) se reparte: base de diálogos y «Saltar al contenido» en la fase 2;
  cambio de ancho de «Nuevo hábito» en la 3 y de «Nueva tarea» en la 4.

### Dentro de cada fase

- Pruebas antes que el código; las de Vitest, en rojo antes de implementar.
- Módulos puros antes que los componentes que los usan; marcado antes que el CSS que lo coloca.
- La fase se cierra con la CI en verde antes de empezar la siguiente.

### Oportunidades en paralelo

- Fase 1: T005 y T006 (archivos distintos).
- Fase 2: T010 y T011 (pruebas); T016, T017 y T018 (componentes nuevos).
- Fases 5, 6 y 7 entre sí, una vez cerrada la 2.
- Fase 8: T066 y T067.

## Ejemplo en paralelo (fase 2)

```text
Pruebas a la vez:
  T010 tests/teclado.test.ts y tests/hoy-columnas.test.ts
  T011 tests/borradores.test.ts
Componentes a la vez:
  T016 src/components/pestanas.ts
  T017 src/components/barra-lateral.tsx
  T018 src/components/saltar-al-contenido.tsx
```

## Estrategia de implementación

### MVP primero (US1)

1. Fases 1 y 2: red de seguridad, marco y diálogos.
2. Fase 3: Hoy.
3. **Parar y validar**: Hoy en escritorio y el móvil idéntico (se puede adelantar T070 solo para Hoy
   si la persona está disponible).

### Entrega incremental

Cada fase deja `master`-able la rama: el escritorio avanza pantalla a pantalla y las que aún no
tienen vista propia se ven como columna de 1120 px con barra lateral, sin nada roto.

## Notas

- Si una tarea parece necesitar un cambio en la base de datos, la API o `sw.js`, **parar y avisar**.
- Las capturas de Playwright y del MCP tienen datos de la cuenta: nunca se suben.
- Commits pequeños; ningún commit mezcla dos fases.
