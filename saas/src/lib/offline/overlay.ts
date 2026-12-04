/** Datos de las vistas: copia o *props* (research D7) y cambio de día (D11). Módulo puro. */
import { addDays, type Day } from '@/lib/dates';
import type { Task } from '@/lib/db/types';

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
