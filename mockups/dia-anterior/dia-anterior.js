/* 008 · Día anterior — mockups. Se carga después de ../app/app.js y ../escritorio/ronda2/escritorio.js,
   que no se tocan. Sustituye en el ámbito global inicial(), preparar(), pantallaHoy(),
   pantallaCalendario(), hojaFicha() y hojaSesion() (esta última para la hoja «Ayer» de la opción C).

   Rutas (todas empiezan por #hoy, #ficha o #calendario para que la vista de escritorio de la 007 actúe):
     #hoy/base                          Hoy de la 006, sin control (referencia para medir el espacio)
     #hoy/<A|B|C>-hoy                   Hoy, el 17 sin marcar en «Menjar», el 18 pendiente
     #hoy/<A|B|C>-ayer                  Ayer (17), «Menjar» sin marcar → racha 3
     #hoy/<A|B|C>-ayer-marcado          Ayer, «Menjar» marcado el 17 → racha 4
     #hoy/<A|B|C>-hoy-despues           Hoy, con el 17 y el 18 marcados → racha 5, mejor 5
     #ficha/antes | hoy-marcado | despues   Ficha de «Menjar»: 0 y 3 · 1 y 3 · 5 y 5
     #calendario/pasado | ayer | hoy | futuro
   Parámetros: ?tema=claro|oscuro, ?carril=texto|atenuado (escritorio, Ayer), ?medir=1 (espacio). */

const HOY8 = '2026-12-18', AYER8 = '2026-12-17';
const PARAMS = new URLSearchParams(location.search);
const CARRIL = PARAMS.get('carril') === 'atenuado' ? 'atenuado' : 'texto';
const MEDIR = PARAMS.get('medir') === '1';
const esEscritorio = () => matchMedia('(min-width: 1024px)').matches;

/* ---------- El módulo único de rachas (lo que propone la 008) ----------
   Recibe un conjunto de fechas hechas y el día que se ve. Si ese día está pendiente, no corta:
   se cuenta desde el anterior. Un día sin marcar más atrás sí corta. */
function rachaActual(fechas, dia) {
  let d = fechas.has(dia) ? dia : suma(dia, -1), n = 0;
  while (fechas.has(d)) { n++; d = suma(d, -1); }
  return n;
}
function mejorRacha(fechas) {
  let mejor = 0;
  for (const f of fechas) {
    if (fechas.has(suma(f, -1))) continue;
    let n = 1;
    while (fechas.has(suma(f, n))) n++;
    mejor = Math.max(mejor, n);
  }
  return mejor;
}

/* ---------- Datos de ejemplo: viernes 18/12/2026 ---------- */
const rango = (a, b) => { const r = []; for (let d = a; d <= b; d = suma(d, 1)) r.push(d); return r; };
const dic = (...ds) => ds.map((d) => `2026-12-${String(d).padStart(2, '0')}`);

/* Un único estado de marcas para toda la sesión de la página: lo que se marca en Ayer se ve en Hoy,
   en la fila y en la ficha, y al revés. preparar() rehace S en cada cambio de ruta, pero los conjuntos
   de fechas se crean una sola vez (al cargar) y se reutilizan. Cada captura recarga la página. */
let FECHAS = null;
const fechasDe = (id, iniciales) => {
  FECHAS ??= {};
  FECHAS[id] ??= new Set(iniciales);
  return FECHAS[id];
};
const _inicial = inicial;
inicial = function () {
  const base = _inicial();
  const S0 = {
    ...base,
    calDia: HOY8,
    opcion: 'A', dia: 'hoy',
    habitos: [
      { id: 'agua', nombre: 'Beber 2 L de agua', desc: '', creado: '2026-11-09', fechas: fechasDe('agua', rango('2026-11-20', HOY8)) },
      { id: 'caminar', nombre: 'Caminar 8.000 pasos', desc: 'Vale sumar el paseo de la mañana y el de vuelta del trabajo.', creado: '2026-11-09', fechas: fechasDe('caminar', [...rango('2026-11-01', '2026-11-10'), ...rango('2026-11-12', HOY8)]) },
      { id: 'leer', nombre: 'Leer 20 minutos', desc: 'Novela o ensayo, en papel.', creado: '2026-11-09', fechas: fechasDe('leer', [...rango('2026-11-10', '2026-11-24'), ...rango('2026-12-08', AYER8)]) },
      { id: 'menjar', nombre: 'Menjar', desc: '', creado: '2026-11-09', fechas: fechasDe('menjar', dic(5, 6, 9, 10, 11, 14, 15, 16)) },
      { id: 'meditar', nombre: 'Meditar 10 minutos', desc: 'Con la app o en silencio, sentado.', creado: '2026-11-09', fechas: fechasDe('meditar', dic(10, 11, 13, 16)) },
      { id: 'pantallas', nombre: 'Sin pantallas tras las 23:00', desc: 'Dejar el móvil cargando fuera del dormitorio.', creado: '2026-12-16', fechas: fechasDe('pantallas', dic(16)) },
    ],
    archivados: [
      { id: 'flexiones', nombre: '20 flexiones', archivado: 'Archivado el 16 de diciembre', creado: '2026-11-09', fechas: fechasDe('flexiones', dic(8, 9, 12, 15)) },
    ],
    tareas: [
      { id: 'mochila', titulo: 'Preparar la mochila del gimnasio', nota: '', fecha: HOY8, hora: null, estado: 'pendiente' },
      { id: 'mama', titulo: 'Llamar a mamá', nota: '', fecha: HOY8, hora: '22:00', estado: 'pendiente' },
      { id: 'regalo', titulo: 'Comprar el regalo de Marta', nota: '', fecha: '2026-12-22', hora: null, estado: 'pendiente' },
      { id: 'cena', titulo: 'Reservar la cena de Nochebuena', nota: '', fecha: '2026-12-22', hora: '13:00', estado: 'pendiente' },
      { id: 'itv', titulo: 'Pasar la ITV', nota: '', fecha: '2026-12-29', hora: '09:15', estado: 'pendiente' },
      { id: 'informe', titulo: 'Enviar el informe trimestral', nota: '', fecha: '2026-12-15', hora: null, estado: 'hecha' },
    ],
    notas: {
      '2026-12-03': 'Día pesado en el trabajo.',
      '2026-12-15': 'He comido a mi hora toda la semana. Se nota por la tarde.',
      '2026-12-17': 'Cena tarde en casa de Ana. Ni he pensado en meditar.',
      [HOY8]: 'Viernes por fin.',
    },
  };
  return S0;
};

const _preparar = preparar;
preparar = function (pant, est) {
  _preparar(pant, est);
  const m = HAB();
  if (pant === 'hoy') {
    if (est === 'base') { S.opcion = null; return; }
    const [op, ...resto] = est.split('-');
    if (['A', 'B', 'C'].includes(op)) S.opcion = op;
    const estado = resto.join('-');
    if (estado.startsWith('ayer')) S.dia = 'ayer';
    if (estado === 'ayer-marcado' || estado === 'hoy-despues') m.fechas.add(AYER8);
    if (estado === 'hoy-despues') m.fechas.add(HOY8);
    if (S.opcion === 'C' && S.dia === 'ayer') { S.hoja = { tipo: 'ayer' }; S.dia = 'hoy'; }
  }
  if (pant === 'ficha') {
    if (est === 'hoy-marcado') m.fechas.add(HOY8);
    if (est === 'despues') { m.fechas.add(AYER8); m.fechas.add(HOY8); }
    S.hoja = { tipo: 'ficha', id: 'menjar', modo: 'ver' };
    S.vista = 'hoy';
  }
  if (pant === 'calendario') {
    S.calDia = { pasado: '2026-12-15', ayer: AYER8, hoy: HOY8, futuro: '2026-12-22' }[est] || HOY8;
    if (est) S.enfoque = '.dia-lista';
  }
};
const HAB = () => S.habitos.find((h) => h.id === 'menjar');

/* ---------- Piezas ---------- */
const diaDe = () => (S.dia === 'ayer' ? AYER8 : HOY8);
const nDias = (n) => (n === 1 ? 'día' : 'días');

function filaDia(h, dia, { conFicha = true } = {}) {
  const hecho = h.fechas.has(dia), r = rachaActual(h.fechas, dia);
  const racha = `<span class="racha ${r ? '' : 'cero'}" aria-label="${r} ${nDias(r)} de racha"><b>${r}</b><span>${nDias(r)}</span></span>`;
  const marcar = `<button class="marcar" data-acc="marcar-dia" data-id="${h.id}" data-f="${dia}" aria-pressed="${hecho}" aria-label="Marcar ${h.nombre}${dia === AYER8 ? ' ayer' : ''}"><span class="circulo">${tick}</span></button>`;
  // En Ayer el nombre no es un botón: no abre la ficha ni hace nada (Q6).
  const nombre = conFicha
    ? `<button class="abrir" data-acc="ficha" data-id="${h.id}" aria-haspopup="dialog"><span class="nombre">${h.nombre}</span>${racha}</button>`
    : `<span class="abrir solo"><span class="nombre">${h.nombre}</span>${racha}</span>`;
  return `<li class="fila ${hecho ? 'si' : ''}">${marcar}${nombre}</li>`;
}

function marcador(dia, { boton = '' } = {}) {
  const hs = S.habitos, hechos = hs.filter((h) => h.fechas.has(dia)).length, total = hs.length, faltan = total - hechos;
  const ayer = dia === AYER8;
  const texto = faltan === 0
    ? (ayer ? '¡Ayer completo! Todos los hábitos, hechos.' : '¡Día completo! Todos los hábitos, hechos.')
    : hechos === 0 ? 'Aún sin marcar ninguno.'
      : `Hechos ${ayer ? 'ayer' : 'hoy'}. ${faltan === 1 ? 'Queda 1' : `Quedan ${faltan}`}.`;
  return `<section class="marcador ${faltan === 0 ? 'completo' : ''} ${boton ? 'con-boton' : ''}" aria-live="polite">
    <p class="cifra" aria-label="${hechos} de ${total} hábitos hechos ${ayer ? 'ayer' : 'hoy'}">${hechos}<span>/${total}</span></p>
    <div><p>${texto}</p><div class="segmentos" aria-hidden="true">${hs.map((_, i) => `<i class="${i < hechos ? 'si' : ''}"></i>`).join('')}</div></div>
    ${boton}
  </section>`;
}

/* Cabecera: en Hoy, la fecha pequeña de siempre; en Ayer, «Ayer» en grande y la fecha debajo. */
function cabeceraDia() {
  const ayer = S.dia === 'ayer', op = S.opcion;
  const ajustes = `<a class="icono-btn" href="#ajustes" aria-label="Ajustes">${svg('ajustes')}</a>`;
  const titulo = ayer
    ? `<h1 class="titulo-ayer"><span>Ayer</span><small>${larga(AYER8)}</small></h1>`
    : `<p class="fecha">${may(larga(HOY8))}</p>`;
  if (op === 'B') {
    const atras = ayer
      ? `<button class="icono-btn relleno flecha" aria-disabled="true" aria-label="No se puede ir más atrás">${svg('atras', 2.4)}</button>`
      : `<a class="icono-btn relleno flecha" href="#hoy/B-ayer" aria-label="Ver ayer, ${larga(AYER8)}">${svg('atras', 2.4)}</a>`;
    const adelante = ayer
      ? `<a class="icono-btn relleno flecha" href="#hoy/B-hoy" aria-label="Volver a Hoy">${svg('adelante', 2.4)}</a>`
      : `<button class="icono-btn relleno flecha" aria-disabled="true" aria-label="Hoy es el último día">${svg('adelante', 2.4)}</button>`;
    return `<header class="cabecera cab-flechas ${ayer ? 'en-ayer' : ''}">${atras}${titulo}${adelante}<span class="hueco"></span>${ajustes}</header>${estadoRed()}`;
  }
  // C: «Marcar ayer» en la fila de la fecha, justo encima del marcador (no añade altura).
  const botonC = op === 'C' ? `<button class="btn suave compacto marcar-ayer ${MEDIR ? 'medir' : ''}" data-acc="abrir-ayer" aria-haspopup="dialog">Marcar ayer</button>` : '';
  return `<header class="cabecera ${ayer ? 'en-ayer' : ''}">${titulo}${botonC}${ajustes}</header>${estadoRed()}`;
}

function conmutador() {
  const ayer = S.dia === 'ayer';
  return `<nav class="conmutador ${MEDIR ? 'medir' : ''}" aria-label="Día que se marca">
    <a href="#hoy/A-ayer" ${ayer ? 'aria-current="page"' : ''}>Ayer</a>
    <a href="#hoy/A-hoy" ${ayer ? '' : 'aria-current="page"'}>Hoy</a>
  </nav>`;
}

function banda(href) {
  return `<div class="banda-ayer" role="note">
    <span class="banda-texto"><strong>Estás marcando ayer</strong><small>Lo que marques cuenta para el ${larga(AYER8)}.</small></span>
    <a class="btn amarillo compacto" href="${href}">Volver a Hoy</a>
  </div>`;
}

/* ---------- Hoy / Ayer ---------- */
const _pantallaHoy = pantallaHoy;
pantallaHoy = function () {
  const op = S.opcion;
  if (!op) return pantallaHoyBase();
  const ayer = S.dia === 'ayer', dia = diaDe(), hs = S.habitos;
  let html = cabeceraDia();
  if (op === 'A') html += conmutador();
  html += marcador(dia);

  if (ayer) {
    html += banda(`#hoy/${op}-hoy`);
    html += `<ul class="filas filas-ayer" aria-label="Hábitos de ayer">${hs.map((h) => filaDia(h, dia, { conFicha: false })).join('')}</ul>`;
    // Escritorio: el carril de tareas se queda en su sitio para que la rejilla no salte (regla 5).
    if (esEscritorio()) {
      html += `<div class="seccion-titulo" style="margin-top:16px"><h2>Tareas de hoy</h2></div>`;
      if (CARRIL === 'texto') {
        html += `<div class="grupo carril-ayer"><p class="vacio-linea">Las tareas están en Hoy.<br>Aquí solo se marcan los hábitos de ayer.</p></div>`;
      } else {
        const deHoy = S.tareas.filter((t) => t.estado === 'pendiente' && t.fecha <= HOY8);
        html += `<ul class="grupo atenuado" inert aria-hidden="true">${deHoy.map((t) => filaTarea(t, { conFecha: false })).join('')}</ul>`;
      }
    }
    return { html, tab: 'hoy' };
  }

  html += `<div class="repaso"><span style="flex:1"><strong>Es hora del repaso</strong><small>Repasa tu día hábito a hábito en menos de un minuto.</small></span><a class="btn amarillo" href="#hoy/${op}-hoy">Empezar</a></div>`;
  html += `<ul class="filas" aria-label="Hábitos de hoy">${hs.map((h) => filaDia(h, dia)).join('')}</ul>`;
  const deHoy = S.tareas.filter((t) => t.estado === 'pendiente' && t.fecha <= HOY8);
  html += `<div class="seccion-titulo" style="margin-top:16px"><h2>Tareas de hoy</h2><a href="#tareas">Ver todas</a></div>`;
  html += `<ul class="grupo">${deHoy.map((t) => filaTarea(t, { conFecha: false })).join('')}</ul>`;
  html += `<div class="gestionar" style="margin-top:var(--espacio-bloque)"><button class="fila-nueva" data-acc="nuevo-habito">${svg('mas', 2.4)}Nuevo hábito</button>
    <div class="plegable"><button data-acc="plegar" data-id="archivados" aria-expanded="false"><span>Archivados<small>${S.archivados.length}</small></span>${svg('abajo')}</button></div></div>`;
  return { html, tab: 'hoy' };
};
/* La referencia: Hoy de la 006 con estos datos y sin ningún control de Ayer. */
function pantallaHoyBase() {
  S.opcion = 'A'; S.dia = 'hoy';
  const r = pantallaHoy();
  S.opcion = null;
  r.html = r.html.replace(/<nav class="conmutador[\s\S]*?<\/nav>/, '');
  return r;
}

/* Opción C: la hoja «Ayer». */
function hojaAyer() {
  const hs = S.habitos;
  return `<div class="asa"></div>
    <div class="hoja-cabeza"><h2 id="hoja-titulo" class="titulo-ayer en-hoja"><span>Ayer</span><small>${larga(AYER8)}</small></h2>
    <button class="icono-btn relleno" aria-label="Cerrar y volver a Hoy" data-acc="cerrar-hoja">${svg('cerrar', 2.4)}</button></div>
    <p class="hoja-nota">Lo que marques aquí cuenta para ayer, no para hoy.</p>
    ${marcador(AYER8)}
    <ul class="filas filas-ayer" aria-label="Hábitos de ayer">${hs.map((h) => filaDia(h, AYER8, { conFicha: false })).join('')}</ul>
    <button class="btn amarillo ancho grande" data-acc="cerrar-hoja" style="margin-top:14px">Volver a Hoy</button>`;
}
const _hojaSesion = hojaSesion;
hojaSesion = function () { return S.hoja?.tipo === 'ayer' ? hojaAyer() : _hojaSesion(); };

/* Ficha de la 006 con la racha y la mejor racha del módulo único. */
hojaFicha = function (h) {
  const r = rachaActual(h.fechas, HOY8), mejor = mejorRacha(h.fechas);
  const ini = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  const dias = rango(suma(HOY8, -13), HOY8).map((f) => {
    const esHoy = f === HOY8, c = esHoy ? (h.fechas.has(f) ? 'si hoy' : 'hoy') : h.fechas.has(f) ? 'si' : '';
    return `<span class="dia ${c}"><i></i>${ini[fd(f).getUTCDay()]}</span>`;
  }).join('');
  const hechos13 = rango(suma(HOY8, -13), AYER8).filter((f) => h.fechas.has(f)).length;
  return `<div class="asa"></div><div class="hoja-cabeza"><h2 id="hoja-titulo">${h.nombre}</h2><button class="icono-btn relleno" aria-label="Cerrar" data-acc="cerrar-hoja">${svg('cerrar', 2.4)}</button></div>
    ${h.desc ? `<p class="desc">${h.desc}</p>` : '<p class="desc vacia">Sin descripción.</p>'}
    <div class="cifras"><div class="cifra-caja actual"><b>${r}</b><span>${nDias(r)} de racha</span></div><div class="cifra-caja"><b>${mejor}</b><span>tu mejor racha</span></div></div>
    <h3>Últimos 14 días</h3>
    <div class="dias" role="img" aria-label="${hechos13} de los últimos 13 días hechos">${dias}</div>
    <p class="leyenda"><span><i style="background:var(--color-hecho)"></i>Hecho</span><span><i style="background:var(--color-superficie-2);box-shadow:inset 0 0 0 1.5px var(--color-linea)"></i>Sin hacer</span><span><i style="box-shadow:inset 0 0 0 2px var(--color-texto)"></i>Hoy</span></p>
    <div class="acciones-hoja">
      <button class="accion">${svg('lapiz')}Editar</button>
      <button class="accion">${svg('archivo')}Archivar</button>
      <button class="accion peligro">${svg('papelera')}Borrar</button>
    </div>`;
};

/* ---------- Calendario: el día con los hábitos de solo lectura ---------- */
const venc8 = (t) => t.estado === 'pendiente' && t.fecha < HOY8;
function habitosDelDia(f) {
  if (f > HOY8) return '';
  const marcados = [...S.habitos, ...S.archivados].filter((h) => h.fechas.has(f));
  const sinHacer = S.habitos.filter((h) => !h.fechas.has(f) && h.creado <= f);
  const orden = [...S.habitos, ...S.archivados];
  const lista = [...marcados, ...sinHacer].sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
  const archivado = (h) => S.archivados.includes(h);
  const esHoy = f === HOY8;
  const items = lista.map((h) => {
    const si = h.fechas.has(f);
    const estado = si ? 'hecho' : esHoy ? 'pendiente' : 'sin hacer';
    return `<li class="${si ? 'si' : 'no'}"><span class="circulo">${si ? svg('check', 3) : ''}</span><span class="nombre">${h.nombre}</span>${archivado(h) ? '<small class="etiqueta">Archivado</small>' : ''}${si ? '' : `<small>${esHoy ? 'Pendiente' : 'Sin hacer'}</small>`}<span class="oculto">, ${estado}</span></li>`;
  }).join('');
  const hechos = marcados.length;
  const enlace = f >= AYER8 ? `<a class="btn suave ancho ir-hoy" href="#hoy/A-hoy">Marcar en Hoy</a>` : '';
  return `<div class="habitos-dia">
    <div class="seccion-titulo"><h2>Hábitos</h2><span>${hechos} de ${lista.length} hechos</span></div>
    <ul class="lista-lectura" aria-label="Hábitos de este día, solo lectura">${items}</ul>
    ${enlace}
  </div>`;
}

pantallaCalendario = function () {
  let html = cabecera({ titulo: 'Calendario' });
  html += `<div class="mes-cabeza"><button class="icono-btn relleno" aria-label="Mes anterior">${svg('atras', 2.4)}</button><h2>Diciembre de 2026</h2><button class="icono-btn relleno" aria-label="Mes siguiente">${svg('adelante', 2.4)}</button></div>`;
  const celdas = ['<span></span>'];
  for (let d = 1; d <= 31; d++) {
    const f = `2026-12-${String(d).padStart(2, '0')}`;
    const ts = S.tareas.filter((t) => t.fecha === f && t.estado === 'pendiente');
    const nota = !!S.notas[f];
    const cls = [f < HOY8 ? 'pasado' : '', f === HOY8 ? 'hoy' : ''].join(' ');
    const etiqueta = `${may(larga(f))}${ts.length ? `, ${ts.length} ${ts.length === 1 ? 'tarea' : 'tareas'}` : ''}${nota ? ', con nota' : ''}`;
    celdas.push(`<button class="celda ${cls}" data-acc="cal-dia" data-f="${f}" ${S.calDia === f ? 'aria-current="date"' : ''} aria-label="${etiqueta}">${d}<span class="marcas">${ts.length ? `<i class="t ${ts.some(venc8) ? 'venc' : ''}"></i>` : ''}${nota ? '<i class="n"></i>' : ''}</span></button>`);
  }
  html += `<div class="mes"><div class="mes-dias">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<span>${d}</span>`).join('')}</div><div class="mes-rejilla">${celdas.join('')}</div>
    <p class="leyenda" style="padding:4px 8px 0"><span><i style="background:var(--color-hecho);width:14px"></i>Tareas</span><span><i style="background:var(--color-peligro);width:14px"></i>Vencidas</span><span><i style="border:2px solid currentColor;border-radius:50%"></i>Nota del diario</span></p>
  </div>`;
  const f = S.calDia, ts = S.tareas.filter((t) => t.fecha === f && t.estado !== 'hecha');
  html += `<section class="dia-lista"><h2>${may(larga(f))}</h2>
    ${ts.length ? `<ul class="grupo">${ts.map((t) => filaTarea(t, { conFecha: false })).join('')}</ul>` : '<div class="grupo"><p class="vacio-linea">Sin tareas este día.</p></div>'}
    ${habitosDelDia(f)}
    <div class="nueva-tarea" style="margin-top:8px"><input placeholder="Añadir tarea para este día…" aria-label="Nueva tarea para este día" readonly><button class="btn suave compacto">${svg('mas', 2.6)}Añadir</button></div>
    <a class="nota-dia" href="#calendario">${'<b>Diario</b>'}${S.notas[f] ? S.notas[f] : '<span style="color:var(--color-texto-2)">Escribir una nota para este día…</span>'}</a>
  </section>`;
  return { html, tab: 'calendario' };
};

/* ---------- Interacción propia ---------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-acc]');
  if (!el || el.getAttribute('aria-disabled') === 'true') return;
  const { acc, id, f } = el.dataset;
  if (acc === 'marcar-dia') {
    const h = S.habitos.find((x) => x.id === id);
    if (h.fechas.has(f)) h.fechas.delete(f); else h.fechas.add(f);
  } else if (acc === 'abrir-ayer') {
    S.hoja = { tipo: 'ayer' };
  } else return;
  e.preventDefault();
  render();
});

/* Marca de escritorio en <html> para el CSS de Ayer (banda en el sitio del repaso). */
const _render8 = render;
render = function () {
  _render8();
  // Escritorio: la banda va en la franja de arriba, en el sitio del aviso del repaso (sin saltos).
  const resumen = document.querySelector('.bloque-resumen'), b = document.querySelector('.pantalla > .banda-ayer');
  if (resumen && b) resumen.append(b);
  document.documentElement.classList.toggle('en-ayer', S.dia === 'ayer');
  document.documentElement.dataset.opcion = S.opcion || 'base';
};
ruta();
