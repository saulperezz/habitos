/** `public/sw.js` ejecutado en un contexto simulado (contrato cliente-sin-conexion §1). */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';

const ORIGEN = 'https://app.test';
const CODIGO = readFileSync(fileURLToPath(new URL('../public/sw.js', import.meta.url)), 'utf8');

type Red = (url: string) => Response | Promise<Response>;

function respuesta(url: string, cuerpo: string, init: ResponseInit = {}, extra: object = {}): Response {
  const res = new Response(cuerpo, init);
  Object.defineProperties(res, { url: { value: ORIGEN + url, configurable: true } });
  for (const [k, v] of Object.entries(extra)) Object.defineProperty(res, k, { value: v });
  const clonar = res.clone.bind(res);
  res.clone = () => Object.defineProperty(clonar(), 'url', { value: ORIGEN + url });
  return res;
}

function crearSw() {
  const almacenes = new Map<string, Map<string, Response>>();
  const ruta = (clave: string | { url: string }) => {
    const u = new URL(typeof clave === 'string' ? clave : clave.url, ORIGEN);
    return u.pathname + u.search;
  };
  const caches = {
    async open(nombre: string) {
      const m = almacenes.get(nombre) ?? new Map<string, Response>();
      almacenes.set(nombre, m);
      return {
        match: async (k: string | { url: string }) => m.get(ruta(k))?.clone(),
        put: async (k: string | { url: string }, v: Response) => void m.set(ruta(k), v),
        add: async (k: string) => void m.set(ruta(k), await red(ruta(k))),
        keys: async () => [...m.keys()].map((url) => ({ url: ORIGEN + url })),
        delete: async (k: string | { url: string }) => m.delete(ruta(k)),
      };
    },
    keys: async () => [...almacenes.keys()],
    delete: async (n: string) => almacenes.delete(n),
  };
  let red: Red = (url) => respuesta(url, 'red');
  const oyentes: Record<string, (e: unknown) => void> = {};
  const avisos: { titulo: string; opciones: { body: string; data: { url: string } } }[] = [];
  const self = {
    registration: {
      showNotification: async (titulo: string, opciones: (typeof avisos)[number]['opciones']) =>
        void avisos.push({ titulo, opciones }),
    },
    location: { origin: ORIGEN },
    addEventListener: (t: string, f: (e: unknown) => void) => void (oyentes[t] = f),
    skipWaiting: () => {},
    clients: { claim: async () => {} },
  };
  runInNewContext(CODIGO, {
    self,
    caches,
    URL,
    Response,
    Headers,
    setTimeout,
    clearTimeout,
    fetch: async (entrada: string | { url: string }) => red(ruta(entrada)),
  });

  return {
    almacenes,
    avisos,
    red: (r: Red) => void (red = r),
    async evento(tipo: string, datos: object = {}) {
      const esperas: Promise<unknown>[] = [];
      oyentes[tipo]!({ ...datos, waitUntil: (p: Promise<unknown>) => esperas.push(p) });
      await Promise.all(esperas);
    },
    /** `undefined` si el SW no intercepta la petición. */
    async pedir(url: string, opts: { method?: string; mode?: string; headers?: Record<string, string> } = {}) {
      let prometida: Promise<Response> | undefined;
      const esperas: Promise<unknown>[] = [];
      const request = {
        url: url.startsWith('http') ? url : ORIGEN + url,
        method: opts.method ?? 'GET',
        mode: opts.mode ?? 'cors',
        headers: new Headers(opts.headers),
      };
      oyentes.fetch!({
        request,
        respondWith: (p: Promise<Response>) => void (prometida = Promise.resolve(p)),
        waitUntil: (p: Promise<unknown>) => esperas.push(p),
      });
      if (!prometida) return undefined;
      const res = await prometida;
      await Promise.all(esperas);
      return res;
    },
  };
}

const sinRed: Red = () => {
  throw new TypeError('sin red');
};
const navegar = { mode: 'navigate' };
/** De lunes a hoy, en la fecha local del dispositivo. */
function diasDeLaSemana(): string[] {
  const hoy = new Date();
  return Array.from({ length: ((hoy.getDay() + 6) % 7) + 1 }, (_, atras) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - atras);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
  });
}
const RESPALDO = '<html data-motivo="seccion">respaldo</html>';

let sw: ReturnType<typeof crearSw>;

beforeEach(async () => {
  sw = crearSw();
  sw.red((url) => respuesta(url, url === '/sin-conexion.html' ? RESPALDO : 'precarga'));
  await sw.evento('install');
});

describe('sw.js: cachés', () => {
  it('precarga el respaldo y borra las cachés habitos-* de otras versiones', async () => {
    sw.almacenes.set('habitos-paginas-v0', new Map());
    sw.almacenes.set('ajena', new Map());
    await sw.evento('activate');
    expect(sw.almacenes.get('habitos-respaldo-v3')!.has('/sin-conexion.html')).toBe(true);
    expect(sw.almacenes.has('habitos-paginas-v0')).toBe(false);
    expect(sw.almacenes.has('ajena')).toBe(true);
  });

  it('borra las cachés v1 y v2 al activarse', async () => {
    for (const n of ['estaticos', 'paginas', 'respaldo']) {
      for (const v of ['v1', 'v2']) sw.almacenes.set(`habitos-${n}-${v}`, new Map());
    }
    await sw.evento('activate');
    expect([...sw.almacenes.keys()].filter((n) => /-v[12]$/.test(n))).toEqual([]);
  });
});

describe('sw.js: fetch', () => {
  it('no intercepta lo que no es GET, otro origen, /api, /auth ni /login', async () => {
    expect(await sw.pedir('/today', { method: 'POST' })).toBeUndefined();
    expect(await sw.pedir('https://otro.test/x')).toBeUndefined();
    for (const url of ['/api/health', '/api/v1/tasks', '/auth/confirm', '/login']) {
      expect(await sw.pedir(url, navegar)).toBeUndefined();
    }
  });

  it('/_next/static: primero la caché', async () => {
    sw.red((url) => respuesta(url, 'v1'));
    await sw.pedir('/_next/static/a.js');
    sw.red(sinRed);
    expect(await (await sw.pedir('/_next/static/a.js'))!.text()).toBe('v1');
  });

  it('guarda /today y lo sirve sin red; sin copia, respaldo de primera vez', async () => {
    sw.red((url) => respuesta(url, 'hoy'));
    await sw.pedir('/today', navegar);
    sw.red(sinRed);
    expect(await (await sw.pedir('/today', navegar))!.text()).toBe('hoy');
    expect(await (await sw.pedir('/tasks', navegar))!.text()).toContain('data-motivo="primera-vez"');
  });

  it('no guarda redirecciones ni errores: los devuelve tal cual', async () => {
    sw.red((url) => respuesta(url, 'error', { status: 500 }));
    expect((await sw.pedir('/today', navegar))!.status).toBe(500);
    sw.red(() => respuesta('/login', 'entrar', {}, { redirected: true }));
    expect(await (await sw.pedir('/tasks', navegar))!.text()).toBe('entrar');
    expect(sw.almacenes.get('habitos-paginas-v3')?.size ?? 0).toBe(0);
  });

  it('una URL con query no sustituye la copia de la pantalla', async () => {
    sw.red((url) => respuesta(url, url === '/notes' ? 'actual' : 'pasada'));
    await sw.pedir('/notes', navegar);
    await sw.pedir('/notes?w=2026-01-05', navegar);
    sw.red(sinRed);
    expect(await (await sw.pedir('/notes?d=2026-11-01', navegar))!.text()).toBe('actual');
  });

  it('la semana en curso del Diario se relee sin red: la vista de semana y sus días', async () => {
    sw.red((url) => respuesta(url, url));
    const rutas = ['/notes', '/notes?vista=semana', ...diasDeLaSemana().map((d) => `/notes?d=${d}`)];
    for (const url of rutas) await sw.pedir(url, navegar);
    sw.red(sinRed);
    for (const url of rutas) expect(await (await sw.pedir(url, navegar))!.text()).toBe(url);
    // Otra semana no se guarda: sale la copia de hoy.
    expect(await (await sw.pedir('/notes?w=2026-01-05', navegar))!.text()).toBe('/notes');
  });

  it('/ sin red sirve la copia de /today; otras secciones, el respaldo', async () => {
    sw.red((url) => respuesta(url, 'hoy'));
    await sw.pedir('/today', navegar);
    sw.red(sinRed);
    expect(await (await sw.pedir('/', navegar))!.text()).toBe('hoy');
    expect(await (await sw.pedir('/calendar', navegar))!.text()).toContain('data-motivo="seccion"');
    expect(await (await sw.pedir('/sin-conexion.html?motivo=seccion', navegar))!.text()).toContain('respaldo');
  });

  it('Ajustes se guarda y se sirve sin red', async () => {
    sw.red((url) => respuesta(url, 'ajustes'));
    await sw.pedir('/settings', navegar);
    sw.red(sinRed);
    expect(await (await sw.pedir('/settings', navegar))!.text()).toBe('ajustes');
  });

  it('RSC sin conexión → Response.error()', async () => {
    sw.red(sinRed);
    expect((await sw.pedir('/tasks', { headers: { RSC: '1' } }))!.type).toBe('error');
  });
});

describe('sw.js: mensajes', () => {
  const html = (url: string) => `<script src="/_next/static/chunks${url}.js"></script>`;

  it('calentar guarda las pantallas, la semana del Diario y sus recursos y borra lo que sobra', async () => {
    sw.almacenes.set('habitos-estaticos-v3', new Map([['/_next/static/viejo.js', new Response('x')]]));
    sw.almacenes.set('habitos-paginas-v3', new Map([['/notes?d=2026-01-05', new Response('semana vieja')]]));
    sw.red((url) => respuesta(url, url.startsWith('/_next') ? 'js' : html(url.split('?')[0]!)));
    await sw.evento('message', { data: { t: 'calentar' } });
    expect([...sw.almacenes.get('habitos-paginas-v3')!.keys()].sort()).toEqual(
      ['/notes', '/notes?vista=semana', ...diasDeLaSemana().map((d) => `/notes?d=${d}`), '/settings', '/tasks', '/today'].sort(),
    );
    expect([...sw.almacenes.get('habitos-estaticos-v3')!.keys()].sort()).toEqual([
      '/_next/static/chunks/notes.js',
      '/_next/static/chunks/settings.js',
      '/_next/static/chunks/tasks.js',
      '/_next/static/chunks/today.js',
    ]);
  });

  it('calentar incompleto no borra recursos', async () => {
    sw.almacenes.set('habitos-estaticos-v3', new Map([['/_next/static/viejo.js', new Response('x')]]));
    sw.red((url) => {
      if (url === '/notes') throw new TypeError('sin red');
      return respuesta(url, html(url));
    });
    await sw.evento('message', { data: { t: 'calentar' } });
    expect(sw.almacenes.get('habitos-estaticos-v3')!.has('/_next/static/viejo.js')).toBe(true);
  });

  it('olvidar-paginas borra las páginas, también si calentar está a medias', async () => {
    let soltar = () => {};
    const puerta = new Promise<void>((r) => (soltar = r));
    sw.red(async (url) => {
      await puerta;
      return respuesta(url, 'de la cuenta anterior');
    });
    const calentando = sw.evento('message', { data: { t: 'calentar' } });
    await sw.evento('message', { data: { t: 'olvidar-paginas' } });
    soltar();
    await calentando;
    expect(sw.almacenes.get('habitos-paginas-v3')?.size ?? 0).toBe(0);
  });
});

describe('sw.js: avisos', () => {
  it('el título es «Mis Hábitos» y al tocarlo se abre el repaso, como antes', async () => {
    await sw.evento('push', { data: { json: () => ({ t: 'review' }) } });
    expect(sw.avisos).toHaveLength(1);
    expect(sw.avisos[0]!.titulo).toBe('Mis Hábitos');
    expect(sw.avisos[0]!.opciones.body).toBe('¿Qué tal hoy? Haz el repaso de tus hábitos');
    expect(sw.avisos[0]!.opciones.data.url).toBe('/review?desde=aviso');
  });
});
