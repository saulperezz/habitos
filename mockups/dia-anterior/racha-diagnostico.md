# Diagnóstico: racha y mejor racha mal calculadas (008)

Caso real: hábito «Menjar», hoy viernes 18/12/2026 (Europe/Madrid). Hecho el 14, 15 y 16; el 17, sin hacer; el 18, hecho.
La ficha muestra «4 días de racha» y «4 tu mejor racha». Lo correcto: racha 1, mejor racha 3.

## Causa

`saas/src/app/(app)/today/page.tsx:32`

```ts
streakBefore: currentStreak(days, yesterday),
```

`currentStreak(done, today)` (`saas/src/lib/dates.ts:94-102`) tiene una tolerancia pensada para **hoy**:
«si `today` aún no está hecho, empieza a contar desde el día anterior» (línea 95). Pero `page.tsx` la llama
con **ayer** como `today`, así que la tolerancia se aplica a ayer: si ayer no está hecho, salta a anteayer y
sigue contando. Un día sin cumplir (ayer) no corta la racha.

Con «Menjar»:

1. `currentStreak({14,15,16}, '2026-12-17')` → el 17 no está → empieza en el 16 → 16, 15, 14 → **3**.
2. `streakBefore = 3`. Hoy está hecho, así que la fila y la ficha muestran `streakBefore + 1` = **4**
   (`today-view.tsx:183`, `ficha-habito.tsx:31`).
3. La mejor racha es `Math.max(mejorAntes, racha)` (`ficha-habito.tsx:88`). `mejorAntes` = 3 (bien
   calculado por `longestStreak`, `page.tsx:34`), pero la racha actual inflada (4) gana → **4**.

Sin marcar hoy el fallo también se ve: la racha mostraría 3 cuando lo correcto es 0 (ayer no se cumplió).

El fallo solo afecta a **ayer**: un hueco de un día justo antes de hoy. Un hueco más atrás (por ejemplo, el 16)
sí corta la racha, porque a partir de ahí `currentStreak` ya es estricto. Por eso no se veía siempre.

## Comprobación con los datos (Supabase, solo SELECT)

`habit_logs` de «Menjar» (`a800431b-…`, creado el 09/11/2026, no archivado), del 04/12 al 18/12:

| day        | created_at (hora de Madrid) |
|------------|-----------------------------|
| 2026-12-14 | 14/12 22:18                 |
| 2026-12-15 | 15/12 23:15                 |
| 2026-12-16 | 16/12 23:44                 |

- **No existe fila del 17.** La tabla solo guarda «hecho» (una fila = cumplido); «no» y «saltar» del repaso
  no escriben en `habit_logs` (`record_review_answer` borra la fila con «no»). Tampoco hay `review_sessions` del 17.
- **No hay desfase de zona horaria**: cada fila se creó el mismo día local que su `day`.
- En el momento de la consulta (18/12, 17:15) no había fila del 18 en el servidor: o se desmarcó después de la
  captura o estaba en la cola sin conexión. No cambia el diagnóstico (el fallo sale con y sin el 18).

## Hipótesis descartadas

| Hipótesis | Resultado |
|---|---|
| Se cuentan filas en vez de días cumplidos | Descartada. `habit_logs` tiene PK `(habit_id, day)`: una fila por día como mucho, y el cálculo usa un `Set` de días. |
| Los huecos no cortan la racha | **Parcialmente cierta, y es la causa**: solo el hueco de ayer, por la llamada con `yesterday` a una función que perdona el día que recibe. |
| Contador guardado que suma y no se reinicia | Descartada. No hay columna de racha; todo se calcula desde `habit_logs` en cada carga de `/today`. |
| Desfase UTC / zona horaria | Descartada. `today` sale de `todayIn(profile.timezone)` y los `day` coinciden con la hora local de creación. |
| Corte de las 04:00 aplicado donde no toca | Descartada. `REVIEW_CUTOFF_HOUR` solo se usa en `reviewDayIn` (repaso); `/today` usa `today`. |
| La copia sin conexión calcula distinto | No es el origen, pero **hereda el fallo**: `avanzarDia` (`saas/src/lib/offline/overlay.ts:62,66`) parte del `streakBefore` del servidor y lo arrastra; su propia regla (`seguido && h.done ? +1 : 0`) es estricta y correcta. |

## Otros hallazgos para la spec

- La fila de Hoy y la ficha usan el mismo dato (`streakBefore + done`), así que fallan igual. El cálculo está
  repartido en tres sitios: `page.tsx` (servidor), `avanzarDia` (copia) y `Math.max` en la ficha.
- `mejorAntes` solo mira **el último año** (`listHabits` con `from: today - 365`, `page.tsx:15`): una mejor racha de
  hace más de un año desaparece. Además, al cambiar de día sin conexión `avanzarDia` solo puede subirla, nunca bajarla.
- `aplicarPendientesHoy` (`overlay.ts:147`) ignora los marcados de la cola que no son del día que se ve: hoy un
  marcado de ayer en la cola no cambiaría la racha local. La 008 tiene que tenerlo en cuenta.
- La app original (`index.html:1381`) llama a su `calcStreak` con hoy, no con ayer: por eso allí no pasaba.
- Los tests (`saas/tests/dates.test.ts:36-41`) prueban `currentStreak` con hoy, nunca el caso «ayer sin hacer».

## Arreglo propuesto (va en la spec de la 008, no se toca ahora)

Un único módulo puro de rachas, usado por el servidor, la copia sin conexión y la ficha:

- `rachaActual(dias, hoy)`: cuenta hacia atrás desde hoy si está hecho; si no, desde ayer; **ayer sin hacer → 0**.
- `mejorRacha(dias)`: la más larga de todo el historial disponible.
- El servidor envía los días hechos (no números ya calculados) y la vista calcula ambos con esas funciones,
  aplicando antes la cola (incluidos los marcados de ayer). Sin `Math.max` sobre valores derivados.
- No hace falta corregir datos: `habit_logs` está bien; basta con recalcular.
