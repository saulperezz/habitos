// Service worker de Mis Hábitos: avisos push (spec 004) y uso sin conexión (spec 005).
// La carga de un aviso es {"t":"review"} o {"t":"test"}; nunca lleva datos del usuario.

const URL_REPASO = '/review?desde=aviso';
const ICONO = '/icons/icono-192.png';

const ESTATICOS = 'habitos-estaticos-v3';
const PAGINAS = 'habitos-paginas-v3';
const RESPALDO = 'habitos-respaldo-v3';
const CACHES = [ESTATICOS, PAGINAS, RESPALDO];
const PANTALLAS = ['/today', '/tasks', '/notes', '/settings'];
const PAGINA_RESPALDO = '/sin-conexion.html';
const PRECARGA = [PAGINA_RESPALDO, ICONO, '/icons/icono-512.png', '/icons/apple-touch-icon.png', '/manifest.webmanifest'];
const ESPERA_RED_MS = 4000;

// Sube al olvidar las páginas: lo que estuviera descargándose de la cuenta anterior no se guarda.
let generacion = 0;

self.addEventListener('install', (event) => {
  // Un fallo de la precarga no impide instalar: los avisos push dependen de este SW.
  event.waitUntil(
    caches.open(RESPALDO).then((cache) => Promise.allSettled(PRECARGA.map((url) => cache.add(url)))),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const nombres = await caches.keys();
      await Promise.all(
        nombres.filter((n) => n.startsWith('habitos-') && !CACHES.includes(n)).map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

/**
 * La semana en curso del Diario, que también se relee sin conexión: la vista de semana y sus días de
 * lunes a hoy, según la fecha del dispositivo.
 */
function rutasSemana() {
  const hoy = new Date();
  const rutas = ['/notes?vista=semana'];
  for (let atras = (hoy.getDay() + 6) % 7; atras >= 0; atras--) {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - atras);
    const dos = (n) => String(n).padStart(2, '0');
    rutas.push(`/notes?d=${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`);
  }
  return rutas;
}

/** Solo se guarda una pantalla correcta, sin redirección y de la misma ruta. */
function sirveParaGuardar(res, ruta) {
  return res.ok && !res.redirected && new URL(res.url).pathname === ruta;
}

async function guardarPagina(ruta, res, deGeneracion) {
  const cache = await caches.open(PAGINAS);
  if (deGeneracion === generacion) await cache.put(ruta, res);
}

/** Copia guardada de una pantalla, por su ruta (con la query en las de la semana del Diario). */
async function paginaGuardada(ruta) {
  return (await caches.open(PAGINAS)).match(ruta);
}

/** La URL no cambia, así que [Reintentar] vuelve a la pantalla pedida: el motivo va en el HTML. */
async function respaldo(motivo) {
  const res = await (await caches.open(RESPALDO)).match(PAGINA_RESPALDO);
  if (!res) return Response.error();
  const html = (await res.text()).replace('data-motivo="seccion"', `data-motivo="${motivo}"`);
  return new Response(html, { status: 200, headers: res.headers });
}

async function pantalla(event, url) {
  const ruta = url.pathname;
  const deGeneracion = generacion;
  const conQuery = ruta + url.search;
  // Con otra query (p. ej. una semana pasada del diario) no se guarda ni sustituye a la pantalla.
  const clave = !url.search ? ruta : rutasSemana().includes(conQuery) ? conQuery : null;
  const red = fetch(event.request).then((res) => {
    if (clave && sirveParaGuardar(res, ruta)) {
      event.waitUntil(guardarPagina(clave, res.clone(), deGeneracion).catch(() => {}));
    }
    return res;
  });
  let temporizador;
  const limite = new Promise((_, rechazar) => {
    temporizador = setTimeout(() => rechazar(new Error('tiempo agotado')), ESPERA_RED_MS);
  });
  try {
    return await Promise.race([red, limite]);
  } catch {
    return (clave && (await paginaGuardada(clave))) || (await paginaGuardada(ruta)) || respaldo('primera-vez');
  } finally {
    clearTimeout(temporizador);
  }
}

async function estatico(request) {
  const cache = await caches.open(ESTATICOS);
  const guardado = await cache.match(request);
  if (guardado) return guardado;
  const res = await fetch(request);
  if (res.ok) await cache.put(request, res.clone()).catch(() => {});
  return res;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const ruta = url.pathname;
  if (ruta.startsWith('/api/') || ruta.startsWith('/auth/') || ruta === '/login') return;

  if (ruta.startsWith('/_next/static/')) {
    event.respondWith(estatico(request));
  } else if (request.headers.get('RSC') === '1') {
    // Al fallar, el router de Next hace una navegación completa (research D8).
    event.respondWith(fetch(request).catch(() => Response.error()));
  } else if (request.mode !== 'navigate') {
    return;
  } else if (PANTALLAS.includes(ruta)) {
    event.respondWith(pantalla(event, url));
  } else if (ruta === '/') {
    event.respondWith(fetch(request).catch(async () => (await paginaGuardada('/today')) || respaldo('primera-vez')));
  } else if (ruta === PAGINA_RESPALDO) {
    event.respondWith(
      fetch(request).catch(async () => (await (await caches.open(RESPALDO)).match(PAGINA_RESPALDO)) || Response.error()),
    );
  } else {
    event.respondWith(fetch(request).catch(() => respaldo('seccion')));
  }
});

/** Guarda las pantallas, la semana del Diario y sus recursos, para que arranquen aunque no se hayan visitado. */
async function calentar() {
  const deGeneracion = generacion;
  const recursos = new Set();
  let completas = 0;
  const semana = rutasSemana();
  const todas = [...PANTALLAS, ...semana];
  for (const ruta of todas) {
    try {
      const res = await fetch(ruta, { credentials: 'same-origin', cache: 'no-store' });
      if (!sirveParaGuardar(res, ruta.split('?')[0])) continue;
      const html = await res.clone().text();
      // En los datos de React las rutas pueden ir sin `/_next/`.
      for (const [, recurso] of html.matchAll(/(?:\/_next\/|["'])(static\/(?:chunks|css|media)\/[^"'\\\s)<>]+|static\/[^"'\\\s)<>]+\.(?:js|css))/g)) {
        recursos.add(`/_next/${recurso}`);
      }
      await guardarPagina(ruta, res, deGeneracion);
      completas += 1;
    } catch {
      // Sin red o sin espacio: se intentará en la próxima sesión.
    }
  }
  const cache = await caches.open(ESTATICOS);
  const descargas = await Promise.allSettled(
    [...recursos].map(async (url) => {
      if (!(await cache.match(url))) await cache.add(url);
    }),
  );
  // Solo se limpia si se han visto todas las pantallas y se tienen todos sus recursos.
  if (completas < todas.length || descargas.some((d) => d.status === 'rejected')) return;
  const paginas = await caches.open(PAGINAS);
  for (const guardada of await paginas.keys()) {
    const { search } = new URL(guardada.url);
    // Los días de semanas anteriores ya no se guardan.
    if (search && !semana.includes(`/notes${search}`)) await paginas.delete(guardada);
  }
  for (const guardado of await cache.keys()) {
    if (!recursos.has(new URL(guardado.url).pathname)) await cache.delete(guardado);
  }
}

self.addEventListener('message', (event) => {
  const tipo = event.data && event.data.t;
  if (tipo === 'calentar') {
    event.waitUntil(calentar());
  } else if (tipo === 'olvidar-paginas') {
    generacion += 1;
    event.waitUntil(caches.delete(PAGINAS));
  }
});

self.addEventListener('push', (event) => {
  let tipo = 'review';
  try {
    const datos = event.data ? event.data.json() : null;
    if (datos && datos.t === 'test') tipo = 'test';
  } catch {
    // Carga ausente o ilegible: se muestra el aviso del repaso.
  }
  const opciones =
    tipo === 'test'
      ? { body: 'Los avisos funcionan ✓', tag: 'prueba' }
      : { body: '¿Qué tal hoy? Haz el repaso de tus hábitos', tag: 'repaso-diario', renotify: false };
  // userVisibleOnly: siempre hay que mostrar una notificación.
  event.waitUntil(
    self.registration.showNotification('Mis Hábitos', {
      ...opciones,
      icon: ICONO,
      badge: ICONO,
      lang: 'es',
      data: { url: URL_REPASO },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || URL_REPASO;
  event.waitUntil(
    (async () => {
      const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const propia = ventanas.find((v) => new URL(v.url).origin === self.location.origin);
      if (propia) {
        await propia.focus();
        try {
          await propia.navigate(url);
          return;
        } catch {
          // navigate() falla en ventanas no controladas: se abre una nueva.
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
