/* Dirección C — se carga después de ../comun.js. Envuelve la lista de hábitos de Hoy en
   .bloque-habitos (el contenedor de la container query) y pone en la lista --filas-habitos: la
   mitad de los hábitos, redondeada hacia arriba. Por debajo de 1024 px el envoltorio es
   display: contents y la variable no se usa, así que el móvil no cambia. */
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
  }
  new MutationObserver(preparar).observe(raiz, { childList: true });
  preparar();
})();
