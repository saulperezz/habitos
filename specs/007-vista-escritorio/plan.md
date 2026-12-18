# Plan de implementación: Vista de escritorio de Mis Hábitos

**Rama**: `007-vista-escritorio` | **Fecha**: 2026-12-17 | **Especificación**: [spec.md](spec.md)

**Entrada**: especificación de `specs/007-vista-escritorio/spec.md`. Solo se toca `saas/`;
`mockups/` es la referencia visual y no se modifica.

## Resumen

A partir de 1024 px, Mis Hábitos tiene vista propia en Hoy, Tareas, Calendario, Diario, Repaso y
Ajustes, y Entrar y Error se ven como columna centrada, según los mockups aprobados
(`mockups/escritorio/ronda2/` y, para Hoy, `ronda1/c/`). El móvil de 360–430 px no cambia, salvo el
foco del Repaso (FR-081). **Sin cambios en la base de datos, la API ni el service worker.**

Enfoque técnico (decisiones en [research.md](research.md)):

- **Un solo punto de corte** en px para CSS (`lg`/`xl` redefinidos en `@theme`) y JavaScript
  (`src/lib/escritorio.ts`) (D1).
- **Todo el CSS de escritorio** en `src/app/escritorio.css`, dentro de media queries, copiado de los
  mockups; una prueba de Vitest vigila que no haya reglas fuera de ellas (D2).
- **Dos piezas pintadas en el servidor** y mostradas u ocultas con CSS; JavaScript solo decide lo que
  pasa tras una acción (abrir un formulario o un diálogo) (D3).
- **Marco**: barra lateral, «Saltar al contenido», ancho de 1120 px y avisos (D4, D5).
- **Diálogos**: la misma `HojaInferior` (`<dialog>` nativo), centrada desde 1024 px; foco al primer
  campo solo en escritorio; devolución del foco robusta al cambiar de ancho (D6).
- **Formularios duplicados**: almacén de borradores en memoria compartido por la pieza del móvil y la
  del escritorio, con el id del alta generado al abrir (D7–D9).
- **Diario**: función pura que resuelve las URL combinadas para las dos vistas, una sola instancia de
  `useNoteSaver` por página y `html[data-teclado]` para el teclado en pantalla (D12–D14).
- **Pruebas primero**: Vitest en la CI para todo lo puro y la guarda de CSS; `@playwright/test` en
  local con sesión para las capturas del móvil frente a `master` y las seis pruebas de FR-102 (D18).

## Contexto técnico

**Lenguaje/versión**: TypeScript 6 (estricto), React 19, CSS (Tailwind 4 y CSS propio en
`@layer components`).

**Dependencias principales**: Next.js 16 App Router, Tailwind 4, `@supabase/ssr`, Zod 4.

- **Una dependencia de desarrollo nueva**: `@playwright/test`, para las pruebas de FR-102 y la
  comparación de capturas con `master` (research D18, «Seguimiento de complejidad»). No llega al
  navegador ni al servidor de la app. El script `test:e2e` ya existe en `package.json` desde el MVP,
  sin la dependencia.
- Ninguna dependencia de ejecución nueva.

**Almacenamiento**: sin cambios. Ni Supabase (ninguna migración), ni IndexedDB, ni `localStorage`,
ni cachés del service worker. Solo estado de interfaz en memoria (borradores, data-model).

**Pruebas**:

- Vitest (CI): `escritorio-css`, `borradores`, `notes-rutas`, `teclado`, `hoy-columnas`.
- Playwright (local, con las cuentas `prueba1` y `prueba2`): `movil-capturas` (360×780 y 390×844,
  claro y oscuro, frente a `master`), `geometria` y `escritorio` (FR-102 a–f).
- MCP de Playwright: 1280×800 frente a los mockups (constitución, FR-100); vista previa de Vercel a
  360 y 430 px (FR-101).

**Plataforma**: PWA. Móvil (Safari de iOS como app de pantalla de inicio) y, desde 1024 px, Chrome,
Edge, Safari y Firefox de escritorio actuales (container queries, `:has()`, `<dialog>` modal,
`checkVisibility()`).

**Tipo de proyecto**: aplicación web Next.js en `saas/`.

**Objetivos de rendimiento**: marcar un hábito o completar una tarea en escritorio se ve en menos de
100 ms (SC-008), con la misma actualización optimista del móvil; ningún JavaScript nuevo en el camino
de marcar.

**Restricciones**:

- 360–430 px idéntico a `master` píxel a píxel (salvo FR-081).
- Ninguna regla nueva que actúe por debajo de 1024 px, salvo ocultar marcado propio y envoltorios
  `display: contents`.
- Sin pérdida de texto al cambiar de ancho o de día (principio IV, SC-007).
- Teclado completo con foco visible, sin atajos propios.
- Funciona sin conexión como la 005/006.

**Escala/alcance**: 8 pantallas, 7 diálogos, unos 30 archivos de `saas/src` tocados (la mayoría con
pocas líneas) y 1 hoja de estilos nueva de unas 450 líneas.

## Comprobación de Constitución

*Puerta: superada antes de la fase 0 y revisada tras el diseño de la fase 1.*

| Principio | Cumplimiento |
|---|---|
| **I. Next.js con lógica compartida** | Las páginas siguen siendo Server Components; las piezas nuevas de cliente son las interactivas (barra lateral por la ruta activa, «Saltar al contenido», diálogo de tarea, columna del Diario). Ninguna escritura nueva: se usan las Server Actions y la cola de siempre. TypeScript estricto. La única dependencia nueva, `@playwright/test`, es de desarrollo y se justifica abajo. ✅ |
| **II. Datos privados y seguros** | Sin cambios de datos, RLS ni secretos. Las credenciales de las cuentas de prueba van en `saas/.env.e2e.local`, que `.gitignore` ya cubre; las capturas con datos de la cuenta, en carpetas ignoradas. Ningún tercero nuevo. ✅ |
| **III. Móvil primero** | El móvil no cambia y se comprueba píxel a píxel frente a `master` a 360 y 390 px. El escritorio respeta 44×44, colores en variables y modo oscuro. ✅ |
| **IV. Integridad de datos** | Sin migraciones. Lo escrito en formularios sobrevive al cambio de ancho (almacén de borradores) y el alta no se duplica (id al abrir + alta idempotente de la 005). El Diario conserva `useNoteSaver` sin cambios y pasa a tener **una sola instancia por página**, para que dos guardados no compitan por la misma nota. Nada guarda solo al perder el foco. ✅ |
| **V. Simplicidad** | Sin componentes de diálogo nuevos (se reutiliza `HojaInferior`), sin librerías de estado ni de UI, sin rutas nuevas. El almacén de borradores es un módulo pequeño con parte pura. ✅ |
| **VI. Escritorio como ampliación** | **Vista de escritorio: sí** — Hoy, Tareas, Calendario, Diario, Repaso y Ajustes; Entrar (sin barra lateral) y Error (con barra lateral) como columna centrada. Los estilos de escritorio solo actúan desde 1024 px (`escritorio.css` en media queries, `lg:`/`xl:`); el marcado propio está oculto por debajo; nada cambia reglas que actúen por debajo de 1024 px (guarda en Vitest + capturas frente a `master`). Entre 431 y 1023 px, la columna móvil centrada de siempre. Modo oscuro, variables CSS, 44×44 y teclado con foco visible en escritorio. Única excepción por debajo de 1024 px: el foco del Repaso (FR-081), que la spec permite. ✅ |
| **Restricciones técnicas** | Interacciones en menos de 100 ms con la misma lógica optimista; botones y campos reales; textos y documentación en español. ✅ |
| **App antigua congelada** | No se toca. ✅ |
| **Flujo y calidad** | Rama `007-vista-escritorio`; `lint`, `typecheck`, `test` y `build` en cada fase; capturas con el MCP de Playwright a 360×780, 390×844 y 1280×800 de cada pantalla tocada (las dos primeras, además, automatizadas frente a `master`); recorrido en la vista previa a 360 y 430 px. Ningún cambio de BD, así que `db.test.ts` no cambia. ✅ |

**Revisión tras la fase 1**: sin infracciones. Tres cambios invisibles por debajo de 1024 px, todos
anotados en research y comprobados por la prueba de capturas: la fecha de Hoy como `h1` (D5), el
atributo `title` en nombres y títulos (D10) y el atributo `html[data-teclado]`, que ninguna regla del
móvil lee (D13). Lo que conviene confirmar con la persona está al final de [research.md](research.md).

## Estructura del proyecto

### Documentación (esta funcionalidad)

```text
specs/007-vista-escritorio/
├── spec.md
├── plan.md              # este archivo
├── research.md          # fase 0: D1–D19
├── data-model.md        # fase 1: sin BD; borradores y estado del Diario en la URL
├── quickstart.md        # fase 1: guía de validación
├── contracts/
│   ├── interfaz.md      # marco, pantallas, diálogos, teclado y atributos
│   └── rutas-diario.md  # URL del Diario en móvil y escritorio
├── checklists/
│   └── requirements.md
└── tasks.md             # fase 2 (/speckit-tasks)
```

### Código fuente (`saas/`)

```text
saas/
├── package.json                       # + @playwright/test (dev), scripts e2e:referencias
├── playwright.config.ts               # NUEVO: proyectos setup, movil (360, 390 × claro/oscuro), escritorio
├── e2e/                               # NUEVO (no corre en la CI)
│   ├── auth.setup.ts                  # entra con prueba1 y prueba2 → e2e/.auth/ (ignorada)
│   ├── utilidades.ts                  # bloquear escrituras, suprimir vencidas, primer visible, cajas
│   ├── movil-capturas.spec.ts         # SC-001 frente a master
│   ├── geometria.spec.ts              # SC-003, 1023/1024
│   └── escritorio.spec.ts             # FR-102 (a)–(f)
├── .gitignore                         # + e2e/.auth/, e2e/capturas-master/
├── src/
│   ├── app/
│   │   ├── globals.css                # + @import './escritorio.css'; --breakpoint-lg/xl en px
│   │   ├── escritorio.css             # NUEVO: todo el CSS de escritorio (D2)
│   │   ├── (app)/
│   │   │   ├── layout.tsx             # + SaltarAlContenido, BarraLateral
│   │   │   ├── error.tsx              # sin cambios de marcado (solo CSS)
│   │   │   ├── today/today-view.tsx   # envoltorios, --filas-habitos, copias de gestionar, carril, DialogoTarea
│   │   │   ├── today/habit-manager.tsx# controlado; NuevoHabito con useBorrador; data-abre
│   │   │   ├── tasks/tasks-view.tsx   # .tareas-principal / .tareas-carril, DialogoTarea
│   │   │   ├── calendar/page.tsx      # .cal-mes, barra del día con dos textos, DialogoTarea
│   │   │   ├── notes/page.tsx         # resolverDiario; datos de las dos vistas
│   │   │   ├── notes/diario-vista.tsx # NUEVO: un solo useNoteSaver; pieza móvil + rejilla de escritorio
│   │   │   ├── notes/semana-lateral.tsx # NUEVO: columna izquierda (semana o lista)
│   │   │   ├── notes/dia-diario.tsx, semana-texto.tsx, past-weeks-list.tsx, week-header.tsx
│   │   │   │                          # reciben el guardado y los enlaces; mismo marcado en el móvil
│   │   │   ├── review/review-flow.tsx # zonas de escritorio, lista, «saltados», foco FR-081
│   │   │   └── settings/page.tsx, export-backup.tsx # columnas, «‹ Hoy» oculto, texto de la copia
│   ├── components/
│   │   ├── barra-lateral.tsx          # NUEVO
│   │   ├── saltar-al-contenido.tsx    # NUEVO
│   │   ├── pestanas.ts                # NUEVO: pestañas compartidas con bottom-nav.tsx
│   │   ├── bottom-nav.tsx             # usa pestanas.ts (mismo marcado)
│   │   ├── dialogo-tarea.tsx          # NUEVO: «Nueva tarea» / «Editar tarea» en escritorio
│   │   ├── task-form.tsx, task-item.tsx # borrador compartido; title; abrir diálogo en escritorio
│   │   ├── teclado-diario.tsx         # + html[data-teclado] con hayTeclado()
│   │   ├── ui/hoja-inferior.tsx       # velo por debajo, foco al abrir (≥1024) y al cerrar
│   │   ├── ui/cabecera.tsx            # fecha como h1
│   │   └── ui/fila.tsx                # title en el nombre
│   ├── features/notes/rutas.ts        # NUEVO: resolverDiario y enlaces (puro)
│   └── lib/
│       ├── escritorio.ts              # NUEVO: ESCRITORIO, CARRIL, useEsEscritorio, hayTeclado, filasPorColumna
│       └── borradores.ts              # NUEVO: almacén de borradores (parte pura + gancho)
└── tests/
    ├── escritorio-css.test.ts         # NUEVO: guarda del principio VI
    ├── borradores.test.ts             # NUEVO
    ├── notes-rutas.test.ts            # NUEVO
    ├── teclado.test.ts                # NUEVO
    └── hoy-columnas.test.ts           # NUEVO
```

Sin cambios: `supabase/`, `src/app/api/`, `src/features/*/queries.ts` y `actions.ts`, `src/lib/offline/`,
`public/sw.js`, `public/sin-conexion.html`, `notes/use-note-saver.ts`, `vencidas-hoja.tsx` (lógica) y
la app de la raíz.

**Decisión de estructura**: la de siempre de `saas/`. Lo nuevo de escritorio se reparte entre una hoja
de estilos (`escritorio.css`), dos módulos puros con su gancho (`lib/escritorio.ts`,
`lib/borradores.ts`, `features/notes/rutas.ts`) y cinco componentes. Las pruebas de navegador van en
`saas/e2e/`, separadas de las de Vitest (`tests/`), que es lo que corre en la CI.

## Orden sugerido (para `/speckit-tasks`)

Cada fase se cierra con un commit y un push con la CI en verde. Las pruebas de Playwright se escriben
al principio de la fase que cubren, pero se ejecutan en la última (necesitan sesión).

1. **Red de seguridad**: puntos de corte, `escritorio.css` vacío y su guarda, módulos puros con sus
   pruebas, Playwright configurado con la prueba de capturas del móvil y la de geometría.
2. **Marco y diálogos** (US1 en parte, US7): barra lateral, «Saltar al contenido», ancho, avisos,
   `HojaInferior` centrada, Entrar y Error.
3. **Hoy** (US1).
4. **Tareas, Calendario y diálogo de tarea** (US3, FR-062, FR-063).
5. **Diario** (US4).
6. **Repaso** (US5, FR-081).
7. **Ajustes** (US6).
8. **Validación con sesión** (prueba1/prueba2): Playwright, MCP a 1280×800, vista previa de Vercel.

## Seguimiento de complejidad

No hay infracciones de la constitución. Se anota lo que añade complejidad:

| Elemento | Por qué hace falta | Alternativa más simple descartada porque |
|---|---|---|
| `@playwright/test` (dependencia de desarrollo) | FR-102 pide seis pruebas con Playwright que hay que poder repetir, y SC-001 exige el móvil idéntico a `master`: solo una comparación automática de capturas lo garantiza píxel a píxel. | El MCP de Playwright con un guion no se ejecuta desde `npm` ni compara píxeles de forma repetible; montar Supabase en la CI necesitaría secretos y datos (la constitución no lo pide). |
| Almacén de borradores (`lib/borradores.ts`) | FR-062/FR-063: lo escrito, el estado abierto y el id del alta tienen que sobrevivir a que se desmonte la pieza del móvil y se monte la del escritorio. | Un contexto por pantalla no sobrevive al desmontaje de quien lo crea; `localStorage` no lo pide la spec. |
| Una sola instancia de `useNoteSaver` en el Diario (`diario-vista.tsx`) | En escritorio, la vista de semana del móvil (oculta) y el editor estarían montados a la vez: dos guardados reintentando las mismas notas con bases distintas (riesgo de conflictos falsos, principio IV). | Mantener una instancia por vista funciona en el móvil porque nunca coinciden, pero no en escritorio. |
