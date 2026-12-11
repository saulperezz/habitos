# Diario: teclado, cursor y barra inferior en iOS

Guía para la spec del Diario rediseñado. Describe cómo llevar a la app real (Safari de iOS como app de pantalla de inicio) lo que el prototipo de `mockups/app/` (`#diario`) hace con un teclado simulado. El código del prototipo que hace lo mismo está en `mockups/app/app.js`, en la sección «Teclado y cursor».

## 1. Funcionamiento (igual que hoy en `saas/src/app/(app)/notes/`)

- Semana de lunes a domingo. En la semana actual se ven de lunes a hoy, y en las pasadas de lunes a domingo, **solo los días con nota**. Hoy aparece siempre. Los días futuros no aparecen nunca (`visibleDaysCurrentWeek` y `visibleDaysPastWeek` de `features/notes/weeks.ts` no cambian).
- Al entrar en Diario se abre **hoy**, con la fecha arriba y el resto de la pantalla para escribir. Es el mismo criterio de ahora («hoy arriba del todo»), pero en una vista propia del día.
- La vista de semana es texto corrido: cada nota lleva encima solo su fecha, sin tarjetas ni recuadros. Tocar una nota abre ese día. Se navega con ‹ › y con «Ver notas anteriores», como ahora.
- Día futuro (al que solo se llega desde el calendario): «Aún no ha llegado» y no hay campo. Hoy `page.tsx` ya ignora `?d=` en días futuros; con la vista de día, ese caso muestra el aviso.
- El guardado no cambia (`use-note-saver.ts`). El estado («Guardando…», «Guardado», «Sin guardar») pasa a estar bajo la fecha, en la cabecera fija del día. No hay barra propia encima del teclado ni botón «Listo»: iOS ya pone la suya con «✓».
- Cambio de comportamiento a decidir en la spec: hoy, en las semanas pasadas, se lee y para escribir hay que pulsar «Editar». Con la vista de día, abrir un día ya es pedir editarlo, así que «Editar/Hecho» sobra. Si se quiere mantener la protección, la vista de día de una semana pasada podría abrirse en modo lectura.

Rutas propuestas, sin cambiar las de ahora: `/notes` (hoy abierto), `/notes?vista=semana`, `/notes?w=<lunes>` (semana pasada), `/notes?d=<día>` (un día), `/notes?vista=anteriores`.

## 2. Lo que hace iOS al abrir el teclado (y por qué la barra aparece encima)

En Safari de iOS, también como app de pantalla de inicio:

1. **El teclado no encoge la página.** `window.innerHeight`, `100vh`, `100dvh` y el *layout viewport* siguen midiendo lo mismo. Lo que encoge es el *visual viewport*: `visualViewport.height` pasa a medir lo que queda visible sobre el teclado, más o menos `innerHeight − teclado − barra de accesorios`.
2. **`position: fixed` se ancla al layout viewport**, no a lo visible. Con el teclado abierto, la barra inferior (`bottom: 0`) queda detrás del teclado… mientras el visual viewport esté arriba del todo (`visualViewport.offsetTop === 0`).
3. **iOS desplaza el visual viewport** (`offsetTop > 0`) para enseñar el cursor al enfocar el campo, y también cuando se arrastra con el teclado abierto y el documento ya no puede desplazarse más. Cuando `offsetTop` se acerca a la altura del teclado, la parte de abajo del layout viewport, donde está la barra, aparece justo encima del teclado. **Ese es el fallo de ahora.**
4. Al escribir, iOS solo desplaza si el cursor queda tapado del todo, y lo deja pegado al borde del teclado, sin margen. Con un `textarea` que crece con el texto (`note-field.tsx`) esto falla a menudo: el campo crece por debajo del teclado y el cursor queda tapado una o dos líneas.

No hay atajos en iOS: `interactive-widget=resizes-content` (meta viewport) y la API `navigator.virtualKeyboard` no funcionan en Safari de iOS.

## 3. Barra inferior: que no se vea nunca mientras se escribe

Hay que ocultarla, no moverla. Mientras haya un campo del Diario enfocado, la barra queda en su sitio con `visibility: hidden` (sigue ocupando su hueco, así que no hay saltos):

```css
html[data-escribiendo] nav.barra { visibility: hidden; }
```

```ts
// En el layout de la app (un solo sitio para todas las pantallas):
document.addEventListener('focusin', (e) => {
  if ((e.target as HTMLElement).matches('[data-diario-campo]')) document.documentElement.dataset.escribiendo = '';
});
document.addEventListener('focusout', (e) => {
  if ((e.target as HTMLElement).matches('[data-diario-campo]')) {
    // Se muestra cuando el teclado ya se ha cerrado del todo, no mientras baja.
    const vv = window.visualViewport;
    const mostrar = () => { delete document.documentElement.dataset.escribiendo; };
    if (!vv || vv.height >= window.innerHeight - 1) return mostrar();
    const alCerrar = () => { if (vv.height >= window.innerHeight - 1) { vv.removeEventListener('resize', alCerrar); mostrar(); } };
    vv.addEventListener('resize', alCerrar);
    setTimeout(() => { vv.removeEventListener('resize', alCerrar); mostrar(); }, 600); // por si no llega el evento
  }
});
```

- Se oculta en `focusin`, antes de que el teclado empiece a subir, así que no se ve ni durante la animación.
- Con la barra oculta da igual cuánto se desplace el visual viewport: aunque iOS enseñe la parte de abajo del layout viewport, ahí no hay nada.
- No se recoloca la barra con `transform` según `visualViewport.offsetTop`. Eso es justo lo que la «pega» encima del teclado.
- Los avisos (`.avisos`, también fijos abajo) deben seguir la misma regla, o retrasarse mientras se escribe.

## 4. El cursor siempre por encima del teclado, con unas 2 líneas de margen

### 4.1 Espacio para poder subir la última línea

Si la nota es larga y el cursor está al final, el documento tiene que poder desplazarse lo bastante para que la última línea quede sobre el teclado. Para eso, mientras se escribe, se añade abajo un relleno igual a lo que tapa el teclado más un margen:

```ts
const vv = window.visualViewport!;
const tapado = () => Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
// En resize de visualViewport, mientras se escribe:
document.documentElement.style.setProperty('--teclado', `${tapado()}px`);
```

```css
html[data-escribiendo] main { padding-bottom: calc(var(--teclado) + 4rem); }
```

### 4.2 Medir el cursor

Un `textarea` no da la posición del cursor. Se mide con una copia invisible (un `div` con la misma fuente, ancho, relleno y `white-space: pre-wrap`, con el texto hasta `selectionEnd` y un `span` al final). En el prototipo es `rectCursor()`. Como el campo crece con el texto y no tiene desplazamiento interno, la posición es `textarea.getBoundingClientRect().top + span.offsetTop`.

En iOS, `getBoundingClientRect()` es relativo al **layout viewport**. La franja visible en esas mismas coordenadas va de `vv.offsetTop` a `vv.offsetTop + vv.height`.

### 4.3 Recolocar

```ts
function mantenerCursor(ta: HTMLTextAreaElement) {
  if (document.activeElement !== ta) return;
  const vv = window.visualViewport!;
  const { top, bottom, lineHeight } = rectCursor(ta);
  const visibleArriba = vv.offsetTop + alturaCabeceraFija;  // la fecha del día, sticky
  const visibleAbajo = vv.offsetTop + vv.height - 2 * lineHeight;
  if (bottom > visibleAbajo) window.scrollBy(0, bottom - visibleAbajo);
  else if (top < visibleArriba) window.scrollBy(0, top - visibleArriba);
}
```

Cuándo llamarla:

| Momento | Evento |
|---|---|
| Cada pulsación, salto de línea o texto pegado | `input` del textarea (después de ajustar su alto) |
| Al mover el cursor (tocar en otra línea, flechas de la barra de iOS) | `selectionchange` del documento, solo si el campo tiene el foco |
| Cuando el teclado termina de subir o cambia de alto (sugerencias, emoji, dictado) | `visualViewport` `resize` |
| Cuando iOS desplaza por su cuenta | `visualViewport` `scroll`, con `requestAnimationFrame` para no recolocar en mitad de un gesto |

- Si la persona arrastra para releer con el teclado abierto, no se la devuelve al cursor. Solo se recoloca cuando escribe o mueve el cursor.
- Se desplaza el documento (`window.scrollBy`), sin `behavior: 'smooth'`: seguir al cursor tiene que ser inmediato.
- `scrollIntoView` no sirve aquí: no deja margen, en iOS se calcula contra el layout viewport (y deja el cursor detrás del teclado) y desplaza también contenedores intermedios.

### 4.4 Que el campo crezca sin saltos

`note-field.tsx` hace `height = 'auto'` y luego `height = scrollHeight`. Durante ese instante el documento encoge y el navegador recorta el desplazamiento, así que la pantalla salta. Hay que guardar y restaurar `scrollY` alrededor de esa medida (en el prototipo es `ajustarAlto()`), o medir con la copia invisible en vez de con el propio campo.

### 4.5 Al entrar: «listo para escribir»

iOS no abre el teclado con `focus()` si no lo ha provocado un toque. Por eso, al entrar en Diario, hoy se abre con el campo preparado pero sin teclado. Debajo del texto, el resto de la pantalla es un hueco que, al tocarlo, enfoca el campo y pone el cursor **al final** de la nota (`setSelectionRange(len, len)` dentro del mismo toque; dentro del gesto iOS sí abre el teclado). Si no se hace así, tocar bajo el texto deja el cursor en la última línea a la altura del dedo, en mitad de una frase. El prototipo tuvo este fallo a 390 px y la prueba con Playwright lo detectó.

## 5. Limitaciones y riesgos en iOS real

- **Varía entre versiones de iOS.** Este modelo (layout viewport fijo, visual viewport que encoge y se desplaza) es el de iOS 13 a 18. Antes de cerrar la spec hay que comprobarlo en el iPhone con la versión que se use, sobre todo `visualViewport.offsetTop` al arrastrar con el teclado abierto.
- **Los eventos llegan tarde.** `resize` de `visualViewport` llega cuando el teclado ya está subiendo o ha terminado, no antes. Por eso la barra se oculta en `focusin` y no en `resize`.
- **Rebote al final del documento.** Aunque la barra no se vea, si se arrastra más allá del final con el teclado abierto, iOS puede enseñar el fondo durante el rebote. El relleno inferior del punto 4.1 lo reduce.
- **Alto del teclado variable.** Cambia con predictivo sí o no, emoji, dictado, teclado de otro idioma o un teclado de terceros. Por eso todo se calcula con `visualViewport.height` y nunca con 300 px fijos (el número del prototipo es solo para simular).
- **Barra de accesorios del sistema.** La barra con «✓» (o «OK» y las flechas, según la versión) cuenta dentro de lo que tapa el teclado y no se puede quitar ni cambiar desde la web. Con `visualViewport.height` ya queda descontada.
- **Selección de texto y lupa.** Mientras se arrastra para seleccionar, `selectionchange` llega muchas veces. Hay que agrupar con `requestAnimationFrame` y no recolocar si la selección no está colapsada (`selectionStart !== selectionEnd`).
- **Plan B si en el iPhone hay tirones:** fijar el editor del día a lo visible. Un contenedor con `position: fixed; top: vv.offsetTop; height: vv.height` y desplazamiento propio, con el `body` bloqueado mientras se escribe. Así no se desplaza el documento, y el cálculo del cursor se hace contra ese contenedor. Es más robusto frente al desplazamiento del visual viewport, pero se pierde el desplazamiento nativo del documento y hay que bloquear el del `body`. Solo si el plan principal falla en el dispositivo.

## 6. Cómo se ha comprobado en el prototipo

- `mockups/capturar.js` (estados `60`–`66` del Diario, 390×844 y 360×780, claro y oscuro) comprueba también, con el teclado abierto, que el cursor está dentro de la franja visible con 2 líneas de margen y que la barra inferior no se ve.
- Prueba con Playwright: tocar el hueco bajo la nota de hoy, escribir 20 líneas seguidas (algunas de dos renglones) y medir tras cada una, con una copia invisible propia de la prueba, que el cursor queda por encima del teclado. Resultado: 20/20 en los dos tamaños, con 57–58 px de margen (2 líneas de 28,8 px). También pasan pegar 12 párrafos de golpe, abrir una nota de 41 líneas con el cursor al final y desplazar hacia arriba con el teclado abierto (la barra sigue sin verse). Al pulsar «✓» el teclado se cierra y la barra vuelve.
- Lo que el prototipo **no** puede probar: el desplazamiento propio del visual viewport de iOS (en Chrome de escritorio `offsetTop` siempre es 0). Eso solo se puede comprobar en el iPhone.
