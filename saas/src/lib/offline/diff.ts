/**
 * PATCH parcial (research D4): solo los campos que el usuario cambió respecto a los valores que
 * tenía el elemento al abrir la edición. Módulo puro.
 */
import type { DatosPorTipo } from './queue';

/** Como en los formularios y los esquemas Zod: sin espacios sobrantes y vacío = null. */
const texto = (v: string | null) => v?.trim() || null;

export function camposCambiadosHabito(
  antes: { name: string; description: string | null },
  formulario: { name: string; description: string | null },
): DatosPorTipo['habit.update'] {
  const cambios: DatosPorTipo['habit.update'] = {};
  if (formulario.name.trim() !== antes.name) cambios.name = formulario.name.trim();
  if (texto(formulario.description) !== texto(antes.description)) cambios.description = texto(formulario.description);
  return cambios;
}

type CamposTarea = { title: string; note: string | null; dueDate: string | null; dueTime: string | null };

export function camposCambiadosTarea(antes: CamposTarea, formulario: CamposTarea): DatosPorTipo['task.update'] {
  const cambios: DatosPorTipo['task.update'] = {};
  if (formulario.title.trim() !== antes.title) cambios.title = formulario.title.trim();
  if (texto(formulario.note) !== texto(antes.note)) cambios.note = texto(formulario.note);
  const dueDate = formulario.dueDate || null;
  const dueTime = formulario.dueTime?.slice(0, 5) || null;
  // La fecha y la hora viajan juntas: la hora necesita una fecha.
  if (dueDate !== (antes.dueDate || null) || dueTime !== (antes.dueTime?.slice(0, 5) || null)) {
    cambios.dueDate = dueDate;
    cambios.dueTime = dueTime;
  }
  return cambios;
}
