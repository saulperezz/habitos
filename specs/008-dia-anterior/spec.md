# Especificación de la funcionalidad: Día anterior, rachas bien calculadas y dos arreglos de formularios

**Rama de la funcionalidad**: `008-dia-anterior`

**Creada**: 2026-12-19

**Estado**: Borrador

**Entrada**: descripción del usuario: «Funcionalidad 008 "Día anterior" + arreglo del fallo de las
rachas + dos fallos más (barra inferior encima del teclado en el iPhone y "Otro día" sin calendario
en el ordenador). Opción A elegida con el carril "Las tareas están en Hoy". No se reabre ninguna
decisión. Ningún cambio en la base de datos ni en la API. No cambiar nada de lo que ya existe,
iconos incluidos, salvo lo necesario. Constitución 3.2.0.» (texto completo en la conversación que
originó esta spec; se recoge punto por punto en los requisitos).

**Referencia obligatoria**:

- `mockups/dia-anterior/README.md`: decisiones de la entrevista (Q1–Q10 y cierre), opción A
  elegida el 2026-12-18 con el carril «Las tareas están en Hoy», correcciones tras la elección y
  tests pedidos.
- `mockups/dia-anterior/racha-diagnostico.md`: causa del fallo de las rachas.
- Mockups aprobados en el commit `1947e02` (`mockups/dia-anterior/index.html`, rutas `A-*`,
  `ficha/*`, `calendario/*`, y `capturas/`): referencia visual. Las rutas `B-*` y `C-*` quedan solo
  para el registro.
- `mockups/diario-implementacion.md`: regla del teclado del Diario que se extiende a toda la app.
- Para todo lo que no cambia mandan la 006 (móvil) y la 007 (escritorio).

Cuando esta spec y los mockups discrepan, manda esta spec.

## Aclaraciones

### Sesión 2026-12-19

- P: Si la vista Ayer está abierta y pasa la medianoche, ¿qué debe pasar? → R: La app vuelve sola a
  Hoy (el nuevo día) con un aviso breve; lo marcado conserva su fecha (FR-038, casos límite).

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - Rachas correctas (Prioridad: P1)

Abro Hoy y miro «Menjar». Lo hice el 14, el 15 y el 16; el 17 no; hoy, 18, sí. La fila y la ficha
dicen «1 día de racha» y «3 tu mejor racha», no «4» y «4» como ahora. Si desmarco algo de hace
tiempo y esa era mi mejor racha, la mejor racha baja.

**Por qué esta prioridad**: hoy la app enseña números falsos todos los días que falta ayer. Es un
fallo de datos visibles, independiente de la vista Ayer, y la vista Ayer depende de este cálculo.

**Prueba independiente**: con los datos de «Menjar» (abajo), abrir Hoy y la ficha antes y después
de marcar hoy, con y sin conexión, y comprobar los números; tests unitarios del cálculo único.

**Escenarios de aceptación** (caso «Menjar», hoy viernes 18/12/2026, Europe/Madrid):

1. **Dado** «Menjar» hecho el 14, 15 y 16, sin el 17 y con el 18 hecho, **cuando** abro Hoy y su
   ficha, **entonces** la racha es **1** y la mejor racha **3** (caso real del diagnóstico).
2. **Dado** «Menjar» hecho los días 5, 6, 9, 10, 11, 14, 15 y 16 (datos de los mockups), sin el 17
   ni el 18, **cuando** abro Hoy, **entonces** la fila y la ficha dicen racha **0** y mejor racha
   **3** (ayer sin hacer corta la racha; hoy pendiente no la corta).
3. **Dado** el caso 2, **cuando** marco hoy (18) sin haber marcado el 17, **entonces** la ficha dice
   **1 y 3**.
4. **Dado** el caso 2 con el 17 y el 18 marcados, **entonces** la fila dice **5** y la ficha **5 y
   5**.
5. **Dado** un hábito cuya mejor racha está en el historial, **cuando** desmarco un día de esa racha
   y no hay otra igual de larga, **entonces** la mejor racha baja al nuevo máximo.
6. **Dado** un hábito con una racha de hace más de un año más larga que cualquier otra, **entonces**
   la mejor racha la incluye.
7. **Dado** que estoy sin conexión, **cuando** marco o desmarco hoy, **entonces** la fila y la ficha
   muestran los mismos números que mostraría el servidor con esas marcas.

---

### Historia de usuario 2 - Marcar ayer desde Hoy (Prioridad: P1)

Por la mañana me doy cuenta de que ayer hice «Menjar» y no lo marqué. En Hoy, encima del marcador,
toco «Ayer» en el conmutador «Ayer | Hoy». La pantalla dice «Ayer» en grande con la fecha, y una
banda «Estás marcando ayer» con «Volver a Hoy». Marco «Menjar»: su racha hasta ayer pasa de 3 a 4.
Vuelvo a Hoy con «Hoy», con «Volver a Hoy» o con el gesto de atrás, y la fila de «Menjar» y su
ficha ya tienen el 17 hecho.

**Por qué esta prioridad**: es la funcionalidad pedida; sin ella, un olvido de un día rompe la
racha sin remedio.

**Prueba independiente**: con los datos de los mockups, entrar en Ayer, marcar y desmarcar, volver a
Hoy por los tres caminos y comprobar fila y ficha, con y sin conexión, a 360, 390 y 1280 px.

**Escenarios de aceptación**:

1. **Dado** que tengo al menos un hábito activo, **cuando** abro Hoy, **entonces** veo el
   conmutador «Ayer | Hoy» con «Hoy» activo, en la posición de los mockups `A-1-hoy` (también en el
   iPhone instalado como app, siempre visible).
2. **Dado** que no tengo hábitos activos, **entonces** no hay conmutador.
3. **Cuando** toco «Ayer», **entonces** veo «Ayer» en grande con la fecha (día natural anterior en
   la zona horaria del perfil), la banda «Estás marcando ayer · Lo que marques cuenta para el
   {fecha larga}» con «Volver a Hoy», el marcador «x/y Hechos ayer» y solo los hábitos activos en
   el orden de Hoy, cada uno con su racha hasta ayer. No hay tareas, ni vencidas, ni repaso, ni
   «Nuevo hábito», ni «Archivados».
4. **Dado** «Menjar» con el 17 sin marcar (datos de los mockups), **cuando** estoy en Ayer,
   **entonces** su racha hasta ayer es **3** (el día que se ve, pendiente, no corta); **cuando** lo
   marco, **entonces** pasa a **4** al momento.
5. **Dado** que he marcado el 17 en Ayer, **cuando** vuelvo a Hoy con el 18 pendiente, **entonces**
   la fila dice **4**; **cuando** marco el 18, **entonces** dice **5** y la ficha **5 y 5**.
6. **Dado** que estoy en Ayer, **cuando** toco el nombre de un hábito, **entonces** no pasa nada
   (en Ayer solo se marca y desmarca).
7. **Dado** que estoy en Ayer, **cuando** marco todos los hábitos, **entonces** veo «¡Ayer
   completo! Todos los hábitos, hechos.».
8. **Dado** que estoy en Ayer, **cuando** pulso «Hoy», «Volver a Hoy» o el gesto o botón de atrás,
   **entonces** vuelvo a Hoy, y la URL no ha cambiado en ningún momento.
9. **Dado** que estaba en Ayer, **cuando** recargo la página o la abro de nuevo, **entonces** se
   abre Hoy.

---

### Historia de usuario 3 - Un solo estado entre Ayer y Hoy (Prioridad: P1)

Lo que marco o desmarco en Ayer lo veo al momento al volver a Hoy, en la fila y en la ficha, y lo
que hago en Hoy se ve en Ayer. No hay dos copias de los datos que puedan contradecirse.

**Por qué esta prioridad**: en la primera versión de los mockups lo marcado en Ayer se perdía al
volver a Hoy. Perder una marca es el peor fallo (principio IV).

**Prueba independiente**: los dos tests e2e de FR-017.

**Escenarios de aceptación**:

1. **Dado** «Meditar» sin el 17, **cuando** lo marco en Ayer y vuelvo a Hoy, **entonces** la fila
   muestra la racha actualizada y la ficha muestra el jueves 17 hecho en «Últimos 14 días», la
   racha y la mejor racha actualizadas, sin recargar.
2. **Dado** el escenario 1 sin conexión, **entonces** pasa lo mismo, y al volver la conexión la
   marca llega al servidor con la fecha del 17.
3. **Dado** que desmarco en Ayer un día que estaba hecho, **cuando** vuelvo a Hoy, **entonces** la
   fila y la ficha lo reflejan igual.
4. **Dado** que marco hoy en Hoy, **cuando** entro en Ayer y vuelvo, **entonces** la marca de hoy
   sigue ahí.

---

### Historia de usuario 4 - Ayer sin conexión y en el cambio de día (Prioridad: P2)

Marco en Ayer sin conexión, o marco a las 23:59 sin conexión y la app se sincroniza al día
siguiente. Cada marca se guarda con su fecha real y las rachas no se inflan.

**Por qué esta prioridad**: es el caso en que hoy se pierden marcas o se inflan rachas
(diagnóstico, `aplicarPendientesHoy` y `avanzarDia`).

**Prueba independiente**: los tests de FR-014 y FR-015.

**Escenarios de aceptación**:

1. **Dado** que estoy sin conexión a las 23:59 del 17, **cuando** marco «Menjar» y la app se
   sincroniza el 18, **entonces** la marca queda en el 17, no en el 18.
2. **Dado** que estoy sin conexión, **cuando** marco y desmarco el mismo hábito varias veces en Ayer
   y en Hoy, **entonces** al sincronizar queda en el servidor el último estado de cada día, y la
   racha mostrada coincide en todo momento con ese estado.
3. **Dado** una copia local guardada antes de la 008, **cuando** abro la app sin conexión,
   **entonces** las rachas no salen infladas, y al conectar se recalculan con las fechas completas.

---

### Historia de usuario 5 - Hábitos en el día del Calendario (Prioridad: P2)

En el Calendario elijo el martes 15 y veo qué hábitos hice ese día y cuáles no, sin poder
cambiarlos. En hoy y en ayer hay un botón «Marcar en Hoy».

**Por qué esta prioridad**: completa la consulta del historial; no es necesaria para marcar ayer.

**Prueba independiente**: con los datos de los mockups, abrir el 15, el 17, el 18 y el 22 y
compararlos con `K-1` a `K-4`.

**Escenarios de aceptación**:

1. **Dado** un día pasado, **entonces** veo el bloque «Hábitos · x de y hechos» con los hechos ese
   día (también los archivados después, con la etiqueta «Archivado») y, como «Sin hacer», los
   activos cuyo alta es igual o anterior a ese día. Nada se puede tocar.
2. **Dado** hoy o ayer, **entonces** veo además «Marcar en Hoy», que lleva a Hoy; en hoy, los no
   hechos dicen «Pendiente».
3. **Dado** un día futuro, **entonces** no hay bloque de hábitos.
4. **Dado** que estoy sin conexión, **entonces** el bloque no se muestra (solo con conexión).
5. **Dado** un día anterior al 09/11/2026 (alta de los hábitos), **entonces** solo se ven las marcas
   importadas (aceptado).

---

### Historia de usuario 6 - El teclado del iPhone no saca la barra inferior (Prioridad: P1)

Escribo la nota de «Nueva tarea» en el iPhone y la barra Hoy / Tareas / Calendario / Diario aparece
encima del teclado y tapa el formulario. Con la 008, en cualquier campo de texto de la app, igual
que ya pasa en el Diario, la barra no se ve mientras el teclado está abierto y el campo en el que
escribo queda por encima del teclado.

**Por qué esta prioridad**: tapa lo que el usuario escribe en los formularios de uso diario.

**Prueba independiente**: validación manual en un iPhone real (app de pantalla de inicio y Safari),
recorriendo uno por uno los campos del inventario (FR-030).

**Escenarios de aceptación**:

1. **Dado** el iPhone, **cuando** enfoco cualquier campo de texto del inventario, **entonces** la
   barra inferior no se ve en ningún momento mientras el teclado esté abierto, ni al desplazar la
   página ni al arrastrar.
2. **Cuando** escribo, **entonces** el campo enfocado (en un texto de varias líneas, la línea del
   cursor) queda visible por encima del teclado.
3. **Cuando** paso de un campo a otro del mismo formulario, **entonces** la barra no parpadea.
4. **Cuando** cierro el teclado, **entonces** la barra vuelve cuando el teclado ya ha bajado, sin
   saltos de la página.
5. **Dado** el Diario, **entonces** se comporta exactamente igual que antes de la 008.

---

### Historia de usuario 7 - «Otro día» abre un calendario en el ordenador (Prioridad: P1)

En el ordenador, en «Nueva tarea», pulso «Otro día» y no pasa nada. Con la 008 se abre un selector
de fecha que puedo usar con el ratón o con el teclado, y la fecha elegida aparece en el botón
(«Dom 20 dic»), como en el móvil.

**Por qué esta prioridad**: en escritorio es imposible poner una tarea en una fecha que no sea hoy
o mañana.

**Prueba independiente**: test e2e a 1280×800 (FR-037).

**Escenarios de aceptación**:

1. **Dado** el diálogo «Nueva tarea» a 1280 px, **cuando** hago clic en «Otro día», **entonces** se
   abre un selector de fecha; **cuando** elijo el domingo 20 de diciembre, **entonces** el botón
   dice «Dom 20 dic» y queda activo, y al guardar la tarea tiene esa fecha.
2. **Dado** el mismo diálogo, **cuando** llego a «Otro día» con Tab y pulso Intro o Espacio,
   **entonces** se abre el selector y puedo elegir la fecha solo con el teclado.
3. **Dado** editar una tarea y «Todavía no → Otro día» en las tareas vencidas, a 1280 px,
   **entonces** «Otro día» se comporta igual (en las vencidas, al elegir la fecha la tarea se
   reprograma, como en el móvil).
4. **Dado** el móvil, **entonces** todo es exactamente igual que antes de la 008.

### Casos límite

- **Ayer sin hábitos activos**: no hay conmutador (Q6).
- **Hábito archivado hoy**: no aparece en Ayer y no se puede marcar ayer (aceptado, Q6).
- **Hábito creado hoy**: aparece en Ayer como los demás activos (Ayer muestra los activos; la racha
  no mira el alta, Q3).
- **Hábito archivado y desarchivado**: la racha sale solo de las fechas hechas; los días sin marca
  mientras estaba archivado cortan la racha; la mejor racha conserva lo anterior (Q3).
- **Cambio de día con Ayer abierto** (pasa la medianoche): la app vuelve sola a Hoy (el nuevo día)
  y muestra el aviso breve «Ha empezado un nuevo día. Estás en Hoy.» Lo marcado antes de la
  medianoche conserva la fecha que se veía al marcarlo (FR-038).
- **Repaso entre las 00:00 y las 04:00**: el día del repaso es ayer; marcar todo en Ayer completa el
  repaso de ayer y, al volver a Hoy, desaparece el aviso del repaso (Q7). Fuera de esa franja,
  marcar en Ayer no completa ningún repaso (no hay repasos retroactivos). Se acepta el caso de la
  sincronización tardía (Q7).
- **Vencidas**: no se abren en Ayer (Q10).
- **Ficha desde Ayer**: no se abre (el nombre no hace nada, Q6).
- **Escritorio con teclado en pantalla** (iPad en horizontal, 1024 px o más): la barra lateral
  sigue visible; se ocultan los avisos y la pastilla de red, como decidió la 007 (FR-048 de la 007).
- **Campos de fecha, hora y listas en el iPhone** (selector nativo del sistema): conservan el
  comportamiento actual; la regla del teclado se aplica a los campos donde se escribe texto (ver
  Supuestos).
- **Escribir una fecha con el teclado en las vencidas**: la tarea solo se reprograma con una fecha
  completa y válida (hoy o posterior), nunca con una fecha a medio escribir.
- **Navegador sin forma de abrir el selector de fecha por código**: hay un respaldo que permite
  elegir la fecha igualmente (FR-034).

## Requisitos *(obligatorio)*

### Requisitos funcionales

#### Cálculo único de las rachas (arreglo del fallo)

- **FR-001**: Las rachas DEBEN salir de un único cálculo compartido por todos los sitios que las
  muestran (fila de Hoy, fila de Ayer, ficha, copia sin conexión). Ningún sitio PUEDE derivar una
  racha de otra ya calculada (nada de sumar 1 a «la racha antes de hoy» ni de quedarse con el
  máximo de dos valores derivados).
- **FR-002**: Racha actual de un día de referencia: si ese día está hecho, se cuentan los días
  seguidos hechos hacia atrás desde él; si no está hecho (pendiente), se cuentan desde el día
  anterior; si el día anterior tampoco está hecho, la racha es 0. En Hoy el día de referencia es
  hoy; en Ayer, ayer.
- **FR-003**: Mejor racha: la secuencia más larga de días seguidos hechos en **todo** el historial
  del hábito. PUEDE bajar cuando se desmarca un día.
- **FR-004**: El cálculo DEBE usar solo las fechas hechas del hábito, importadas incluidas, sin
  mirar la fecha de alta ni el archivado (Q3).
- **FR-005**: La vista DEBE recibir las fechas hechas de cada hábito (todo el historial, Q2) y
  calcular con ellas, aplicando antes las marcas pendientes de enviar, incluidas las de ayer.
- **FR-006**: El caso «Menjar» (Historia 1, escenarios 1–4; Historia 2, escenarios 4–5) DEBE estar
  cubierto por tests automáticos, junto con «ayer sin hacer → 0», «hoy pendiente no corta», «en
  Ayer, ayer pendiente no corta», «la mejor racha baja al desmarcar» y «marcar o desmarcar ayer sin
  conexión».
- **FR-007**: No se corrige nada en la base de datos: los datos guardados están bien; basta con
  recalcular.
- **FR-008**: Abrir Hoy NO DEBE tardar más que antes de la 008 con los datos actuales.
- **FR-009**: El plan DEBE anotar en `research.md` el criterio de cambio: si los datos comprimidos
  que recibe Hoy superan **100 KB**, se pasa a «ventana de 400 días + resumen del historial
  anterior (mejor racha cerrada y días seguidos hasta el borde)». El cálculo no sabe de dónde vienen
  las fechas, para que ese cambio no lo toque. Mientras no se supere, se envían todas las fechas
  (YAGNI).

#### Vista Ayer (opción A)

- **FR-010**: Hoy DEBE mostrar el conmutador «Ayer | Hoy» como en los mockups `A-*` cuando haya al
  menos un hábito activo, también en el iPhone instalado como app.
- **FR-011**: «Ayer» es el día natural anterior a hoy en la zona horaria del perfil, sin el corte de
  las 04:00 (Q4). El repaso conserva su corte.
- **FR-012**: Ayer DEBE mostrar: «Ayer» en grande con la fecha; la banda «Estás marcando ayer» con
  «Lo que marques cuenta para el {fecha larga}» y «Volver a Hoy», siempre a la vista; el marcador
  «x/y Hechos ayer»; los hábitos activos en el orden de Hoy, cada uno con su racha hasta ayer; y
  «¡Ayer completo! Todos los hábitos, hechos.» cuando estén todos. Solo hay hábitos: ni tareas, ni
  vencidas, ni repaso, ni «Nuevo hábito», ni «Archivados».
- **FR-013**: En Ayer solo se PUEDE marcar y desmarcar; el nombre del hábito no hace nada. Cada
  cambio DEBE verse en menos de 100 ms (actualización optimista que se revierte y avisa si el
  servidor falla) y guardarse con la fecha de ayer.
- **FR-014**: Volver a Hoy: con «Hoy», con «Volver a Hoy» o con atrás (gesto o botón del
  navegador). Entrar en Ayer añade un paso al historial sin cambiar la URL; volver con los controles
  deshace ese paso. Al cargar o recargar la página, se abre siempre Hoy y se descarta el estado
  «Ayer» guardado en el historial (Q5).
- **FR-015**: Tab recorre Ayer en orden visual, con el foco visible. No hay atajos de teclado nuevos
  (Q10).
- **FR-016**: Escritorio (1024 px o más): el conmutador va en una fila propia de 320 px entre la
  cabecera y la franja; la cabecera tiene altura fija (64 px) para que nada salte al pasar a Ayer; la
  banda ocupa el sitio del aviso del repaso; el carril de tareas muestra «Las tareas están en Hoy.
  Aquí solo se marcan los hábitos de ayer.» La rejilla no salta al cambiar entre Hoy y Ayer.

- **FR-038**: Si pasa la medianoche (zona horaria del perfil) con la vista Ayer abierta, la app DEBE
  volver sola a Hoy, que ya es el nuevo día, y mostrar el aviso breve «Ha empezado un nuevo día. Estás en
  Hoy.» con los avisos breves que ya existen. Toda marca hecha en Ayer antes de la medianoche DEBE
  guardarse con la fecha que se veía al marcarla, nunca con la del nuevo «ayer». DEBE haber un test
  de este cambio de día.

#### Un único estado entre Ayer y Hoy

- **FR-017**: Ayer y Hoy DEBEN leer y escribir el mismo estado de marcas: lo marcado o desmarcado en
  Ayer DEBE verse al momento al volver a Hoy, en la fila (racha) y en la ficha («Últimos 14 días»,
  racha y mejor racha), y lo hecho en Hoy DEBE verse en Ayer. DEBEN existir dos tests e2e: marcar en
  Ayer → volver a Hoy → la fila y la ficha muestran el 17 hecho y la racha correcta; el mismo test
  **sin conexión**.

#### Sin conexión

- **FR-018**: La copia local DEBE guardar un conjunto de fechas hechas por hábito y aplicarle la cola
  de marcas pendientes, incluidas las de ayer. Cada marca de la cola DEBE llevar su fecha absoluta
  (Q8).
- **FR-019**: Las copias locales anteriores a la 008 DEBEN usar los datos recientes que ya tienen
  hasta conectar, sin inflar la racha (Q8).
- **FR-020**: DEBE haber tests de: marcar a las 23:59 sin conexión y sincronizar al día siguiente
  (la marca queda en su día); marcar y desmarcar varias veces sin conexión; copia anterior a la 008
  sin racha inflada.

#### Repaso

- **FR-021**: La regla del servidor que completa el repaso no se toca. Desde Ayer, el repaso de ayer
  solo se completa entre las 00:00 y las 04:00, con la misma regla en el cliente. No hay repasos
  retroactivos (Q7). DEBE haber un test: entre las 00:00 y las 04:00, marcar todo en Ayer y volver a
  Hoy hace desaparecer el aviso del repaso.

#### Calendario

- **FR-022**: El día elegido del Calendario DEBE mostrar un bloque de hábitos de solo lectura según
  Q9 y los mockups `K-1` a `K-4`: en días pasados, los hechos (también los archivados después, con la
  etiqueta «Archivado») y, como «Sin hacer», los activos con alta igual o anterior al día; en hoy y
  ayer, además, «Marcar en Hoy», que lleva a Hoy; en días futuros, nada. Solo con conexión.

#### Ficha

- **FR-023**: La ficha conserva su diseño; sus datos (racha, mejor racha, «Últimos 14 días») salen
  del cálculo único y del estado único.

#### Lo que no cambia

- **FR-024**: Ningún cambio en la base de datos (ni migraciones, ni políticas, ni funciones, ni
  disparadores) ni en la API `/api/v1`.
- **FR-025**: No DEBE cambiar nada de lo que ya existe (textos, iconos, colores, tamaños,
  posiciones, comportamiento) salvo lo necesario para la 008. En particular, la rueda dentada de
  Ajustes sigue siendo la de siempre, en la cabecera y en la barra lateral, activa o no.
- **FR-026**: El móvil de 360–430 px solo cambia en lo que pide esta spec (conmutador y vista Ayer en
  Hoy, bloque de hábitos en el Calendario, comportamiento del teclado); el selector de fecha del
  móvil queda exactamente igual.

#### Teclado del iPhone: barra inferior y campo enfocado

- **FR-027**: En TODOS los campos de texto de la app (inventario en FR-030 y cualquiera que se
  añada), mientras el teclado en pantalla esté abierto, la barra inferior NO DEBE verse nunca, ni al
  enfocar, ni al escribir, ni al desplazar o arrastrar, ni al pasar de un campo a otro. Como ya pasa
  en el Diario, también se ocultan los avisos breves y la pastilla de red; pero fuera del Diario un
  aviso que llegue mientras se escribe (por ejemplo, un fallo al guardar) NO DEBE perderse: se
  muestra entero al cerrarse el teclado. Si el campo enfocado desaparece (al guardar o cerrar el
  formulario) sin que el navegador avise de que ha perdido el foco, la barra DEBE volver igualmente.
- **FR-028**: Mientras se escribe, el campo enfocado (en un texto de varias líneas, la línea del
  cursor) DEBE quedar visible por encima del teclado y por debajo de las cabeceras fijas. La barra
  vuelve cuando el teclado se ha cerrado, sin saltos.
- **FR-029**: DEBE ser una sola solución compartida por toda la app, que sustituya o amplíe la del
  Diario, no una copia por pantalla. El Diario DEBE comportarse exactamente igual que antes. En
  escritorio con teclado en pantalla rige lo decidido en la 007: la barra lateral sigue visible y se
  ocultan los avisos y la pastilla de red; con teclado físico no se oculta nada.
- **FR-030**: Inventario de campos (estado del código el 2026-12-19). La regla DEBE aplicarse a
  todos los de texto:

  | Pantalla / formulario | Campos de texto | Otros campos (comportamiento actual) |
  |---|---|---|
  | Nueva tarea: hoja del móvil (Hoy, Tareas, Calendario) y diálogo de escritorio | Título, Nota | Fecha («Otro día»), Hora |
  | Editar tarea: edición en línea en Tareas, Hoy y Calendario | Título, Nota | Fecha («Otro día»), Hora |
  | Nueva tarea del Calendario (fecha fija, el día elegido) | Título, Nota | Hora (sin fecha) |
  | Nuevo hábito | Nombre, Descripción (varias líneas) | — |
  | Editar hábito (en la ficha) | Nombre, Descripción (varias líneas) | — |
  | Tareas vencidas (hoja) | — (no hay campos de texto) | «Otro día» (fecha) |
  | Diario (día) | Nota del día (varias líneas; ya resuelto) | — |
  | Ajustes · Borrar cuenta | Confirmación | — |
  | Ajustes · Perfil | — | Hora del repaso, Zona horaria (lista) |
  | Ajustes · Importar copia | — | Archivo |
  | Entrar (fuera de la app, sin barra inferior) | Correo, Contraseña | No aplica |

  Las barras de solo lectura que abren el formulario de tarea no sacan el teclado y no cuentan.
- **FR-031**: La prueba real de FR-027 y FR-028 DEBE hacerse a mano en un iPhone (app de pantalla de
  inicio y Safari), campo por campo del inventario, y anotarse en la validación de la
  funcionalidad.

#### «Otro día» en escritorio

- **FR-032**: En escritorio (1024 px o más), «Otro día» DEBE abrir un selector de fecha usable con
  ratón y con teclado (Tab hasta el botón, Intro o Espacio lo abre, y se elige la fecha sin ratón),
  con el foco visible.
- **FR-033**: La fecha elegida DEBE mostrarse en el botón con el mismo formato que en el móvil
  («Dom 20 dic») y el botón queda activo; Hora se habilita como ahora.
- **FR-034**: DEBE usarse el selector nativo del navegador (abierto por código cuando el navegador lo
  permita, con un respaldo si no), sin librerías nuevas.
- **FR-035**: Sitios donde se elige fecha, todos cubiertos: Nueva tarea (hoja y diálogo), Editar
  tarea, Tareas vencidas → «Todavía no» → «Otro día» (con fecha mínima hoy, y la tarea se reprograma
  al elegir una fecha completa). La Nueva tarea del Calendario no tiene selector (fecha fija). Los
  formularios de hábitos no tienen fecha ni hora. La Hora de la tarea y la Hora del repaso de Ajustes
  son campos visibles que ya se pueden usar con ratón y teclado y no cambian.
- **FR-036**: En el móvil, el selector de fecha queda exactamente igual.
- **FR-037**: DEBE haber un test e2e a 1280×800: abrir «Nueva tarea», elegir «Otro día», escoger una
  fecha, guardar y comprobar que la tarea se guarda con esa fecha y que el botón mostraba la fecha
  corta.

### Vista de escritorio *(principio VI)*

- **Pantallas con vista de escritorio (≥ 1024 px)**: Hoy (con su vista Ayer, según los mockups
  `A-*` a 1280 px), Calendario (bloque de hábitos en el panel del día, `K-*` a 1280 px) y la ficha
  (diálogo de la 007). Los diálogos de tarea de escritorio cambian solo en «Otro día». El resto de
  pantallas no cambia.

### Entidades clave

- **Fechas hechas de un hábito**: conjunto de días (fecha local) en que el hábito está hecho; una
  fecha como mucho por día. Es la única fuente de la racha y la mejor racha.
- **Marca pendiente**: marcar o desmarcar un hábito en una fecha absoluta, guardada en la cola sin
  conexión hasta llegar al servidor.
- **Racha actual / mejor racha**: valores derivados, nunca guardados, calculados con FR-002 y FR-003.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: En el caso «Menjar», la fila y la ficha muestran 1 y 3 (caso real) y 0/3, 1/3, 4 y
  5/5 en los estados de los mockups, con y sin conexión: 100 % de los casos de FR-006 en verde.
- **SC-002**: Marcar un hábito en Ayer y volver a Hoy muestra la marca en la fila y en la ficha sin
  recargar, con y sin conexión: los dos tests e2e de FR-017 en verde a 360, 390 y 1280 px.
- **SC-003**: Ninguna marca se pierde ni cae en otro día al marcar sin conexión, también a las 23:59:
  tests de FR-020 en verde.
- **SC-004**: Entrar en Ayer y volver a Hoy cuesta un toque cada vez, y cada marca se ve en menos de
  100 ms.
- **SC-005**: Hoy no tarda más en abrirse que antes de la 008 (medido con los datos actuales).
- **SC-006**: En el iPhone, la barra inferior no aparece encima del teclado en ninguno de los campos
  de texto del inventario, y el campo enfocado nunca queda tapado: validación manual campo por campo
  sin ningún fallo.
- **SC-007**: En escritorio, una tarea se puede poner en cualquier fecha con «Otro día» en menos de
  10 segundos, con ratón o solo con teclado: test e2e de FR-037 en verde.
- **SC-008**: Ninguna pantalla cambia fuera de lo pedido: las capturas a 360×780, 390×844 y 1280×800
  coinciden con los mockups aprobados o, donde no hay mockups, con cómo se veía antes (la rueda
  dentada de Ajustes incluida); cero cambios en la base de datos y en `/api/v1`.

## Supuestos

- Las decisiones Q1–Q10, el cierre de la entrevista y las correcciones tras la elección de
  `mockups/dia-anterior/README.md` son firmes; esta spec no las reabre.
- «Marcar en Hoy» del Calendario lleva a Hoy también desde ayer, como en los mockups (`#hoy/A-hoy`);
  desde ahí se entra en Ayer con el conmutador.
- La regla del teclado se aplica a los campos donde se escribe texto (que sacan el teclado). Los
  campos de fecha, hora, lista y archivo abren selectores del sistema en el iPhone y conservan su
  comportamiento actual.
- La pantalla Entrar está fuera de la app y no tiene barra inferior: no le afecta FR-027.
- El inventario de FR-030 refleja el código el 2026-12-19; si el plan encuentra otro campo de
  texto, entra en la regla sin cambiar la spec.
- No hay iPad real para probar el teclado en pantalla en escritorio (riesgo ya aceptado en la 007).
- Los tests e2e se añaden a la batería Playwright existente de `saas/e2e/`; las pruebas de la
  constitución (lint, tipos, tests, build, recorrido a 360 y 430 px, capturas a 360×780, 390×844 y
  1280×800) siguen siendo obligatorias.
