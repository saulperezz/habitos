'use client';
import { createTaskAction, deleteTaskAction, updateTaskAction } from '@/features/tasks/actions';
import { randomId } from '@/features/notes/pending-store';
import { borradores, type Valores } from '@/lib/borradores';
import type { Task } from '@/lib/db/types';
import { escribir, type Escritura } from '@/lib/offline/client';
import { camposCambiadosTarea } from '@/lib/offline/diff';
import type { DatosPorTipo } from '@/lib/offline/queue';
import type { ValoresTarea } from './campos-tarea';
import type { useOffline } from './offline-provider';

/**
 * Envío de tareas, común a la pieza del móvil y al diálogo de escritorio (007, T038): las reglas
 * (alta con `idAlta`, edición con solo lo cambiado) viven aquí una sola vez.
 */
export type PantallaTarea = 'tareas' | 'hoy' | 'calendario';
type Resultado = { ok: true } | { ok: false; error: string };

export const claveNueva = (pantalla: PantallaTarea) => `tarea:nueva:${pantalla}`;
export const claveEditar = (id: string) => `tarea:editar:${id}`;

export const falloDe = (r: Escritura<Resultado>) =>
  r.estado === 'error' ? r.mensaje : r.estado === 'enviado' && r.resultado?.ok === false ? r.resultado.error : null;

export const editarTarea = (task: Pick<Task, 'id' | 'title'>, datos: DatosPorTipo['task.update'], optimista?: () => void) =>
  escribir({
    op: { tipo: 'task.update', entityId: task.id, datos, etiqueta: task.title },
    accion: () => updateTaskAction(task.id, datos),
    optimista,
  });

/** Deshacer un borrado: la tarea se vuelve a crear con lo mismo que tenía. */
async function recuperarTarea(task: Task): Promise<string | null> {
  const id = randomId();
  const datos = { title: task.title, note: task.note, dueDate: task.due_date, dueTime: task.due_time?.slice(0, 5) ?? null };
  const alta = await escribir({
    op: { tipo: 'task.create', entityId: id, datos, etiqueta: task.title },
    accion: () => createTaskAction({ id, ...datos }),
  });
  const fallo = falloDe(alta);
  if (fallo || (!task.done_at && !task.unfinished_at)) return fallo;
  const estado = task.done_at ? { done: true } : { unfinished: true };
  return falloDe(await editarTarea({ ...task, id }, estado));
}

export async function borrarTarea(task: Task, avisar: ReturnType<typeof useOffline>['avisar']): Promise<string | null> {
  const fallo = falloDe(
    await escribir({
      op: { tipo: 'task.delete', entityId: task.id, datos: {}, etiqueta: task.title },
      accion: () => deleteTaskAction(task.id),
    }),
  );
  if (!fallo) {
    avisar({
      texto: 'Tarea eliminada.',
      accion: {
        texto: 'Deshacer',
        alPulsar: () =>
          void recuperarTarea(task).then((otro) => {
            if (otro) avisar({ texto: otro });
          }),
      },
    });
  }
  return fallo;
}

/** Las tareas con una edición abierta, por clave: el diálogo las necesita para enviar y borrar. */
const enEdicion = new Map<string, Task>();
export const tareaEnEdicion = (clave: string) => enEdicion.get(clave);

export const valoresDe = (task: Task): ValoresTarea => ({
  title: task.title,
  note: task.note ?? '',
  dueDate: task.due_date ?? '',
  dueTime: task.due_time?.slice(0, 5) ?? '',
});

/** Abre el borrador de edición de una tarea. */
export function abrirEdicion(task: Task) {
  const clave = claveEditar(task.id);
  enEdicion.set(clave, task);
  const valores = valoresDe(task);
  borradores.abrir(clave, { valores, alta: false, antes: valores });
}

export function cerrarBorradorTarea(clave: string) {
  enEdicion.delete(clave);
  borradores.cerrar(clave);
}

/** Abre el borrador de una tarea nueva con los valores de partida. */
export function abrirAlta(pantalla: PantallaTarea, inicial: ValoresTarea, fechaFija: string | null = null) {
  borradores.abrir(claveNueva(pantalla), { valores: inicial, alta: true, fechaFija, antes: inicial });
}

/** ¿Hay algo escrito o cambiado respecto a como se abrió (o a lo último enviado)? */
export function hayCambios(clave: string): boolean {
  const b = borradores.leer(clave);
  if (!b) return false;
  const base: Valores = b.enviado ?? b.antes ?? {};
  return (['title', 'note', 'dueDate', 'dueTime'] as const).some((k) => (b.valores[k] ?? '') !== (base[k] ?? ''));
}

/** Alta: manda lo escrito con el id del borrador (una sola vez, aunque se pulse dos veces). */
export async function enviarAlta(clave: string): Promise<void> {
  const envio = borradores.empezarEnvio(clave);
  if (!envio?.idAlta) return;
  const id = envio.idAlta;
  const v = envio.valores as ValoresTarea;
  const datos = { title: v.title, note: v.note, dueDate: v.dueDate, dueTime: v.dueDate ? v.dueTime : '' };
  const r = await escribir({
    op: { tipo: 'task.create', entityId: id, datos, etiqueta: v.title.trim() },
    accion: () => createTaskAction({ id, ...datos }),
  });
  const fallo = falloDe(r);
  // Con un error el formulario sigue abierto: no se pierde lo escrito.
  borradores.terminarEnvio(clave, fallo ? { ok: false, error: fallo } : { ok: true });
}

/**
 * Edición: manda solo lo cambiado respecto a lo último enviado (research D4 de la 006).
 * Devuelve `true` si ya está todo guardado (nada que enviar o enviado bien).
 */
export async function enviarEdicion(clave: string): Promise<boolean> {
  const b = borradores.leer(clave);
  const task = enEdicion.get(clave);
  if (!b || !task) return false;
  const v = b.valores as ValoresTarea;
  // Sin título no se puede guardar: el formulario sigue abierto con lo escrito.
  if (!v.title.trim()) return false;
  const previo = (b.enviado ?? b.antes ?? {}) as ValoresTarea;
  const cambios = camposCambiadosTarea(previo, v);
  if (Object.keys(cambios).length === 0) return true;
  borradores.fijarEnviado(clave, { title: v.title.trim(), note: v.note, dueDate: v.dueDate, dueTime: v.dueTime });
  const fallo = falloDe(await editarTarea(task, cambios));
  if (fallo) {
    borradores.fijarEnviado(clave, previo);
    borradores.fijarError(clave, fallo);
    return false;
  }
  borradores.fijarError(clave, null);
  return true;
}
