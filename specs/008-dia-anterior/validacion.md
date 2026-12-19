# Validación de la 008 · Día anterior

Resultados de las comprobaciones automáticas (T048–T053) y, al final, de las manuales (T054–T062, a
rellenar por la persona que valida).

## Medida de tiempo de servidor de `/today` (M1, FR-008 / SC-005)

Método: `npm run build` + `npm start` en local; `node specs/008-dia-anterior/medir-today.mjs` desde
`saas/` (una carga de calentamiento y 5 medidas, mediana; cuenta `prueba2`, sesión de
`e2e/.auth/prueba2.json`; `Accept-Encoding: gzip`; incluye las consultas a Supabase). El código de
`saas/` de la rama antes de la fase 2 es idéntico al de `master` (`git diff master -- saas` vacío).

| Medida | Mediana | Cargas (ms) |
|---|---|---|
| Base (`master`) · 1.ª tanda | 413 ms | 364 377 413 461 475 |
| Base (`master`) · 2.ª tanda | 412 ms | 376 410 412 415 448 |
| Base (`master`) · 3.ª tanda | 401 ms | 386 391 401 407 435 |

Base adoptada: **≈ 410 ms** (mediana de medianas 412 ms). Umbral de fallo: empeora más de un 20 % o
más de 50 ms, lo que sea mayor → **más de ≈ 82 ms (≈ 494 ms)**.

Con el código de la fase 2 (una consulta menos por carga) la medida fue de ≈ 266–270 ms; con el código
final de la rama, T052 (abajo).

## T048 · lint, typecheck, test y build

`npm run lint && npm run typecheck && npm test && npm run build` en `saas/` — **verde**.
- lint: 0 errores y 1 aviso que ya estaba en `master` (`src/app/(app)/error.tsx`, directiva `eslint-disable` sin uso);
- typecheck: sin errores;
- Vitest: **300 pruebas antes → 363 ahora** (21 archivos). Ninguna prueba existente se ha saltado ni
  borrado. Las que cambian de semántica se reescribieron con **las mismas entradas** (`avanzarDia` ×3,
  `hoyConPendientes` con `streakBefore: 7` → racha 2, alta/desarchivar, el historial de la ficha de la
  006 y «ignora otros días» → «se aplica a su día»); las de `currentStreak`/`longestStreak` se movieron
  de `dates.test.ts` a `rachas.test.ts`;
- Playwright: 235 pruebas en total; las nuevas son las 36 de `e2e/dia-anterior.spec.ts`.

## T049 · Playwright completo (contra `npm run build` + `npm start`)

Rama `008-dia-anterior`: **159 pasan, 2 se saltan y 74 fallan** (72 capturas de `movil-capturas` y los 2
de `escritorio` «Repaso (prueba2)»). Los 36 de `dia-anterior`, el resto de `escritorio` y los de
`geometria` pasan.

**Las referencias de `e2e/capturas-master/` ya no pasan ni en `master`.** Se construyó `master` en un
árbol de trabajo aparte (sin tocar la rama `master`) y se pasó la misma suite contra los mismos datos:
fallan **esos mismos 74 tests** (y 14 más que en la rama pasan: `diario-anteriores`,
`diario-semana-pasada`, `sin conexión /calendar` y `login`). Ninguno falla en la rama sin fallar también
en `master`. Las referencias están desfasadas respecto a los datos actuales de `prueba1` (p. ej. `tareas`
mide 1052 px en `master` hoy y su referencia 1112 px), no respecto al código. Por eso **no se han
regenerado referencias**: regenerar solo las tres admitidas mezclaría su diferencia con
esa deriva, y regenerar todas esconde cualquier cambio. Los dos «Repaso (prueba2)» y «repaso-pregunta»
también fallan en `master` (no encuentran el botón «Empezar»); no se ha investigado la causa.

**Comparación píxel a píxel `master` ↔ rama, con los mismos datos y el mismo momento**
(`test-results/*-actual.png` de las dos ejecuciones, `movil-capturas`, 360 y 390, claro y oscuro):

| Escena | Resultado |
|---|---|
| `ajustes`, `diario`, `diario-dia`, `diario-semana`, `repaso-portada`, `tareas`, `tareas-plegables` | **idéntica**, píxel a píxel |
| `hoy`, `hoy-ficha-ver`, `hoy-nuevo-habito`, `hoy-archivados`, `hoja de vencidas`, `sin conexión /today` | **+66 px** de alto (la fila del conmutador «Ayer \| Hoy»): diferencia **admitida 1** |
| `calendario`, `calendario-dia-formulario` | más alto: el bloque «Hábitos» del día elegido: diferencia **admitida 2** |
| `tareas-nueva`, `tareas-editar` (360 y 390) | **−20 px** de alto: **diferencia no prevista, ver abajo** |

La diferencia admitida 3 (números de racha de `prueba1`) **no se ha podido contrastar en capturas**, porque
las referencias están desfasadas. Los números de racha están cubiertos por las pruebas unitarias
(`rachas.test.ts`) y los e2e de `prueba2`; el contraste con los datos reales de `prueba1` queda para T054.

### ⚠️ Una diferencia fuera de las tres admitidas: `tareas-nueva` y `tareas-editar` en móvil

Es la consecuencia directa de FR-027 («en **todos** los campos de texto, la barra inferior no debe
quedar sobre el teclado»). Esas dos escenas abren un formulario cuyo campo «Título» tiene `autoFocus`.
Ahora, con el foco en un campo de texto, `html[data-escribiendo]` oculta la barra inferior y su
margen de `main` pasa de la altura de la barra a `4rem` (las capturas a página completa son 20 px más
bajas). Antes (solo el Diario) esos formularios no la ocultaban. La captura a 1280 no cambia, y el resto
de la pantalla es idéntico. **Decisión: aceptada** (la barra se oculta y la página mide 20 px menos). En el iPhone se comprueba en
T057: si al abrir el formulario la barra se oculta pero el teclado no aparece, cuenta como ❌.

### Segunda pasada de T049: referencias nuevas desde `master` con datos sembrados

Se regeneraron las referencias desde `master` (build aparte, puerto 3001) con los hábitos de T001
sembrados en `prueba1` (`REFERENCIAS=sembrar`), y se repitió `movil-capturas` contra la rama (puerto 3000)
con los mismos datos y el mismo día. Las referencias están en `.gitignore` (`saas/.gitignore`: `e2e/capturas-master/`),
nunca se han versionado, así que **no hay commit de referencias**: se generan en local, como en la 007.

Resultado (360 y 390, claro y oscuro): por debajo de la primera pantalla, las capturas de la rama
coinciden con las de `master` desplazadas lo que mide lo insertado (salvo ruido de 1–2 píxeles de
antialiasing). Quedan **solo** estas diferencias:

| Escena | Diferencia | Motivo |
|---|---|---|
| `hoy`, `hoy-ficha-ver`, `hoy-nuevo-habito`, `hoy-archivados`, `hoja de vencidas` | +66 px | conmutador «Ayer \| Hoy» (admitida 1) |
| `sin conexión /today` | +64 px | ídem |
| `calendario`, `calendario-dia-formulario` | +438 a +516 px | bloque «Hábitos» del día elegido (admitida 2) |
| `tareas-nueva`, `tareas-editar` | −20 px (la barra inferior oculta) | `autoFocus` del «Título» + FR-027: **aceptada** |
| `repaso-pregunta` | falla igual en `master` | el repaso de hoy ya está hecho en `prueba1`: no hay «Empezar»; no se pudo regenerar (la referencia vieja se conserva) |

Las demás (`ajustes`, `diario*`, `tareas`, `tareas-plegables`, `repaso-portada`, `login`, etc.) pasan
sin diferencias. La admitida 3 (números de racha) no se ve en estas capturas.

### Regenerar las referencias

Siempre en el mismo día y con `prueba1` sin tocar entre medias (la fecha y los datos aparecen en las capturas).

```bash
# 1. Árbol de trabajo de master, aparte (no toca la rama master), con sus node_modules y .env.local / .env.e2e.local
git worktree add --detach ../HABITOS-master-control master
cd ../HABITOS-master-control/saas && npm run build && npx next start -p 3001 &   # y copiar node_modules y los .env
# 2. En la rama: sembrar los hábitos de T001 en prueba1 (borra solo los «e2e-008»)
cd saas && REFERENCIAS=sembrar npx playwright test sembrar-referencias
# 3. En el árbol de master: generar las referencias
cd ../HABITOS-master-control/saas && BASE_URL=http://localhost:3001 npx playwright test movil-capturas --update-snapshots
# 4. Copiarlas a la rama y comparar (npm run build && npm start en la rama, puerto 3000)
cp ../HABITOS-master-control/saas/e2e/capturas-master/movil-capturas.spec.ts/*.png saas/e2e/capturas-master/movil-capturas.spec.ts/
cd saas && npx playwright test movil-capturas
# 5. Limpiar: quitar lo sembrado, parar los servidores y borrar el árbol de master
REFERENCIAS=limpiar npx playwright test sembrar-referencias
git worktree remove --force ../HABITOS-master-control
```

`repaso-pregunta` solo se puede regenerar un día en que `prueba1` no haya hecho el repaso.

## T050 · Capturas con el MCP de Playwright

En `specs/008-dia-anterior/capturas/` (360×780, 390×844 y 1280×800, claro y oscuro): `hoy`,
`ficha-antes`, `ayer`, `ayer-marcado`, `hoy-despues`, `ficha-despues` y `calendario-h-3`, `-h-1`, `-h`,
`-futuro`, más las del bloque de hábitos y el respaldo de «Otro día» (`otro-dia-respaldo-1280.png`).
Comparadas con `mockups/dia-anterior/capturas/` (`A-*`, `F-*`, `K-*`): mismo marcado, orden y colores. La
rueda dentada de Ajustes es la de siempre en la cabecera móvil y en la barra lateral. Tras las capturas
se dejó la cuenta como estaba (la marca de ayer se volvió a quitar).

## T051 · Formularios, «Otro día», Diario y Ajustes frente a `capturas-antes/`

Nuevas en `capturas-despues/` (mismos guiones que `capturas-antes/`, claro):

| Captura | 360 | 390 | 1280 |
|---|---|---|---|
| `ajustes`, `diario-dia` | idéntica | idéntica | idéntica |
| `tareas-nueva`, `tareas-editar` | solo cambian las últimas 60 px (la barra inferior oculta por el campo con foco: ver T049) | ídem | **idéntica** |
| `hoy-nuevo-habito`, `hoy-ficha`, `hoy-nueva-tarea` | el conmutador mueve lo de debajo (admitida 1) | ídem | ídem |
| `calendario-nueva` | +229 px: el bloque de hábitos (admitida 2) | ídem | ídem |

«Otro día» en móvil tiene el mismo marcado que antes (lo comprueba un e2e: `label.chip` con un único
hijo `input` a opacidad 0). El respaldo visible de «Otro día» en escritorio solo aparece al abrirlo.

## T052 · Rendimiento de `/today` (`prueba2`)

| Medida | Mediana | Cargas (ms) |
|---|---|---|
| Rama final · 1.ª tanda | 272 ms | 248 250 272 288 296 |
| Rama final · 2.ª tanda | 239 ms | 228 235 239 246 249 |
| Rama final · 3.ª tanda | 239 ms | 231 232 239 239 247 |

**≈ 250 ms frente a la base de ≈ 410 ms: mejora (−39 %), muy por debajo del umbral de fallo (≈ 494 ms).**
La rama hace una consulta menos al servidor (ya no calcula las rachas en la carga).

Tamaño de `/today` con `prueba2` (cuenta de prueba, poca historia): **6 509 bytes comprimidos
(`Accept-Encoding: gzip`)**, 20 516 sin comprimir. La medida definitiva con la cuenta real es T061.

## T053 · Comprobación de Constitución

- Estilos de escritorio solo desde 1024 px: todo lo añadido a `escritorio.css` está dentro de
  `@media (min-width: 1024px)` (o 1280) **salvo** `.bloque-tareas.en-ayer { display: none }`, que afecta
  solo a la vista nueva de Ayer (el carril de tareas no se pinta en el móvil, donde Ayer son solo hábitos).
  El único estilo nuevo solo para móvil es `html[data-escribiendo] dialog.hoja` dentro de
  `@media (max-width: 1023px)`.
- `supabase/migrations/`: **0 archivos nuevos** (`git diff master --name-only | grep -c migrations` → 0).
- `src/app/api/v1/` y `supabase/`: `git diff master --stat -- saas/src/app/api saas/supabase` **vacío**.
- Cero dependencias nuevas (`package.json` sin cambios).

## Manual (T054–T062) — hecha el 2026-12-19 en la vista previa

Orden y pasos en [quickstart.md](quickstart.md#orden-de-la-validación-manual-fase-11-t054t062).

| Tarea | Resultado |
|---|---|
| T054 V1 rachas y Ayer (iPhone, app instalada) | ✅ |
| T055 V2 Ayer sin conexión (iPhone) | ✅ |
| T056 V4 cambio de día con Ayer abierto (iPhone) | Sin probar a mano, cubierto por los e2e (T040), riesgo aceptado; se comprobará en el uso real |
| T057 V3 teclado campo por campo (iPhone, app y Safari) | ✅ en todos los campos |
| T058 V5 repaso 00:00–04:00 desde Ayer (iPhone) | Sin probar a mano, cubierto por los e2e de repaso, riesgo aceptado; se comprobará en el uso real |
| T059 V6 Calendario (iPhone) | ✅ |
| T060 V8 y V9 «Otro día» y escritorio (ordenador) | ✅ |
| T061 V7 tamaño de `/today` con la cuenta real | ✅ menos de 100 KB; se mantiene «todas las fechas» (FR-009) |
| T062 recorrido a 360 y 430 px | ✅ |
