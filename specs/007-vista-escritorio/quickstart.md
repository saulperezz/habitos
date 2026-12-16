# Guía de validación: Vista de escritorio de Mis Hábitos

**Plan**: [plan.md](plan.md) · **Contratos**: [interfaz.md](contracts/interfaz.md),
[rutas-diario.md](contracts/rutas-diario.md) · **Datos**: [data-model.md](data-model.md)

Recorrido para comprobar, de principio a fin, que la funcionalidad cumple la spec. Todo se ejecuta
en `saas/` salvo que se diga otra cosa.

## 0. Requisitos

- Node ≥ 20.9 y `npm ci` hecho; navegador de Playwright instalado (`npx playwright install
  chromium`, una vez).
- `.env.local` con el proyecto de Supabase (ver `.env.example`).
- `.env.e2e.local` (no se sube) con las dos cuentas de prueba:

  ```text
  E2E_PRUEBA1_EMAIL=…   # capturas: solo lectura
  E2E_PRUEBA1_PASSWORD=…
  E2E_PRUEBA2_EMAIL=…   # pruebas que escriben
  E2E_PRUEBA2_PASSWORD=…
  ```

- **`prueba1`**: 6 hábitos activos (3 marcados hoy, uno con un nombre de 40 caracteres y otro con
  racha de 4 cifras si es posible), 1 archivado, tareas vencidas, de hoy, de próximos días, sin
  fecha, completadas y no finalizadas; notas en 3 días de esta semana, en una semana pasada y una
  nota larga. No se modifica durante las capturas.
- **`prueba2`**: al menos 3 hábitos sin marcar hoy y repaso activado con hora ya pasada (para el
  repaso con teclado). Las pruebas crean y borran sus propias tareas y hábitos (`e2e-<fecha-hora>`).
- El MCP de Playwright, para §4.

## 1. Controles de calidad (igual que la CI)

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

Resultado esperado: todo en verde, con las pruebas nuevas (research D18): `escritorio-css`,
`borradores`, `notes-rutas`, `teclado` y `hoy-columnas`. Ninguna prueba de la 001–006 deja de pasar.

## 2. El móvil no cambia (SC-001, FR-004)

1. Copia de trabajo de `master` en otra carpeta y compilada:

   ```bash
   git worktree add ../../habitos-master master
   cd ../../habitos-master/saas && npm ci && npm run build && npx next start -p 3100
   ```

2. En otra terminal, la rama: `npm run build && npm start` (puerto 3000).
3. Referencias desde `master` y comparación con la rama, seguidas y el mismo día:

   ```bash
   npm run e2e:referencias      # BASE_URL=http://localhost:3100, --update-snapshots, solo movil-capturas
   npm run test:e2e -- movil-capturas
   ```

Resultado esperado: todas las capturas a 360×780 y 390×844, claro y oscuro, idénticas
(`maxDiffPixels: 0`). La prueba bloquea toda escritura, así que puede repetirse. Si falla por un
cambio de datos (pasó la medianoche, otra sesión escribió en `prueba1`), se regeneran las
referencias y se repite.

## 3. Pruebas de escritorio y geometría (FR-102, SC-003 a SC-007)

```bash
npm run test:e2e -- escritorio geometria
```

| Prueba | Comprueba |
|---|---|
| (a) Saltar al contenido | A 1280×800, el primer Tab enfoca «Saltar al contenido», visible encima de todo; Enter deja el foco en el `h1`. Dos pulsaciones (SC-006). A 390 px no está en el Tab |
| (b) Rutas del Diario | Cada URL de [rutas-diario.md](contracts/rutas-diario.md) §3 a 1280 px, y `?w=<lunes pasado>&d=<hoy>` a 390 px enseña el día. «Atrás» deshace cada paso |
| (c) Cruzar el ancho | «Nueva tarea» (Tareas) y «Nuevo hábito» (Hoy) con texto: 1280 → 900 → 1280; el texto y el campo con el foco se conservan. Enviar mientras se cruza crea una sola tarea y un solo hábito |
| (d) Diálogos con teclado | Ficha, editar ficha, nuevo hábito, nueva tarea, editar tarea, tarea del día del calendario, vencidas y cerrar sesión: el foco entra (primer campo o el diálogo), el Tab no sale, Esc cierra y el foco vuelve al que lo abrió; 430 px, centrado y ≥ 32 px de margen |
| (e) Repaso con teclado | Desde Hoy: Empezar, Enter (sí), Tab + Enter (saltar), Enter… hasta el final; el foco en «Sí, cumplido» en cada pregunta y en «Volver a Hoy» al final; también a 390 px (SC-005) |
| (f) Avisos y Diario | A 1280×800 con una nota larga y un aviso visible, la caja del aviso no se cruza con la columna del texto |
| Geometría | De 360 a 1536 px, sin desplazamiento horizontal ni zonas menores de 44×44; a 1023 px barra inferior y sin barra lateral; a 1024 px al revés |

## 4. Comparación con los mockups a 1280×800 (SC-002, FR-100)

Con el MCP de Playwright, sobre `npm start` y la sesión de `prueba1`: cada pantalla y diálogo de
[interfaz.md](contracts/interfaz.md) §3 y §4 a 1280×800 en claro y oscuro (`browser_emulate_media`),
y a 1024×768 las pantallas con carril, frente a `mockups/escritorio/ronda2/capturas/` (y
`ronda1/c/capturas/` para Hoy). Se comparan disposición, medidas, textos y colores; se admiten
diferencias de datos. Capturas a `saas/.playwright-mcp/` (ignorada por git).

Además, a mano:

- Hover en filas, tareas, enlaces de la barra lateral, celdas, días del Diario, nota del día y barra
  «Añadir tarea» (FR-008).
- Sin conexión (`context.setOffline`): pastilla, Calendario bloqueado, enlace de Calendario apagado
  con «Necesita conexión» (FR-013, FR-035).
- Diario con teclado físico: escribir, cambiar de día sin esperar y volver; nada se pierde y la
  barra lateral, la pastilla y los avisos siguen visibles (FR-047, FR-048, SC-007).
- Ajustes en Chrome de escritorio («carpeta de descargas») y con el agente de usuario de un iPad
  («Archivos o iCloud») (FR-061).

## 5. Vista previa de Vercel (FR-101)

Con la vista previa de la rama: recorrer cada pantalla a 360 y a 430 px de ancho (barra inferior,
hojas, Diario, Repaso, Ajustes) y, en un ordenador, a 1280 px. En el iPhone, el Diario con el
teclado se comporta como antes (el teclado no deja la barra encima, el cursor queda a la vista).

## 6. Riesgo aceptado

La regla del teclado en pantalla desde 1024 px (iPad en horizontal, FR-048) no se puede probar sin
un iPad real. `hayTeclado` está probada en Vitest; el comportamiento real queda sin comprobar.
