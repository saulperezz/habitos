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
