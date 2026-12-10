/* Prototipo navegable ronda 2 — «Mis Hábitos», dirección Tablero.
   Rutas: #pantalla/estado (p. ej. #hoy/sin-conexion). Tema: ?tema=claro|oscuro.
   Datos de ejemplo: jueves 10 de diciembre de 2026, 21:41. */

/* ======================= Iconos ======================= */
const I = {
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  lista: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  cal: '<path d="M4 7h16v13H4zM4 11h16M9 3v4M15 3v4"/>',
  diario: '<path d="M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  cerrar: '<path d="M6 6l12 12M18 6L6 18"/>',
  mas: '<path d="M12 5v14M5 12h14"/>',
  atras: '<path d="M15 5l-7 7 7 7"/>',
  adelante: '<path d="M9 5l7 7-7 7"/>',
  abajo: '<path d="M6 9l6 6 6-6"/>',
  lapiz: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  archivo: '<path d="M3 5h18v4H3zM5 9v10h14V9M10 13h4"/>',
  papelera: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  nube: '<path d="M3 3l18 18M8.6 8.6A5 5 0 0 0 7 18h10.5M19.4 16.2A3.5 3.5 0 0 0 16.5 9.2 5 5 0 0 0 11 5.1"/>',
  sync: '<path d="M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9M18.5 3v4h-4M5.5 21v-4h4"/>',
  campana: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
  descarga: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  subida: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  salir: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10"/>',
  aviso: '<path d="M12 4l9 16H3zM12 10v4.5M12 17.2v.3"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9.5"/>',
};
const svg = (k, sw = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
const tick = svg('check', 3.2);

/* ======================= Fechas ======================= */
const HOY = '2026-12-10', AHORA = '21:41';
const DSEM = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const fd = (s) => new Date(`${s}T12:00:00Z`);
const dif = (a, b) => Math.round((fd(a) - fd(b)) / 864e5);
const suma = (s, n) => { const x = fd(s); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const may = (s) => s[0].toUpperCase() + s.slice(1);
const larga = (s) => { const x = fd(s); return `${DSEM[x.getUTCDay()]} ${x.getUTCDate()} de ${MES[x.getUTCMonth()]}`; };
const corta = (s) => {
  const n = dif(s, HOY);
  if (n === 0) return 'Hoy'; if (n === 1) return 'Mañana'; if (n === -1) return 'Ayer';
  const x = fd(s); return `${may(DSEM[x.getUTCDay()].slice(0, 3))} ${x.getUTCDate()} ${MES[x.getUTCMonth()].slice(0, 3)}`;
};
const vencida = (t) => t.estado === 'pendiente' && (t.fecha < HOY || (t.fecha === HOY && t.hora && t.hora < AHORA));
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ======================= Datos ======================= */
function inicial() {
  return {
    conexion: 'ok', pendientes: 0, variante: 'A',
    habitos: [
      { id: 'agua', nombre: 'Beber 2 L de agua', desc: '', hecho: true, racha: 23, mejor: 31, dias: '11111111111111' },
      { id: 'caminar', nombre: 'Caminar 8.000 pasos', desc: 'Vale sumar el paseo de la mañana y el de vuelta del trabajo.', hecho: true, racha: 41, mejor: 41, dias: '11111111111111' },
      { id: 'leer', nombre: 'Leer 20 minutos', desc: 'Novela o ensayo, en papel.', hecho: true, racha: 8, mejor: 15, dias: '11100011111111' },
      { id: 'meditar', nombre: 'Meditar 10 minutos', desc: 'Con la app o en silencio, sentado.', hecho: false, racha: 0, mejor: 6, dias: '1101101100100p' },
      { id: 'ingles', nombre: 'Practicar inglés', desc: 'Una lección de la app y diez minutos de pódcast.', hecho: false, racha: 3, mejor: 9, dias: '0111011100111p' },
      { id: 'pantallas', nombre: 'Sin pantallas tras las 23:00', desc: 'Dejar el móvil cargando fuera del dormitorio y, hasta dormir, leer en papel o escuchar algo tranquilo. Si hay que contestar algo urgente, se hace antes de las once.', hecho: false, racha: 12, mejor: 19, dias: '0111111111111p' },
    ],
    archivados: [
      { id: 'flexiones', nombre: '20 flexiones', archivado: 'Archivado el 2 de noviembre' },
      { id: 'fruta', nombre: 'Fruta en el desayuno', archivado: 'Archivado el 14 de octubre' },
    ],
    tareas: [
      { id: 'gas', titulo: 'Pagar la factura del gas', nota: 'Mirar si se puede domiciliar', fecha: '2026-12-07', hora: null, estado: 'pendiente' },
      { id: 'mochila', titulo: 'Preparar la mochila del gimnasio', nota: '', fecha: HOY, hora: null, estado: 'pendiente' },
      { id: 'mama', titulo: 'Llamar a mamá', nota: '', fecha: HOY, hora: '22:00', estado: 'pendiente' },
      { id: 'regalo', titulo: 'Comprar el regalo de Marta', nota: 'Algo de cerámica de la tienda de la plaza', fecha: '2026-12-12', hora: null, estado: 'pendiente' },
      { id: 'cena', titulo: 'Reservar la cena de Nochebuena', nota: '', fecha: '2026-12-15', hora: '13:00', estado: 'pendiente' },
      { id: 'itv', titulo: 'Pasar la ITV', nota: 'Llevar la ficha técnica', fecha: '2026-12-18', hora: '09:15', estado: 'pendiente' },
      { id: 'trastero', titulo: 'Ordenar el trastero', nota: '', fecha: '2026-12-05', hora: null, estado: 'no-terminada' },
      { id: 'dni', titulo: 'Renovar el DNI', nota: '', fecha: '2026-12-09', hora: '11:40', estado: 'hecha' },
      { id: 'informe', titulo: 'Enviar el informe trimestral', nota: '', fecha: '2026-12-08', hora: null, estado: 'hecha' },
    ],
    notas: {
      '2026-11-02': 'Primera semana con el reto de los pasos. Hoy, 9.000.',
      '2026-11-04': 'He dormido fatal. Café de más.',
      '2026-11-10': 'Llamada con la abuela. Está mejor de la cadera.',
      '2026-11-17': 'Semana tranquila. He empezado la novela que me dejó Ana.',
      '2026-11-19': 'Sin pantallas desde las once: tres días seguidos.',
      '2026-11-24': 'Médico a las nueve. Todo bien, a repetir en un año.',
      '2026-11-26': 'Cumpleaños de papá. Comida en casa de mis padres.',
      '2026-11-27': 'Viernes de recados: ITV pedida, DNI pedido.',
      '2026-12-01': 'Empiezo diciembre con ganas. He apuntado los regalos que faltan.',
      '2026-12-03': 'Día pesado en el trabajo. No he meditado y se ha notado.',
      '2026-12-04': 'Cena con los del equipo. Vuelta andando.',
      '2026-12-07': 'Primer día dejando el móvil fuera del dormitorio. Me ha costado dormirme, pero he leído casi una hora.',
      '2026-12-08': 'Festivo. Paseo largo por el río con Ana: 14.000 pasos sin darme cuenta.',
      '2026-12-10': 'Reunión larga por la mañana. A la vuelta he venido andando en vez de coger el metro y me ha venido bien para despejarme.',
    },
    hoja: null, avisos: [], plegado: {}, editando: null, creando: false,
    calDia: HOY, repaso: null, avisosActivos: false, enfoque: null,
  };
}
let S = inicial();
const H = (id) => S.habitos.find((h) => h.id === id) || S.archivados.find((h) => h.id === id);
const T = (id) => S.tareas.find((t) => t.id === id);

/* ======================= Piezas comunes ======================= */
function cabecera({ titulo = null, fecha = null } = {}) {
  return `<header class="cabecera">
    ${titulo ? `<h1 class="titulo-pantalla">${titulo}</h1>` : `<p class="fecha">${fecha}</p>`}
    <a class="icono-btn" href="#ajustes" aria-label="Ajustes">${svg('ajustes')}</a>
  </header>${estadoRed()}`;
}
function estadoRed() {
  if (S.conexion === 'sin') return `<div class="estado-red" role="status">${svg('nube')}<b>Sin conexión</b><span>${S.pendientes === 1 ? '1 cambio pendiente' : `${S.pendientes} cambios pendientes`}</span></div>`;
  if (S.conexion === 'sync') return `<div class="estado-red suave" role="status"><span class="giro" style="display:grid">${svg('sync')}</span>Sincronizando…</div>`;
  return '<div role="status" class="oculto"></div>';
}
function necesita(html, texto = 'Necesita conexión') {
  if (S.conexion !== 'sin') return html;
  return html.replace(/^<(\w+)/, '<$1 aria-disabled="true"') + `<span class="necesita">${texto}</span>`;
}
function barra(activa) {
  const tabs = [['hoy', 'Hoy', 'check'], ['tareas', 'Tareas', 'lista'], ['calendario', 'Calendario', 'cal'], ['diario', 'Diario', 'diario']];
  return `<nav class="barra" aria-label="Principal"><ul>${tabs.map(([id, txt, ic]) => {
    const off = id === 'calendario' && S.conexion === 'sin' && activa !== id;
    return `<li><a href="#${id}" ${activa === id ? 'aria-current="page"' : ''} ${off ? 'class="apagado" aria-disabled="true"' : ''}><i>${svg(ic, activa === id ? 2.4 : 2)}</i>${txt}${off ? '<span class="necesita-barra oculto">Necesita conexión</span>' : ''}</a></li>`;
  }).join('')}</ul></nav>`;
}
function avisos() {
  if (!S.avisos.length) return '';
  return `<div class="avisos">${S.avisos.map((a, i) => `<div class="aviso" role="alert"><p>${a.texto}</p>${a.accion ? `<button class="accion-aviso" data-acc="deshacer" data-i="${i}">${a.accion}</button>` : ''}<button class="icono-btn" aria-label="Cerrar aviso" data-acc="cerrar-aviso" data-i="${i}">${svg('cerrar', 2.2)}</button></div>`).join('')}</div>`;
}

/* ======================= Hoy ======================= */
function filaHabito(h) {
  const racha = `<span class="racha ${h.racha ? '' : 'cero'}" aria-label="${h.racha} ${h.racha === 1 ? 'día' : 'días'} de racha"><b>${h.racha}</b><span>${h.racha === 1 ? 'día' : 'días'}</span></span>`;
  if (S.variante === 'B') {
    return `<li class="baldosa ${h.hecho ? 'si' : ''}">
      <button class="abrir-b" data-acc="ficha" data-id="${h.id}" aria-haspopup="dialog"><span class="nombre">${h.nombre}</span>${racha}</button>
      <button class="marcar-b" data-acc="marcar" data-id="${h.id}" aria-pressed="${h.hecho}" aria-label="Marcar ${h.nombre}"><span class="circulo">${tick}</span></button>
    </li>`;
  }
  return `<li class="fila ${h.hecho ? 'si' : ''}">
    <button class="marcar" data-acc="marcar" data-id="${h.id}" aria-pressed="${h.hecho}" aria-label="Marcar ${h.nombre}"><span class="circulo">${tick}</span></button>
    <button class="abrir" data-acc="ficha" data-id="${h.id}" aria-haspopup="dialog"><span class="nombre">${h.nombre}</span>${racha}</button>
  </li>`;
}
function filaTarea(t, { conFecha = true } = {}) {
  if (S.editando === t.id) return `<li>${formTarea(t)}</li>`;
  const v = vencida(t);
  const meta = [
    v ? '<span class="etiqueta vencida">Vencida</span>' : '',
    t.estado === 'no-terminada' ? '<span class="etiqueta">No la terminaste</span>' : '',
    conFecha || v ? `<span>${corta(t.fecha)}${t.hora ? `, ${t.hora}` : ''}</span>` : t.hora ? `<span>${t.hora}</span>` : '',
  ].join('');
  return `<li class="tarea ${t.estado === 'hecha' ? 'hecha' : ''} ${v ? 'vencida' : ''}">
    <button class="tarea-marcar" data-acc="tarea" data-id="${t.id}" aria-pressed="${t.estado === 'hecha'}" aria-label="Marcar «${t.titulo}» como hecha"><span class="cuadro">${tick}</span></button>
    <button class="tarea-abrir" data-acc="editar-tarea" data-id="${t.id}" aria-label="Editar «${t.titulo}»"><strong>${t.titulo}</strong>${t.nota && S.vista === 'tareas' ? `<span class="tarea-nota">${t.nota}</span>` : ''}${meta ? `<span class="tarea-meta">${meta}</span>` : ''}</button>
  </li>`;
}
function pantallaHoy() {
  const hs = S.habitos, hechos = hs.filter((h) => h.hecho).length, total = hs.length, faltan = total - hechos;
  const deHoy = S.tareas.filter((t) => t.estado === 'pendiente' && (t.fecha <= HOY));
  let html = cabecera({ fecha: may(larga(HOY)) });
  if (!total) {
    html += `<section class="vacio">
      <h2>Empieza con un hábito</h2>
      <p>Elige algo pequeño que quieras hacer cada día. Lo marcarás aquí con un toque y verás crecer la racha.</p>
      <button class="btn amarillo ancho grande" data-acc="nuevo-habito">${svg('mas', 2.4)}Nuevo hábito</button>
      <p class="sugerencias">O empieza con uno de estos</p>
      <div class="chips">${['Beber 2 L de agua', 'Leer 10 minutos', 'Caminar 20 minutos', 'Dormir antes de las 12'].map((s) => `<button class="chip" data-acc="nuevo-habito" data-sug="${s}">${s}</button>`).join('')}</div>
    </section>`;
  } else {
    html += `<section class="marcador ${faltan === 0 ? 'completo' : ''}" aria-live="polite">
      <p class="cifra ${faltan === 0 ? 'chispa' : ''}" aria-label="${hechos} de ${total} hábitos hechos">${hechos}<span>/${total}</span></p>
      <div><p>${faltan === 0 ? '¡Día completo! Todos los hábitos, hechos.' : hechos === 0 ? 'Aún sin marcar ninguno.' : `Hechos hoy. ${faltan === 1 ? 'Queda 1' : `Quedan ${faltan}`}.`}</p>
      <div class="segmentos" aria-hidden="true">${hs.map((_, i) => `<i class="${i < hechos ? 'si' : ''}"></i>`).join('')}</div></div>
    </section>`;
    html += S.repasoHecho
      ? `<a class="repaso hecho" href="#repaso/fin"><span style="flex:1"><strong>El repaso de hoy ya está hecho</strong><small>${hechos} de ${total} cumplidos</small></span><span class="btn texto" style="color:var(--color-tinta-texto-2)">Ver</span></a>`
      : necesita(`<a class="repaso" href="#repaso"><span style="flex:1"><strong>Es hora del repaso</strong><small>Repasa tu día hábito a hábito en menos de un minuto.</small></span><span class="btn amarillo">Empezar</span></a>`, 'El repaso necesita conexión');
    html += `<ul class="${S.variante === 'B' ? 'baldosas' : 'filas'}" aria-label="Hábitos de hoy">${hs.map(filaHabito).join('')}</ul>`;
  }
  html += `<div class="seccion-titulo" style="margin-top:16px"><h2>Tareas de hoy</h2><a href="#tareas">Ver todas</a></div>`;
  html += deHoy.length
    ? `<ul class="grupo">${deHoy.map((t) => filaTarea(t, { conFecha: false })).join('')}</ul>`
    : `<div class="grupo"><p class="vacio-linea">Nada para hoy. <a href="#tareas/crear" style="text-decoration:underline;color:var(--color-texto)">Añadir una tarea</a></p></div>`;
  if (total || S.archivados.length) {
    html += `<div class="gestionar" style="margin-top:var(--espacio-bloque)">
      ${total ? `<button class="fila-nueva" data-acc="nuevo-habito">${svg('mas', 2.4)}Nuevo hábito</button>` : ''}
      ${S.archivados.length ? `<div class="plegable ${S.plegado.archivados ? 'abierto' : ''}">
        <button data-acc="plegar" data-id="archivados" aria-expanded="${!!S.plegado.archivados}"><span>Archivados<small>${S.archivados.length}</small></span>${svg('abajo')}</button>
        ${S.plegado.archivados ? `<ul class="grupo">${S.archivados.map((a) => `<li class="tarea" style="align-items:center;padding:6px 8px 6px 16px"><span style="flex:1"><strong style="font-weight:650">${a.nombre}</strong><span class="tarea-meta">${a.archivado}</span></span>${necesita(`<button class="btn suave compacto" data-acc="recuperar" data-id="${a.id}">Recuperar</button>`).replace('<span class="necesita">', '<span class="necesita" style="display:none">')}</li>`).join('')}</ul>` : ''}
      </div>` : ''}
    </div>`;
  }
  return { html, tab: 'hoy' };
}

/* ======================= Ficha / nuevo hábito ======================= */
const INIC = ['V', 'S', 'D', 'L', 'M', 'X', 'J', 'V', 'S', 'D', 'L', 'M', 'X', 'J'];
function hojaFicha(h, modo) {
  const cab = (titulo) => `<div class="asa"></div><div class="hoja-cabeza"><h2 id="hoja-titulo">${titulo}</h2><button class="icono-btn relleno" aria-label="Cerrar" data-acc="cerrar-hoja">${svg('cerrar', 2.4)}</button></div>`;
  if (modo === 'editar') {
    return `${cab('Editar hábito')}
      <form class="formulario" style="padding:0;margin-top:14px;background:none" onsubmit="return false">
        <label class="campo foco"><span>Nombre</span><input value="${esc(h.nombre)}" maxlength="60"></label>
        <label class="campo"><span>Descripción (opcional)</span><textarea rows="6" maxlength="280">${esc(h.desc)}</textarea><small class="campo-ayuda">Solo se ve en la ficha, no en la lista de Hoy.</small></label>
        <div class="acciones-form"><button class="btn amarillo" data-acc="guardar-habito" data-id="${h.id}">Guardar cambios</button><button class="btn suave" data-acc="modo" data-modo="ver">Cancelar</button></div>
      </form>`;
  }
  const dias = [...h.dias].map((d, i) => {
    const hoy = i === 13, c = hoy ? (h.hecho ? 'si hoy' : 'hoy') : d === '1' ? 'si' : '';
    return `<span class="dia ${c}"><i></i>${INIC[i]}</span>`;
  }).join('');
  let html = `${cab(h.nombre)}
    ${h.desc ? `<p class="desc">${h.desc}</p>` : '<p class="desc vacia">Sin descripción.</p>'}
    <div class="cifras"><div class="cifra-caja actual"><b>${h.racha}</b><span>${h.racha === 1 ? 'día' : 'días'} de racha</span></div><div class="cifra-caja"><b>${h.mejor}</b><span>tu mejor racha</span></div></div>
    <h3>Últimos 14 días</h3>
    <div class="dias" role="img" aria-label="${[...h.dias].filter((d) => d === '1').length} de los últimos 13 días hechos">${dias}</div>
    <p class="leyenda"><span><i style="background:var(--color-hecho)"></i>Hecho</span><span><i style="background:var(--color-superficie-2);box-shadow:inset 0 0 0 1.5px var(--color-linea)"></i>Sin hacer</span><span><i style="box-shadow:inset 0 0 0 2px var(--color-texto)"></i>Hoy</span></p>`;
  if (modo === 'borrar') {
    html += `<div class="confirmar" role="alertdialog" aria-labelledby="conf-t">
      <p id="conf-t"><b>¿Borrar «${h.nombre}»?</b></p>
      <p>Se borra con todo su historial y su racha de ${h.racha} días. No se puede deshacer.</p>
      <p>Si solo quieres dejarlo por un tiempo, archívalo: podrás recuperarlo.</p>
      <div class="acciones-form"><button class="btn peligro-lleno" style="flex:1" data-acc="borrar-ok" data-id="${h.id}">Borrar hábito</button><button class="btn suave" data-acc="modo" data-modo="ver">Cancelar</button></div>
    </div>`;
  } else {
    html += `<div class="acciones-hoja">
      <button class="accion" data-acc="modo" data-modo="editar">${svg('lapiz')}Editar</button>
      <button class="accion" data-acc="archivar" data-id="${h.id}">${svg('archivo')}Archivar</button>
      <button class="accion peligro" data-acc="modo" data-modo="borrar">${svg('papelera')}Borrar</button>
    </div>`;
  }
  return html;
}
function hojaNuevo(sug = '') {
  return `<div class="asa"></div><div class="hoja-cabeza"><h2 id="hoja-titulo">Nuevo hábito</h2><button class="icono-btn relleno" aria-label="Cerrar" data-acc="cerrar-hoja">${svg('cerrar', 2.4)}</button></div>
    <form class="formulario" style="padding:0;margin-top:14px;background:none" onsubmit="return false">
      <label class="campo foco"><span>Nombre</span><input value="${esc(sug)}" placeholder="Por ejemplo: Leer 20 minutos" maxlength="60"></label>
      <label class="campo"><span>Descripción (opcional)</span><textarea rows="3" placeholder="Cómo o para qué, por si un día lo olvidas" maxlength="280"></textarea></label>
      <p class="campo-ayuda">Aparecerá en Hoy para marcarlo cada día. Lo puedes archivar cuando quieras.</p>
      <button class="btn amarillo grande ancho" data-acc="crear-habito">Crear hábito</button>
    </form>`;
}

/* ======================= Vencidas al abrir ======================= */
function hojaVencidas() {
  const v = S.hoja, ids = v.ids, t = T(ids[v.i]), n = ids.length;
  const cuando = dif(t.fecha, HOY) === -1 ? `Vencía ayer${t.hora ? ` a las ${t.hora}` : ''}` : `Vencía el ${larga(t.fecha)}`;
  return `<div class="asa"></div>
    <div class="vencida-paso"><p id="hoja-titulo">${n === 1 ? 'Tienes una tarea vencida' : `Tareas vencidas: ${v.i + 1} de ${n}`}</p>
      ${n > 1 ? `<span class="puntos" aria-hidden="true">${ids.map((_, i) => `<i class="${i < v.i ? 'ya' : i === v.i ? 'ahora' : ''}"></i>`).join('')}</span>` : ''}</div>
    <div class="vencida-tarjeta"><strong>${t.titulo}</strong><span>${cuando}</span></div>
    <p class="pregunta">¿La terminaste?</p>
    <div class="botones-vencida">
      <button class="btn amarillo grande" data-acc="venc" data-r="si">Sí</button>
      <button class="btn suave grande" data-acc="venc" data-r="no">No la terminé</button>
      <button class="btn borde grande ancho2" data-acc="venc" data-r="todavia" aria-expanded="${!!v.reprogramar}">Todavía no</button>
    </div>
    ${v.reprogramar ? `<div class="reprogramar"><p>¿Para cuándo la dejas?</p><div class="chips">
      <button class="chip" data-acc="reprog" data-d="0">Hoy</button><button class="chip" data-acc="reprog" data-d="1">Mañana</button><button class="chip" data-acc="reprog" data-d="otro">Otro día</button></div></div>` : ''}
    <div style="text-align:center;margin-top:6px"><button class="btn texto" data-acc="cerrar-hoja">${n > 1 ? 'Ahora no, decidiré luego' : 'Ahora no'}</button></div>`;
}

/* ======================= Repaso ======================= */
function pantallaRepaso(paso) {
  const hs = S.habitos;
  if (paso === 'fin') {
    const res = S.respuestas || { agua: 'si', caminar: 'si', leer: 'si', meditar: 'saltar', ingles: 'si', pantallas: 'saltar' };
    const si = Object.values(res).filter((r) => r === 'si').length;
    return { sinBarra: true, html: `<div class="repaso-pantalla">
      <header class="cabecera"><span></span><a class="icono-btn relleno" href="#hoy" aria-label="Cerrar">${svg('cerrar', 2.4)}</a></header>
      <div class="repaso-cuerpo">
        <span class="chispa" style="width:64px;height:64px;border-radius:18px;background:var(--color-hecho);color:var(--color-hecho-texto);display:grid;place-items:center">${svg('check', 3)}</span>
        <h1 style="margin-top:8px">El repaso de hoy ya está hecho</h1>
        <p class="desc"><b style="color:var(--color-texto)">${si} de ${hs.length} cumplidos.</b> ${si === hs.length ? '¡Día perfecto!' : 'Mañana es otra oportunidad.'}</p>
        <div class="resultado">${hs.map((h) => `<span class="${res[h.id] === 'si' ? 'si' : ''}">${res[h.id] === 'si' ? svg('check', 3).replace('<svg', '<svg width="14" height="14"') : ''}${h.nombre}</span>`).join('')}</div>
      </div>
      <div class="repaso-botones"><a class="btn amarillo grande" href="#hoy">Volver a Hoy</a><button class="btn texto" data-acc="ir" data-a="#repaso/pregunta">Repetir el repaso</button></div>
    </div>` };
  }
  if (paso === 'pregunta') {
    const i = S.repasoI ?? 3, h = hs[i];
    return { sinBarra: true, html: `<div class="repaso-pantalla">
      <header class="cabecera"><span class="fecha">${i + 1} de ${hs.length}</span><a class="icono-btn relleno" href="#hoy" aria-label="Salir del repaso">${svg('cerrar', 2.4)}</a></header>
      <div class="segmentos" aria-hidden="true" style="margin-top:0">${hs.map((_, j) => `<i class="${j < i ? 'si' : ''}" ${j === i ? 'style="background:var(--color-texto)"' : ''}></i>`).join('')}</div>
      <div class="repaso-cuerpo">
        <p class="antetitulo">¿Has cumplido hoy…?</p>
        <h1>${h.nombre}</h1>
        ${h.desc ? `<p class="desc">${h.desc}</p>` : ''}
      </div>
      ${necesita(`<div class="repaso-botones"><button class="btn amarillo grande" data-acc="responder" data-r="si">Sí, cumplido</button><button class="btn suave grande" data-acc="responder" data-r="saltar">Saltar</button></div>`, 'El repaso necesita conexión')}
    </div>` };
  }
  return { sinBarra: true, negro: true, html: `<div class="repaso-pantalla repaso-negro">
    <header class="cabecera"><span></span><a class="icono-btn" href="#hoy" aria-label="Cerrar">${svg('cerrar', 2.4)}</a></header>
    <div class="repaso-cuerpo">
      <p class="antetitulo">${may(larga(HOY))}</p>
      <h1>Es hora del repaso</h1>
      <p class="desc">Repasa tu día hábito a hábito. Son ${hs.length} preguntas y no llega a un minuto.</p>
      <ul class="lista-repaso">${hs.map((h) => `<li><i></i>${h.nombre}</li>`).join('')}</ul>
    </div>
    <div class="repaso-botones"><a class="btn amarillo grande" href="#repaso/pregunta" data-acc="empezar-repaso">Empezar</a><a class="btn texto" href="#hoy" style="color:var(--color-tinta-texto-2)">Ahora no</a></div>
  </div>` };
}

/* ======================= Tareas ======================= */
function formTarea(t) {
  const nueva = !t;
  t = t || { titulo: '', nota: '', fecha: HOY, hora: null };
  const n = dif(t.fecha, HOY);
  return `<form class="formulario en-linea" onsubmit="return false" aria-label="${nueva ? 'Nueva tarea' : 'Editar tarea'}">
    <label class="campo foco"><span>Título</span><input value="${esc(t.titulo)}" placeholder="Qué hay que hacer" maxlength="80"></label>
    <label class="campo"><span>Nota (opcional)</span><input value="${esc(t.nota)}" placeholder="Un detalle que no quieras olvidar" maxlength="200"></label>
    <div class="campo"><span>Fecha</span><div class="chips">
      <button class="chip" aria-pressed="${n === 0}">Hoy</button><button class="chip" aria-pressed="${n === 1}">Mañana</button>
      <button class="chip" aria-pressed="${n > 1 || n < 0}">${n > 1 || n < 0 ? corta(t.fecha) : 'Otro día'}</button><button class="chip">Sin fecha</button></div></div>
    <label class="campo"><span>Hora (opcional)</span><input value="${t.hora || ''}" placeholder="Sin hora" inputmode="numeric" style="max-width:140px"></label>
    <div class="acciones-form"><button class="btn amarillo" data-acc="guardar-tarea">${nueva ? 'Añadir tarea' : 'Guardar'}</button><button class="btn suave" data-acc="cancelar-tarea">Cancelar</button>
      ${nueva ? '' : `<button class="icono-btn empuja" style="color:var(--color-peligro)" aria-label="Eliminar tarea" data-acc="eliminar-tarea" data-id="${t.id}">${svg('papelera')}</button>`}</div>
  </form>`;
}
function pantallaTareas() {
  const pend = S.tareas.filter((t) => t.estado === 'pendiente').sort((a, b) => (a.fecha + (a.hora || '99')).localeCompare(b.fecha + (b.hora || '99')));
  const venc = pend.filter(vencida), hoy = pend.filter((t) => !vencida(t) && t.fecha === HOY), prox = pend.filter((t) => t.fecha > HOY);
  const nofin = S.tareas.filter((t) => t.estado === 'no-terminada'), hechas = S.tareas.filter((t) => t.estado === 'hecha');
  let html = cabecera({ titulo: 'Tareas' });
  html += S.creando ? `<div style="margin-top:12px">${formTarea(null)}</div>`
    : `<div class="nueva-tarea"><input placeholder="Añadir tarea…" aria-label="Nueva tarea" data-acc="crear-tarea" readonly><button class="btn amarillo compacto" data-acc="crear-tarea">${svg('mas', 2.6)}Añadir</button></div>`;
  const grupo = (titulo, lista, cls = '') => lista.length ? `<div class="seccion-titulo ${cls}"><h2>${titulo}</h2><span>${lista.length}</span></div><ul class="grupo">${lista.map((t) => filaTarea(t)).join('')}</ul>` : '';
  if (!pend.length) {
    html += `<div class="vacio" style="margin-top:12px;text-align:center"><span style="width:56px;height:56px;border-radius:16px;background:var(--color-hecho);color:var(--color-hecho-texto);display:inline-grid;place-items:center">${svg('check', 3).replace('<svg', '<svg width="30" height="30"')}</span><h2 style="margin-top:12px">Nada pendiente. ¡Bien hecho!</h2><p>Lo que añadas aparecerá aquí, ordenado por fecha.</p></div>`;
  } else {
    html += grupo('Vencidas', venc, 'peligro') + grupo('Hoy', hoy) + grupo('Próximos días', prox);
  }
  const pleg = (id, titulo, lista) => lista.length ? `<div class="plegable ${S.plegado[id] ? 'abierto' : ''}"><button data-acc="plegar" data-id="${id}" aria-expanded="${!!S.plegado[id]}"><span>${titulo}<small>${lista.length}</small></span>${svg('abajo')}</button>${S.plegado[id] ? `<ul class="grupo">${lista.map((t) => filaTarea(t)).join('')}</ul>` : ''}</div>` : '';
  html += `<div style="margin-top:var(--espacio-bloque)">${pleg('nofin', 'No finalizadas', nofin)}${pleg('hechas', 'Completadas recientemente', hechas)}</div>`;
  return { html, tab: 'tareas' };
}

/* ======================= Calendario ======================= */
function pantallaCalendario() {
  let html = cabecera({ titulo: 'Calendario' });
  html += `<div class="mes-cabeza"><button class="icono-btn relleno" aria-label="Mes anterior">${svg('atras', 2.4)}</button><h2>Diciembre de 2026</h2><button class="icono-btn relleno" aria-label="Mes siguiente">${svg('adelante', 2.4)}</button></div>`;
  const celdas = ['<span></span>']; // el 1 de diciembre de 2026 es martes
  for (let d = 1; d <= 31; d++) {
    const f = `2026-12-${String(d).padStart(2, '0')}`;
    const ts = S.tareas.filter((t) => t.fecha === f && t.estado === 'pendiente');
    const nota = !!S.notas[f];
    const cls = [f < HOY ? 'pasado' : '', f === HOY ? 'hoy' : ''].join(' ');
    const etiqueta = `${may(larga(f))}${ts.length ? `, ${ts.length} ${ts.length === 1 ? 'tarea' : 'tareas'}` : ''}${nota ? ', con nota' : ''}`;
    celdas.push(`<button class="celda ${cls}" data-acc="cal-dia" data-f="${f}" ${S.calDia === f ? 'aria-current="date"' : ''} aria-label="${etiqueta}">${d}<span class="marcas">${ts.length ? `<i class="t ${ts.some(vencida) ? 'venc' : ''}"></i>` : ''}${nota ? '<i class="n"></i>' : ''}</span></button>`);
  }
  html += `<div class="mes"><div class="mes-dias">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<span>${d}</span>`).join('')}</div><div class="mes-rejilla">${celdas.join('')}</div>
    <p class="leyenda" style="padding:4px 8px 0"><span><i style="background:var(--color-hecho);width:14px"></i>Tareas</span><span><i style="background:var(--color-peligro);width:14px"></i>Vencidas</span><span><i style="border:2px solid currentColor;border-radius:50%"></i>Nota del diario</span></p>
    ${S.conexion === 'sin' ? `<div class="bloqueo" role="status">${svg('nube')}<strong>Necesita conexión</strong><p>El calendario se carga del servidor. Vuelve cuando tengas conexión; Hoy, Tareas y Diario siguen funcionando.</p></div>` : ''}
  </div>`;
  if (S.conexion !== 'sin' && S.calDia) {
    const f = S.calDia, ts = S.tareas.filter((t) => t.fecha === f && t.estado !== 'hecha');
    html += `<section class="dia-lista"><h2>${may(larga(f))}</h2>
      ${ts.length ? `<ul class="grupo">${ts.map((t) => filaTarea(t, { conFecha: false })).join('')}</ul>` : '<div class="grupo"><p class="vacio-linea">Sin tareas este día.</p></div>'}
      <div class="nueva-tarea" style="margin-top:8px"><input placeholder="Añadir tarea para este día…" aria-label="Nueva tarea para este día" readonly><button class="btn suave compacto">${svg('mas', 2.6)}Añadir</button></div>
      <a class="nota-dia" href="#diario/dia-${f}"><b>Diario</b>${S.notas[f] ? S.notas[f] : '<span style="color:var(--color-texto-2)">Escribir una nota para este día…</span>'}</a>
    </section>`;
  }
  return { html, tab: 'calendario' };
}

/* ======================= Diario =======================
   Igual que el Diario de la app: semana de lunes a domingo, solo días con nota (hoy siempre),
   nunca días futuros. Al entrar, hoy abierto para escribir. Rutas:
   #diario                     hoy abierto            #diario/dia-AAAA-MM-DD   un día abierto
   #diario/semana              semana actual          #diario/semana-AAAA-MM-DD semana de ese lunes
   #diario/anteriores          notas anteriores       #diario/teclado, #diario/larga  escribiendo */
const LUNES = '2026-12-07';
const lunesDe = (f) => { const d = fd(f).getUTCDay(); return suma(f, d === 0 ? -6 : 1 - d); };
const fechaDia = (f) => may(larga(f));
const rangoSemana = (l) => {
  const a = fd(l), b = fd(suma(l, 6));
  return a.getUTCMonth() === b.getUTCMonth()
    ? `Del ${a.getUTCDate()} al ${b.getUTCDate()} de ${MES[b.getUTCMonth()]}`
    : `Del ${a.getUTCDate()} de ${MES[a.getUTCMonth()]} al ${b.getUTCDate()} de ${MES[b.getUTCMonth()]}`;
};
const escritas = {}; // lo escrito en el prototipo sobrevive al cambiar de vista
const NOTA_LARGA = `Reunión larga por la mañana. A la vuelta he venido andando en vez de coger el metro y me ha venido bien para despejarme.

En la reunión se ha decidido por fin lo del cambio de equipo. Me quedo donde estoy hasta marzo y después paso con Lucía al proyecto nuevo. No sé si me alegro o no: me gusta lo que hago ahora, pero llevo dos años con lo mismo y se nota que me cuesta arrancar por las mañanas.

Comida rápida en la oficina. He vuelto a comer delante del ordenador, que es justo lo que me propuse dejar de hacer en noviembre. Mañana bajo a la plaza aunque sea veinte minutos.

Por la tarde, el informe. Lo he dejado casi terminado y lo envío mañana a primera hora. Ana me ha escrito para lo del sábado: cena en su casa con los de siempre. Le he dicho que sí y que llevo el postre.

Al llegar a casa he meditado diez minutos, con la app. Me ha costado concentrarme al principio, pero luego bien. He notado que cuando medito antes de cenar duermo mejor; voy a intentar que sea a esa hora.

Pendiente para el finde: comprar el regalo de Marta en la tienda de cerámica de la plaza, ordenar el armario y llamar a la abuela.

Esta noche, nada de pantallas: quiero terminar el libro antes del finde`;

function semanaDe(lunes) {
  const fin = lunes === LUNES ? HOY : suma(lunes, 6);
  const dias = [];
  for (let f = lunes; f <= fin; f = suma(f, 1)) if (f === HOY || (S.notas[f] || '').trim()) dias.push(f);
  return dias;
}
function pantallaDiario(est) {
  if (est === 'anteriores') return diarioAnteriores();
  if (est.startsWith('semana')) return diarioSemana(est === 'semana' ? LUNES : est.slice(7));
  const f = est.startsWith('dia-') ? est.slice(4) : HOY;
  return diarioDia(f);
}
function diarioSemana(lunes) {
  const actual = lunes === LUNES, dias = semanaDe(lunes), ant = suma(lunes, -7), sig = suma(lunes, 7);
  let html = cabecera({ titulo: 'Diario' });
  html += `<div class="diario-acciones"><a class="btn texto" href="#diario/anteriores">Ver notas anteriores</a></div>`;
  html += `<div class="semana-cabeza"><a class="icono-btn relleno" href="#diario/semana-${ant}" aria-label="Semana anterior">${svg('atras', 2.4)}</a>
    <p>${actual ? 'Esta semana' : `Semana del ${fd(lunes).getUTCDate()} de ${MES[fd(lunes).getUTCMonth()]}`}<small>${rangoSemana(lunes)}</small></p>
    ${actual ? `<span class="icono-btn relleno" role="link" aria-label="Semana siguiente" aria-disabled="true">${svg('adelante', 2.4)}</span>`
      : `<a class="icono-btn relleno" href="#diario/${sig === LUNES ? 'semana' : `semana-${sig}`}" aria-label="Semana siguiente">${svg('adelante', 2.4)}</a>`}</div>`;
  html += dias.length
    ? `<ul class="semana-texto">${dias.map((f) => {
      const hoy = f === HOY, txt = S.notas[f] || '';
      return `<li><a class="dia-leer ${hoy ? 'hoy' : ''}" href="#diario/dia-${f}" aria-label="Abrir el ${larga(f)}">
        <span class="fecha-dia">${hoy ? `Hoy, ${larga(f)}` : fechaDia(f)}</span>
        <span class="texto-dia ${txt ? '' : 'vacia'}">${txt ? esc(txt) : 'Escribe aquí…'}</span></a></li>`;
    }).join('')}</ul>`
    : '<p class="sin-notas">Esta semana no tiene notas.</p>';
  return { html, tab: 'diario', papel: true };
}
function diarioAnteriores() {
  const semanas = {};
  for (const [f, t] of Object.entries(S.notas)) if (f < LUNES && t.trim()) (semanas[lunesDe(f)] ||= []).push(f);
  const lista = Object.keys(semanas).sort().reverse();
  let html = `<header class="cabecera"><a class="volver" href="#diario/semana">${svg('atras', 2.4)}Esta semana</a></header><h1 class="titulo-pantalla">Notas anteriores</h1>`;
  html += `<ul class="semanas-lista">${lista.map((l) => {
    const dias = semanas[l].sort(), n = dias.length;
    return `<li><a href="#diario/semana-${l}"><strong>${rangoSemana(l)}</strong><span>${n} ${n === 1 ? 'día' : 'días'} con nota. ${esc(S.notas[dias[0]].replace(/\s+/g, ' '))}</span></a></li>`;
  }).join('')}</ul>`;
  return { html, tab: 'diario', papel: true };
}
function diarioDia(f) {
  const volver = `#diario/${lunesDe(f) === LUNES ? 'semana' : `semana-${lunesDe(f)}`}`;
  let html = `<header class="dia-cabeza"><a class="icono-btn" href="${volver}" aria-label="Ver la semana">${svg('atras', 2.4)}</a>
    <div><h1>${fechaDia(f)}</h1><span class="estado-guardado" role="status" aria-live="polite"></span></div></header>`;
  if (f > HOY) {
    html += `<div class="no-llega"><strong>Aún no ha llegado</strong><p>Podrás escribir la nota de este día cuando llegue.</p><a class="btn suave" href="#diario">Escribir la de hoy</a></div>`;
  } else {
    // Campo que crece con el texto y, debajo, el hueco hasta el final de la pantalla: tocarlo escribe al final.
    html += `<div class="dia-escribir"><textarea class="dia-campo" data-f="${f}" rows="1" maxlength="10000" aria-label="Nota del ${larga(f)}" placeholder="Escribe aquí…">${esc(S.notas[f] || '')}</textarea><div class="dia-hueco" aria-hidden="true"></div></div>`;
    html += `<div class="teclado-sim" aria-hidden="true">
      <div class="accesorios"><span class="flecha">${svg('abajo', 2.2).replace('<svg', '<svg style="rotate:180deg"')}</span><span class="flecha">${svg('abajo', 2.2)}</span><button class="ok" tabindex="-1" data-tecla="ok">${svg('check', 3)}</button></div>
      <div class="teclado"><div class="sugeridas"><span>«finde»</span><span>fin</span><span>finde.</span></div>
      <div class="fila-t">${'qwertyuiop'.split('').map((k) => `<i data-tecla="${k}">${k}</i>`).join('')}</div>
      <div class="fila-t">${'asdfghjklñ'.split('').map((k) => `<i data-tecla="${k}">${k}</i>`).join('')}</div>
      <div class="fila-t"><i class="mod">⇧</i>${'zxcvbnm'.split('').map((k) => `<i data-tecla="${k}">${k}</i>`).join('')}<i class="mod" data-tecla="borrar">⌫</i></div>
      <div class="fila-t"><i class="mod">123</i><i class="mod">☺</i><i class="esp" data-tecla=" ">espacio</i><i class="mod" style="flex:2.4;max-width:none" data-tecla="intro">intro</i></div></div></div>`;
  }
  return { html, tab: 'diario', papel: true, dia: f };
}

/* --- Teclado y cursor ---
   Simula Safari de iOS como app de pantalla de inicio: el teclado no encoge la página (innerHeight
   no cambia); lo que encoge es visualViewport. Aquí altoVisible() hace de visualViewport.height. */
const altoTeclado = () => { const cs = getComputedStyle(document.documentElement); return parseFloat(cs.getPropertyValue('--teclado')) + parseFloat(cs.getPropertyValue('--accesorios')); };
const tecladoAbierto = () => document.body.classList.contains('teclado-abierto');
const altoVisible = () => innerHeight - (tecladoAbierto() ? altoTeclado() : 0);

/** Posición del cursor de un textarea en la ventana (copia invisible con el mismo texto hasta el cursor). */
function rectCursor(ta) {
  const cs = getComputedStyle(ta), m = document.createElement('div');
  for (const p of ['fontFamily', 'fontSize', 'fontWeight', 'fontStretch', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing', 'textIndent', 'textTransform', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'boxSizing']) m.style[p] = cs[p];
  Object.assign(m.style, { position: 'absolute', top: '0', left: '-9999px', visibility: 'hidden', whiteSpace: 'pre-wrap', overflowWrap: 'break-word', width: `${ta.offsetWidth}px` });
  m.textContent = ta.value.slice(0, ta.selectionEnd);
  const marca = document.createElement('span'); marca.textContent = '​'; m.appendChild(marca);
  document.body.appendChild(m);
  const lh = parseFloat(cs.lineHeight), top = ta.getBoundingClientRect().top + marca.offsetTop - ta.scrollTop;
  m.remove();
  return { top, bottom: top + lh, lh };
}
/** Mantiene la línea del cursor entre la cabecera y 2 líneas por encima del teclado. */
function mantenerCursor() {
  const ta = document.querySelector('.dia-campo');
  if (!ta || document.activeElement !== ta) return;
  const c = rectCursor(ta);
  const limiteAbajo = altoVisible() - 2 * c.lh;
  const limiteArriba = document.querySelector('.dia-cabeza').getBoundingClientRect().bottom + 14;
  if (c.bottom > limiteAbajo) window.scrollBy(0, c.bottom - limiteAbajo);
  else if (c.top < limiteArriba) window.scrollBy(0, c.top - limiteArriba);
}
/** El campo crece con el texto, sin desplazamiento interno, y sin que el documento salte. */
function ajustarAlto(ta) {
  const y = window.scrollY;
  ta.style.height = 'auto';
  ta.style.height = `${ta.scrollHeight}px`;
  window.scrollTo(0, y);
}
let tGuardado;
function guardando(ta) {
  const st = document.querySelector('.estado-guardado');
  st.textContent = 'Guardando…';
  clearTimeout(tGuardado);
  tGuardado = setTimeout(() => { st.textContent = 'Guardado'; }, 900);
  S.notas[ta.dataset.f] = escritas[ta.dataset.f] = ta.value;
}
function abrirTeclado(abrir) {
  document.body.classList.toggle('teclado-abierto', abrir);
  document.getElementById('sim-inicio').classList.toggle('claro', !abrir);
}
function montarDiario(r, est) {
  const ta = document.querySelector('.dia-campo');
  if (!ta) return;
  ajustarAlto(ta);
  // En iOS el teclado tarda ~250 ms en subir: se recoloca al empezar y otra vez al terminar (visualViewport «resize»).
  ta.addEventListener('focus', () => { abrirTeclado(true); ajustarAlto(ta); mantenerCursor(); });
  document.querySelector('.teclado-sim').addEventListener('transitionend', () => { if (tecladoAbierto()) mantenerCursor(); });
  ta.addEventListener('blur', () => { abrirTeclado(false); ajustarAlto(ta); });
  ta.addEventListener('input', () => { ajustarAlto(ta); mantenerCursor(); guardando(ta); });
  const hueco = document.querySelector('.dia-hueco');
  hueco.addEventListener('pointerdown', (e) => e.preventDefault());
  hueco.addEventListener('click', () => {
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(ta.value.length, ta.value.length);
    mantenerCursor();
  });
  const sim = document.querySelector('.teclado-sim');
  sim.addEventListener('pointerdown', (e) => e.preventDefault()); // tocar el teclado no quita el foco
  sim.addEventListener('click', (e) => {
    const k = e.target.closest('[data-tecla]')?.dataset.tecla;
    if (!k) return;
    if (k === 'ok') { ta.blur(); return; }
    const a = ta.selectionStart, b = ta.selectionEnd;
    if (k === 'borrar') ta.setRangeText('', a === b ? Math.max(0, a - 1) : a, b, 'end');
    else ta.setRangeText(k === 'intro' ? '\n' : k, a, b, 'end');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
  if (est === 'teclado' || est === 'larga') {
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(ta.value.length, ta.value.length);
    mantenerCursor();
    document.querySelector('.estado-guardado').textContent = est === 'teclado' ? 'Guardando…' : 'Guardado';
  }
}
document.addEventListener('selectionchange', mantenerCursor);
window.__rectCursor = rectCursor; window.__altoVisible = altoVisible;

/* ======================= Ajustes ======================= */
function pantallaAjustes() {
  const off = S.conexion === 'sin';
  let html = `<header class="cabecera"><a class="volver" href="#hoy">${svg('atras', 2.4)}Hoy</a></header><h1 class="titulo-pantalla">Ajustes</h1>${estadoRed()}`;
  html += `<section class="tarjeta"><h2>Cuenta</h2><p class="correo">alex.garcia@correo.es</p><button class="btn suave ancho" data-acc="sesion">${svg('salir')}Cerrar sesión</button></section>`;
  html += `<section class="tarjeta"><h2>Repaso diario</h2>
    <div class="ajuste"><span>Proponer el repaso cada día<small>Aparece en Hoy a partir de la hora que elijas.</small></span><button class="interruptor" role="switch" aria-checked="true" aria-label="Proponer el repaso cada día" ${off ? 'aria-disabled="true"' : ''}><i></i></button></div>
    <div class="ajuste"><span>A partir de las</span><button class="hora" ${off ? 'aria-disabled="true"' : ''}>21:30</button></div>
    <div class="ajuste"><span>Zona horaria</span><button class="hora" ${off ? 'aria-disabled="true"' : ''}>Madrid</button></div>
    ${off ? '<span class="necesita" style="margin:4px 0 0;text-align:left">Necesita conexión para cambiarlo</span>' : ''}</section>`;
  html += `<section class="tarjeta"><h2>Avisos</h2><p>Un aviso en este iPhone cuando sea la hora del repaso.</p>
    ${S.avisosActivos
      ? `<p class="estado-ok">${svg('ok')}Avisos activados en este dispositivo</p><div class="botones-fila">${necesita(`<button class="btn suave">${svg('campana')}Enviar aviso de prueba</button>`)}</div><button class="btn texto" style="margin-top:2px;padding-left:0" ${off ? 'aria-disabled="true"' : ''}>Desactivar avisos</button>`
      : necesita(`<button class="btn amarillo ancho">${svg('campana')}Activar avisos</button>`)}</section>`;
  html += `<section class="tarjeta"><h2>Copia de seguridad</h2>
    <div class="recordatorio">${svg('aviso').replace('<svg', '<svg width="20" height="20" style="flex-shrink:0"')}Hace más de un mes de tu última copia. Te recomendamos hacer una nueva.</div>
    <p>Última copia: 2 de noviembre. Se descarga un archivo que puedes guardar en Archivos o iCloud.</p>
    <div class="botones-fila">${necesita(`<button class="btn negro">${svg('descarga')}Exportar copia</button>`)}${necesita(`<button class="btn suave">${svg('subida')}Traer datos</button>`)}</div>
    <p class="campo-ayuda" style="margin-top:8px">Traer datos solo añade lo que falte; no borra nada.</p></section>`;
  html += `<section class="tarjeta peligro"><h2>Zona peligrosa</h2><p>Se borran tu cuenta, hábitos, historial, tareas y notas. No se puede deshacer.</p>${necesita('<button class="btn peligro ancho">Borrar mi cuenta</button>')}</section>`;
  return { html, tab: null };
}
function hojaSesion() {
  return `<div class="asa"></div><div class="hoja-cabeza"><h2 id="hoja-titulo">¿Cerrar sesión?</h2><button class="icono-btn relleno" aria-label="Cerrar" data-acc="cerrar-hoja">${svg('cerrar', 2.4)}</button></div>
    <div class="confirmar" style="background:var(--color-hecho);color:var(--color-hecho-texto)"><p><b>Hay ${S.pendientes} cambios sin enviar.</b></p><p>Se quedan guardados en este iPhone y se enviarán cuando vuelvas a entrar con esta misma cuenta. Con otra cuenta no se mezclan.</p></div>
    <div class="repaso-botones" style="margin-top:14px"><button class="btn negro grande" data-acc="ir" data-a="#entrar">Cerrar sesión</button><button class="btn suave grande" data-acc="cerrar-hoja">Cancelar</button></div>`;
}

/* ======================= Entrar y error ======================= */
function pantallaEntrar(err) {
  return { sinBarra: true, html: `<div class="entrar">
    <div class="marca"><span class="logo"><i>${svg('check', 3)}</i></span><h1>Mis Hábitos</h1><p>Tus hábitos y tareas del día, a un toque.</p></div>
    <form class="formulario" onsubmit="return false">
      <label class="campo"><span>Correo</span><input type="email" value="alex.garcia@correo.es" autocomplete="email" ${err ? 'style="border-color:var(--color-peligro)"' : ''}></label>
      <label class="campo"><span>Contraseña</span><input type="password" value="contraseña" autocomplete="current-password" ${err ? 'style="border-color:var(--color-peligro)"' : ''}></label>
      ${err ? '<p class="error-campo" role="alert">Correo o contraseña incorrectos.</p>' : ''}
      <button class="btn amarillo grande" data-acc="ir" data-a="#hoy">Entrar</button>
      <p class="separador">o</p>
      <button class="btn suave">Enviarme un enlace</button>
    </form>
    <p class="pie-entrar"><button class="btn texto">¿No tienes cuenta? Regístrate</button></p>
  </div>` };
}
function pantallaError() {
  return { tab: 'hoy', html: `${cabecera({ fecha: may(larga(HOY)) })}<div class="error-pantalla" role="alert">
    <span class="icono-error">${svg('aviso')}</span>
    <h1>Algo ha fallado al cargar esta pantalla</h1>
    <p>Tus datos están a salvo. Vuelve a intentarlo; si sigue fallando, espera unos minutos.</p>
    <div class="repaso-botones"><button class="btn amarillo grande" data-acc="ir" data-a="#hoy">Reintentar</button><a class="btn suave grande" href="#tareas">Ir a Tareas</a></div>
  </div>` };
}

/* ======================= Rutas y estados ======================= */
function preparar(pant, est) {
  S = inicial();
  S.vista = pant;
  const ficha = (modo) => { S.hoja = { tipo: 'ficha', id: 'pantallas', modo }; };
  switch (`${pant}/${est || ''}`) {
    case 'abrir/vencidas-1': S.hoja = { tipo: 'vencidas', ids: ['gas'], i: 0 }; S.vista = 'hoy'; break;
    case 'abrir/vencidas-3':
    case 'abrir/vencidas-3-reprogramar':
      S.tareas.push({ id: 'biblio', titulo: 'Devolver el libro a la biblioteca', nota: '', fecha: '2026-12-08', hora: null, estado: 'pendiente' },
        { id: 'taller', titulo: 'Pedir cita en el taller', nota: '', fecha: '2026-12-09', hora: '10:00', estado: 'pendiente' });
      S.hoja = { tipo: 'vencidas', ids: ['gas', 'biblio', 'taller'], i: est.endsWith('reprogramar') ? 1 : 0, reprogramar: est.endsWith('reprogramar') };
      if (est.endsWith('reprogramar')) T('gas').estado = 'hecha';
      S.vista = 'hoy'; break;
    case 'hoy/completo': S.habitos.forEach((h) => { if (!h.hecho) { h.hecho = true; h.racha++; } }); S.repasoHecho = true; break;
    case 'hoy/vacio': S.habitos = []; S.archivados = []; S.tareas = []; break;
    case 'hoy/sin-conexion': S.conexion = 'sin'; S.pendientes = 3; break;
    case 'hoy/sincronizando': S.conexion = 'sync'; break;
    case 'hoy/descartado': S.avisos = [{ texto: 'Se descartó un cambio: la tarea «Recoger el paquete» se había borrado en otro dispositivo.' }]; break;
    case 'hoy/archivados': S.plegado.archivados = true; S.enfoque = '.gestionar'; break;
    case 'hoy-b/': S.variante = 'B'; S.vista = 'hoy'; break;
    case 'ficha/': ficha('ver'); S.vista = 'hoy'; break;
    case 'ficha/editar': ficha('editar'); S.vista = 'hoy'; break;
    case 'ficha/borrar': ficha('borrar'); S.vista = 'hoy'; break;
    case 'ficha/archivado': {
      const h = S.habitos.pop(); S.archivados.unshift({ ...h, archivado: 'Archivado hoy' }); S.vista = 'hoy';
      S.avisos = [{ texto: '«Sin pantallas tras las 23:00» archivado.', accion: 'Deshacer' }]; break;
    }
    case 'nuevo-habito/': S.hoja = { tipo: 'nuevo' }; S.vista = 'hoy'; break;
    case 'tareas/crear': S.creando = true; break;
    case 'tareas/editar': S.editando = 'regalo'; S.enfoque = '.formulario.en-linea'; break;
    case 'tareas/vacia': S.tareas = S.tareas.filter((t) => t.estado !== 'pendiente'); break;
    case 'tareas/plegables': S.plegado.nofin = S.plegado.hechas = true; S.enfoque = '.plegable'; break;
    case 'calendario/dia': S.calDia = '2026-12-07'; S.enfoque = '.dia-lista'; break;
    case 'calendario/sin-conexion': S.conexion = 'sin'; S.pendientes = 3; break;
    case 'diario/teclado': S.notas[HOY] += '\nEsta noche, nada de pantallas: quiero terminar el libro antes del finde'; break;
    case 'diario/larga': S.notas[HOY] = NOTA_LARGA; break;
    case 'ajustes/avisos': S.avisosActivos = true; break;
    case 'ajustes/sin-conexion': S.conexion = 'sin'; S.pendientes = 3; S.avisosActivos = true; break;
    case 'ajustes/cerrar-sesion': S.conexion = 'sin'; S.pendientes = 3; S.hoja = { tipo: 'sesion' }; break;
    case 'repaso/sin-conexion': S.conexion = 'sin'; break;
  }
}
function render() {
  const pant = S.vista;
  let r;
  if (pant === 'hoy' || pant === 'ficha' || pant === 'nuevo-habito' || pant === 'abrir' || pant === 'hoy-b') r = pantallaHoy();
  else if (pant === 'repaso') r = pantallaRepaso(S.paso);
  else if (pant === 'tareas') r = pantallaTareas();
  else if (pant === 'calendario') r = pantallaCalendario();
  else if (pant === 'diario') r = pantallaDiario(S.paso || '');
  else if (pant === 'ajustes') r = pantallaAjustes();
  else if (pant === 'entrar') r = pantallaEntrar(S.paso === 'error');
  else if (pant === 'error') r = pantallaError();
  else r = pantallaHoy();

  let hoja = '';
  if (S.hoja) {
    const cuerpo = S.hoja.tipo === 'ficha' ? hojaFicha(H(S.hoja.id), S.hoja.modo) : S.hoja.tipo === 'nuevo' ? hojaNuevo(S.hoja.sug) : S.hoja.tipo === 'vencidas' ? hojaVencidas() : hojaSesion();
    hoja = `<div class="velo" data-acc="cerrar-hoja"></div><section class="hoja" role="dialog" aria-modal="true" aria-labelledby="hoja-titulo">${cuerpo}</section>`;
  }
  const esRepaso = pant === 'repaso' || pant === 'entrar';
  const contenido = esRepaso ? r.html : `<main class="pantalla ${r.sinBarra ? 'sin-barra' : ''}">${r.html}</main>`;
  document.getElementById('raiz').innerHTML = (esRepaso ? '' : '<div class="franja-sup" aria-hidden="true"></div>') + contenido + (r.sinBarra ? '' : barra(r.tab)) + avisos() + hoja;
  document.body.style.background = r.negro ? 'var(--color-tinta)' : '';
  document.body.classList.toggle('papel', !!r.papel);
  document.body.classList.remove('teclado-abierto');
  document.getElementById('sim-estado').classList.toggle('claro-sobre', !!r.negro);
  document.getElementById('sim-inicio').classList.toggle('claro', !r.sinBarra || !!r.negro);
  if (S.enfoque) { const el = document.querySelector(S.enfoque); S.enfoque = null; if (el) el.scrollIntoView({ block: 'center' }); }
  else window.scrollTo(0, 0);
  if (pant === 'diario') montarDiario(r, S.paso || '');
}
function ruta() {
  const [pant = 'hoy', est = ''] = location.hash.replace(/^#/, '').split('/');
  preparar(pant || 'hoy', est);
  if (pant === 'diario' && !['teclado', 'larga'].includes(est)) Object.assign(S.notas, escritas);
  S.paso = est;
  render();
}
window.addEventListener('hashchange', ruta);

/* ======================= Interacción ======================= */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-acc]');
  if (!el || el.getAttribute('aria-disabled') === 'true') return;
  const id = el.dataset.id, acc = el.dataset.acc;
  const enfoque = (sel) => { S.enfoque = sel; };
  switch (acc) {
    case 'marcar': { const h = H(id); h.hecho = !h.hecho; h.racha = Math.max(0, h.racha + (h.hecho ? 1 : -1)); break; }
    case 'ficha': S.hoja = { tipo: 'ficha', id, modo: 'ver' }; break;
    case 'modo': S.hoja.modo = el.dataset.modo; break;
    case 'cerrar-hoja': S.hoja = null; break;
    case 'guardar-habito': S.hoja.modo = 'ver'; S.avisos = [{ texto: 'Cambios guardados.' }]; break;
    case 'archivar': { const i = S.habitos.findIndex((h) => h.id === id); const [h] = S.habitos.splice(i, 1); S.archivados.unshift({ ...h, archivado: 'Archivado hoy' }); S.hoja = null; S.avisos = [{ texto: `«${h.nombre}» archivado.`, accion: 'Deshacer', id }]; break; }
    case 'borrar-ok': { const h = H(id); S.habitos = S.habitos.filter((x) => x.id !== id); S.hoja = null; S.avisos = [{ texto: `«${h.nombre}» borrado.` }]; break; }
    case 'recuperar': { const i = S.archivados.findIndex((h) => h.id === id); const [a] = S.archivados.splice(i, 1); S.habitos.push({ desc: '', hecho: false, racha: 0, mejor: 0, dias: '00000000000000', ...a }); S.avisos = [{ texto: `«${a.nombre}» vuelve a estar en Hoy.` }]; break; }
    case 'deshacer': { const a = S.avisos[el.dataset.i]; if (a.id) { const i = S.archivados.findIndex((h) => h.id === a.id); const [h] = S.archivados.splice(i, 1); S.habitos.push(h); } S.avisos = []; break; }
    case 'cerrar-aviso': S.avisos.splice(el.dataset.i, 1); break;
    case 'nuevo-habito': S.hoja = { tipo: 'nuevo', sug: el.dataset.sug || '' }; break;
    case 'crear-habito': S.hoja = null; S.avisos = [{ texto: 'Hábito creado.' }]; break;
    case 'plegar': S.plegado[id] = !S.plegado[id]; break;
    case 'tarea': { const t = T(id); t.estado = t.estado === 'hecha' ? 'pendiente' : 'hecha'; break; }
    case 'editar-tarea': S.editando = id; S.creando = false; enfoque('.formulario.en-linea'); break;
    case 'cancelar-tarea': case 'guardar-tarea': S.editando = null; S.creando = false; break;
    case 'eliminar-tarea': S.tareas = S.tareas.filter((t) => t.id !== id); S.editando = null; S.avisos = [{ texto: 'Tarea eliminada.', accion: 'Deshacer' }]; break;
    case 'crear-tarea': S.creando = true; S.editando = null; break;
    case 'venc': case 'reprog': {
      const v = S.hoja, t = T(v.ids[v.i]);
      if (acc === 'venc' && el.dataset.r === 'todavia') { v.reprogramar = true; break; }
      if (acc === 'venc') t.estado = el.dataset.r === 'si' ? 'hecha' : 'no-terminada';
      else t.fecha = el.dataset.d === 'otro' ? suma(HOY, 3) : suma(HOY, +el.dataset.d);
      v.reprogramar = false; v.i++;
      if (v.i >= v.ids.length) { S.hoja = null; S.avisos = [{ texto: v.ids.length === 1 ? 'Tarea actualizada.' : 'Listo: las tareas vencidas están al día.' }]; }
      break;
    }
    case 'responder': { S.respuestas = S.respuestas || {}; const i = S.repasoI ?? 3; S.respuestas[S.habitos[i].id] = el.dataset.r; if (i + 1 >= S.habitos.length) { location.hash = '#repaso/fin'; return; } S.repasoI = i + 1; break; }
    case 'cal-dia': S.calDia = el.dataset.f; enfoque('.dia-lista'); break;
    case 'sesion': S.hoja = { tipo: 'sesion' }; if (!S.pendientes) S.pendientes = 3; break;
    case 'ir': location.hash = el.dataset.a; return;
    default: return;
  }
  e.preventDefault();
  render();
});
ruta();
