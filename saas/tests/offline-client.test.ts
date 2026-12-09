/** Puerta de escritura cuando el dispositivo no puede guardar (research D14). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EventoCola } from '@/lib/offline/sync';

const estado = { conexion: 'sin-conexion', sinAlmacen: false };
const eventos: EventoCola[] = [];

vi.mock('@/lib/offline/idb', () => ({
  anadirCambio: async () => {
    throw new DOMException('lleno', 'QuotaExceededError');
  },
  contarCambios: async () => {
    if (estado.sinAlmacen) throw new Error('bloqueado');
    return 0;
  },
}));
vi.mock('@/lib/offline/connectivity', () => ({ estadoConexion: () => estado.conexion, notificarFalloDeRed: () => {} }));
vi.mock('@/lib/offline/sync', () => ({
  emitir: (e: EventoCola) => eventos.push(e),
  difundirEstado: async () => {},
  sincronizar: async () => {},
}));

const { AVISO_SIN_ESPACIO, configurarUsuario, escribir } = await import('@/lib/offline/client');

const op = {
  tipo: 'task.create',
  entityId: '00000000-0000-4000-8000-00000000000a',
  datos: { title: 'Pan' },
  etiqueta: 'Pan',
} as const;

beforeEach(() => {
  configurarUsuario('u1');
  eventos.length = 0;
  Object.assign(estado, { conexion: 'sin-conexion', sinAlmacen: false });
});

describe('escribir() sin poder guardar en el dispositivo', () => {
  it('deshace el cambio, avisa y no lo da por hecho', async () => {
    const pasos: string[] = [];
    const accion = vi.fn(async () => 'ok');
    const r = await escribir({ op, accion, optimista: () => pasos.push('pintar'), revertir: () => pasos.push('deshacer') });
    expect(r).toEqual({ estado: 'error', mensaje: AVISO_SIN_ESPACIO });
    expect(pasos).toEqual(['pintar', 'deshacer']);
    expect(eventos).toEqual([{ tipo: 'aviso', userId: 'u1', texto: AVISO_SIN_ESPACIO }]);
    expect(accion).not.toHaveBeenCalled();
  });

  it('con conexión y sin IndexedDB, sigue con la Server Action', async () => {
    Object.assign(estado, { conexion: 'con-conexion', sinAlmacen: true });
    expect(await escribir({ op, accion: async () => 'ok' })).toEqual({ estado: 'enviado', resultado: 'ok' });
  });
});
