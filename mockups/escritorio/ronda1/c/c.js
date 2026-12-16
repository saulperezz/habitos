/* Dirección C — se carga después de ../comun.js. Sobre lo que pinta app.js en Hoy:
   1. Envuelve la lista de hábitos en .bloque-habitos (el contenedor de la container query) y pone
      en la lista --filas-habitos: la mitad de los hábitos, redondeada hacia arriba.
   2. Pone una copia de «Nuevo hábito» y «Archivados» (.gestionar-escritorio) justo después de los
      hábitos, para que en escritorio el DOM y el Tab vayan hábitos → gestionar → tareas. Por debajo
      de 1024 px está en display: none, y la original (la del móvil) lo está a partir de 1024 px.
      Las acciones van por data-acc, así que las dos funcionan igual. En la app sería el mismo
      componente renderizado dos veces (pendiente para la spec y el plan).
   3. Pone el nombre completo como title en los nombres de hábito y los títulos de tarea, que en
      escritorio se cortan a dos líneas. El nombre accesible ya es el completo (el texto no cambia).
   Nada de esto cambia el móvil: el envoltorio es display: contents, la copia no se ve y title no
   se pinta. */
(() => {
  const raiz = document.getElementById('raiz');
  function preparar() {
    const filas = raiz.querySelector('main.pantalla > .filas');
    if (!filas || document.documentElement.dataset.vista !== 'hoy') return;
    filas.style.setProperty('--filas-habitos', Math.max(1, Math.ceil(filas.children.length / 2)));
    const caja = document.createElement('div');
    caja.className = 'bloque-habitos';
    filas.before(caja);
    caja.append(filas);

    const gestionar = raiz.querySelector('main.pantalla > .gestionar');
    if (gestionar) {
      const copia = gestionar.cloneNode(true);
      copia.classList.add('gestionar-escritorio');
      caja.after(copia);
    }
    for (const n of raiz.querySelectorAll('.filas .nombre, .tarea-abrir strong')) n.title = n.textContent;
  }
  new MutationObserver(preparar).observe(raiz, { childList: true });
  preparar();
})();
