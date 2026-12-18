# Especificación de la funcionalidad: Vista de escritorio de Mis Hábitos

**Rama de la funcionalidad**: `007-vista-escritorio`

**Creada**: 2026-12-17

**Estado**: Implementada y validada

**Entrada**: descripción del usuario: «Vista de escritorio de Mis Hábitos (`saas/`) a partir de
1024 px, según los mockups aprobados el 2026-12-17 (`mockups/escritorio/ronda2/` y, para Hoy,
`mockups/escritorio/ronda1/c/`). Constitución 3.2.0, principio VI. Vista propia en Hoy, Tareas,
Calendario, Diario, Repaso y Ajustes; Entrar y Error como columna centrada. El móvil de 360–430 px
no cambia. Sin cambios en la base de datos.» (texto completo, con las decisiones previas y las
cuatro de la entrevista del 2026-12-17, en la conversación que originó esta spec; se recogen una a
una en los requisitos).

**Referencia visual obligatoria**:

- `mockups/escritorio/ronda2/`: `index.html` (prototipo navegable), `comun.css`, `hoy.css`,
  `pantallas.css`, `escritorio.js`, `README.md` (decisiones de las rondas 2 y 2b) y `capturas/`
  (cada pantalla y diálogo a 1024, 1280, 1366, 1440 y 1536 px en claro, 1280 y 1440 en oscuro, y
  los estados extra).
- `mockups/escritorio/ronda1/c/` y `mockups/escritorio/ronda1/README.md`: dirección C de Hoy y
  decisiones comunes (barra lateral, avisos, hover, sin atajos propios).
- Para el móvil sigue mandando la 006 (`specs/006-rediseno/`, `mockups/app/`).

Cuando esta spec y los mockups discrepan, manda esta spec (ver «Discrepancias con los mockups» en
Supuestos).

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - Marco de escritorio y Hoy (Prioridad: P1)

Abro Mis Hábitos en el ordenador, con la ventana a 1280 px. A la izquierda veo una barra lateral
clara con «Mis Hábitos» arriba, Hoy, Tareas, Calendario y Diario, y Ajustes abajo; la sección en
la que estoy lleva la pastilla amarilla. No hay barra inferior ni engranaje. En Hoy, arriba, una
franja con el marcador «3/6» y, si toca, el repaso; debajo, mis hábitos en dos columnas que se
leen de arriba abajo; debajo, «Nuevo hábito» y «Archivados». A la derecha, en un carril, las
tareas de hoy. Marco un hábito con un clic o con el teclado, y abro su ficha en un diálogo
centrado.

**Por qué esta prioridad**: el marco (barra lateral, ancho, avisos, diálogos) lo usan todas las
pantallas, y Hoy es la pantalla diaria. Sin esto no hay vista de escritorio.

**Prueba independiente**: con una cuenta con 6 hábitos (3 marcados) y tareas para hoy, abrir Hoy a
1024×768, 1280×800 y 1440×900, en claro y oscuro, y compararlo con
`ronda2/capturas/hoy-*` y `ronda1/c/capturas/hoy-*`; marcar y desmarcar con ratón y con teclado;
abrir la ficha y «Nuevo hábito»; abrir Hoy a 360×780 y 390×844 y comprobar que es idéntico a antes.

**Escenarios de aceptación**:

1. **Dada** una ventana de al menos 1024 px, **cuando** abro cualquier pantalla con vista propia
   salvo Repaso, **entonces** veo la barra lateral fija de 220 px con «Mis Hábitos», Hoy, Tareas,
   Calendario, Diario y, abajo y separado, Ajustes; la sección activa lleva la pastilla amarilla y
   `aria-current="page"`; no hay barra inferior ni engranaje en la cabecera.
2. **Dada** una ventana de 1440 px o más, **entonces** el contenido mide 1120 px como máximo y
   queda centrado en el espacio a la derecha de la barra lateral.
3. **Dado** Hoy a 1280 px con 6 hábitos, **entonces** veo la franja con el marcador y el repaso,
   los hábitos en dos columnas rellenas por columnas (los tres primeros a la izquierda, en orden,
   y los tres siguientes a la derecha), «Nuevo hábito» y «Archivados» debajo, y las tareas de hoy
   en un carril de 290 px a la derecha.
4. **Dado** Hoy entre 1024 y 1279 px, **entonces** las tareas de hoy van debajo de los hábitos, a
   todo el ancho, y no en un carril.
5. **Dado** un número impar de hábitos, **entonces** la columna izquierda lleva uno más que la
   derecha; si el espacio de los hábitos baja de unos 600 px, pasan a una sola columna.
6. **Dado** un hábito con un nombre muy largo, **entonces** se ve en dos líneas como máximo,
   cortado entre palabras con «…», y el nombre completo está en el `title`; la racha mide al menos
   64 px y una racha de 4 cifras («1234») cabe entera sin solaparse con el nombre.
7. **Dado** un hábito, **cuando** pulso su círculo o, con el foco en él, Espacio o Enter,
   **entonces** se marca o desmarca como en el móvil (fila amarilla al instante, marcador y racha
   actualizados).
8. **Dado** el puntero sobre una fila, una tarea o un enlace de la barra lateral, **entonces** su
   fondo cambia de forma plana, como en los mockups.
9. **Dado** que estoy sin conexión, sincronizando o se descarta un cambio, **entonces** veo la
   pastilla de red bajo la cabecera y los avisos breves abajo, centrados en el área de contenido,
   con el mismo comportamiento que en el móvil.
10. **Dado** Hoy sin hábitos, **entonces** se ve el estado vacío de la 006 dentro del marco de
    escritorio, como en `hoy-vacio-*`.

---

### Historia de usuario 2 - El móvil no cambia (Prioridad: P1)

Sigo usando Mis Hábitos en el iPhone exactamente igual que antes. Si abro la app en una ventana
estrecha o en una tableta en vertical (de 431 a 1023 px), veo la vista móvil en su columna
centrada, con la barra inferior.

**Por qué esta prioridad**: el móvil es el uso principal (principios III y VI). Una vista de
escritorio que estropee el móvil no se puede publicar.

**Prueba independiente**: capturar con el MCP de Playwright cada pantalla y diálogo a 360×780 y
390×844, en claro y oscuro, antes y después del cambio, y compararlos; recorrer la vista previa de
Vercel a 360 y 430 px.

**Escenarios de aceptación**:

1. **Dada** cualquier pantalla a 360×780 o 390×844, **entonces** se ve igual que antes de esta
   funcionalidad: misma disposición, medidas, textos y barra inferior. La única diferencia
   permitida es la del foco del Repaso (Historia 5, escenario 6).
2. **Dada** una ventana de 431 a 1023 px, **entonces** se ve la vista móvil en una columna de
   430 px centrada, con la barra inferior, sin barra lateral y sin desplazamiento horizontal.
3. **Dado** el móvil, **cuando** recorro la pantalla con el Tab, **entonces** no aparece ningún
   elemento propio del escritorio (barra lateral, «Saltar al contenido», carriles, copias del
   escritorio).

---

### Historia de usuario 3 - Tareas y Calendario con carril (Prioridad: P2)

En Tareas veo, en la columna principal, «Añadir tarea» y los grupos Vencidas, Hoy y Próximos días;
en el carril, «No finalizadas» y «Completadas recientemente». Crear o editar una tarea abre un
diálogo centrado, también desde Hoy y desde un día del calendario. En el Calendario veo el mes con
celdas grandes y, en el carril, el día elegido con sus tareas y su nota.

**Por qué esta prioridad**: son las pantallas de planificación, donde la pantalla ancha más ayuda,
pero la app sirve sin ellas.

**Prueba independiente**: a 1024 y 1280 px, comparar `/tasks` y `/calendar` con `tareas-*` y
`calendario-*`; crear, editar, completar y reabrir tareas con ratón y teclado; elegir días del mes;
añadir una tarea desde un día; comprobar el Calendario sin conexión.

**Escenarios de aceptación**:

1. **Dado** `/tasks` a 1280 px, **entonces** la columna principal tiene «Añadir tarea» y los grupos
   Vencidas, Hoy y Próximos días, y el carril de 290 px tiene los plegables «No finalizadas» y
   «Completadas recientemente»; entre 1024 y 1279 px el carril va debajo. Sin filtros: los grupos
   ordenan. Con los plegables cerrados, el hueco bajo el carril se queda.
2. **Dado** el escritorio, **cuando** pulso «Añadir tarea» (en Tareas, en el carril de Hoy o en un
   día del calendario) o el título de una tarea, **entonces** se abre un diálogo «Nueva tarea» o
   «Editar tarea» con el mismo contenido que el formulario del móvil (título, nota, fecha y hora);
   desde un día del calendario, ese día viene marcado como fecha.
3. **Dado** el móvil, **entonces** el formulario de tarea sigue apareciendo en la lista, como en la
   006 (crear con la barra «Nueva tarea» y editar en línea).
4. **Dado** `/calendar` a 1280 px, **entonces** el mes ocupa la columna principal con celdas de unos
   80 px de alto con el número y las marcas (sin títulos), y el día elegido va en el carril de
   290 px; entre 1024 y 1279 px, debajo. Al entrar, hoy está elegido.
5. **Dado** el carril del Calendario a 1280 px o más, **entonces** el botón dice «Añadir tarea…»;
   entre 1024 y 1279 px dice el texto completo.
6. **Dado** el Calendario sin conexión, **entonces** se ve el bloqueo de la 005/006 dentro del marco
   de escritorio, como en `calendario-sin-conexion-*`, y el enlace de la barra lateral se ve
   apagado con «Necesita conexión», como en la barra inferior.
7. **Dado** un título de tarea largo, **entonces** se ve en dos líneas como máximo con «…» y el
   título completo en el `title`, en Tareas, Hoy y Calendario.
8. **Dado** el teclado, **entonces** el orden del Tab es columna principal → carril, igual que el
   orden visual.

---

### Historia de usuario 4 - Diario con semana y día a la vez (Prioridad: P2)

En el Diario veo a la izquierda la semana (las flechas, hoy y los días con nota, cada uno con su
fecha y un extracto de dos líneas) y a la derecha el texto del día, a una anchura cómoda para leer.
Elijo otro día y lo escrito se queda guardado. Puedo ir a semanas anteriores sin perder el día que
estoy leyendo.

**Por qué esta prioridad**: en el ordenador se escribe más y más largo; ver la semana a la vez
ayuda, pero el Diario del móvil ya funciona.

**Prueba independiente**: a 1024 y 1280 px, comparar `/notes` con `diario-*`; escribir, cambiar de
día y volver; navegar semanas y «Ver notas anteriores»; abrir en escritorio cada URL del móvil y
una URL combinada en el móvil (ver FR-040 a FR-047).

**Escenarios de aceptación**:

1. **Dado** `/notes` en escritorio, **entonces** veo a la izquierda una columna fija de 290 px con
   las flechas de semana, hoy y los días con nota de la semana en curso (sin futuros), cada uno con
   fecha y extracto de dos líneas, y hoy elegido (invertido, como el día elegido del calendario); a
   la derecha, la fecha y el estado de guardado arriba y el texto de hoy, a unos 68 caracteres de
   ancho, que crece con la página.
2. **Dado** que escribo y, sin esperar, elijo otro día, **entonces** lo escrito se guarda con los
   mecanismos que ya existen (borrador local, guardado con retardo y envío al salir) y no se pierde
   nada; al volver a ese día lo veo entero.
3. **Dado** que paso de semana con las flechas o elijo una semana en «Ver notas anteriores»,
   **entonces** la izquierda cambia y la derecha sigue con el día que tenía; si ese día no está en
   la semana visible, ningún día se ve elegido; hoy se distingue siempre que esté en la semana
   visible.
4. **Dado** «Ver notas anteriores», **entonces** la lista de semanas se abre en la columna
   izquierda, con «‹ Esta semana» para volver.
5. **Dado** un día futuro (llegando desde el calendario), **entonces** la derecha muestra «Aún no ha
   llegado» y no hay dónde escribir.
6. **Dado** que navego por el Diario, **cuando** pulso «Atrás» en el navegador, **entonces** vuelvo
   al paso anterior (día, semana o lista).
7. **Dado** que escribo con un teclado físico, **entonces** la barra lateral, la pastilla de red y
   los avisos breves siguen visibles, y los avisos no tapan el texto.

---

### Historia de usuario 5 - Repaso en pantalla completa (Prioridad: P2)

Abro el repaso desde Hoy y veo, sin barra lateral, la lista de hábitos del día a la izquierda y, a
la derecha, la portada, cada pregunta en grande y el final. Respondo con Enter («Sí, cumplido») o
con Tab y Enter («Saltar»).

**Por qué esta prioridad**: el repaso es la segunda acción diaria; en escritorio tiene que poder
hacerse sin ratón.

**Prueba independiente**: a 1024 y 1280 px, comparar `/review` con `repaso-*` en sus tres pasos;
hacer el repaso entero solo con el teclado; repetirlo a 390 px y comprobar el foco.

**Escenarios de aceptación**:

1. **Dado** `/review` en escritorio, **entonces** no hay barra lateral; el contenido mide 1120 px
   como máximo y va centrado en la ventana; arriba el contador y el ✕; debajo, la lista de 290 px a
   la izquierda y la portada, pregunta o final a la derecha, centradas en vertical; sin la barra de
   segmentos.
2. **Dada** la lista, **entonces** tiene todos los hábitos del día con su estado: hecho (fila
   amarilla con ✓), saltado (círculo vacío, nombre en gris y «Saltado»), actual (borde de 2 px y
   negrita) y pendiente (círculo vacío). Solo informa: sus filas no son botones. Al empezar, la
   lista no se mueve; solo cambia la derecha.
3. **Dada** la portada, **entonces** la derecha muestra la fecha, «Es hora del repaso» a 3 rem, la
   descripción y, 24 px debajo, «Empezar» y «Ahora no»; la lista muestra los ya marcados como
   hechos y ninguno actual.
4. **Dada** una pregunta, **entonces** se pregunta solo por los hábitos sin marcar; el contador
   cuenta esas preguntas («2 de 3»); el nombre va a 3 rem y la descripción a unos 60 caracteres; «Sí,
   cumplido» y «Saltar» van justo debajo (24 px), uno al lado del otro, iguales, con 430 px entre
   los dos; el aviso de conexión, debajo.
5. **Dado** el final, **entonces** la derecha muestra «El repaso de hoy ya está hecho», «X de N
   cumplidos», «Volver a Hoy» y «Repetir el repaso», sin pastillas de resultado; la lista muestra
   los estados finales, ninguno actual.
6. **Dada** cualquier anchura (también el móvil), **cuando** aparece una pregunta, **entonces** el
   foco está en «Sí, cumplido»; **cuando** aparece el final, el foco está en «Volver a Hoy». No hay
   atajos de teclado propios.

---

### Historia de usuario 6 - Ajustes en dos columnas (Prioridad: P3)

En Ajustes veo las tarjetas en dos columnas: a la izquierda Cuenta, Repaso diario y Avisos; a la
derecha Copia de seguridad y Zona peligrosa.

**Por qué esta prioridad**: se usa poco; como columna centrada ya funcionaría, pero los mockups
aprobados le dan vista propia.

**Prueba independiente**: a 1024 y 1280 px, comparar `/settings` con `ajustes-*`; recorrer con el
Tab; comprobar los textos en un navegador de iOS y en uno de escritorio.

**Escenarios de aceptación**:

1. **Dado** `/settings` en escritorio, **entonces** veo el título arriba, la pastilla de red debajo y
   las tarjetas en dos columnas rellenas por columnas (izquierda: Cuenta, Repaso diario y Avisos;
   derecha: Copia de seguridad y Zona peligrosa), con 1120 px como máximo y sin «‹ Hoy».
2. **Dado** el Tab, **entonces** recorre la columna izquierda entera y luego la derecha.
3. **Dados** los textos, **entonces** son los de la app real que no dependen del dispositivo
   («…en este dispositivo», «Recibe un aviso a las 21:30 si aún no has hecho el repaso.»); solo el
   de la copia de seguridad cambia, y solo desde 1024 px: en iPhone y iPad «…guardar en Archivos o
   iCloud.»; en los demás «Se descarga un archivo en tu carpeta de descargas. Guárdalo en un lugar
   seguro.». Por debajo de 1024 px el texto no cambia (FR-004). «Para recibir
   avisos en iPhone…» solo sale en iOS sin instalar.
4. **Dado** 1024 px, **entonces** «Exportar copia» y «Traer datos» se ven en una línea cada uno, sin
   partir el texto; a 1280 px o más van juntos.

---

### Historia de usuario 7 - Diálogos y teclado en escritorio (Prioridad: P2)

Todo lo que en el móvil es una hoja inferior (ficha del hábito, nuevo hábito, tarea, tareas
vencidas, cerrar sesión) en escritorio es un diálogo de 430 px centrado en la ventana. Puedo usar
toda la app con el teclado, con el foco siempre visible, y saltar la barra lateral.

**Por qué esta prioridad**: sin diálogos utilizables con teclado y ratón no se puede editar nada en
escritorio; es transversal a las historias 1, 3 y 6.

**Prueba independiente**: a 1280×800, abrir cada diálogo con ratón y con teclado, recorrerlo con el
Tab, cerrarlo con Esc, ✕ y el velo, y comprobar adónde vuelve el foco; prueba de «Saltar al
contenido»; prueba de cruzar los 1024 px con formularios a medias.

**Escenarios de aceptación**:

1. **Dado** un diálogo en escritorio, **entonces** mide 430 px de ancho, está centrado en la
   ventana, sin asa y con ✕, con al menos 32 px de margen arriba y abajo y desplazamiento interno
   si no cabe; el velo cubre toda la ventana.
2. **Dado** un diálogo abierto, **cuando** pulso Esc, ✕ o el velo, **entonces** se cierra y el foco
   vuelve al control que lo abrió.
3. **Dado** un diálogo abierto, **cuando** pulso Tab o Mayús+Tab, **entonces** el foco no sale del
   diálogo.
4. **Dado** que se abre un diálogo, **entonces** el foco va al primer campo; si no tiene campos, al
   propio diálogo (que se lee por su título) y ningún botón queda marcado de antemano.
5. **Dada** la ficha del hábito, **entonces** sus modos (ver, editar, confirmar borrado) siguen
   dentro del mismo diálogo, como en el móvil.
6. **Dada** la hoja de tareas vencidas, **entonces** en escritorio es un diálogo centrado con el
   mismo contenido y las mismas reglas que en la 006 (incluido no abrirse mientras se escribe en el
   Diario).
7. **Dada** una pantalla a 1280×800, **cuando** pulso Tab desde el principio, **entonces** lo
   primero que recibe el foco es «Saltar al contenido», que se ve encima de todo con el estilo de
   foco normal; **cuando** pulso Enter, **entonces** el foco queda en el título (`h1`) de la
   pantalla.
8. **Dado** que cambio de pantalla con la barra lateral, **entonces** el foco se queda en el enlace
   pulsado, que pasa a ser la sección activa.
9. **Dado** que tengo abierto «Nueva tarea» o «Nuevo hábito» con texto escrito a 1280 px, **cuando**
   estrecho la ventana a 900 px y vuelvo a 1280 px, **entonces** el formulario sigue abierto en la
   pieza que se ve en cada anchura y el texto sigue ahí; el foco vuelve al mismo campo.
10. **Dado** que envío un formulario justo cuando la ventana cruza los 1024 px, **entonces** se crea
    una sola tarea o un solo hábito.

### Casos límite

- **Ventana justo en 1023 y 1024 px**: a 1023 se ve la columna móvil con barra inferior; a 1024 la
  vista de escritorio. Nada queda a medias (ni barra lateral y barra inferior a la vez, ni ninguna
  de las dos).
- **Cambiar el ancho con un diálogo abierto** (ficha, nuevo hábito, vencidas, cerrar sesión): sigue
  abierto y solo cambia de forma (hoja inferior ↔ diálogo centrado).
- **Cambiar el ancho con el formulario de tarea a medias**: pasa de la lista al diálogo o al revés
  sin perder lo escrito (FR-062).
- **Muchos hábitos** (p. ej. 20): las dos columnas crecen hacia abajo y la página se desplaza; el
  carril de tareas no se desplaza por su cuenta.
- **Muchas tareas de hoy en el carril**: el carril crece hacia abajo con la página.
- **Nombres sin espacios muy largos**: se cortan en dos líneas con «…» sin desplazamiento
  horizontal.
- **Racha de 4 cifras o más**: la racha crece y el nombre se recorta, nunca al revés.
- **Diario con `?w=` de una semana que no contiene `d`**: ningún día elegido a la izquierda; la
  derecha sigue con `d`.
- **Diario con `?d=` y `?w=` inválidos**: se ignoran como hoy (sin `d` válido, hoy; sin `w` válido,
  la semana de `d`).
- **iPad en horizontal (≥ 1024 px) con teclado en pantalla**: al escribir en el Diario se aplica la
  regla del móvil (FR-048). Riesgo aceptado: no hay iPad real para probarlo.
- **Zoom del navegador**: un zoom que deja la ventana CSS por debajo de 1024 px muestra la vista
  móvil centrada; es el comportamiento esperado.
- **Sin conexión en escritorio**: Calendario bloqueado como en la 006; Ajustes desde la caché con lo
  que necesita red apagado; el enlace de Calendario apagado en la barra lateral.
- **Medianoche con la app abierta**: mismo comportamiento que en el móvil (día natural, principio
  IV).

## Requisitos *(obligatorio)*

### Requisitos funcionales

#### Generales (principio VI)

- **FR-001**: La vista de escritorio DEBE aplicarse a partir de 1024 px de ancho de ventana y solo
  ahí. Todos sus estilos DEBEN ir dentro de `@media (min-width: 1024px)` o variantes `lg:`, y ningún
  cambio de esta funcionalidad PUEDE modificar reglas que se apliquen por debajo de 1024 px, salvo
  el foco del Repaso (FR-081).
- **FR-002**: El marcado propio del escritorio (barra lateral, «Saltar al contenido», carriles,
  copias del escritorio, columnas del Diario y del Repaso) DEBE estar oculto (`display: none`) por
  debajo de 1024 px, de modo que no se vea ni entre en el orden del Tab ni lo lean los lectores de
  pantalla.
- **FR-003**: Entre 431 y 1023 px DEBE verse la vista móvil en su columna centrada de 430 px, con la
  barra inferior, sin disposición propia y sin desplazamiento horizontal.
- **FR-004**: Entre 360 y 430 px la app DEBE verse y comportarse exactamente como antes de esta
  funcionalidad (misma disposición, medidas, textos, barra inferior y comportamiento), salvo
  FR-081.
- **FR-005**: El escritorio DEBE usar los mismos tokens (colores, tipografía, espacios, radios) y
  las mismas medidas de componentes que el móvil, en claro y oscuro. Solo se añaden medidas de
  distribución: barra lateral 220 px, contenido 1120 px, margen 32 px, hueco entre columnas 28 px,
  carril 290 px.
- **FR-006**: Todo elemento interactivo del escritorio DEBE tener una zona de al menos 44×44 px y un
  foco visible con el anillo actual; toda la app DEBE poder usarse solo con el teclado.
- **FR-007**: El escritorio NO DEBE tener atajos de teclado propios.
- **FR-008**: El escritorio DEBE tener hover con cambio de fondo plano en filas, tareas, enlaces de
  la barra lateral, celdas del calendario, días del Diario, nota del día y barra «Añadir tarea»,
  como en los mockups.
- **FR-009**: Desde 1024 px NO DEBE verse la simulación de iPhone del prototipo ni la franja
  superior de zona segura (las zonas seguras valen 0 en escritorio).

#### Marco de escritorio

- **FR-010**: Desde 1024 px, todas las pantallas del grupo de la app salvo el Repaso DEBEN mostrar
  una barra lateral clara (superficie, línea a la derecha), fija, de 220 px y siempre con texto, con
  «Mis Hábitos» arriba como texto, los enlaces Hoy, Tareas, Calendario y Diario (icono y texto en
  fila) y Ajustes abajo, separado.
- **FR-011**: La sección activa DEBE llevar la pastilla amarilla en su icono y `aria-current="page"`.
- **FR-012**: Desde 1024 px NO DEBEN verse la barra inferior ni el engranaje de Ajustes en ninguna
  cabecera.
- **FR-013**: Sin conexión, el enlace de Calendario de la barra lateral DEBE verse apagado con
  «Necesita conexión», como en la barra inferior.
- **FR-014**: El contenido DEBE medir 1120 px como máximo y quedar centrado en el espacio a la
  derecha de la barra lateral, con al menos 32 px de margen.
- **FR-015**: La pastilla de red DEBE ir bajo la cabecera de cada pantalla, como en el móvil; los
  avisos breves DEBEN ir abajo, centrados en el área de contenido, salvo en el Diario, donde van
  abajo sobre la columna izquierda para no tapar el texto (FR-049).
- **FR-016**: Desde 1024 px, el primer elemento enfocable de cada pantalla con barra lateral DEBE
  ser un enlace «Saltar al contenido», invisible hasta recibir el foco; con el foco DEBE verse
  encima de todo y con el estilo de foco normal, y al activarlo el foco DEBE pasar al título (`h1`)
  de la pantalla, que lo admite sin entrar en el orden del Tab.
- **FR-017**: Al cambiar de pantalla desde la barra lateral, el foco DEBE quedarse en el enlace
  pulsado.
- **FR-018**: Por debajo de 1024 px, «Saltar al contenido» NO DEBE estar en el orden del Tab (FR-002).

#### Hoy (dirección C)

- **FR-020**: Hoy DEBE mostrar arriba una franja con el marcador («N/M» y barra de progreso) y, si
  toca, el bloque del repaso, como en `ronda1/c` y `ronda2/capturas/hoy-*`.
- **FR-021**: Los hábitos DEBEN ir en dos columnas rellenas por columnas (la izquierda con la mitad
  redondeada hacia arriba, en orden, y la derecha con el resto) cuando su espacio mide unos 600 px o
  más, y en una columna si mide menos. El orden del Tab DEBE seguir el orden de lectura (columna
  izquierda entera y luego la derecha).
- **FR-022**: «Nuevo hábito» y «Archivados» DEBEN ir debajo de los hábitos, con el contenido y el
  comportamiento del móvil. El bloque se renderiza en dos copias (móvil y escritorio) con estado
  compartido (abierto o cerrado, lo escrito y lo enviado); la copia que no toca lleva
  `display: none`.
- **FR-023**: Las tareas de hoy DEBEN ir en un carril de 290 px a la derecha a partir de 1280 px, y
  debajo de los hábitos entre 1024 y 1279 px. «Añadir tarea» del carril abre el diálogo de tarea
  (FR-031).
- **FR-024**: Los nombres de hábito y los títulos de tarea DEBEN verse en dos líneas como máximo,
  cortados con «…», con el texto completo en el `title`.
- **FR-025**: La racha DEBE medir al menos 64 px y crecer con el número (4 cifras o más) sin
  solaparse con el nombre.
- **FR-026**: Marcar, desmarcar, la ficha, archivar con «Deshacer», borrar, el estado vacío y el
  estado «todo hecho» DEBEN comportarse como en la 006.

#### Tareas y Calendario

- **FR-030**: Tareas DEBE mostrar en la columna principal «Añadir tarea» y los grupos Vencidas, Hoy y
  Próximos días; en un carril de 290 px (desde 1280 px; debajo entre 1024 y 1279) los plegables «No
  finalizadas» y «Completadas recientemente», con su comportamiento de la 006. Sin filtros.
- **FR-031**: En escritorio, crear y editar una tarea DEBE hacerse en un diálogo («Nueva tarea» /
  «Editar tarea») con el mismo contenido y las mismas validaciones que el formulario del móvil. Se
  abre desde «Añadir tarea» en Tareas, en el carril de Hoy y en el día del calendario (con ese día
  como fecha), y al pulsar el título de una tarea.
- **FR-032**: En el móvil, crear y editar tareas DEBE seguir haciéndose en la lista, como en la 006.
- **FR-033**: El Calendario DEBE mostrar el mes en la columna principal, con celdas de unos 80 px de
  alto con número y marcas (sin títulos), y el día elegido (pendientes, no finalizadas, nota y
  «Añadir tarea») en un carril de 290 px desde 1280 px, debajo entre 1024 y 1279. Al entrar, hoy
  está elegido.
- **FR-034**: En el carril del Calendario (≥ 1280 px) el botón DEBE decir «Añadir tarea…»; entre 1024
  y 1279 px, el texto completo.
- **FR-035**: Sin conexión, el Calendario DEBE mostrar el bloqueo de la 006 dentro del marco de
  escritorio.
- **FR-036**: En Tareas, Calendario y Diario el orden del Tab DEBE ser columna principal → carril (o
  días → texto en el Diario), igual que el orden visual.

#### Diario

- **FR-040**: Desde 1024 px, el Diario DEBE mostrar a la vez una columna izquierda fija de 290 px y,
  a la derecha, el día, con el texto a unos 68 caracteres de ancho y creciendo con la página (sin
  desplazamiento interno).
- **FR-041**: La columna derecha DEBE mostrar el día `d` de la URL; sin `d` válido, hoy. Arriba, la
  fecha y el estado de guardado; un día futuro muestra «Aún no ha llegado» sin campo; un día pasado
  se edita directamente, como en la 006.
- **FR-042**: La columna izquierda DEBE mostrar la lista de semanas anteriores si la URL tiene
  `vista=anteriores`; si no, la semana `w`; si no hay `w` válido, la semana de `d` (o de hoy). La
  semana muestra las flechas, hoy y los días con nota (sin futuros), cada uno con fecha y extracto
  de dos líneas; al pie, «Ver notas anteriores». La lista de semanas lleva «‹ Esta semana».
- **FR-043**: El día elegido DEBE verse invertido, como el día elegido del calendario. Si la semana
  visible no contiene `d`, ningún día se ve elegido. Hoy DEBE distinguirse siempre que esté en la
  semana visible.
- **FR-044**: En escritorio, elegir un día DEBE llevar a `/notes?d=<día>`; las flechas y elegir una
  semana de la lista, a `/notes?w=<lunes>&d=<día actual>`; «Ver notas anteriores», a
  `/notes?vista=anteriores&d=<día actual>`; «‹ Esta semana», a
  `/notes?w=<lunes actual>&d=<día actual>` (la semana actual, conservando el día). Cada paso
  DEBE añadir una entrada al historial, de modo que «Atrás» deshaga el último.
- **FR-045**: No se crean rutas nuevas. Las URL del móvil DEBEN funcionar en escritorio: `/notes` (hoy
  y su semana), `?d=` (ese día y su semana), `?vista=semana` (semana en curso y hoy), `?w=` (esa
  semana y hoy), `?vista=anteriores` (lista de semanas y hoy).
- **FR-046**: En el móvil, el Diario DEBE comportarse como hoy con cualquier URL, también las
  combinadas del escritorio: con `vista=anteriores` se ve la lista; si no, con `d` se ve ese día.
- **FR-047**: Al cambiar de día o de pantalla, lo escrito DEBE guardarse con los mecanismos que ya
  existen (borrador local, guardado con retardo de unos 400 ms y envío al ocultar o salir de la
  página); nada PUEDE depender solo de perder el foco (principio IV).
- **FR-048**: Desde 1024 px, escribir en el Diario NO DEBE ocultar la barra lateral, la pastilla de
  red ni los avisos breves. Si se detecta un teclado en pantalla (el área visible se reduce, como en
  un iPad en horizontal), DEBE aplicarse la regla del móvil: se ocultan los avisos y la pastilla y la
  línea del cursor queda con unas 2 líneas de margen sobre el teclado; la barra lateral sigue
  visible.
- **FR-049**: En escritorio, los avisos breves NO DEBEN tapar el texto del Diario.

#### Repaso

- **FR-050**: Desde 1024 px, el Repaso DEBE mostrarse sin barra lateral, con 1120 px como máximo y
  centrado en la ventana: arriba el contador y el ✕; debajo, la lista (290 px) a la izquierda y la
  portada, pregunta o final a la derecha, centradas en vertical; sin la barra de segmentos.
- **FR-051**: La lista DEBE tener todos los hábitos del día con su estado (hecho, saltado, actual,
  pendiente), en el lenguaje de las filas de Hoy, y NO DEBE ser interactiva. No se mueve al empezar.
- **FR-052**: La portada, las preguntas y el final DEBEN usar las mismas dos zonas, con los textos,
  tamaños y botones de la Historia 5. Solo se pregunta por los hábitos sin marcar y el contador
  cuenta esas preguntas, como ya hace la app.
- **FR-053**: El repaso DEBE conservar todas sus reglas actuales (04:00, «Saltar» = no hecho,
  necesita conexión, fin directo si no hay preguntas).

#### Ajustes

- **FR-060**: Desde 1024 px, Ajustes DEBE mostrar la barra lateral, el título arriba, la pastilla de
  red debajo y las tarjetas en dos columnas rellenas por columnas (izquierda: Cuenta, Repaso diario
  y Avisos; derecha: Copia de seguridad y Zona peligrosa), con 1120 px como máximo, sin «‹ Hoy». El
  Tab recorre la izquierda entera y luego la derecha.
- **FR-061**: Los textos DEBEN ser los de la app real que no dependen del dispositivo; solo el de la
  copia de seguridad cambia según el dispositivo, solo desde 1024 px (por debajo, el de siempre:
  FR-004), y «Para recibir avisos en iPhone…» solo sale en iOS sin
  instalar. En escritorio, los botones de la copia de seguridad no parten su texto.

#### Diálogos y cambio de anchura

- **FR-062**: Lo escrito en el formulario de tarea y en «Nuevo hábito», y si están abiertos, DEBE
  vivir en un estado compartido por la pieza del móvil y la del escritorio, de modo que al cruzar
  los 1024 px en cualquier sentido el formulario siga abierto en la pieza visible con el texto
  intacto. El foco DEBE volver al mismo campo en la pieza visible; si no se puede, al principio del
  formulario o diálogo visible; si tampoco, al `h1`.
- **FR-063**: Un envío en curso al cruzar los 1024 px NO DEBE crear duplicados: cada alta lleva un id
  generado en el cliente y se da de alta una sola vez (alta idempotente de la 005).
- **FR-070**: Desde 1024 px, todas las hojas inferiores (ficha del hábito, nuevo hábito, tarea,
  tareas vencidas, cerrar sesión) DEBEN verse como diálogos modales de 430 px centrados en la
  ventana, sin asa, con ✕, velo sobre toda la ventana, al menos 32 px de margen arriba y abajo y
  desplazamiento interno, con el mismo contenido que en el móvil.
- **FR-071**: Los diálogos DEBEN ser diálogos modales nativos: se cierran con Esc, ✕ o el velo; el
  foco queda atrapado dentro y vuelve al control que los abrió al cerrar; al abrir, desde 1024 px, el foco va
  al primer campo o, si no hay campos, al propio diálogo.
- **FR-072**: Un diálogo abierto al cruzar los 1024 px DEBE seguir abierto y solo cambiar de forma.
- **FR-073**: La hoja de tareas vencidas DEBE mantener todas sus reglas de la 006 en escritorio.

#### Repaso: foco también en el móvil

- **FR-081**: En cualquier anchura, al aparecer cada pregunta del repaso el foco DEBE ir a «Sí,
  cumplido», y al aparecer el final, a «Volver a Hoy». La portada no mueve el foco (como en los
  mockups aprobados). Es el único cambio permitido por debajo de 1024 px y no cambia nada de lo que
  se ve sin teclado.

#### Entrar y Error

- **FR-090**: Desde 1024 px, Entrar DEBE verse sin barra lateral como columna de 430 px centrada en la
  ventana, también en vertical; Error, con la barra lateral (que marca la pestaña de la ruta que ha
  fallado, o ninguna si no corresponde) y la columna de 430 px centrada en el área de contenido, como en `entrar-*` y `error-*`.

#### Calidad

- **FR-100**: Cada pantalla y diálogo tocado DEBE capturarse con el MCP de Playwright a 360×780,
  390×844 y 1280×800, en claro y oscuro; a 360 y 390 se compara con cómo se veía antes, y a 1280
  con los mockups de escritorio aprobados.
- **FR-101**: Antes de fusionar, cada pantalla DEBE recorrerse en la vista previa de Vercel a 360 y a
  430 px.
- **FR-102**: DEBEN hacerse, con Playwright, estas pruebas: (a) «Saltar al contenido» a 1280×800;
  (b) abrir en escritorio cada URL del móvil del Diario y una URL combinada en el móvil; (c)
  «Nueva tarea» y «Nuevo hábito» con texto, de 1280 a 900 y vuelta a 1280; (d) cada diálogo con el
  teclado (entra el foco, no sale con el Tab, Esc cierra, vuelve al que lo abrió); (e) el repaso
  entero con el teclado; (f) que los avisos breves no tapan el texto del Diario a 1280×800.

### Vista de escritorio *(principio VI)*

- **Pantallas con vista de escritorio (≥ 1024 px)**: Hoy, Tareas, Calendario, Diario, Repaso y
  Ajustes.
- **Como columna móvil centrada (≥ 1024 px)**: Entrar (sin barra lateral) y Error (con barra
  lateral).

### Entidades clave

No hay datos nuevos ni cambios en la base de datos. La funcionalidad usa las mismas entidades que la
006 (hábitos y sus marcas, tareas, notas del diario, perfil con los ajustes del repaso y los avisos).
Solo se añade estado de interfaz en el navegador:

- **Borrador compartido de formulario**: lo escrito y si está abierto el formulario de tarea o de
  nuevo hábito, y el id generado para el alta; lo comparten la pieza del móvil y la del escritorio.
- **Estado del Diario en la URL**: día de la derecha (`d`), semana de la izquierda (`w`) y lista de
  anteriores (`vista`).

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: A 360×780 y 390×844, en claro y oscuro, el 100 % de las pantallas y diálogos se ven
  igual que antes de esta funcionalidad (solo cambia el foco del Repaso).
- **SC-002**: A 1280×800, cada pantalla y diálogo coincide con su captura aprobada de
  `mockups/escritorio/` en disposición, medidas, textos y colores, en claro y oscuro.
- **SC-003**: De 360 a 1536 px de ancho, ninguna pantalla tiene desplazamiento horizontal ni
  elementos interactivos con zona menor de 44×44 px.
- **SC-004**: Las acciones diarias (marcar un hábito, hacer el repaso entero, crear una tarea,
  escribir en el Diario y cambiar de día) se pueden completar solo con el teclado, con el foco
  visible en todo momento.
- **SC-005**: En cada pregunta del repaso, responder «Sí, cumplido» cuesta 1 pulsación de teclado
  (Enter) y «Saltar», 2 (Tab y Enter), en cualquier anchura.
- **SC-006**: Desde cualquier pantalla con barra lateral, se llega al título del contenido con 2
  pulsaciones (Tab y Enter).
- **SC-007**: En el 100 % de las pruebas de cambio de anchura y de cambio de día en el Diario no se
  pierde ningún carácter escrito ni se crea ningún duplicado.
- **SC-008**: Marcar un hábito o completar una tarea en escritorio se percibe en menos de 100 ms, como
  en el móvil (comprobación manual, T073).

## Supuestos

- **Navegadores de escritorio**: las versiones actuales de Chrome, Edge, Safari y Firefox, con
  soporte de container queries y de diálogos modales nativos.
- **iPad**: en horizontal (≥ 1024 px) recibe la vista de escritorio; la regla del teclado en
  pantalla (FR-048) no se puede probar en un iPad real: riesgo aceptado.
- **Sin base de datos**: el alta idempotente con id del cliente ya existe desde la 005, así que
  FR-063 no necesita migraciones.
- **Detección de iOS**: la copia de seguridad ya detecta iPhone y iPad (`export-backup.tsx`).
- **El repaso de la app** ya pregunta solo por los hábitos sin marcar; el prototipo de la 006 no.
  Manda la app.
- **El móvil ya dice «este dispositivo»** en la app; el prototipo de la 006 decía «iPhone».
- **Sin modo plegado** de la barra lateral ni selector de tema: el tema sigue al sistema.
- **Fuera de alcance**: funciones nuevas, filtros de tareas, atajos de teclado, arrastrar y soltar,
  cambios en el móvil (salvo FR-081), cambios en la API y en la app antigua de la raíz.

### Discrepancias con los mockups

- Los mockups deciden la vista según el ancho con JavaScript. En la app, las dos piezas (móvil y
  escritorio) se pintan en el servidor y se muestran u ocultan con CSS (FR-002, FR-022, FR-062).
- El foco del Repaso en los mockups solo actúa desde 1024 px, para no tocar el móvil de la 006; en
  la app actúa en todas las anchuras (FR-081).
- Los mockups atrapan el foco con código propio; en la app se usan diálogos modales nativos (FR-071).
- En `#repaso/pregunta` los mockups muestran de ejemplo la segunda pregunta con la primera saltada;
  en la app el repaso empieza siempre por la primera.
