/** La cola va ligada a la cuenta de la sesión (research D10). */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';
import type { Operacion } from '@/lib/offline/queue';

const sesion = { userId: 'cuenta-b' };
const cola: Operacion[] = [];

vi.mock('server-only', () => ({}));
vi.mock('@/lib/supabase/server', () => {
  const cliente = () => ({ auth: { getUser: async () => ({ data: { user: { id: sesion.userId } }, error: null }) } });
  return { createClient: async () => cliente(), createBearerClient: () => cliente() };
});
vi.mock('@/lib/server/rate-limit', () => ({ rateLimit: async () => ({ ok: true, retryAfter: 0 }) }));
vi.mock('@/lib/offline/idb', () => ({
  listarCambios: async () => cola.slice(),
  contarCambios: async () => cola.length,
  marcarEnviando: async (seq: number) => cola.find((o) => o.seq === seq) ?? null,
  sumarIntento: async () => null,
  borrarCambios: async (seqs: number[]) => {
    for (const seq of seqs) cola.splice(cola.findIndex((o) => o.seq === seq), 1);
  },
}));

const { route } = await import('@/lib/server/api');
const { sincronizar } = await import('@/lib/offline/sync');

function peticion(cabeceras: Record<string, string>): NextRequest {
  return Object.assign(new Request('https://app.test/api/v1/tasks', { method: 'POST', headers: cabeceras }), {
    nextUrl: new URL('https://app.test/api/v1/tasks'),
  }) as unknown as NextRequest;
}

describe('route() y X-Habitos-Usuario', () => {
  const llamar = async (cabeceras: Record<string, string>) => {
    const manejador = vi.fn(async () => ({ ok: true }));
    const res = await route(manejador)(peticion(cabeceras), { params: Promise.resolve({}) });
    return { res, manejador };
  };

  it('otra cuenta → 401 sin ejecutar el manejador', async () => {
    const { res, manejador } = await llamar({ 'X-Habitos-Usuario': 'cuenta-a' });
    expect(res.status).toBe(401);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('unauthorized');
    expect(manejador).not.toHaveBeenCalled();
  });

  it('la misma cuenta, o sin cabecera, se ejecuta', async () => {
    for (const cabeceras of [{ 'X-Habitos-Usuario': 'cuenta-b' }, {}] as Record<string, string>[]) {
      const { res, manejador } = await llamar(cabeceras);
      expect(res.status).toBe(201);
      expect(manejador).toHaveBeenCalledOnce();
    }
  });
});

describe('sincronizar(userId)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('cada envío lleva la cuenta dueña del cambio', async () => {
    const base = { userId: 'cuenta-a', etiqueta: 'x', creadaEn: 0, enviando: false, intentos: 0 };
    cola.push(
      { ...base, seq: 1, tipo: 'task.create', entityId: 'e1', datos: { title: 'x' } },
      { ...base, seq: 2, tipo: 'task.delete', entityId: 'e1', datos: {} },
    );
    const enviados: (string | null)[] = [];
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      enviados.push(new Headers(init.headers).get('x-habitos-usuario'));
      return new Response(null, { status: 204 });
    });
    await sincronizar('cuenta-a');
    expect(enviados).toEqual(['cuenta-a', 'cuenta-a']);
    expect(cola).toHaveLength(0);
  });
});
