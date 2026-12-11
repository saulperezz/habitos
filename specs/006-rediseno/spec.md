# Especificación de la funcionalidad: Rediseño «Tablero» de Mis Hábitos

**Rama de la funcionalidad**: `006-rediseno`

**Creada**: 2026-12-10

**Estado**: Implementada (validada en iPhone el 2026-12-11)

**Entrada**: descripción del usuario: «Rediseño completo de la app de saas/ («Mis Hábitos») según el
prototipo aprobado en mockups/ (dirección «Tablero»: mockups/tokens.css, mockups/app/, capturas en
mockups/capturas/ronda2/ y recorrido en mockups/index.html). Los mockups son la referencia visual
obligatoria: la app debe verse y comportarse como ellos, en claro y oscuro, de 360 a 430 px. Incluye
además tres mejoras de funcionamiento. Nada de lo que funciona hoy se pierde (incluido el uso sin
conexión de la 005). [...] 1. Estética [...] 2. Hoy [...] 3. Ficha del hábito [...] 4. Tareas
vencidas (nuevo) [...] 5. Repaso diario [...] 6. Tareas [...] 7. Calendario [...] 8. Diario [...]
9. Ajustes [...] 10. Entrar y pantalla de error [...] Fuera de alcance: funciones nuevas no
listadas aquí, estadísticas, cambios en la app original.» (texto completo en la conversación que
originó esta spec; los diez puntos se recogen uno a uno en los requisitos).

**Referencia visual obligatoria**: `mockups/tokens.css` (colores, tipografía, espacios),
`mockups/app/` (prototipo navegable), `mockups/capturas/ronda2/` (capturas de cada estado en claro y
oscuro a 390×844 y 360×780), `mockups/index.html` (recorrido) y `mockups/diario-implementacion.md`
(comportamiento del Diario con el teclado de iOS). Cuando esta spec y el prototipo discrepan, manda
esta spec (ver «Discrepancias con el prototipo» en Supuestos).

## Clarifications

### Session 2026-12-10

- Q: ¿El repaso diario mantiene «No» o se queda solo con «Sí, cumplido» y «Saltar» como el prototipo? → A: Solo «Sí, cumplido» y «Saltar», como el prototipo; «Saltar» deja el hábito sin marcar (cuenta como no hecho). La API sigue aceptando `no` por compatibilidad.
- Q: Si el repaso quedó hecho automáticamente y luego se desmarca un hábito ese día, ¿qué pasa? → A: Sigue hecho; no se deshace, no vuelve la tarjeta ni llega el aviso.
- Q: Si se cierra la hoja de vencidas a medias sin pulsar «Ahora no» (gesto, tocar fuera, cerrar la app), ¿qué pasa con las que faltan? → A: Equivale a «Ahora no»: no vuelve a preguntar ese día.
- Q: ¿«Ahora no» aplaza la hoja de vencidas solo en ese dispositivo o en toda la cuenta? → A: En toda la cuenta: se sincroniza y ningún dispositivo vuelve a preguntar ese día.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia de usuario 1 - Hoy y la ficha del hábito con la nueva estética (Prioridad: P1)

Abro Mis Hábitos en el móvil y veo Hoy: arriba, en grande, cuántos hábitos llevo («3/6») con una
barra de progreso; si es la hora, la tarjeta negra «Es hora del repaso»; después los hábitos en
filas, cada una con un círculo grande a la izquierda para marcarlo (la fila se pone amarilla), el
nombre y la racha en cifras grandes a la derecha. Debajo, sin tener que desplazarme, asoman las
tareas de hoy. Al final, «Nuevo hábito» y «Archivados». Si toco el nombre de un hábito se abre su
ficha en una hoja inferior con nombre, descripción, racha y últimos 14 días, desde donde puedo
editarlo, archivarlo o borrarlo.

**Por qué esta prioridad**: Hoy es la pantalla que se usa a diario y la que fija la estética de
toda la app; marcar un hábito es la acción principal.

**Prueba independiente**: con una cuenta con 6 hábitos y tareas para hoy, abrir Hoy a 360×780 y
390×844, en claro y oscuro, comparar con las capturas `10-hoy`…`17-hoy-archivados` y `20-ficha`…
`24-nuevo-habito`, marcar y desmarcar hábitos y recorrer la ficha.

**Escenarios de aceptación**:

1. **Dado** que tengo 6 hábitos y 3 marcados hoy, **cuando** abro Hoy, **entonces** veo «3/6» en
   grande con la barra de progreso al 50 %, los 6 hábitos en filas con su racha a la derecha, sin
   su descripción, y al menos el título de la primera tarea de hoy sin desplazarme.
2. **Dado** un hábito sin marcar, **cuando** toco su círculo, **entonces** la fila se pone amarilla
   al instante, el contador y la barra suben y la racha se actualiza.
3. **Dado** un hábito, **cuando** toco su nombre, **entonces** se abre su ficha en una hoja inferior
   con nombre, descripción, racha y los últimos 14 días, y no se marca ni desmarca el hábito.
4. **Dada** la ficha abierta, **cuando** edito el nombre o la descripción y guardo, **entonces** el
   cambio se ve en la ficha y en la lista.
5. **Dada** la ficha abierta, **cuando** pulso «Archivar», **entonces** el hábito desaparece de Hoy,
   aparece un aviso breve con «Deshacer» y, si lo pulso, el hábito vuelve a su sitio con su
   historial intacto.
6. **Dada** la ficha abierta, **cuando** pulso «Borrar», **entonces** se pide confirmación indicando
   que se perderá su historial y proponiendo «Archivar» como alternativa; solo al confirmar se
   borra.
7. **Dado** que he marcado todos los hábitos del día, **entonces** Hoy muestra el estado «todo
   hecho» del prototipo.
8. **Dado** que no tengo hábitos, **entonces** Hoy muestra el estado vacío con la invitación a crear
   el primero.
9. **Dado** que estoy sin conexión, sincronizando o se ha descartado un cambio, **entonces** Hoy
   muestra el aviso correspondiente como en las capturas `14`, `15` y `16`, con el mismo
   comportamiento que en la 005.

---

### Historia de usuario 2 - Diario con la nueva estética y el teclado bien resuelto (Prioridad: P1)

Abro Diario y estoy directamente en el día de hoy: la fecha arriba y el resto de la pantalla para
escribir, sin cajas. Toco y escribo; mientras escribo, la barra inferior no aparece nunca, ni al
desplazar, y la línea donde escribo queda siempre por encima del teclado con unas dos líneas de
margen. Puedo ver la semana como texto corrido, ir a semanas anteriores y abrir cualquier día pasado
para corregirlo directamente.

**Por qué esta prioridad**: es lo que más se escribe a mano y hoy tiene un fallo visible (la barra
inferior aparece encima del teclado y el cursor queda tapado). Perder texto es el peor fallo posible.

**Prueba independiente**: en un iPhone con la app instalada en la pantalla de inicio, abrir Diario,
escribir 20 líneas, pegar varios párrafos, abrir una nota larga e ir al final, desplazar con el
teclado abierto; comprobar en cada paso que la barra no se ve y el cursor queda visible con margen.
Comparar con las capturas `60`…`66`.

**Escenarios de aceptación**:

1. **Dado** que entro en Diario, **entonces** se abre el día de hoy con su fecha arriba, el estado
   de guardado discreto bajo la fecha y todo el hueco restante para escribir, sin recuadros.
2. **Dado** el día de hoy abierto sin teclado, **cuando** toco el hueco bajo el texto, **entonces**
   se abre el teclado con el cursor al final de la nota.
3. **Dado** el teclado abierto en el Diario, **cuando** escribo, salto de línea, pego texto o
   desplazo la pantalla, **entonces** la barra inferior no se ve ni se mueve en ningún momento.
4. **Dado** el teclado abierto, **cuando** escribo o pego texto hasta pasar la altura del teclado,
   **entonces** la línea del cursor queda siempre por encima del teclado con unas 2 líneas de margen.
5. **Dada** una nota larga, **cuando** pongo el cursor al final, **entonces** la última línea queda
   visible sobre el teclado con ese margen.
6. **Dado** que cierro el teclado, **entonces** la barra inferior vuelve a verse cuando el teclado ha
   terminado de bajar.
7. **Dada** la vista de la semana, **entonces** veo las notas como texto corrido, cada una con solo
   su fecha encima; los días sin nota no aparecen, salvo hoy, que aparece siempre; puedo pasar de
   semana con flechas y usar «Ver notas anteriores».
8. **Dado** un día pasado, **cuando** lo abro, **entonces** puedo editarlo directamente, sin pulsar
   «Editar» ni «Hecho».
9. **Dado** un día futuro (al que llego desde el calendario), **entonces** veo «Aún no ha llegado»
   y no hay dónde escribir.
10. **Dado** que escribo, **entonces** el estado bajo la fecha pasa por «Guardando…» y «Guardado» (o
    el estado sin conexión de la 005) y nada de lo escrito se pierde al salir, cerrar la app o
    quedarme sin conexión.

---

### Historia de usuario 3 - Preguntar por las tareas vencidas al abrir (Prioridad: P2)

Al abrir la app, si tengo tareas cuya fecha (y hora, si la tienen) ya pasó sin completarlas, aparece
una hoja inferior que me pregunta por ellas una a una: «¿La terminaste?», con el progreso «1 de 3».
Respondo «Sí» (queda completada), «No la terminé» (pasa a «No finalizadas») o «Todavía no» (elijo
Hoy, Mañana u Otro día y la tarea cambia de fecha). Si no quiero decidir ahora, «Ahora no» aparta la
pregunta hasta el día siguiente.

**Por qué esta prioridad**: es la mejora de funcionamiento nueva más útil, pero la app sigue
sirviendo sin ella.

**Prueba independiente**: crear tres tareas con fecha de ayer (una con hora), abrir la app y
responder a cada una con una opción distinta; comprobar dónde queda cada tarea en Tareas. Comparar
con las capturas `01`…`03`.

**Escenarios de aceptación**:

1. **Dadas** 3 tareas vencidas, **cuando** abro la app, **entonces** aparece la hoja con «Tareas
   vencidas: 1 de 3», el título de la primera, cuándo vencía y «¿La terminaste?».
2. **Dada** una única tarea vencida, **entonces** la hoja dice «Tienes una tarea vencida», sin
   progreso.
3. **Cuando** respondo «Sí», **entonces** la tarea queda completada y pasa a la siguiente. Con
   conexión, su momento de completada es el de la respuesta; sin conexión, el del envío al volver
   la conexión, como cualquier tarea completada en la 005.
4. **Cuando** respondo «No la terminé», **entonces** la tarea sale de pendientes y aparece en «No
   finalizadas», y pasa a la siguiente.
5. **Cuando** respondo «Todavía no», **entonces** aparecen «Hoy», «Mañana» y «Otro día»; con Hoy o
   Mañana la tarea pasa a esa fecha conservando su hora; con «Otro día» se abre el selector de fecha
   del sistema y la tarea pasa a la fecha elegida.
6. **Cuando** respondo la última, **entonces** la hoja se cierra.
7. **Cuando** pulso «Ahora no, decidiré luego» («Ahora no»), **entonces** la hoja se cierra y no
   vuelve a aparecer en ningún dispositivo de la cuenta hasta el día siguiente, aunque vuelva a abrir la app; las
   tareas siguen vencidas y destacadas en Tareas. Cerrar la hoja deslizándola, tocando fuera o
   cerrando la app tiene el mismo efecto.
8. **Dada** una tarea con fecha de hoy y hora ya pasada, **entonces** cuenta como vencida; una tarea
   con fecha de hoy sin hora no cuenta como vencida hasta el día siguiente; una tarea sin fecha nunca
   vence.
9. **Dado** que estoy sin conexión, **cuando** respondo, **entonces** las respuestas se aplican al
   instante y se envían al volver la conexión, como el resto de cambios de tareas en la 005.

---

### Historia de usuario 4 - Tareas con «No finalizadas» y edición en línea (Prioridad: P2)

En Tareas veo las pendientes con su fecha y hora, con las vencidas destacadas; puedo crear tareas y
editarlas en línea tocando su título (título, nota, fecha y hora). Al final, dos secciones plegables:
«No finalizadas» y «Completadas recientemente». Una tarea no finalizada nunca se borra sola y puedo
volver a abrirla.

**Por qué esta prioridad**: Tareas ya existe; el cambio principal es la estética y la nueva sección
que necesita la historia 3.

**Prueba independiente**: recorrer las capturas `40`…`44`: crear, editar, completar, marcar como no
finalizada desde la hoja de vencidas, plegar y desplegar secciones y reabrir una no finalizada.

**Escenarios de aceptación**:

1. **Dadas** tareas pendientes, **entonces** se listan con su fecha y hora, y las vencidas aparecen
   destacadas como en el prototipo.
2. **Cuando** toco el título de una tarea, **entonces** se edita en línea su título, nota, fecha y
   hora, y el cambio se guarda sin pantallas intermedias.
3. **Dadas** tareas completadas y no finalizadas, **entonces** aparecen en «Completadas
   recientemente» y «No finalizadas», plegables, con el mismo criterio de «recientes».
4. **Dada** una tarea en «No finalizadas», **cuando** la reabro, **entonces** vuelve a pendientes con
   su fecha y hora.
5. **Dado** que no hay pendientes, **entonces** veo «Nada pendiente. ¡Bien hecho!».

---

### Historia de usuario 5 - Repaso diario a pantalla completa (Prioridad: P2)

Cuando es la hora, abro el repaso desde la tarjeta negra de Hoy y lo hago a pantalla completa, un
hábito por pantalla, con «Sí, cumplido» y «Saltar». Solo me pregunta por los hábitos que no
he marcado; los ya marcados cuentan como hechos. Si ya los he marcado todos, el repaso queda hecho
solo y ese día no me llega el aviso del repaso.

**Por qué esta prioridad**: el repaso ya funciona; el cambio es de estética y evita preguntar lo que
ya se sabe.

**Prueba independiente**: con 6 hábitos y 2 marcados, abrir el repaso y comprobar que pregunta solo
por 4; marcar después los 6 en otro día y comprobar que el repaso aparece hecho y no llega el aviso.
Comparar con las capturas `30`…`32`.

**Escenarios de aceptación**:

1. **Dados** 6 hábitos con 2 marcados, **cuando** empiezo el repaso, **entonces** pregunta solo por
   los 4 sin marcar, con «1 de 4», y los 2 marcados figuran como hechos al terminar.
2. **Cuando** respondo «Sí, cumplido», **entonces** el hábito queda marcado; **cuando** respondo
   «Saltar», **entonces** queda sin marcar (cuenta como no hecho). En ambos casos pasa al siguiente.
3. **Dado** que marco en Hoy todos los hábitos del día del repaso, **entonces** el repaso de ese día
   queda hecho sin abrirlo, la tarjeta «Es hora del repaso» no aparece y ese día no llega el aviso
   del repaso de la 004.
4. **Dado** que desmarco luego un hábito ese mismo día, **entonces** el repaso no se deshace (ya
   contó como hecho): la tarjeta no vuelve y el aviso no llega.

---

### Historia de usuario 6 - Calendario, Ajustes, Entrar y error con la nueva estética (Prioridad: P3)

El calendario ya no muestra hábitos: cada día muestra solo sus tareas y si tiene nota en el diario;
al tocar un día veo su lista de tareas y un acceso a su nota. Ajustes reúne los avisos («Activar
avisos», «Enviar aviso de prueba»), exportar e importar copia y cerrar sesión, y se puede abrir sin
conexión con lo que necesita red atenuado y «Necesita conexión». Entrar y la pantalla de error
tienen la nueva estética.

**Por qué esta prioridad**: son pantallas de uso ocasional; su función no cambia salvo el calendario
sin hábitos y Ajustes sin conexión.

**Prueba independiente**: comparar con las capturas `50`…`52`, `70`…`73` y `80`…`82`; abrir Ajustes
sin conexión.

**Escenarios de aceptación**:

1. **Dado** el calendario de un mes, **entonces** cada día indica solo si tiene tareas y si tiene
   nota, sin ningún dato de hábitos.
2. **Cuando** toco un día, **entonces** veo sus tareas y un acceso a su nota del diario (que abre
   ese día; si es futuro, «Aún no ha llegado»).
3. **Dado** que estoy sin conexión, **cuando** abro el calendario, **entonces** veo el bloqueo
   «Necesita conexión» del prototipo, como ya ocurre en la 005.
4. **Dado** que estoy sin conexión, **cuando** abro Ajustes, **entonces** la pantalla se abre, y
   activar avisos, enviar aviso de prueba, exportar, importar y lo que requiera red se ven atenuados
   con «Necesita conexión»; cerrar sesión se comporta como en la 005.
5. **Dado** que entro sin sesión, **entonces** la pantalla Entrar y sus errores se ven como en `80` y
   `81`; un fallo inesperado muestra la pantalla de error de `82`.

---

### Casos límite

- **Hábito marcado y abierto a la vez**: tocar el círculo marca; tocar el nombre abre la ficha. La
  zona del círculo debe ser lo bastante grande para no confundirlas.
- **Muchos hábitos**: con más de 6, las tareas de hoy ya no asoman sin desplazar; es aceptable.
- **Hoy sin tareas**: la sección de tareas de hoy muestra su estado vacío del prototipo.
- **Archivar y volver a archivar antes de que desaparezca el aviso**: cada aviso deshace solo su
  propio archivado.
- **Deshacer archivar sin conexión**: se comporta como cualquier otro cambio en cola de la 005.
- **Tarea vencida editada en otro dispositivo mientras la hoja está abierta**: al responder, se aplica
  la regla de la 005 (gana el último cambio; si se borró en otro dispositivo, se descarta con
  aviso).
- **Nueva tarea que vence mientras la app está abierta**: no se pregunta hasta la próxima vez que se
  abra la app; mientras tanto aparece destacada en Tareas.
- **Hoja de vencidas y repaso a la vez**: la hoja de vencidas aparece primero; el repaso sigue
  disponible desde Hoy.
- **«Otro día» con una fecha pasada**: no se permite elegir una fecha anterior a hoy.
- **Tarea con hora reprogramada a Hoy cuando esa hora ya pasó**: queda para hoy y vuelve a contar como
  vencida; se le muestra destacada, pero la hoja no vuelve a preguntar por ella ese día.
- **Repaso automático y regla de las 04:00**: Hoy usa el día natural y el repaso la regla de las
  04:00. El repaso de un día queda hecho automáticamente cuando están marcados todos los hábitos de
  ese día, sea cual sea la hora en que se marcó el último; entre las 00:00 y las 04:00, marcar los
  hábitos del día nuevo no da por hecho el repaso del anterior.
- **Diario: el teclado cambia de alto** (sugerencias, emoji, dictado): el cursor se recoloca con el
  nuevo alto.
- **Diario: arrastrar para releer con el teclado abierto**: no se devuelve la vista al cursor hasta
  que se vuelve a escribir o mover el cursor.
- **Diario: dos dispositivos editan el mismo día**: se mantiene la fusión de la 002.
- **Temas**: todos los estados deben verse bien en claro y oscuro siguiendo la preferencia del
  sistema, como ahora.

## Requisitos *(obligatorio)*

### Requisitos funcionales

**Estética y general**

- **FR-001**: Todas las pantallas DEBEN verse como el prototipo de `mockups/app/` y sus capturas de
  `mockups/capturas/ronda2/`, en claro y oscuro, de 360 a 430 px de ancho, sin desplazamiento
  horizontal y respetando las zonas seguras de iOS.
- **FR-002**: La paleta, la tipografía (Archivo) y los espacios DEBEN salir de los valores de
  `mockups/tokens.css`; las superficies son planas (sin sombras ni degradados decorativos).
- **FR-003**: El estado «hecho» DEBE mostrarse siempre en amarillo; el negro se reserva para lo
  importante (cifras grandes, tarjeta del repaso, acciones principales), como en el prototipo.
- **FR-004**: El nombre de la app DEBE ser «Mis Hábitos» en todas partes donde aparezca (título de
  pestaña, app instalada, pantalla Entrar, avisos y copia exportada si lo muestra).
- **FR-005**: Todo lo que funciona hoy DEBE seguir funcionando, incluido el uso sin conexión de la
  005 (avisos «Sin conexión», «Sincronizando…», cambios pendientes y descartados), el guardado y la
  fusión del diario (002 y 005), la exportación e importación (003) y los avisos (004).
- **FR-006**: Todo elemento interactivo DEBE tener una zona táctil de al menos 44×44 px y ser un
  botón o campo real o tener rol y etiqueta accesibles.
- **FR-007**: Las pantallas con barra inferior (Hoy, Tareas, Calendario y Diario) DEBEN llevar en su
  cabecera el botón de Ajustes, como en los mockups. En el Diario va en la cabecera de la vista de
  semana; la vista de un día sigue el prototipo (‹ y la fecha).

**Hoy**

- **FR-010**: Hoy DEBE mostrar arriba el número de hábitos hechos sobre el total («3/6») en grande y
  una barra de progreso proporcional.
- **FR-011**: Cuando corresponda el repaso, Hoy DEBE mostrar la tarjeta negra «Es hora del repaso»
  que lo abre.
- **FR-012**: Cada hábito DEBE mostrarse en una fila con: un círculo grande a la izquierda que marca
  o desmarca el hábito de un toque (la fila entera se pone amarilla al marcarlo), el nombre, que
  abre la ficha del hábito, y la racha en cifras grandes a la derecha. La descripción NO DEBE verse
  en la lista.
- **FR-013**: Debajo de los hábitos DEBEN mostrarse las tareas de hoy (pendientes con fecha de hoy o
  anterior, es decir, también las vencidas, destacadas, como en el prototipo), con «Ver todas» hacia
  Tareas; con 6 hábitos, al menos el
  título de la primera tarea DEBE verse sin desplazar a 360×780 y 390×844.
- **FR-014**: Al final de Hoy DEBEN estar «Nuevo hábito» y «Archivados».
- **FR-015**: Hoy DEBE tener los estados del prototipo: todo hecho, sin hábitos, sin conexión,
  sincronizando y cambio descartado.

**Ficha del hábito**

- **FR-020**: Tocar el nombre de un hábito DEBE abrir su ficha en una hoja inferior con nombre,
  descripción, racha y los últimos 14 días (hecho o no hecho cada día).
- **FR-021**: Desde la ficha DEBE poderse editar el nombre y la descripción, con las mismas reglas
  de validación que hoy.
- **FR-022**: Desde la ficha DEBE poderse archivar el hábito; al hacerlo aparece un aviso breve con
  «Deshacer» que lo devuelve a su sitio con su historial.
- **FR-023**: Desde la ficha DEBE poderse borrar el hábito tras una confirmación que explique que se
  pierde su historial y ofrezca «Archivar» como alternativa.

**Tareas vencidas**

- **FR-030**: Una tarea pendiente DEBE considerarse vencida cuando: tiene fecha y hora y ese momento
  ya ha pasado, o tiene fecha sin hora y esa fecha es anterior a hoy. Las tareas sin fecha nunca
  vencen. Las fechas se calculan con el día natural en la zona horaria del usuario.
- **FR-031**: Al abrir la app (arranque o vuelta a primer plano tras cerrarla), si hay tareas
  vencidas y la hoja no se ha aplazado ya ese día en la cuenta (FR-033), DEBE aparecer una hoja
  inferior que pregunte por ellas una a una, de la más antigua a la más reciente, con «¿La
  terminaste?», el título, cuándo vencía y el progreso «N de M» (o «Tienes una tarea vencida» si es
  una sola). La hoja NO DEBE abrirse mientras el editor del Diario tenga el foco: espera a que se
  salga del Diario.
- **FR-032**: Las respuestas DEBEN ser: «Sí» (la tarea queda completada), «No la terminé» (la tarea
  pasa a «No finalizadas») y «Todavía no» (ofrece Hoy, Mañana y Otro día; Otro día abre el selector
  de fecha del sistema y no permite fechas pasadas; la tarea conserva su hora).
- **FR-033**: «Ahora no» DEBE cerrar la hoja y evitar que vuelva a aparecer en cualquier
  dispositivo de la cuenta hasta el día siguiente (día natural en la zona horaria del usuario). El
  aplazamiento DEBE guardarse en la cuenta y sincronizarse; sin conexión se aplica al instante en el
  dispositivo y se envía al volver la conexión, como el resto de cambios de la 005. Cerrar la hoja de cualquier otra forma (deslizar hacia abajo, tocar fuera o
  cerrar la app con la hoja abierta) DEBE tener el mismo efecto que «Ahora no», también para las
  tareas por las que aún no se había preguntado.
- **FR-034**: Las respuestas DEBEN funcionar sin conexión con las mismas garantías que el resto de
  cambios de tareas de la 005.

**Tareas**

- **FR-040**: Tareas DEBE listar las pendientes con su fecha y hora, en el orden actual, con las
  vencidas destacadas.
- **FR-041**: DEBE poderse crear una tarea con título, nota, fecha y hora como hoy.
- **FR-042**: Tocar el título de una tarea DEBE permitir editar en línea su título, nota, fecha y
  hora.
- **FR-043**: Tareas DEBE tener dos secciones plegables: «No finalizadas» y «Completadas
  recientemente», ambas con el mismo criterio de cuáles se muestran como recientes.
- **FR-044**: Una tarea no finalizada NO DEBE borrarse nunca automáticamente y DEBE poderse
  reabrir, volviendo a pendientes con su fecha y hora; también DEBE poderse borrar a mano como
  cualquier otra tarea.
- **FR-045**: Sin pendientes, Tareas DEBE mostrar «Nada pendiente. ¡Bien hecho!».
- **FR-046**: El estado «no finalizada» DEBE conservarse en la exportación y en la importación de
  copias y estar disponible por la API, sin romper las copias ya existentes.

**Repaso diario**

- **FR-050**: El repaso DEBE mostrarse a pantalla completa, un hábito por pantalla, con solo dos
  respuestas: «Sí, cumplido» (marca el hábito) y «Saltar» (lo deja sin marcar; cuenta como no hecho).
  No hay botón «No» en la pantalla; la API DEBE seguir aceptando la respuesta `no` por compatibilidad.
- **FR-051**: El repaso DEBE preguntar solo por los hábitos sin marcar del día del repaso; los ya
  marcados DEBEN contar como hechos en el resumen final.
- **FR-052**: Cuando todos los hábitos activos del día del repaso estén marcados, el repaso de ese
  día DEBE quedar hecho automáticamente, la tarjeta «Es hora del repaso» no DEBE aparecer y ese día
  no DEBE enviarse el aviso del repaso de la 004. Una vez hecho, desmarcar después un hábito ese día
  NO DEBE deshacerlo: la tarjeta no vuelve y el aviso no se envía.
- **FR-053**: El día del repaso DEBE seguir la regla de las 04:00.

**Calendario**

- **FR-060**: El calendario NO DEBE mostrar información de hábitos; cada día DEBE indicar solo si
  tiene tareas y si tiene nota en el diario.
- **FR-061**: Al tocar un día DEBEN mostrarse sus tareas y un acceso a su nota del diario. Entre las
  tareas aparecen también las no finalizadas de ese día, con su estilo de «No finalizada», como en
  Tareas.

**Diario**

- **FR-070**: Al entrar en Diario DEBE abrirse el día de hoy, con la fecha arriba y el resto de la
  pantalla para escribir, sin recuadros.
- **FR-071**: El estado de guardado («Guardando…», «Guardado» y los de la 005) DEBE mostrarse
  discreto bajo la fecha.
- **FR-072**: Tocar el hueco bajo el texto DEBE abrir el teclado con el cursor al final de la nota.
- **FR-073**: La vista de la semana DEBE mostrar las notas como texto corrido, con solo la fecha
  encima de cada una; los días sin nota no aparecen, hoy aparece siempre y los días futuros nunca.
  DEBE poder navegarse entre semanas con flechas y con «Ver notas anteriores».
- **FR-074**: Abrir cualquier día pasado DEBE permitir editarlo directamente, sin modo
  «Editar/Hecho».
- **FR-075**: Un día futuro DEBE mostrar «Aún no ha llegado» y no permitir escribir.
- **FR-076**: Mientras haya un campo del Diario con el foco, la barra inferior (y los avisos fijos
  abajo) NO DEBEN verse ni moverse, tampoco durante la animación del teclado ni al desplazar; DEBEN
  volver a verse cuando el teclado se ha cerrado.
- **FR-077**: Mientras se escribe, se pega texto, se mueve el cursor o cambia el alto del teclado,
  la línea del cursor DEBE quedar por encima del teclado con unas 2 líneas de margen, también al ir
  al final de una nota larga. Si la persona desplaza para releer, la vista no DEBE volver al cursor
  hasta que escriba o mueva el cursor.
- **FR-078**: El Diario NO DEBE perder texto en ningún caso; se mantienen el guardado y la fusión de
  la 002 y la 005.

**Ajustes, Entrar y error**

- **FR-080**: Ajustes DEBE reunir: «Activar avisos», «Enviar aviso de prueba», exportar copia,
  importar copia y cerrar sesión.
- **FR-081**: Ajustes DEBE poder abrirse sin conexión; lo que necesita red DEBE verse atenuado, sin
  poder usarse, y con «Necesita conexión».
- **FR-082**: Entrar, sus mensajes de error y la pantalla de error de la app DEBEN tener la nueva
  estética.

### Entidades clave

- **Hábito**: nombre, descripción, estado (activo o archivado), historial de días marcados y racha.
  Sin cambios de datos.
- **Tarea**: título, nota, fecha y hora opcionales y estado. Pasa a tener tres estados: pendiente,
  completada (con su momento) y **no finalizada** (con su momento), excluyentes entre sí. «Vencida»
  no es un estado guardado: es una pendiente cuya fecha (y hora) ya pasó.
- **Pregunta de vencidas aplazada**: por cuenta, el último día en que se aplazó la hoja de vencidas
  («Ahora no» o cerrarla a medias); sirve para que ningún dispositivo vuelva a preguntar ese día. Se
  guarda en el servidor y se sincroniza. Es un ajuste de uso diario, no hace falta en la copia exportada.
- **Sesión de repaso**: respuestas del día del repaso y si está hecho. Puede quedar hecha
  automáticamente al marcar todos los hábitos.
- **Nota del diario**: texto de un día. Sin cambios de datos.

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: Todas las capturas de `mockups/capturas/ronda2/` tienen su pantalla equivalente en la
  app, y una revisión lado a lado a 390×844 y 360×780, en claro y oscuro, no encuentra diferencias
  de estructura, textos, colores ni jerarquía (se admiten diferencias de datos).
- **SC-002**: Marcar un hábito en Hoy se hace con un solo toque y se ve marcado en menos de 100 ms,
  con y sin conexión.
- **SC-003**: Con 6 hábitos, el título de la primera tarea de hoy se ve sin desplazar a 360×780 y
  390×844.
- **SC-004**: En un iPhone con la app instalada, al escribir 20 líneas seguidas, pegar 12 párrafos,
  ir al final de una nota de 40 líneas y desplazar con el teclado abierto, la barra inferior no se ve
  en ningún momento y el cursor queda visible sobre el teclado con al menos 1,5 líneas de margen en
  el 100 % de las comprobaciones.
- **SC-005**: Ninguna prueba de las funcionalidades 001–005 que pasa hoy deja de pasar, salvo las que
  esta spec cambia a propósito (calendario sin hábitos, Diario sin «Editar/Hecho»).
- **SC-006**: Con 3 tareas vencidas, se resuelven las tres desde la hoja de vencidas en menos de 30
  segundos y con un máximo de 2 toques por tarea (3 si se elige «Otro día»).
- **SC-007**: Ningún texto escrito en el Diario se pierde en las pruebas de cierre de la app, pérdida
  de conexión y edición en dos dispositivos.
- **SC-008**: Ningún texto visible dice otro nombre de app que «Mis Hábitos».

## Supuestos

- **Discrepancias con el prototipo**: el prototipo es la referencia visual; el funcionamiento lo
  manda esta spec. El repaso sigue al prototipo con solo «Sí, cumplido» y «Saltar»: como solo
  pregunta por hábitos sin marcar, «No» (que desmarcaba) y «Saltar» tenían el mismo efecto.
- **Recientes**: «No finalizadas» usa el mismo criterio de cuántas mostrar que «Completadas
  recientemente» tiene hoy, ordenadas de la más reciente a la más antigua.
- **«Ahora no» en toda la cuenta**: aplazar la hoja de vencidas se sincroniza; si otro dispositivo
  ya tiene la hoja abierta en ese momento, no se cierra sola, pero no vuelve a abrirse ese día. Las
  respuestas a cada tarea también se sincronizan.
- **Abrir la app**: la hoja se comprueba al arrancar y al volver la app a primer plano, no mientras
  se usa.
- **Repaso automático irreversible**: una vez hecho automáticamente, desmarcar un hábito no lo
  deshace; responde a la intención de «no preguntar lo que ya sé».
- **Calendario sin conexión**: sigue necesitando conexión, como en la 005 y en la captura `52`.
- **Repaso sin conexión**: sigue necesitando conexión, como en la 005 y en el prototipo.
- **Tema**: claro u oscuro según la preferencia del sistema, como ahora; no se añade selector.
- **Diario en iOS**: el comportamiento de teclado y cursor sigue `mockups/diario-implementacion.md`;
  su validación definitiva se hace en un iPhone real, porque el prototipo no puede reproducir el
  desplazamiento propio del teclado de iOS.
- **API**: la API `/api/v1` conserva sus rutas y formatos actuales y añade lo mínimo para el estado
  «no finalizada».
- **Fuera de alcance**: funciones nuevas no listadas aquí, estadísticas, selector de tema y cualquier
  cambio en la app antigua de la raíz.
