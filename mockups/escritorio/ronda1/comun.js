/* Escritorio · ronda 1 — se carga después de ../../app/app.js, que no se toca.
   1. Marca en <html data-vista> la pantalla del prototipo y la pestaña activa de la barra lateral.
   2. En Hoy, agrupa los bloques que van juntos en escritorio: el marcador con el repaso
      (.bloque-resumen) y el título de «Tareas de hoy» con su lista (.bloque-tareas). Por debajo
      de 1024 px son display: contents (comun.css), así que el móvil no cambia. En la app real
      serían componentes; aquí se hace sobre lo que pinta app.js para no duplicarlo. */
(() => {
  const raiz = document.getElementById('raiz');
  const PESTANA = { hoy: 'hoy', ficha: 'hoy', 'nuevo-habito': 'hoy', abrir: 'hoy', tareas: 'tareas', calendario: 'calendario', diario: 'diario', ajustes: 'ajustes' };

  function envolver(clase, nodos) {
    nodos = nodos.filter(Boolean);
    if (!nodos.length) return;
    const caja = document.createElement('div');
    caja.className = clase;
    nodos[0].before(caja);
    caja.append(...nodos);
  }

  function preparar() {
    const vista = location.hash.replace(/^#/, '').split('/')[0] || 'hoy';
    const esHoy = PESTANA[vista] === 'hoy';
    document.documentElement.dataset.vista = esHoy ? 'hoy' : vista;
    document.querySelectorAll('.lateral a').forEach((a) => {
      if (a.dataset.pestana === PESTANA[vista]) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    const p = raiz.querySelector('main.pantalla');
    if (!esHoy || !p || p.querySelector('.bloque-resumen')) return;
    const marcador = p.querySelector(':scope > .marcador');
    const repaso = p.querySelector(':scope > .repaso');
    const necesita = repaso && repaso.nextElementSibling?.classList.contains('necesita') ? repaso.nextElementSibling : null;
    envolver('bloque-resumen', [marcador, repaso, necesita]);
    const titulo = p.querySelector(':scope > .seccion-titulo');
    envolver('bloque-tareas', [titulo, titulo?.nextElementSibling]);
  }

  new MutationObserver(preparar).observe(raiz, { childList: true });
  preparar();
})();
