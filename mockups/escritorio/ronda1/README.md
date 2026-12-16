# Vista de escritorio · ronda 1: tres direcciones para Hoy

Rama `007-vista-escritorio`. Diseño estático, antes de cualquier especificación. Solo cambia la
**distribución** de Hoy a partir de 1024 px. La marca (estética «Tablero», `tokens.css`, Archivo,
superficies planas, amarillo = hecho, negro = lo importante) y las medidas del móvil no cambian.

## Cómo verlas

Abre `a/index.html`, `b/index.html` o `c/index.html` en el navegador con una ventana de al menos
1024 px de ancho. `?tema=claro|oscuro` fuerza el tema (si no, se sigue el del sistema). Son el
prototipo de la 006 (`mockups/app/`) con una capa de escritorio encima: se puede marcar hábitos y
tareas, y la barra lateral lleva a las demás pantallas, que en esta ronda se ven como columna móvil
centrada.

## Cómo están hechas

- Cada dirección carga `tokens.css`, `app/app.css` y `app/app.js` **sin modificarlos**, además de
  `comun.css` y `comun.js` (piezas comunes) y su `escritorio.css`.
- Todo lo que cambia el aspecto está dentro de `@media (min-width: 1024px)` (principio VI). Fuera
  solo hay dos reglas para marcado propio de estos mockups: la barra lateral oculta y dos
  envoltorios (`.bloque-resumen`, `.bloque-tareas`) con `display: contents`, que por debajo de
  1024 px no forman caja.
- `comun.js` pone esos dos envoltorios sobre lo que pinta `app.js` (marcador + repaso; título +
  lista de «Tareas de hoy») y marca la pestaña activa. En la app serían componentes.
- `capturar.js` hace todas las capturas y comprobaciones (Playwright MCP, `browser_run_code` con
  `filename`).

## Comprobaciones (última pasada)

Con `capturar.js`, en las tres direcciones:

- **390×844, claro y oscuro: idéntica píxel a píxel** al prototipo aprobado de la 006
  (`mockups/app/index.html#hoy`, página entera).
- Ningún desplazamiento horizontal y ninguna zona interactiva menor de 44×44 a 1024, 1280, 1440 y
  390 px.
- Capturas en `<dirección>/capturas/`: `hoy-claro-1024`, `hoy-{claro,oscuro}-1280`,
  `hoy-{claro,oscuro}-1440`, `hoy-{claro,oscuro}-390`, `hoy-hover-claro-1280` (ratón sobre
  «Meditar 10 minutos») y `hoy-foco-claro-1280` (foco con teclado en su círculo).

Correcciones tras la primera captura:

1. La línea que separa Ajustes en la barra lateral salía curvada (heredaba el radio del enlace).
   Ahora es el borde de un contenedor propio (`.pie`). Afecta a las tres.
2. **B a 1024 px**: «Tareas de hoy» y «Ver todas» se partían a media palabra. Ahora cada uno va
   entero y «Ver todas» baja a su propia línea si no cabe.
3. **C a 1024 px**: en la rejilla de dos columnas, «Sin pantallas tras las 23:00» chocaba con la
   racha «12». Por debajo de 1200 px los hábitos de C van en una columna.

## Común a las tres (decisiones de la entrevista)

| Decisión | Cómo se aplica |
|---|---|
| Q1 · Vista de escritorio en Hoy, Tareas, Calendario y Diario; Ajustes, Repaso, Entrar y Error como columna centrada | Esta ronda solo dibuja Hoy. Las demás pantallas se ven como columna de 430 px centrada a la derecha de la barra |
| Q2 · Barra lateral izquierda, igual en las tres, sin barra inferior a partir de 1024 px | `comun.css`, `.lateral` |
| Q3 · Contenido de 1120 px como máximo, centrado en el espacio a la derecha de la barra | Se ve a 1440 px: sobra fondo gris a ambos lados del contenido |
| Q5 · Hojas como diálogo centrado | Puesto en `comun.css` (centrado en el área de contenido), pero **no se ha revisado ni capturado**: es de la ronda 2 |
| Q7 · Hover con cambio de fondo plano; foco con el anillo actual; sin atajos propios | Fila sin hacer y tarea → `--color-superficie-2`; fila hecha y botón amarillo → `--color-hecho-borde`; enlaces de la barra → `--color-superficie-2` |
| Q8 · Modo oscuro con los mismos tokens, sin selector | Capturas en oscuro a 1280 y 1440 |
| Q9 · Mismas medidas y tokens | Ningún token nuevo de tamaño. Solo medidas de distribución: `--ancho-lateral` 220, `--ancho-contenido` 1120, `--margen-escritorio` 32, `--hueco-columnas` 28 |
| Q10 · Sobre el prototipo de la 006 sin tocarlo, mismos datos | Ver «Cómo están hechas» |
| Q11 · Sin la simulación del iPhone a partir de 1024 px | Se ocultan `.sim-estado`, `.sim-inicio` y `.franja-sup`, y las zonas seguras valen 0 |
| Q12 · Barra lateral clara (superficie, línea a la derecha), pastilla amarilla en el icono activo, icono y texto en fila, Ajustes abajo separado | `.lateral`, `.pie` |
| Q13 · «Mis Hábitos» arriba de la barra, como texto | `.nombre-app` |
| Q14 · Barra fija, 220 px, siempre con texto | Sin modo plegado |
| Q15 · Avisos abajo, centrados en el área de contenido | Puesto en `comun.css`; no se ven en Hoy en reposo |
| Engranaje de Hoy oculto a partir de 1024 px | `[data-vista="hoy"] .cabecera .icono-btn` |

---

## A · Dos columnas

![A a 1280×800](a/capturas/hoy-claro-1280.png)

**Qué la distingue**: Hoy en dos columnas desiguales (7:5). A la izquierda, el marcador «3/6» y,
debajo, la lista de hábitos con «Nuevo hábito» y «Archivados». A la derecha, el bloque negro del
repaso y, debajo, «Tareas de hoy». El marcador y el repaso comparten fila, así que lo primero que se
ve es «cuánto llevo» junto a «qué me toca».

**Ventajas**
- Es la que mejor aguanta 1024 px: los nombres de los hábitos caben en una línea y nada se parte.
- Los hábitos siguen siendo una lista vertical, como en el móvil: la misma lectura en las dos vistas.
- El repaso queda arriba a la derecha, solo, y el negro destaca sin competir con nada.

**Inconvenientes**
- A 1440 px las filas de hábito miden unos 640 px: mucho aire entre el nombre y la racha.
- La columna derecha es corta (repaso y tres tareas) y debajo queda un hueco grande.
- Es la más parecida a «el móvil, más ancho»: aprovecha menos el escritorio que B o C.

**Decisiones de la entrevista**: todas las comunes y Q4-A.

**Dudas abiertas**
- ¿El marcador debe ir encima de los hábitos (como ahora) o en la columna del repaso?
- Con muchas tareas de hoy, la columna derecha puede ser más alta que la izquierda; ¿debería tener
  un límite o desplazarse por su cuenta? No está decidido y no lo he dibujado.

---

## B · Tres columnas

![B a 1280×800](b/capturas/hoy-claro-1280.png)

**Qué la distingue**: cada cosa en su columna, en el orden acordado: hábitos | marcador y repaso |
tareas de hoy. El repaso, en una columna estrecha, apila el texto y el botón «Empezar», que pasa a
ocupar todo el ancho del bloque (el contenido es el mismo; solo cambia cómo se colocan dentro).

**Ventajas**
- Todo Hoy se ve de un vistazo y sin desplazar, incluso a 1024×768.
- El bloque negro del repaso, en el centro y más alto, es lo más llamativo de la pantalla: encaja
  con «negro = lo importante».
- Las tres zonas no compiten por la misma fila: cada una crece hacia abajo por su lado.

**Inconvenientes**
- **A 1024 px es la más apretada**: cada columna mide unos 230 px, casi todos los nombres de hábito
  ocupan dos líneas y «Ver todas» baja a su propia línea.
- El orden de lectura de izquierda a derecha empieza por los hábitos y deja el marcador «3/6» en
  segundo lugar, al revés que en el móvil.
- A 1280 y 1440 px, la columna central es corta y queda mucho hueco debajo del repaso.

**Decisiones de la entrevista**: todas las comunes y Q4-B.

**Dudas abiertas**
- ¿Es aceptable que el repaso apile su botón en escritorio, o el bloque debe mantener la
  disposición del móvil (texto y botón en fila)?
- ¿Se acepta que a 1024 px los nombres de los hábitos ocupen dos líneas, o B debería pasar a otro
  reparto por debajo de cierto ancho? Sería una decisión nueva.
- ¿El orden de las columnas (hábitos primero) es el bueno, o el marcador y el repaso deberían ir a
  la izquierda?

---

## C · Franja y carril

![C a 1280×800](c/capturas/hoy-claro-1280.png)

**Qué la distingue**: una franja superior a todo el ancho con el marcador a la izquierda y el
repaso a la derecha. Debajo, los hábitos en **rejilla de dos columnas** y, a la derecha, un carril
fijo de 320 px con «Tareas de hoy». Es la única que cambia la forma de la lista de hábitos.

**Ventajas**
- A 1280 y 1440 px es la más compacta en alto: los seis hábitos ocupan tres filas y todo Hoy entra
  en la mitad superior de la pantalla.
- La franja da un resumen claro arriba («cuánto llevo» y «qué me toca») antes de cualquier lista.
- El carril de tareas tiene un ancho fijo y legible, sin estirarse en pantallas grandes.

**Inconvenientes**
- En la rejilla, los hábitos se leen en zigzag (de izquierda a derecha y bajando), y lo hecho en
  amarillo queda salteado en vez de agrupado arriba como en el móvil.
- Los nombres largos («Sin pantallas tras las 23:00») ocupan dos líneas incluso a 1280 px.
- **Por debajo de 1200 px la rejilla pasa a una columna** (corrección 3) y C queda casi igual que
  A, salvo por la franja superior. Es un cambio de disposición dentro del escritorio que no estaba en
  la entrevista.

**Decisiones de la entrevista**: todas las comunes y Q4-C.

**Dudas abiertas**
- ¿Se acepta el cambio a una columna por debajo de 1200 px, o la rejilla debe mantenerse (con
  nombres más apretados) o C debe descartarse para anchos pequeños?
- ¿El orden de la rejilla debe ser por filas (como ahora) o por columnas (los tres primeros
  hábitos a la izquierda)?

---

## Dudas comunes a las tres

- **Anillo de foco**: en Q7 hablé de «2 px», pero el anillo que ya usan la app y el prototipo es de
  3 px (`outline: 3px solid var(--color-foco)`, separado 2 px). He mantenido el actual, que era lo
  acordado («el anillo actual»). Hay que confirmar el grosor.
- **Foco en el círculo de un hábito**: el anillo sigue la forma del botón «marcar» (esquinas
  izquierdas redondeadas, derechas rectas; ver `hoy-foco-claro-1280`). Es lo mismo que en el móvil;
  ¿vale así en escritorio?
- **Fecha de la cabecera**: se queda con su tamaño del móvil (15 px), arriba a la izquierda. En
  escritorio pesa poco frente a la barra lateral; no lo he cambiado porque Q9 fija las medidas.
- **Hoja como diálogo**: está puesta pero no revisada; se verá en la ronda 2.
