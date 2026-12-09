/** Envío de los borradores del diario fuera de la pantalla Diario (FR-015, quickstart §4 G-H). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventoCola } from '@/lib/offline/sync';

const copias = new Map<string, { datos: unknown; generadoEn: string }>();

vi.mock('@/lib/offline/idb', () => ({
  listarCambios: async () => [],
  contarCambios: async () => 0,
  marcarEnviando: async () => null,
  sumarIntento: async () => null,
  borrarCambios: async () => {},
  descartarCambio: async () => 0,
  leerCopia: async (userId: string, vista: string) => copias.get(`${userId}:${vista}`) ?? null,
  guardarCopia: async (userId: string, vista: string, copia: { datos: unknown; generadoEn: string }) => {
    copias.set(`${userId}:${vista}`, copia);
  },
}));

class MemoryStorage {
  data = new Map<string, string>();
  getItem(k: string) { return this.data.get(k) ?? null; }
  setItem(k: string, v: string) { this.data.set(k, String(v)); }
  removeItem(k: string) { this.data.delete(k); }
}

const DIA = '2026-11-10';
const ACTUALIZADA = '2026-11-10T10:00:00.000Z';

type Peticion = { url: string; headers: Record<string, string>; body: { body: string; baseUpdatedAt: string | null } };
let peticiones: Peticion[];
let responder: (p: Peticion) => Response | Promise<Response>;

const confirmada = (outcome: string, body: string) =>
  Response.json({ data: { outcome, note: { body, updated_at: ACTUALIZADA } } });

async function cargar() {
  vi.resetModules();
  const store = await import('@/features/notes/pending-store');
  const diario = await import('@/lib/offline/diary');
  const sync = await import('@/lib/offline/sync');
  const conexion = await import('@/lib/offline/connectivity');
  const eventos: EventoCola[] = [];
  sync.suscribirEventos((e) => eventos.push(e));
  return { store, diario, sync, conexion, eventos };
}

const avisos = (eventos: EventoCola[]) => eventos.filter((e) => e.tipo === 'aviso').map((e) => e.texto);

beforeEach(() => {
  vi.stubGlobal('localStorage', new MemoryStorage());
  copias.clear();
  peticiones = [];
  responder = (p) => confirmada('saved', p.body.body);
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    if (url === '/api/health') return new Response('ok');
    const p = { url, headers: init!.headers as Record<string, string>, body: JSON.parse(String(init!.body)) };
    peticiones.push(p);
    return responder(p);
  });
});

describe('borradores del diario al sincronizar', () => {
  it('los envía sin tener el Diario abierto, ligados a la cuenta, y los borra al confirmarse', async () => {
    const { store, sync, eventos } = await cargar();
    store.setPending('u1', DIA, { body: 'hola', base: null, at: 1 });
    await sync.sincronizar('u1');
    expect(peticiones).toHaveLength(1);
    expect(peticiones[0]!.url).toBe(`/api/v1/notes/${DIA}`);
    expect(peticiones[0]!.headers['X-Habitos-Usuario']).toBe('u1');
    expect(peticiones[0]!.body).toMatchObject({ body: 'hola', baseUpdatedAt: null, deviceId: store.getDeviceId() });
    expect(store.listPending('u1')).toEqual({});
    expect(eventos.some((e) => e.tipo === 'vaciada')).toBe(true);
  });

  it('nunca envía los de otra cuenta', async () => {
    const { store, sync } = await cargar();
    store.setPending('u2', DIA, { body: 'de otra', base: null, at: 1 });
    await sync.sincronizar('u1');
    expect(peticiones).toEqual([]);
    expect(store.listPending('u2')[DIA]!.body).toBe('de otra');
  });

  it.each([
    ['sin red', () => { throw new TypeError('Failed to fetch'); }],
    ['500', () => new Response('x', { status: 500 })],
    ['401', () => new Response('x', { status: 401 })],
    ['429', () => new Response('x', { status: 429, headers: { 'retry-after': '30' } })],
    ['400', () => Response.json({ error: { message: 'Texto inválido' } }, { status: 400 })],
    ['200 sin forma de confirmación (portal wifi)', () => new Response('<html>')],
  ])('conserva el borrador ante %s', async (_nombre, respuesta) => {
    const { store, sync } = await cargar();
    store.setPending('u1', DIA, { body: 'hola', base: null, at: 1 });
    responder = respuesta;
    await sync.sincronizar('u1');
    expect(store.listPending('u1')[DIA]!.body).toBe('hola');
  });

  it('con 401 deja la sincronización en pausa', async () => {
    const { store, sync, eventos } = await cargar();
    store.setPending('u1', DIA, { body: 'hola', base: null, at: 1 });
    responder = () => new Response('x', { status: 401 });
    await sync.sincronizar('u1');
    expect(eventos.some((e) => e.tipo === 'enPausaPorSesion')).toBe(true);
  });

  it('avisa si se fusiona con lo escrito en otro dispositivo', async () => {
    const { store, sync, eventos } = await cargar();
    store.setPending('u1', DIA, { body: 'aquí', base: null, at: 1 });
    responder = () => confirmada('merged', 'allí\n\n— — —\n\naquí');
    await sync.sincronizar('u1');
    expect(store.listPending('u1')).toEqual({});
    expect(avisos(eventos)).toEqual([expect.stringContaining('se han juntado los dos textos')]);
  });

  it('si la unión no cabe, conserva el borrador y avisa una sola vez', async () => {
    const { store, sync, eventos } = await cargar();
    store.setPending('u1', DIA, { body: 'largo', base: null, at: 1 });
    responder = () => confirmada('too_long', 'servidor');
    await sync.sincronizar('u1');
    await sync.sincronizar('u1');
    expect(store.listPending('u1')[DIA]!.body).toBe('largo');
    expect(avisos(eventos)).toHaveLength(1);
  });

  it('no pierde lo escrito mientras se enviaba', async () => {
    const { store, sync } = await cargar();
    store.setPending('u1', DIA, { body: 'uno', base: null, at: 1 });
    responder = (p) => {
      if (p.body.body === 'uno') {
        store.setPending('u1', DIA, { body: 'uno dos', base: null, at: 2 });
        return confirmada('merged', 'otro\n\n— — —\n\nuno');
      }
      return confirmada('saved', p.body.body);
    };
    await sync.sincronizar('u1');
    await sync.sincronizar('u1');
    expect(peticiones.at(-1)!.body).toMatchObject({ body: 'otro\n\n— — —\n\nuno dos', baseUpdatedAt: ACTUALIZADA });
    expect(store.listPending('u1')).toEqual({});
  });

  it('con el Diario abierto los deja a su guardado', async () => {
    const { store, sync, diario } = await cargar();
    store.setPending('u1', DIA, { body: 'hola', base: null, at: 1 });
    const cerrar = diario.abrirDiario('u1');
    await sync.sincronizar('u1');
    expect(peticiones).toEqual([]);
    cerrar();
    await sync.sincronizar('u1');
    expect(peticiones).toHaveLength(1);
  });

  it('no envía un día que otro envío tiene en curso', async () => {
    const { store, sync, diario } = await cargar();
    store.setPending('u1', DIA, { body: 'hola', base: null, at: 1 });
    let soltar!: () => void;
    const enCurso = diario.conCandadoDeNota('u1', DIA, () => new Promise<void>((r) => (soltar = r)));
    await sync.sincronizar('u1');
    expect(peticiones).toEqual([]);
    soltar();
    await enCurso;
  });

  it('actualiza la copia del diario para verlo después sin conexión', async () => {
    const { store, sync } = await cargar();
    copias.set('u1:diario', {
      datos: { today: DIA, notes: [] },
      generadoEn: '2026-11-10T08:00:00.000Z',
    });
    store.setPending('u1', DIA, { body: 'hola', base: null, at: 1 });
    await sync.sincronizar('u1');
    expect(copias.get('u1:diario')).toEqual({
      datos: { today: DIA, notes: [{ day: DIA, body: 'hola', updated_at: ACTUALIZADA }] },
      generadoEn: ACTUALIZADA,
    });
  });
});
