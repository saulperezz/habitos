'use client';
import { useState, useTransition } from 'react';
import { deleteHabitAction, moveHabitAction, updateHabitAction } from '@/features/habits/actions';
import { escribir, type Escritura } from '@/lib/offline/client';
import type { DatosPorTipo } from '@/lib/offline/queue';

type H = { id: string; name: string };
type Resultado = { ok: true } | { ok: false; error: string };

export const falloDe = (r: Escritura<Resultado>) =>
  r.estado === 'error' ? r.mensaje : r.estado === 'enviado' && r.resultado?.ok === false ? r.resultado.error : null;

export const editarHabito = (habit: H, datos: DatosPorTipo['habit.update']) =>
  escribir({
    op: { tipo: 'habit.update', entityId: habit.id, datos, etiqueta: habit.name },
    accion: () => updateHabitAction(habit.id, datos),
  });

export const borrarHabito = (habit: H) =>
  escribir({
    op: { tipo: 'habit.delete', entityId: habit.id, datos: {}, etiqueta: habit.name },
    accion: () => deleteHabitAction(habit.id),
  });

export const reordenarHabitos = (ids: string[]) =>
  escribir({
    op: { tipo: 'habit.reorder', entityId: null, datos: { ids }, etiqueta: 'Orden de los hábitos' },
    accion: () => moveHabitAction(ids),
  });

/** Ejecuta un cambio y guarda su error, si lo hay. */
export function useCambio() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<Escritura<Resultado>>, alAceptar?: () => void) =>
    start(async () => {
      const fallo = falloDe(await fn());
      if (!fallo) alAceptar?.();
      setError(fallo);
    });
  return { pending, error, run };
}
