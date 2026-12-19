# Quickstart: validación de la 008 · Día anterior

Guía para comprobar la funcionalidad de principio a fin. Los detalles de diseño están en
[research.md](research.md), [data-model.md](data-model.md) y [contracts/](contracts/README.md).

## Requisitos previos

- Rama `008-dia-anterior` desplegada en la vista previa de Vercel, y en local `cd saas && npm ci`.
- Cuenta de prueba con estos datos (fechas relativas a «hoy» = H; en el ejemplo, H = viernes
  18/12/2026):
  - «Menjar»: hecho H−13, H−12, H−9, H−8, H−7, H−4, H−3 y H−2 (5, 6, 9, 10, 11, 14, 15 y 16); sin
    H−1 ni H;
  - «Meditar»: hecho H−2; sin H−1;
  - «Sin pantallas»: creado H−2;
  - «20 flexiones»: hecho H−3 y archivado H−2;
  - al menos una tarea para hoy y una vencida.
- iPhone con la vista previa como app de pantalla de inicio y en Safari. Ordenador con Chrome, y
  también Firefox o Safari para el respaldo de «Otro día».

## Orden de la validación manual (fase 11, T054–T062)

Las pruebas automáticas (fases 1–10) están hechas; lo de abajo **solo lo puede hacer una persona** y no
está marcado como hecho en `tasks.md`. Anota cada resultado (✅ o ❌) en `validacion.md`, sección «Manual».

1. **Primero, en el ordenador, con tu sesión** (Chrome y Firefox o Safari), con la vista previa de
   Vercel de la rama `008-dia-anterior`:
   - **V7** (T061): tamaño comprimido de `/today` con tu cuenta real. Menos de 102 400 bytes → se mantiene
     «todas las fechas».
   - **V8** (T060): «Otro día» a 1280×800 en Chrome y en Firefox o Safari.
   - **V9** (T060): escritorio de Ayer y del Calendario frente a los mockups.
2. **Después, en el iPhone** (la vista previa como app instalada **y** en Safari):
   - **V1** (T054), **V2** (T055), **V4** (T056), **V5** (T058), **V6** (T059).
   - **V3** (T057): el teclado en todos los campos, la tabla campo por campo.
   - Recorrido a 360 y 430 px de cada pantalla tocada (T062).

Cualquier ❌ del teclado se corrige en `src/components/teclado.tsx` o en `src/lib/teclado.ts`.

## Pruebas automáticas

```bash
cd saas
npm run lint && npm run typecheck && npm test && npm run build   # lo mismo que la CI
npx playwright test e2e/dia-anterior.spec.ts                      # FR-017 con y sin conexión, atrás, medianoche, repaso, Otro día
```

Resultado esperado: todo en verde. `tests/rachas.test.ts` cubre la tabla de
[contracts/README.md](contracts/README.md), y `tests/offline-overlay.test.ts` los casos de FR-020.

## Validación manual en el iPhone

### V1. Rachas y Ayer con conexión (Historias 1–3)

1. Abrir Hoy: «Menjar» dice **0**, y su ficha **0** y **3**. Se ve el conmutador «Ayer | Hoy» con «Hoy»
   activo.
2. Tocar «Ayer»: «Ayer» en grande con la fecha, la banda «Estás marcando ayer» con «Volver a Hoy» y
   «x/y Hechos ayer». Solo hábitos activos: ni tareas, ni vencidas, ni «20 flexiones». «Menjar»
   dice **3**.
3. Marcar «Menjar» → **4** al momento. Tocar su nombre: no pasa nada.
4. Volver con el gesto de atrás: Hoy, la URL igual y «Menjar» **4**. Su ficha tiene el jueves hecho
   en «Últimos 14 días».
5. Marcar «Menjar» hoy → **5**, y la ficha **5** y **5**.
6. Entrar en Ayer y salir con «Hoy», y luego con «Volver a Hoy»: siempre vuelve a Hoy.
7. Desmarcar el 17 en Ayer, volver: Hoy **1**, ficha **1** y **3** (la mejor racha ha bajado de 5 a 3).
8. Marcar todos en Ayer: «¡Ayer completo! Todos los hábitos, hechos.»
9. Recargar estando en Ayer: se abre Hoy.

### V2. Ayer sin conexión (Historias 3 y 4)

1. Con Hoy cargado, activar el modo avión.
2. Ayer → marcar «Meditar» → volver a Hoy: la fila y la ficha muestran el jueves hecho y la racha
   nueva.
3. Marcar y desmarcar «Menjar» tres veces entre Ayer y Hoy: los números siguen siempre al último
   toque.
4. Quitar el modo avión: la cola se envía. Recargar: los mismos números, ahora del servidor.

### V3. Teclado en todos los campos (FR-027 a FR-031)

En cada campo de la tabla:
- enfocarlo;
- escribir hasta que el texto llegue a la parte baja;
- arrastrar la página;
- pasar al campo siguiente;
- cerrar el teclado.

Se comprueba que **la barra Hoy / Tareas / Calendario / Diario no se ve nunca** con el teclado
abierto, que **el campo (o la línea del cursor) queda por encima del teclado**, que no hay parpadeo
al cambiar de campo y que la barra vuelve sin saltos al cerrar el teclado. Anotar ✅ o ❌ en cada fila.

**Formularios que abren con el «Título» enfocado** («Nueva tarea» y «Editar tarea»): al abrirlos la barra
se oculta (es lo esperado, FR-027). Si la barra se oculta pero **el teclado no aparece**, cuenta como ❌.

| Pantalla | Campos | App instalada | Safari |
|---|---|---|---|
| Hoy → «Nueva tarea» (hoja) | Título, Nota | | |
| Tareas → «Añadir» (formulario) | Título, Nota | | |
| Tareas → editar una tarea (en línea) | Título, Nota | | |
| Calendario → «Añadir tarea para este día» | Título, Nota | | |
| Calendario → editar una tarea del día | Título, Nota | | |
| Hoy → «Nuevo hábito» | Nombre, Descripción | | |
| Hoy → ficha → Editar | Nombre, Descripción | | |
| Diario (día) | Nota del día (debe ser **igual que antes**) | | |
| Ajustes → Borrar cuenta | Confirmación | | |

Además: los campos de fecha y hora (Otro día, Hora, Hora del repaso) y la lista de zona horaria se
comportan como antes de la 008.

### V4. Cambio de día con Ayer abierto (FR-038)

1. Poner la hora del iPhone a las 23:58 (o probar en la vista previa cerca de la medianoche).
2. Entrar en Ayer y marcar un hábito a las 23:59.
3. Esperar a las 00:00–00:01 (o bloquear el iPhone y desbloquearlo pasada la medianoche): vuelve a
   Hoy, con el aviso breve «Ha empezado un nuevo día. Estás en Hoy.»
4. En Ayer (que ahora es el día que antes era hoy), lo que se marcó a las 23:59 **no** aparece, porque
   se guardó en el día anterior. En la ficha, ese día sale hecho.

### V5. Repaso entre las 00:00 y las 04:00 (FR-021)

1. A la 01:00, con el aviso del repaso visible en Hoy, entrar en Ayer y marcar todos los hábitos.
2. Volver a Hoy: el aviso del repaso ha desaparecido.
3. A partir de las 04:00, marcar en Ayer no cambia el aviso del repaso de hoy.

### V6. Calendario (Historia 5)

- Día H−3 (martes 15): «Hábitos · x de y hechos»; «20 flexiones» como hecho con la etiqueta
  «Archivado»; «Sin pantallas» no aparece (se creó después); el resto como «Sin hacer». No se puede
  tocar nada.
- H−1 y H: además, «Marcar en Hoy», que lleva a Hoy; en H, los no hechos dicen «Pendiente».
- Un día futuro: sin bloque de hábitos. Sin conexión: el Calendario no está disponible, como ahora.

## Validación manual en el ordenador

### V7. Medida del criterio de los 100 KB (FR-009, D3)

```bash
curl -s -o /dev/null -w '%{size_download}\n' -H 'Accept-Encoding: gzip' -H 'Cookie: <sesión>' https://<vista-previa>/today
```

Anotar los bytes con la cuenta real más grande. Por debajo de 102 400 se mantiene «todas las
fechas».

### V8. «Otro día» a 1280×800 (Historia 7)

1. Hoy → «Nueva tarea» (diálogo). Clic en «Otro día»: se abre el calendario del navegador. Elegir
   el domingo 20: el botón dice «Dom 20 dic» y queda activo. Guardar: la tarea sale el 20 en el
   Calendario.
2. Repetir solo con el teclado: Tab hasta «Otro día», Intro (o Espacio), elegir con las flechas y
   confirmar.
3. Lo mismo al editar una tarea y en las vencidas → «Todavía no» → «Otro día». En las vencidas la
   tarea se reprograma al elegir la fecha, nunca con una fecha a medio teclear.
4. En Firefox o Safari, «Otro día» también permite elegir fecha (con `showPicker` o con el campo de
   respaldo).
5. A 390 px, «Otro día» es exactamente igual que antes.

### V9. Escritorio de Ayer y del Calendario (FR-016, FR-022)

1. Hoy a 1280×800: la fila del conmutador (320 px) entre la cabecera y la franja. Pasar a Ayer: la
   cabecera no cambia de altura, la banda ocupa el sitio del aviso del repaso, el carril dice «Las
   tareas están en Hoy. Aquí solo se marcan los hábitos de ayer.» y nada salta. Comparar con
   `mockups/dia-anterior/capturas/A-*-1280.png` en claro y oscuro.
2. Tab recorre Ayer en orden visual, con el foco visible; no hay atajos nuevos.
3. Calendario a 1280×800 en H−3, H−1, H y un día futuro: comparar con `K-*-1280.png`.
4. La rueda dentada de Ajustes (barra lateral, activa o no) es la de siempre.

### V10. Nada más ha cambiado (FR-025, FR-026)

Capturas con el MCP de Playwright a 360×780, 390×844 y 1280×800 de Hoy, Ayer, la ficha, el
Calendario y los formularios de tarea y hábito. Comparar con los mockups `A-*`, `F-*` y `K-*` y, en
los formularios, con capturas de `master`. Recorrido en la vista previa a 360 y 430 px.
