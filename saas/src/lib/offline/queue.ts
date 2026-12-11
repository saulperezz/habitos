/**
 * Cola de cambios sin conexión (spec 005, data-model §2.1 y research D6).
 * Módulo puro: sin `window` ni IndexedDB.
 */

type SinDatos = Record<string, never>;

export type DatosPorTipo = {
  'habit.create': { name: string; description?: string | null };
  'habit.update': { name?: string; description?: string | null; archived?: boolean };
  'habit.delete': SinDatos;
  'habit.log': { day: string; done: boolean };
  'habit.reorder': { ids: string[] };
  'task.create': { title: string; note?: string | null; dueDate?: string | null; dueTime?: string | null };
  'task.update': {
    title?: string;
    note?: string | null;
    dueDate?: string | null;
    dueTime?: string | null;
    done?: boolean;
    unfinished?: boolean;
  };
  'task.delete': SinDatos;
  /** «Ahora no» en las tareas vencidas: el día en que se aplazó (spec 006). */
  'overdue.snooze': { day: string };
};

export type TipoOperacion = keyof DatosPorTipo;

/** Lo que la interfaz quiere cambiar. `entityId` es `null` en `habit.reorder` y `overdue.snooze`. */
export type CambioNuevo = {
  [T in TipoOperacion]: { tipo: T; entityId: string | null; datos: DatosPorTipo[T]; etiqueta: string };
}[TipoOperacion];

/** Operación antes de que IndexedDB le asigne `seq`. */
export type NuevaOperacion = CambioNuevo & { userId: string; creadaEn: number; enviando: boolean; intentos: number };

export type Operacion = NuevaOperacion & { seq: number };

export type Compactacion = { borrar: number[]; actualizar: Operacion[]; anadir: NuevaOperacion[] };

const conDatos = <T extends NuevaOperacion>(op: T, datos: object): T => ({ ...op, datos });

/**
 * Qué hay que hacer en el almacén para añadir `nueva` (reglas 1 a 6 de research D6).
 * Nunca toca una operación con `enviando: true`: el servidor puede haberla aplicado ya.
 */
export function compactar(cola: Operacion[], nueva: NuevaOperacion): Compactacion {
  const ordenada = [...cola].sort((a, b) => a.seq - b.seq);
  const libres = ordenada.filter((o) => !o.enviando);
  const mismoElemento = nueva.entityId ? ordenada.filter((o) => o.entityId === nueva.entityId) : [];
  const anterior = mismoElemento.at(-1);
  const tal: Compactacion = { borrar: [], actualizar: [], anadir: [nueva] };

  switch (nueva.tipo) {
    case 'habit.delete':
    case 'task.delete': {
      const alta = mismoElemento.find((o) => o.tipo.endsWith('.create'));
      if (alta && !alta.enviando) {
        // Regla 1: crear y después borrar = nada.
        const borrar = mismoElemento.filter((o) => !o.enviando).map((o) => o.seq);
        const actualizar: Operacion[] = [];
        quitarDeReordenes(libres, nueva.entityId!, borrar, actualizar);
        return { borrar, actualizar, anadir: [] };
      }
      // Regla 2: borrar descarta las ediciones y marcados sin enviar.
      return { ...tal, borrar: mismoElemento.filter((o) => !o.enviando && !o.tipo.endsWith('.delete')).map((o) => o.seq) };
    }

    case 'habit.update':
    case 'task.update': {
      if (!anterior || anterior.enviando) return tal;
      // Regla 3: ediciones seguidas = una.
      if (anterior.tipo === nueva.tipo) {
        return { borrar: [], actualizar: [conDatos(anterior, unirEdiciones(anterior.datos, nueva.datos))], anadir: [] };
      }
      // Regla 4: edición sobre un alta pendiente. `done`, `unfinished` y `archived` no forman parte del alta.
      if (anterior.tipo === 'habit.create' && nueva.tipo === 'habit.update') {
        const { archived, ...delAlta } = nueva.datos;
        return fusionarEnAlta(anterior, nueva, delAlta, archived === undefined ? null : { archived });
      }
      if (anterior.tipo === 'task.create' && nueva.tipo === 'task.update') {
        const { done, unfinished, ...delAlta } = nueva.datos;
        const estado = {
          ...(done === undefined ? {} : { done }),
          ...(unfinished === undefined ? {} : { unfinished }),
        };
        return fusionarEnAlta(anterior, nueva, delAlta, Object.keys(estado).length > 0 ? estado : null);
      }
      return tal;
    }

    case 'habit.log': {
      // Regla 5: se queda el último marcado de ese día, en la posición del anterior.
      const previo = libres.find(
        (o) => o.tipo === 'habit.log' && o.entityId === nueva.entityId && o.datos.day === nueva.datos.day,
      );
      return previo ? { borrar: [], actualizar: [conDatos(previo, nueva.datos)], anadir: [] } : tal;
    }

    case 'habit.reorder':
    case 'overdue.snooze':
      // Regla 6: el último contiene el orden completo (o el último día aplazado).
      return { ...tal, borrar: libres.filter((o) => o.tipo === nueva.tipo).map((o) => o.seq) };

    default:
      return tal;
  }
}

/**
 * Dos ediciones en una. Completada y no finalizada se excluyen: gana la última y la otra se quita,
 * porque juntas el servidor rechazaría el cambio entero y se perdería también el resto.
 */
function unirEdiciones(anterior: object, nueva: object): object {
  const unida: { done?: boolean; unfinished?: boolean } = { ...anterior, ...nueva };
  const { done, unfinished } = nueva as { done?: boolean; unfinished?: boolean };
  if (done) delete unida.unfinished;
  if (unfinished) delete unida.done;
  return unida;
}

/** Quita un elemento que no llegará a existir de los reordenamientos sin enviar. */
function quitarDeReordenes(cola: Operacion[], id: string, borrar: number[], actualizar: Operacion[]): void {
  for (const op of cola) {
    if (op.tipo !== 'habit.reorder' || !op.datos.ids.includes(id)) continue;
    const ids = op.datos.ids.filter((otro) => otro !== id);
    if (ids.length === 0) borrar.push(op.seq);
    else actualizar.push(conDatos(op, { ids }));
  }
}

function fusionarEnAlta(alta: Operacion, nueva: NuevaOperacion, delAlta: object, aparte: object | null): Compactacion {
  return {
    borrar: [],
    actualizar: Object.keys(delAlta).length > 0 ? [conDatos(alta, { ...alta.datos, ...delAlta })] : [],
    anadir: aparte ? [conDatos(nueva, aparte)] : [],
  };
}

/** Cuenta dueña del cambio: `/api/v1` responde 401 si no es la de la sesión (research D10). */
export const CABECERA_USUARIO = 'X-Habitos-Usuario';

export type Peticion = { method: 'POST' | 'PATCH' | 'PUT' | 'DELETE'; url: string; body?: unknown };

/** Petición a `/api/v1` de cada operación (data-model §2.1). */
export function aPeticion(op: NuevaOperacion): Peticion {
  const habito = `/api/v1/habits/${op.entityId}`;
  const tarea = `/api/v1/tasks/${op.entityId}`;
  switch (op.tipo) {
    case 'habit.create':
      return { method: 'POST', url: '/api/v1/habits', body: { id: op.entityId, ...op.datos } };
    case 'habit.update':
      return { method: 'PATCH', url: habito, body: op.datos };
    case 'habit.delete':
      return { method: 'DELETE', url: habito };
    case 'habit.log':
      return { method: op.datos.done ? 'PUT' : 'DELETE', url: `${habito}/logs/${op.datos.day}` };
    case 'habit.reorder':
      return { method: 'PUT', url: '/api/v1/habits/reorder', body: op.datos };
    case 'task.create':
      return { method: 'POST', url: '/api/v1/tasks', body: { id: op.entityId, ...op.datos } };
    case 'task.update':
      return { method: 'PATCH', url: tarea, body: op.datos };
    case 'task.delete':
      return { method: 'DELETE', url: tarea };
    case 'overdue.snooze':
      return { method: 'PATCH', url: '/api/v1/me', body: { overdueSnoozedDay: op.datos.day } };
  }
}

export type Respuesta = { status: number; mensaje?: string; retryAfter?: string | null };

export type Clasificacion =
  | { accion: 'confirmar' }
  | { accion: 'descartar'; motivo: 'borrado' }
  | { accion: 'descartar'; motivo: 'rechazo'; mensaje: string }
  | { accion: 'pausar' }
  | { accion: 'reintentar'; retryAfter?: number };

/**
 * Qué hacer con la operación según la respuesta (contrato api-v1-cola). Lo que no sea un rechazo
 * conocido se reintenta: nunca se descarta un cambio por un fallo que puede ser temporal.
 */
export function clasificar(op: NuevaOperacion, respuesta: Respuesta | Error): Clasificacion {
  if (respuesta instanceof Error) return { accion: 'reintentar' };
  const { status, mensaje } = respuesta;
  if (status >= 200 && status < 300) return { accion: 'confirmar' };
  if (status === 401) return { accion: 'pausar' };
  // Un alta no puede estar «borrada», y el perfil (`overdue.snooze`) existe siempre.
  if (status === 404 && !op.tipo.endsWith('.create') && op.tipo !== 'overdue.snooze') return { accion: 'descartar', motivo: 'borrado' };
  if ([400, 404, 409, 413, 422].includes(status)) {
    return { accion: 'descartar', motivo: 'rechazo', mensaje: mensaje ?? 'El servidor no lo ha aceptado' };
  }
  const segundos = Number(respuesta.retryAfter);
  return segundos > 0 ? { accion: 'reintentar', retryAfter: segundos } : { accion: 'reintentar' };
}

/** Espera antes del siguiente intento: 2 s, 4 s, 8 s… hasta 60 s (±20 %); con `Retry-After`, lo que pida. */
export function esperaReintento(intentos: number, retryAfter?: number): number {
  if (retryAfter) return retryAfter * 1000;
  const base = Math.min(2000 * 2 ** Math.max(0, intentos - 1), 60_000);
  return Math.round(base * (0.8 + Math.random() * 0.4));
}

/**
 * Lo que hay que quitar al descartar `rechazada`. Si era un alta, también todo lo posterior sobre
 * ese elemento (FR-022); `nMas` es cuántos cambios más se pierden con ella.
 */
export function descartarEnCascada(
  cola: Operacion[],
  rechazada: Operacion,
): { borrar: number[]; actualizar: Operacion[]; nMas: number } {
  const borrar = [rechazada.seq];
  const actualizar: Operacion[] = [];
  let nMas = 0;
  if (rechazada.tipo.endsWith('.create') && rechazada.entityId) {
    const posteriores = cola.filter((o) => o.seq > rechazada.seq);
    for (const op of posteriores) {
      if (op.entityId !== rechazada.entityId) continue;
      borrar.push(op.seq);
      nMas += 1;
    }
    quitarDeReordenes(posteriores, rechazada.entityId, borrar, actualizar);
  }
  return { borrar, actualizar, nMas };
}

export type Descarte = { motivo: 'borrado' } | { motivo: 'rechazo'; mensaje: string };

/** Textos del contrato cliente-sin-conexion §4. */
export function textoAviso(op: NuevaOperacion, resultado: Descarte, nMas: number): string {
  if (resultado.motivo === 'borrado') {
    const elemento = op.tipo.startsWith('task.') ? 'La tarea' : 'El hábito';
    return `${elemento} “${op.etiqueta}” se borró en otro dispositivo; tu cambio no se ha aplicado.`;
  }
  const texto = `No se ha guardado “${op.etiqueta}”: ${resultado.mensaje.replace(/\.$/, '')}.`;
  if (nMas === 0) return texto;
  return `${texto} (y ${nMas === 1 ? '1 cambio más' : `${nMas} cambios más`} sobre él)`;
}
