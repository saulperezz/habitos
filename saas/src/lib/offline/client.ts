/** Puerta única de escritura con y sin conexión (research D1). */
import { dayParam, firstError, habitCreate, habitReorder, habitUpdate, taskCreate, taskUpdate, uuidParam } from '@/lib/validation';
import type { CambioNuevo } from './queue';
import { anadirCambio, contarCambios } from './idb';
import { estadoConexion, notificarFalloDeRed } from './connectivity';
import { difundirEstado, emitir, sincronizar } from './sync';

export const AVISO_SIN_ESPACIO = 'No se ha podido guardar en este dispositivo. Libera espacio e inténtalo de nuevo.';

let usuario: string | null = null;

/** Lo llama `OfflineProvider` con la cuenta de la sesión de la página. */
export function configurarUsuario(userId: string): void {
  usuario = userId;
}

const ESQUEMAS = {
  'habit.create': habitCreate,
  'habit.update': habitUpdate,
  'habit.reorder': habitReorder,
  'task.create': taskCreate,
  'task.update': taskUpdate,
} as const;

type Validado = { ok: true; cambio: CambioNuevo } | { ok: false; error: string };

/** Mismos esquemas que el servidor (FR-014): un cambio inválido no entra en la cola. */
export function validarCambio(cambio: CambioNuevo): Validado {
  const sinElemento = cambio.tipo === 'habit.reorder' || cambio.tipo === 'overdue.snooze';
  if (!sinElemento && !uuidParam.safeParse(cambio.entityId).success) {
    return { ok: false, error: 'Identificador inválido' };
  }
  if (cambio.tipo === 'habit.delete' || cambio.tipo === 'task.delete') return { ok: true, cambio };
  if (cambio.tipo === 'habit.log' || cambio.tipo === 'overdue.snooze') {
    const dia = dayParam.safeParse(cambio.datos.day);
    return dia.success ? { ok: true, cambio } : { ok: false, error: firstError(dia.error) };
  }
  const r = ESQUEMAS[cambio.tipo].safeParse(cambio.datos);
  if (!r.success) return { ok: false, error: firstError(r.error) };
  // Sin claves `undefined`: al compactar pisarían valores ya editados.
  const datos = Object.fromEntries(Object.entries(r.data).filter(([, v]) => v !== undefined));
  return { ok: true, cambio: { ...cambio, datos } as CambioNuevo };
}

export type Escritura<R> =
  | { estado: 'enviado'; resultado: R }
  | { estado: 'en-cola' }
  | { estado: 'error'; mensaje: string };

/**
 * Con conexión y la cola vacía llama a la Server Action (`accion`); si no, guarda el cambio en la
 * cola. `optimista` pinta el cambio al momento y `revertir` lo deshace si no se puede guardar.
 * Un resultado `{ ok: false }` de la Server Action lo trata quien llama, como hasta ahora.
 */
export async function escribir<R>({
  op,
  accion,
  optimista,
  revertir,
}: {
  op: CambioNuevo;
  accion: () => Promise<R>;
  optimista?: () => void;
  revertir?: () => void;
}): Promise<Escritura<R>> {
  const userId = usuario;
  if (!userId) throw new Error('escribir() necesita OfflineProvider');
  const validado = validarCambio(op);
  if (!validado.ok) return { estado: 'error', mensaje: validado.error };
  optimista?.();

  // Sin IndexedDB y con conexión, la app sigue funcionando con Server Actions (D14).
  const pendientes = await contarCambios(userId).catch(() => 0);
  if (estadoConexion() === 'con-conexion' && pendientes === 0) {
    try {
      return { estado: 'enviado', resultado: await accion() };
    } catch (error) {
      if (!(error instanceof TypeError)) {
        revertir?.();
        throw error;
      }
      notificarFalloDeRed();
    }
  }

  try {
    await anadirCambio(userId, { ...validado.cambio, userId, creadaEn: Date.now(), enviando: false, intentos: 0 });
  } catch {
    revertir?.();
    emitir({ tipo: 'aviso', userId, texto: AVISO_SIN_ESPACIO });
    return { estado: 'error', mensaje: AVISO_SIN_ESPACIO };
  }
  await difundirEstado(userId).catch(() => {});
  void sincronizar(userId);
  return { estado: 'en-cola' };
}
