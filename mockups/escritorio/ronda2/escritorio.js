/* Escritorio · ronda 2 — se carga después de ../../app/app.js, que no se toca.
   Reúne ronda1/comun.js y ronda1/c/c.js (que tampoco se tocan) y añade lo de la ronda 2.

   Cómo funciona: app.js declara en el ámbito global S, render(), preparar(), filaTarea(),
   pantallaTareas(), pantallaDiario() y abrirTeclado(). Aquí se envuelven esas funciones. Todo lo
   que cambia solo actúa si la ventana mide 1024 px o más (ESC): por debajo se llama a la función
   original tal cual, así que a 390 px el prototipo es el de la 006, sin marcado de escritorio.
   Al cruzar los 1024 px se vuelve a pintar. En la app serían componentes (ver README).

   1. <html data-vista> con la pantalla, y la pestaña activa de la barra lateral.
   2. Hoy (dirección C de la ronda 1): .bloque-resumen, .bloque-habitos con --filas-habitos,
      .bloque-tareas y la copia de escritorio de «Nuevo hábito» y «Archivados».
   3. Tareas: columna principal (.tareas-principal) y carril (.tareas-carril) con los plegables.
   4. Calendario: el mes (.cal-mes) y el día elegido en el carril (.dia-lista).
   5. Formulario de tarea en un diálogo (crear y editar; también desde Hoy y desde el día del
      calendario, con ese día como fecha).
   6. Diálogos: Esc y velo cierran, foco atrapado dentro y de vuelta al botón que lo abrió.
   7. Diario a dos columnas: días de la semana (o notas anteriores) | el día elegido.
   8. Nombres y títulos con el texto completo en title (se cortan a dos líneas). */
(() => {
  const mq = matchMedia('(min-width: 1024px)');
  const ESC = () => mq.matches;
  const raiz = document.getElementById('raiz');
  const PESTANA = { hoy: 'hoy', ficha: 'hoy', 'nuevo-habito': 'hoy', abrir: 'hoy', 'hoy-b': 'hoy', error: 'hoy', tareas: 'tareas', calendario: 'calendario', diario: 'diario', ajustes: 'ajustes' };
  const VISTA_HOY = ['hoy', 'ficha', 'nuevo-habito', 'abrir', 'hoy-b'];

  const envolver = (clase, nodos) => {
    nodos = nodos.filter(Boolean);
    if (!nodos.length) return null;
    const caja = document.createElement('div');
    caja.className = clase;
    nodos[0].before(caja);
    caja.append(...nodos);
    return caja;
  };
  const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

  /* ---------- 1. Vista y pestaña activa ---------- */
  function marcarVista() {
    const vista = location.hash.replace(/^#/, '').split('/')[0] || 'hoy';
    document.documentElement.dataset.vista = VISTA_HOY.includes(vista) ? 'hoy' : vista;
    document.querySelectorAll('.lateral a').forEach((a) => {
      if (a.dataset.pestana === PESTANA[vista]) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  /* ---------- 2. Hoy ---------- */
  function hoy(p) {
    const marcador = p.querySelector(':scope > .marcador');
    const repaso = p.querySelector(':scope > .repaso');
    const necesita = repaso && repaso.nextElementSibling?.classList.contains('necesita') ? repaso.nextElementSibling : null;
    envolver('bloque-resumen', [marcador, repaso, necesita]);
    const titulo = p.querySelector(':scope > .seccion-titulo');
    envolver('bloque-tareas', [titulo, titulo?.nextElementSibling]);
    const filas = p.querySelector(':scope > .filas');
    if (!filas) return;
    filas.style.setProperty('--filas-habitos', Math.max(1, Math.ceil(filas.children.length / 2)));
    const caja = envolver('bloque-habitos', [filas]);
    const gestionar = p.querySelector(':scope > .gestionar');
    if (gestionar) {
      const copia = gestionar.cloneNode(true);
      copia.classList.add('gestionar-escritorio');
      caja.after(copia);
    }
  }

  /* ---------- 3. Tareas ---------- */
  function tareas(p) {
    const carril = p.lastElementChild; // el contenedor de «No finalizadas» y «Completadas recientemente»
    carril.classList.add('tareas-carril');
    const red = p.querySelector(':scope > [role="status"]');
    const principal = [];
    for (let n = red.nextElementSibling; n && n !== carril; n = n.nextElementSibling) principal.push(n);
    envolver('tareas-principal', principal);
  }

  /* ---------- 4. Calendario ---------- */
  function calendario(p) {
    envolver('cal-mes', [p.querySelector(':scope > .mes-cabeza'), p.querySelector(':scope > .mes')]);
    // «Añadir tarea para este día» abre el diálogo de tarea con ese día (5).
    p.querySelectorAll('.dia-lista .nueva-tarea input, .dia-lista .nueva-tarea button').forEach((el) => { el.dataset.acc = 'crear-tarea'; });
  }

  /* ---------- 5. Formulario de tarea en un diálogo ---------- */
  const _pantallaTareas = pantallaTareas;
  pantallaTareas = function () {
    if (!ESC() || !S.creando) return _pantallaTareas();
    S.creando = false; // en escritorio la barra «Añadir tarea…» se queda; el formulario va al diálogo
    try { return _pantallaTareas(); } finally { S.creando = true; }
  };
  const _filaTarea = filaTarea;
  filaTarea = function (t, o) {
    if (!ESC() || S.editando !== t.id) return _filaTarea(t, o);
    const e = S.editando; S.editando = null; // la tarea se queda en la lista; el formulario va al diálogo
    try { return _filaTarea(t, o); } finally { S.editando = e; }
  };
  function dialogoTarea() {
    const nueva = !S.editando;
    let form;
    if (nueva && S.vista === 'calendario' && S.calDia) {
      form = formTarea({ titulo: '', nota: '', fecha: S.calDia, hora: null, id: '' });
    } else form = formTarea(nueva ? null : T(S.editando));
    raiz.insertAdjacentHTML('beforeend', `<div class="velo" data-acc="cancelar-tarea"></div>
      <section class="hoja hoja-tarea" role="dialog" aria-modal="true" aria-labelledby="hoja-titulo">
        <div class="hoja-cabeza"><h2 id="hoja-titulo">${nueva ? 'Nueva tarea' : 'Editar tarea'}</h2><button class="icono-btn relleno" aria-label="Cerrar" data-acc="cancelar-tarea">${svg('cerrar', 2.4)}</button></div>
        ${form}
      </section>`);
    const f = raiz.querySelector('.hoja-tarea form');
    f.removeAttribute('aria-label'); // el diálogo ya se llama «Nueva tarea» o «Editar tarea»
    if (nueva) { // el día del calendario: mismo formulario que «Nueva tarea», con esa fecha marcada
      f.querySelector('[data-acc="eliminar-tarea"]')?.remove();
      f.querySelector('[data-acc="guardar-tarea"]').textContent = 'Añadir tarea';
    }
  }

  /* ---------- 6. Diálogos: foco y teclado ---------- */
  let disparador = null; // descripción del control que abrió el diálogo, para devolverle el foco
  document.addEventListener('click', (e) => {
    const el = e.target.closest('button, a, input');
    if (!el || el.closest('.hoja')) return;
    disparador = { acc: el.dataset.acc, id: el.dataset.id, tag: el.tagName.toLowerCase(), href: el.getAttribute('href') };
  }, true);
  const enfocables = (d) => [...d.querySelectorAll('button, [href], input, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((x) => visible(x) && x.getAttribute('aria-disabled') !== 'true');
  function focoInicial(d) {
    const campo = d.querySelector('input, textarea');
    if (campo) { campo.focus(); return; }
    d.tabIndex = -1;
    d.focus();
  }
  function devolverFoco() {
    if (!disparador) return;
    const { acc, id, tag, href } = disparador;
    const sel = acc ? `${tag}[data-acc="${acc}"]${id ? `[data-id="${id}"]` : ''}` : href ? `${tag}[href="${href}"]` : null;
    const el = sel && [...document.querySelectorAll(sel)].find(visible);
    if (el) el.focus();
    disparador = null;
  }
  document.addEventListener('keydown', (e) => {
    if (!ESC()) return;
    const d = raiz.querySelector('.hoja');
    if (!d) return;
    if (e.key === 'Escape') { e.preventDefault(); raiz.querySelector('.velo')?.click(); return; }
    if (e.key !== 'Tab') return;
    const lista = enfocables(d);
    if (!lista.length) return;
    const a = document.activeElement, primero = lista[0], ultimo = lista[lista.length - 1];
    if (!d.contains(a)) { e.preventDefault(); primero.focus(); } else if (e.shiftKey && (a === primero || a === d)) { e.preventDefault(); ultimo.focus(); } else if (!e.shiftKey && a === ultimo) { e.preventDefault(); primero.focus(); }
  });

  /* ---------- 7. Diario a dos columnas ---------- */
  const diario = { dia: HOY, izq: { tipo: 'semana', lunes: LUNES } };
  const _pantallaDiario = pantallaDiario;
  pantallaDiario = function (est) {
    if (!ESC()) return _pantallaDiario(est);
    if (est === '' || est === 'teclado' || est === 'larga') Object.assign(diario, { dia: HOY, izq: { tipo: 'semana', lunes: LUNES } });
    else if (est.startsWith('dia-')) { diario.dia = est.slice(4); diario.izq = { tipo: 'semana', lunes: lunesDe(diario.dia) }; }
    else if (est === 'semana') diario.izq = { tipo: 'semana', lunes: LUNES };
    else if (est.startsWith('semana-')) diario.izq = { tipo: 'semana', lunes: est.slice(7) };
    else if (est === 'anteriores') diario.izq = { tipo: 'anteriores' };
    // La columna derecha sigue mostrando el día elegido aunque la izquierda cambie de semana.
    const der = diarioDia(diario.dia);
    return { ...der, html: `${cabecera({ titulo: 'Diario' })}<div class="diario-escritorio">
      <nav class="diario-izq" aria-label="Días del diario">${diario.izq.tipo === 'anteriores' ? izqAnteriores() : izqSemana(diario.izq.lunes)}</nav>
      <section class="diario-der" aria-labelledby="diario-dia-titulo">${der.html.replace('<h1>', '<h1 id="diario-dia-titulo">')}</section>
    </div>` };
  };
  function izqSemana(lunes) {
    const actual = lunes === LUNES, dias = semanaDe(lunes), ant = suma(lunes, -7), sig = suma(lunes, 7);
    const cabeza = `<div class="semana-cabeza"><a class="icono-btn relleno" href="#diario/semana-${ant}" aria-label="Semana anterior">${svg('atras', 2.4)}</a>
      <p>${actual ? 'Esta semana' : `Semana del ${fd(lunes).getUTCDate()} de ${MES[fd(lunes).getUTCMonth()]}`}<small>${rangoSemana(lunes)}</small></p>
      ${actual ? `<span class="icono-btn relleno" role="link" aria-label="Semana siguiente" aria-disabled="true">${svg('adelante', 2.4)}</span>`
        : `<a class="icono-btn relleno" href="#diario/${sig === LUNES ? 'semana' : `semana-${sig}`}" aria-label="Semana siguiente">${svg('adelante', 2.4)}</a>`}</div>`;
    const lista = dias.length
      ? `<ul class="dias-lista">${dias.map((f) => {
        const txt = (S.notas[f] || '').trim();
        return `<li><a class="dia-item ${f === HOY ? 'hoy' : ''}" href="#diario/dia-${f}" ${f === diario.dia ? 'aria-current="date"' : ''}>
          <span class="fecha-dia">${f === HOY ? `Hoy, ${larga(f)}` : fechaDia(f)}</span>
          <span class="extracto ${txt ? '' : 'vacia'}">${txt ? esc(txt) : 'Escribe aquí…'}</span></a></li>`;
      }).join('')}</ul>`
      : '<p class="sin-notas">Esta semana no tiene notas.</p>';
    return `${cabeza}${lista}<a class="btn texto ver-anteriores" href="#diario/anteriores">Ver notas anteriores</a>`;
  }
  function izqAnteriores() {
    const ul = diarioAnteriores().html.match(/<ul class="semanas-lista">[\s\S]*<\/ul>/)[0];
    return `<a class="volver" href="#diario/semana">${svg('atras', 2.4)}Esta semana</a><h2 class="diario-izq-titulo">Notas anteriores</h2>${ul}`;
  }
  // En escritorio no hay teclado en pantalla: el campo no simula el de iOS.
  const _abrirTeclado = abrirTeclado;
  abrirTeclado = function (abrir) { if (!ESC()) _abrirTeclado(abrir); };

  /* ---------- Pintado ---------- */
  const _render = render;
  render = function () {
    const antes = !!raiz.querySelector('.hoja');
    _render();
    marcarVista();
    if (!ESC()) return;
    const p = raiz.querySelector('main.pantalla');
    const v = document.documentElement.dataset.vista;
    if (p && v === 'hoy') hoy(p);
    if (p && v === 'tareas') tareas(p);
    if (p && v === 'calendario') calendario(p);
    if (S.creando || S.editando) dialogoTarea();
    for (const n of raiz.querySelectorAll('.filas .nombre, .tarea-abrir strong')) n.title = n.textContent;
    const d = raiz.querySelector('.hoja');
    if (d && (!antes || !d.contains(document.activeElement))) focoInicial(d);
    else if (!d && antes) devolverFoco();
  };
  // app.js ya pintó una vez, antes de envolver render. En escritorio se vuelve a pintar; por debajo
  // de 1024 px no hace falta (las envolturas llaman a las originales) y así el móvil se pinta una
  // sola vez, exactamente como en la 006.
  mq.addEventListener('change', () => render());
  if (ESC()) ruta(); else marcarVista();
})();
