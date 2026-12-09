/**
 * Borradores del diario fuera de la pantalla Diario (FR-015): mismo almacén y misma fusión sin
 * sobrescribir de la 002 (`PUT /api/v1/notes/{día}` con versión base). Un borrador solo se borra
 * cuando el servidor lo confirma, y solo se leen los de la cuenta indicada.
 */
import { clearPendingIfUnchanged, getDeviceId, getPending, listPending, rebasePending, setPending } from '@/features/notes/pending-store';
import { formatDayShort, type Day } from '@/lib/dates';
import type { Note, SaveOutcome } from '@/lib/db/types';
import { estadoConexion, notificarExito, notificarFalloDeRed } from './connectivity';
import { guardarCopia, leerCopia } from './idb';
import { CABECERA_USUARIO } from './queue';

const SEPARATOR = '\n\n— — —\n\n';

export const TEXTO_CONFLICTO = {
  merged: 'Esta nota se cambió en otro dispositivo; se han juntado los dos textos. Revísala.',
  kept: 'La nota cambió en otro dispositivo; se ha conservado esa versión.',
  too_long:
    'La nota cambió en otro dispositivo y juntar los dos textos supera 10.000 caracteres. Recorta el texto para poder guardarlo.',
} as const;

/**
 * Texto local tras un conflicto: el del servidor (que ya incluye lo enviado) más lo que se haya
 * escrito mientras se guardaba. Nunca descarta nada de lo escrito.
 */
export function rebaseLocal(serverBody: string, sent: string, current: string): string {
  if (current === sent) return serverBody;
  if (sent !== '' && current.startsWith(sent)) return serverBody + current.slice(sent.length);
  return serverBody + SEPARATOR + current;
}

// ===== Quién puede enviar cada día =====

const abiertos = new Map<string, number>();

/** La pantalla Diario envía sus propios borradores mientras está montada. */
export function abrirDiario(userId: string): () => void {
  abiertos.set(userId, (abiertos.get(userId) ?? 0) + 1);
  return () => {
    abiertos.set(userId, (abiertos.get(userId) ?? 1) - 1);
  };
}

const colas = new Map<string, Promise<unknown>>();

/**
 * Un solo envío a la vez por cuenta y día, también entre pestañas: así un texto anterior nunca llega
 * después de uno más nuevo. Con `siLibre`, si está ocupado no espera y devuelve `undefined`.
 */
export function conCandadoDeNota<T>(userId: string, day: Day, fn: () => Promise<T>): Promise<T>;
export function conCandadoDeNota<T>(userId: string, day: Day, fn: () => Promise<T>, siLibre: true): Promise<T | undefined>;
export function conCandadoDeNota<T>(userId: string, day: Day, fn: () => Promise<T>, siLibre?: true): Promise<T | undefined> {
  const clave = `habitos-diario:${userId}:${day}`;
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request(clave, { ifAvailable: !!siLibre }, async (bloqueo) =>
      bloqueo ? fn() : undefined,
    ) as Promise<T | undefined>;
  }
  const anterior = colas.get(clave);
  if (anterior && siLibre) return Promise.resolve(undefined);
  const turno = (anterior ?? Promise.resolve()).catch(() => {}).then(fn);
  colas.set(clave, turno);
  void turno
    .catch(() => {})
    .finally(() => {
      if (colas.get(clave) === turno) colas.delete(clave);
    });
  return turno;
}

// ===== Envío =====

type Guardado = { outcome: SaveOutcome; note: Pick<Note, 'body' | 'updated_at'> | null };

export type EnvioDiario = {
  confirmados: number;
  avisos: string[];
  /** `pausar`: la sesión no es de esta cuenta. `reintentar`: fallo temporal. */
  seguir: { accion: 'terminado' } | { accion: 'pausar' } | { accion: 'reintentar'; retryAfter?: number };
};

/** Rechazos ya avisados (por texto), para no repetir el aviso en cada intento. */
const avisados = new Set<string>();

type CopiaDiario = { notes: { day: Day; body: string; updated_at: string }[] };

/** Deja en la copia guardada lo confirmado, para que el Diario lo enseñe aunque se abra sin conexión. */
async function actualizarCopia(userId: string, day: Day, note: Guardado['note']): Promise<void> {
  const copia = await leerCopia<CopiaDiario>(userId, 'diario');
  if (!copia) return;
  const notes = copia.datos.notes.filter((n) => n.day !== day);
  if (note) notes.push({ day, body: note.body, updated_at: note.updated_at });
  const generadoEn = note && note.updated_at > copia.generadoEn ? note.updated_at : copia.generadoEn;
  await guardarCopia(userId, 'diario', { datos: { ...copia.datos, notes }, generadoEn });
}

function esGuardado(v: unknown): v is Guardado {
  const outcome = (v as Guardado | undefined)?.outcome;
  return !!outcome && ['saved', 'merged', 'kept', 'deleted', 'too_long'].includes(outcome);
}

async function enviarDia(userId: string, day: Day, resultado: EnvioDiario): Promise<void> {
  // Se lee dentro del candado: siempre el texto más reciente.
  const pendiente = getPending(userId, day);
  if (!pendiente) return;
  const sent = pendiente.body;
  const avisar = (texto: string) => resultado.avisos.push(`Diario del ${formatDayShort(day)}: ${texto}`);
  const avisarUnaVez = (texto: string) => {
    const clave = `${userId}:${day}:${sent}`;
    if (!avisados.has(clave)) avisar(texto);
    avisados.add(clave);
  };

  let res: Response;
  try {
    res = await fetch(`/api/v1/notes/${day}`, {
      method: 'PUT',
      credentials: 'same-origin',
      redirect: 'manual',
      headers: { 'content-type': 'application/json', [CABECERA_USUARIO]: userId },
      body: JSON.stringify({ body: sent, baseUpdatedAt: pendiente.base, deviceId: getDeviceId() }),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    notificarFalloDeRed();
    resultado.seguir = { accion: 'reintentar' };
    return;
  }
  notificarExito();

  if (res.status === 401) {
    resultado.seguir = { accion: 'pausar' };
    return;
  }
  if ([400, 413, 422].includes(res.status)) {
    avisarUnaVez('no se ha podido guardar. El texto sigue en este dispositivo.');
    return;
  }
  const json = res.ok ? ((await res.json().catch(() => null)) as { data?: unknown } | null) : null;
  if (!esGuardado(json?.data)) {
    const segundos = Number(res.headers.get('retry-after'));
    resultado.seguir = { accion: 'reintentar', ...(segundos > 0 ? { retryAfter: segundos } : {}) };
    return;
  }

  const { outcome, note } = json.data;
  if (outcome === 'too_long') {
    avisarUnaVez(TEXTO_CONFLICTO.too_long);
    return;
  }
  const base = outcome === 'deleted' ? null : (note?.updated_at ?? null);
  const actual = getPending(userId, day)?.body ?? sent;
  if (outcome === 'merged' || outcome === 'kept') {
    avisar(TEXTO_CONFLICTO[outcome]);
    if (actual !== sent && note) setPending(userId, day, { body: rebaseLocal(note.body, sent, actual), base, at: Date.now() });
  } else if (actual !== sent) {
    rebasePending(userId, day, base);
  }
  clearPendingIfUnchanged(userId, day, sent);
  resultado.confirmados += 1;
  await actualizarCopia(userId, day, outcome === 'deleted' ? null : note).catch(() => {});
}

/** Envía los borradores pendientes de la cuenta, un día tras otro. */
export async function enviarBorradores(userId: string, alEmpezar?: () => Promise<void>): Promise<EnvioDiario> {
  const resultado: EnvioDiario = { confirmados: 0, avisos: [], seguir: { accion: 'terminado' } };
  const dias = Object.keys(listPending(userId)).sort();
  if (dias.length === 0 || abiertos.get(userId) || estadoConexion() !== 'con-conexion') return resultado;
  await alEmpezar?.();
  for (const day of dias) {
    await conCandadoDeNota(userId, day, () => enviarDia(userId, day, resultado), true);
    if (resultado.seguir.accion !== 'terminado') break;
  }
  return resultado;
}
