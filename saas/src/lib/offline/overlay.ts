/** Datos de las vistas: copia o *props* (research D7) y cambio de día (D11). Módulo puro. */
import { addDays, type Day } from '@/lib/dates';
import type { Task } from '@/lib/db/types';
import type { Operacion } from './queue';

export type Copia<T> = { datos: T; generadoEn: string };

/** La de `generadoEn` más reciente; en empate o sin copia, los *props*. */
export function elegirCopia<T>(props: Copia<T>, copia: Copia<T> | null): Copia<T> {
  return copia && Date.parse(copia.generadoEn) > Date.parse(props.generadoEn) ? copia : props;
}

export type HabitoHoy = {
  id: string;
  name: string;
  description: string | null;
  position: number;
  done: boolean;
  /** Racha que termina el día anterior a `today`. */
  streakBefore: number;
};

export type HabitoArchivado = { id: string; name: string; description: string | null; position?: number };

export type DatosHoy = {
  today: Day;
  timezone: string;
  habits: HabitoHoy[];
  archived: HabitoArchivado[];
  reviewDue: boolean;
  reviewCompleted: boolean;
};

/** Los datos conocidos vistos desde un día posterior: nada marcado y la racha hasta el día anterior. */
export function avanzarDia(datos: DatosHoy, dia: Day): DatosHoy {
  if (dia <= datos.today) return datos;
  const seguido = dia === addDays(datos.today, 1);
  return {
    ...datos,
    today: dia,
    habits: datos.habits.map((h) => ({ ...h, done: false, streakBefore: seguido && h.done ? h.streakBefore + 1 : 0 })),
    reviewDue: false,
    reviewCompleted: false,
  };
}

export type DatosTareas = { today: Day; nowTime: string; pending: Task[]; done: Task[] };

export type DatosDiario = {
  today: Day;
  monday: Day;
  timezone: string;
  notes: { day: Day; body: string; updated_at: string }[];
};

// ===== Cambios sin confirmar encima de los datos (FR-002) =====

/** Marcados del día que se está viendo; si hay varios del mismo hábito, gana el último. */
export function aplicarPendientesHoy(datos: DatosHoy, cambios: Operacion[]): DatosHoy {
  let habits = datos.habits;
  for (const op of cambios) {
    if (op.tipo !== 'habit.log' || op.datos.day !== datos.today) continue;
    habits = habits.map((h) => (h.id === op.entityId ? { ...h, done: op.datos.done } : h));
  }
  return { ...datos, habits };
}

/** Avanza día a día hasta `dia`, aplicando los cambios de cada uno (la racha los tiene en cuenta). */
export function hoyConPendientes(datos: DatosHoy, cambios: Operacion[], dia: Day): DatosHoy {
  let visto = aplicarPendientesHoy(datos, cambios);
  while (visto.today < dia) visto = aplicarPendientesHoy(avanzarDia(visto, addDays(visto.today, 1)), cambios);
  return visto;
}

/** El orden de `listPendingTasks`: fecha (sin fecha al final), sin hora antes, y creación. */
function ordenPendientes(a: Task, b: Task): number {
  const comparar = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
  return (
    comparar(a.due_date ?? '9999', b.due_date ?? '9999') ||
    comparar(a.due_time ?? '', b.due_time ?? '') ||
    comparar(a.created_at, b.created_at)
  );
}

export function aplicarPendientesTareas(datos: DatosTareas, cambios: Operacion[]): DatosTareas {
  let { pending, done } = datos;
  let tocado = false;
  for (const op of cambios) {
    const momento = new Date(op.creadaEn).toISOString();
    if (op.tipo === 'task.create') {
      if ([...pending, ...done].some((t) => t.id === op.entityId)) continue;
      pending = [
        ...pending,
        {
          id: op.entityId!,
          user_id: op.userId,
          title: op.datos.title,
          note: op.datos.note ?? null,
          due_date: op.datos.dueDate ?? null,
          due_time: op.datos.dueTime ?? null,
          done_at: null,
          created_at: momento,
          updated_at: momento,
        },
      ];
    } else if (op.tipo === 'task.delete') {
      pending = pending.filter((t) => t.id !== op.entityId);
      done = done.filter((t) => t.id !== op.entityId);
    } else if (op.tipo === 'task.update') {
      const actual = [...pending, ...done].find((t) => t.id === op.entityId);
      if (!actual) continue;
      const { title, note, dueDate, dueTime, done: hecha } = op.datos;
      const nueva: Task = {
        ...actual,
        title: title ?? actual.title,
        note: note === undefined ? actual.note : note,
        due_date: dueDate === undefined ? actual.due_date : dueDate,
        due_time: dueDate === null ? null : dueTime === undefined ? actual.due_time : dueTime,
        done_at: hecha === undefined ? actual.done_at : hecha ? (actual.done_at ?? momento) : null,
      };
      if (Boolean(nueva.done_at) === Boolean(actual.done_at)) {
        pending = pending.map((t) => (t.id === nueva.id ? nueva : t));
        done = done.map((t) => (t.id === nueva.id ? nueva : t));
      } else {
        pending = pending.filter((t) => t.id !== nueva.id);
        done = done.filter((t) => t.id !== nueva.id);
        if (nueva.done_at) done = [nueva, ...done];
        else pending = [...pending, nueva];
      }
    } else continue;
    tocado = true;
  }
  return tocado ? { ...datos, pending: [...pending].sort(ordenPendientes), done } : datos;
}

