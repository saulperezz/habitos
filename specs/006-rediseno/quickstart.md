# Guía de validación: Rediseño «Tablero»

**Plan**: [plan.md](plan.md) · **Contratos**: [api-v1.md](contracts/api-v1.md),
[interfaz.md](contracts/interfaz.md) · **Datos**: [data-model.md](data-model.md)

Recorrido para comprobar, de principio a fin, que la funcionalidad cumple la spec. Todo se ejecuta
en `saas/`.

## 0. Requisitos

- Node ≥ 20.9 y `npm ci` hecho.
- `.env.local` con el proyecto de Supabase de desarrollo (ver `.env.example`) y la migración
  `20261210000000_rediseno.sql` aplicada (`supabase db push` o el editor SQL).
- Una cuenta de pruebas con:
  - 6 hábitos activos, de los que 3 están marcados hoy, y 1 archivado;
  - tareas: 3 vencidas (ayer sin hora, ayer 10:00, hoy a una hora ya pasada), 2 para hoy, 1 sin
    fecha, 2 completadas;
  - notas en 3 días de esta semana, en una semana pasada y una nota de 40 líneas.
- El MCP de Playwright disponible, y un iPhone con la app instalada en la pantalla de inicio (para
  §6).

## 1. Controles de calidad (igual que la CI)

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

Resultado esperado: todo en verde. Las pruebas nuevas (research D14) pasan, y ninguna de las
001–005 deja de pasar, salvo las que la spec cambia a propósito: el calendario sin hábitos y el
Diario sin «Editar/Hecho» (SC-005).

## 2. Base de datos (`tests/db.test.ts`)

```bash
npx vitest run tests/db.test.ts
```

Debe cubrir, con todas las migraciones aplicadas en PGlite:

1. **Datos previos**: las tareas pendientes y completadas creadas antes de la migración siguen
   igual, con `unfinished_at` nulo.
2. **`tasks_done_or_unfinished`**: un `update` que deja las dos columnas con valor falla.
   `updateTask` con `unfinished` y con `done` cambia de estado sin errores.
3. **Consultas**: `listPendingTasks` no devuelve las no finalizadas; `listUnfinishedTasks` las
   devuelve por `unfinished_at desc`. RLS entre ALICE y BOB.
4. **`overdue_snoozed_day`**: repetir el mismo día no cambia nada; un día anterior no lo hace
   retroceder; BOB no puede tocar el perfil de ALICE; `export_backup()` no lo incluye.
5. **Repaso automático**:
   - marcar el último hábito activo de hoy crea o completa `review_sessions` de hoy, y conserva las
     `answers`;
   - desmarcar después no lo deshace;
   - marcar un día fuera de la ventana `[día del repaso, hoy]` no crea un repaso;
   - `claim_due_reminders` ya no elige a ese usuario ese día;
   - importar una copia con historial antiguo completo no crea repasos.
6. **Copia**:
   - exportar e importar en una cuenta nueva conserva las no finalizadas (`noFinalizada`,
     `noFinalizadaEn`);
   - una copia antigua sin el campo se importa como antes;
   - `hecha` + `noFinalizada` queda completada;
   - importar dos veces no duplica nada.

## 3. Sin conexión (005) con lo nuevo

Con `npm run build && npm start` (`http://localhost:3000`), en Chrome con DevTools y la red en
«Offline»:

1. **«No la terminé» sin conexión**: la tarea pasa al momento a «No finalizadas». Al volver la
   conexión, la cola envía `PATCH /api/v1/tasks/{id}` con `X-Habitos-Usuario` y, tras recargar,
   sigue no finalizada.
2. **«Ahora no» sin conexión**: la hoja se cierra y no vuelve al recargar. Al volver la conexión,
   la cola envía `PATCH /api/v1/me`. En otra ventana privada con la misma cuenta, la hoja **no**
   aparece ese día.
3. **Marcar en Hoy los 6 hábitos sin conexión**: la tarjeta del repaso desaparece al momento. Al
   sincronizar, `GET /api/v1/review?day=<hoy>` devuelve `completed: true`.
4. **Ajustes sin conexión**: se abre desde la caché. Avisos, exportar, importar, el repaso, la zona
   horaria y borrar la cuenta se ven atenuados con «Necesita conexión».
5. **Service worker**: en *Application → Cache Storage* están `habitos-estaticos-v2`,
   `habitos-paginas-v2` (con `/today`, `/tasks`, `/notes` y `/settings`) y `habitos-respaldo-v2`.
   Las `v1` ya no están. La fuente Archivo está en `/_next/static/media/`.
6. **Aviso de prueba** desde Ajustes, con conexión (tras activar el `sw.js` v2: recargar o cerrar y
   abrir la app):
   - el aviso **sigue llegando** al dispositivo;
   - su título es **«Mis Hábitos»** (el único cambio en el manejador `push`);
   - al tocarlo se abre la app como antes (`notificationclick` sin cambios).
   - En `git diff master -- saas/public/sw.js`, dentro de `push` solo cambia la línea del título.

## 4. Hoja de tareas vencidas (historia 3)

1. Abrir la app con las 3 vencidas: aparece «Tareas vencidas: 1 de 3», empezando por la más
   antigua.
2. «Sí» en la primera hace que pase a «Completadas recientemente».
3. «No la terminé» en la segunda la lleva a «No finalizadas».
4. «Todavía no → Mañana» en la tercera la mueve a mañana con la misma hora. La hoja se cierra.
5. Repetir con datos nuevos y cerrar la hoja deslizando: al recargar no vuelve ese día, ni en otro
   dispositivo.
6. Con una sola vencida, el título es «Tienes una tarea vencida», sin progreso.
7. «Otro día» no deja elegir fechas pasadas.

## 5. Comprobación visual con el MCP de Playwright (SC-001, SC-003)

Con `npm start` en marcha y la sesión de la cuenta de pruebas abierta en el navegador del MCP:

1. Por cada fila de la tabla de [interfaz.md §2](contracts/interfaz.md):
   - `browser_resize` a **390×844** y a **360×780**;
   - `browser_emulate_media` con `colorScheme: 'light'` y `'dark'`;
   - llevar la app a ese estado (ruta, abrir la hoja o la sección, red «Offline» para `14`, `52` y
     `72`);
   - `browser_take_screenshot` a `saas/.playwright-mcp/006/<captura>-<tema>-<ancho>.png` (carpeta
     ignorada por git).
2. Comparar cada captura con `mockups/capturas/ronda2/<misma>.png`. No debe haber diferencias de
   estructura, textos, colores ni jerarquía; se admiten diferencias de datos. Anotar las
   diferencias y corregirlas antes de seguir.
3. Comprobaciones medidas con `browser_evaluate`:
   - `document.documentElement.scrollWidth <= innerWidth`, es decir, sin desplazamiento horizontal
     (FR-001);
   - en Hoy con 6 hábitos, el `getBoundingClientRect().top` del título de la primera tarea es menor
     que `innerHeight − alto de la barra` (SC-003);
   - todos los `button, a, input, [role=button]` visibles miden al menos 44×44 (FR-006);
   - ningún texto visible contiene «Habitos» sin «Mis» (SC-008).
4. **Diario**:
   - en `/notes`, tocar el hueco bajo el texto deja el cursor al final;
   - con el foco en el campo, `html[data-escribiendo]` está puesto y la barra tiene
     `visibility: hidden`;
   - al quitar el foco, la barra vuelve.

## 6. Diario en un iPhone real (SC-004, SC-007)

La app debe estar instalada en la pantalla de inicio y desplegada en la vista previa de Vercel de
la rama.

1. Abrir Diario y tocar bajo el texto: se abre el teclado con el cursor al final.
2. Escribir 20 líneas seguidas: la barra no se ve nunca y el cursor queda siempre a unas 2 líneas
   (≥ 1,5) sobre el teclado.
3. Pegar 12 párrafos: se cumple lo mismo.
4. Abrir la nota de 40 líneas y poner el cursor al final: la última línea se ve sobre el teclado.
5. Arrastrar hacia arriba con el teclado abierto para releer: la vista no salta al cursor y la
   barra no aparece.
6. Pulsar «✓»: el teclado baja y la barra vuelve después, no durante la animación.
7. Cerrar la app a medio escribir y sin conexión, y volver a abrirla: el texto sigue ahí y se envía
   al volver la conexión.
8. Editar el mismo día en dos dispositivos: se mantiene la fusión de la 002.

Si en los pasos 2 a 5 hay tirones o el cursor queda tapado, se activa el **plan B** (research D10)
y se repite §6.

## 7. Antes de fusionar

- Recorrer los escenarios de aceptación de las historias 1–6 en la URL de vista previa de Vercel, a
  ancho de móvil.
- Repasar la «Comprobación de Constitución» del plan.
- Confirmar §3.6: el aviso de prueba llega con el título «Mis Hábitos».
