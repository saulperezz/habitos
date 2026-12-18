# Plan de implementación: Día anterior, rachas bien calculadas y dos arreglos de formularios

**Rama**: `008-dia-anterior` | **Fecha**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Entrada**: especificación de `specs/008-dia-anterior/spec.md` (con la aclaración del 2026-12-19,
FR-038). Referencia visual: `mockups/dia-anterior/` (opción A, commit `1947e02`).

## Resumen

Cuatro piezas, todas en `saas/`, sin cambios en la base de datos ni en `/api/v1`:

1. **Rachas**: un módulo puro `src/lib/rachas.ts` (`rachaActual`, `mejorRacha`) sobre un conjunto de
   fechas hechas. El servidor envía todas las fechas de cada hábito, con una consulta paginada
   porque `max_rows = 1000` corta la actual. Se eliminan las tres copias del cálculo que había
   (servidor, `avanzarDia` y el `Math.max` de la ficha). Detalle en research D1–D3.
2. **Ayer y sin conexión**: `TodayView` gana un estado `vista` (Ayer con la fecha fijada al entrar).
   Hoy y Ayer pintan la misma lista, con la misma copia, la misma cola y el mismo `useOptimistic`, y
   el historial usa `pushState` sin cambiar la URL. La copia local guarda un conjunto de fechas por
   hábito y aplica marcas de cualquier día. Cada marcado en Ayer comprueba que el día no ha cambiado (D7).
   El repaso replica la regla del trigger en el cliente y
   el Calendario muestra los hábitos del día. Detalle en D4–D9.
3. **Teclado del iPhone**: `TecladoDiario` pasa a ser `Teclado`, una sola pieza para todos los
   campos de texto. El Diario no cambia, y las hojas suben con el teclado. Detalle en D10.
4. **«Otro día» en escritorio**: `ChipOtroDia` compartido, con `showPicker()` y un campo de fecha
   visible como respaldo, solo a partir de 1024 px. Detalle en D11.

## Contexto técnico

**Lenguaje/versión**: TypeScript estricto, React 19, Next.js 16.4.5 (App Router)

**Dependencias principales**: Next.js, `@supabase/ssr` y `supabase-js`, Tailwind 4. **Sin
dependencias nuevas.**

**Almacenamiento**: Supabase Postgres (`habits`, `habit_logs`, `review_sessions`, sin cambios) y, en
el cliente, IndexedDB (copias y cola de la 005, sin cambio de versión)

**Pruebas**: Vitest (`saas/tests/`) y Playwright (`saas/e2e/`); validación manual en iPhone y
ordenador (quickstart)

**Plataforma**: PWA. Safari de iOS (app de pantalla de inicio y navegador), Chrome, Edge, Firefox y
Safari de escritorio. Vercel.

**Tipo de proyecto**: aplicación web (`saas/`)

**Objetivos de rendimiento**: cada marca se ve en menos de 100 ms (optimista); Hoy no tarda más que
antes (FR-008, una sola petición de fechas mientras haya menos de 1000 filas)

**Restricciones**: ninguna marca perdida ni en otro día; sin cambios en la base de datos ni en la
API; el móvil de 360–430 px solo cambia en lo que pide la spec; nada cambia de aspecto fuera de lo
pedido (FR-025)

**Escala**: hoy, 2 cuentas, unos 10 hábitos cada una y menos de 30 filas de `habit_logs`; criterio
de cambio en 100 KB comprimidos (D3)

## Comprobación de Constitución

*Puerta: antes de la fase 0 y de nuevo tras el diseño de la fase 1.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Next.js con lógica compartida | Sí | Las consultas nuevas (`listHabitsConHechos`, `listHabitsDelDia`) van en `features/habits/queries.ts`; las escrituras siguen siendo `toggleHabitAction` (Server Action) y `/api/v1` no cambia. Los componentes nuevos son de cliente solo donde hay interacción (conmutador, banda, chip de fecha, teclado). TypeScript estricto. |
| II. Datos privados y seguros | Sí | Solo lecturas con la sesión del usuario y RLS; sin service role ni terceros. |
| III. Móvil primero | Sí | Conmutador y Ayer según los mockups a 360 y 390 px, zonas de 44×44 y modo oscuro con los tokens existentes; el teclado del iPhone deja de tapar los formularios. |
| IV. Integridad de datos | Sí | Cada marca lleva su fecha absoluta (la de la vista al tocar, D7); la cola aplica marcas de cualquier día (D4); las copias antiguas nunca inflan la racha; no hay migraciones; nada se guarda solo con `onBlur`; «ayer» es el día natural y el repaso conserva las 04:00 (D8). |
| V. YAGNI | Sí | Sin dependencias; la «ventana + resumen» solo se documenta (D3); `showPicker` nativo (D11). Ver «Seguimiento de complejidad». |
| VI. Escritorio como ampliación | Sí | Ver abajo. |
| Calidad | Sí | lint, typecheck, test y build; recorrido a 360 y 430 px; capturas a 360×780, 390×844 y 1280×800 frente a los mockups `A-*`, `F-*` y `K-*` y, en los formularios (sin mockups), frente a cómo se veían antes. Sin cambios de base de datos, así que no hace falta `db.test.ts`. |

- **Vista de escritorio (principio VI)**: **sí**. Hoy con Ayer (`A-*` a 1280: fila de 320 px,
  cabecera de altura fija, banda en el sitio del aviso del repaso y carril «Las tareas están en
  Hoy»), el bloque de hábitos del Calendario (`K-*`) y «Otro día» en los diálogos de tarea. Sus
  estilos van solo bajo `@media (min-width: 1024px)` / `lg:` en `escritorio.css`, y el comportamiento
  de `ChipOtroDia` solo con `useEsEscritorio()`. Nada de eso altera 360–430 px.

**Resultado tras la fase 1**: cumple, sin infracciones.

## Estructura del proyecto

### Documentación (esta funcionalidad)

```text
specs/008-dia-anterior/
├── plan.md              # este archivo
├── research.md          # fase 0: D1–D12
├── data-model.md        # fase 1: sin cambios en la base; tipos del cliente
├── quickstart.md        # fase 1: validación manual (iPhone y ordenador)
├── contracts/
│   └── README.md        # /api/v1 sin cambios; contratos internos (rachas, DatosHoy)
├── checklists/
│   └── requirements.md
└── tasks.md             # fase 2 (/speckit-tasks)
```

### Código fuente (solo `saas/`)

```text
saas/
├── src/
│   ├── lib/
│   │   ├── rachas.ts                      # NUEVO: rachaActual, mejorRacha (D1)
│   │   ├── dates.ts                       # se quitan currentStreak y longestStreak
│   │   └── offline/overlay.ts             # hechos por hábito, cola de cualquier día, avanzarDia, todoMarcado (D4, D8)
│   ├── features/habits/queries.ts         # listHabitsConHechos (paginada, D2), listHabitsDelDia (D9)
│   ├── app/(app)/today/
│   │   ├── page.tsx                       # envía hechos; sin cálculos de racha
│   │   ├── today-view.tsx                 # estado vista (Ayer), optimista por (id, día), historial (D5–D7)
│   │   ├── conmutador-dia.tsx             # NUEVO: «Ayer | Hoy»
│   │   ├── banda-ayer.tsx                 # NUEVO: «Estás marcando ayer» + «Volver a Hoy»
│   │   └── ficha-habito.tsx               # rachas y «Últimos 14 días» desde el conjunto
│   ├── app/(app)/calendar/page.tsx        # bloque de hábitos del día (D9)
│   ├── app/(app)/vencidas-hoja.tsx        # usa ChipOtroDia
│   ├── app/(app)/layout.tsx               # monta Teclado en vez de TecladoDiario
│   ├── app/globals.css · tablero.css · escritorio.css   # estilos de Ayer, bloque del Calendario, hoja con teclado
│   └── components/
│       ├── teclado.tsx                    # NUEVO (sustituye teclado-diario.tsx): una pieza para todos los campos (D10)
│       ├── campos-tarea.tsx               # usa ChipOtroDia
│       ├── ui/fila.tsx                    # prop nueva `soloMarcar` (el nombre no abre la ficha en Ayer)
│       └── ui/elegir-fecha.tsx            # NUEVO: ChipOtroDia con showPicker y respaldo (D11)
├── tests/
│   ├── rachas.test.ts                     # NUEVO: «Menjar», ayer sin hacer, hoy pendiente, mejor racha que baja
│   ├── offline-overlay.test.ts            # cola de cualquier día, 23:59, copias antiguas, repaso
│   ├── teclado.test.ts                    # + esCampoDeTexto
│   └── dates.test.ts                      # sin los tests de las funciones movidas
└── e2e/
    └── dia-anterior.spec.ts               # NUEVO: FR-017 con y sin conexión, atrás, medianoche, repaso, Otro día a 1280×800
```

**Decisión de estructura**: la de siempre de `saas/`. La lógica pura va en `lib/`, las consultas en
`features/<dominio>/queries.ts` y la interfaz en `app/(app)/<pantalla>/` y `components/`. No hay
capas nuevas.

## Seguimiento de complejidad

No hay infracciones de la constitución. Complejidad añadida que conviene justificar:

| Añadido | Por qué hace falta | Alternativa más simple descartada porque |
|---|---|---|
| Paginación en `listHabitsConHechos` | `max_rows = 1000` corta en silencio la lectura de fechas, y con todo el historial las rachas saldrían mal (D2) | Una sola consulta con `.limit()`: el servidor la recorta igual; subir `max_rows` no se versiona y afecta a todo |
| Lectura de copias anteriores a la 008 (`recientes` + `mejorAntes`) | Abrir sin conexión justo después de actualizar no puede perder la copia ni inflar rachas (FR-019) | Borrar las copias antiguas: dejaría la app sin datos sin conexión |
| `popstate` ignorando el contenido del estado | Next borra las claves propias del estado tras revalidar (D6) | Fiarse de `history.state.vista`: fallaría tras el primer toque en Ayer |
| Respaldo visible de `ChipOtroDia` | `showPicker` no existe o falla en algunos navegadores; sin respaldo «Otro día» seguiría sin hacer nada (D11) | Solo `showPicker`: fallo silencioso en esos navegadores |
