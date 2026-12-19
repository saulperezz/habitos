/** Datos de las vistas: copia o *props* (research D7) y cambio de día (D11). Módulo puro. */
import { addDays, type Day } from '@/lib/dates';
import type { Task } from '@/lib/db/types';
import { isOverdue } from '@/features/tasks/queries';
import { mejorRacha } from '@/lib/rachas';
import type { Operacion } from './queue';

export type Copia<T> = { datos: T; generadoEn: string };

/** La de `generadoEn` más reciente; en empate o sin copia, los *props*. */
export function elegirCopia<T>(props: Copia<T>, copia: Copia<T> | null): Copia<T> {
  return copia && Date.parse(copia.generadoEn) > Date.parse(props.generadoEn) ? copia : props;
}

/**
 * Un hábito de Hoy. Desde la 008 la única fuente de «hecho hoy/ayer», de las rachas y de «Últimos 14
 * días» es `hechos` (todas las fechas hechas hasta `today`). `done`, `streakBefore`, `recientes` y
 * `mejorAntes` ya no se envían: solo los tienen las copias anteriores a la 008 (se leen con
 * `hechosDe`, que nunca usa `streakBefore`).
 */
export type HabitoHoy = {
  id: string;
  name: string;
  description: string | null;
  position: number;
  /** Todas las fechas hechas hasta `today`. Las copias anteriores a la 008 no lo tienen. */
  hechos?: Day[];
  /** Solo copias anteriores a la 008. */
  done?: boolean;
  /** Solo copias anteriores a la 008: valor inflado, **no se lee nunca**. */
  streakBefore?: number;
  /** Solo copias anteriores a la 008: días hechos de los 13 anteriores a `today` (no están antes de la 006). */
  recientes?: Day[];
  /** Solo copias anteriores a la 008: la racha más larga antes de `today`. */
  mejorAntes?: number;
};

/** `done` y `streakBefore` solo los tiene un hábito archivado aquí y aún sin confirmar. */
export type HabitoArchivado = {
  id: string;
  name: string;
  description: string | null;
  position: number;
  hechos?: Day[];
  done?: boolean;
  streakBefore?: number;
  recientes?: Day[];
  mejorAntes?: number;
  archivedAt?: string | null;
};

/** Lo que `hechosDe`, `hechoEl` y `mejorDe` necesitan de un hábito. */
type ConHechos = Partial<Pick<HabitoHoy, 'hechos' | 'done' | 'recientes' | 'mejorAntes'>>;

/**
 * El conjunto efectivo de días hechos (research D4). Con `hechos`, ese. Sin él (copia anterior a la
 * 008): `recientes ∪ (done ? {today} : ∅)`; nunca `streakBefore`, que es el valor inflado.
 */
export function hechosDe(h: ConHechos, today: Day): ReadonlySet<Day> {
  if (h.hechos) return new Set(h.hechos);
  const conjunto = new Set(h.recientes ?? []);
  if (h.done) conjunto.add(today);
  return conjunto;
}

export function hechoEl(h: ConHechos, dia: Day, today: Day): boolean {
  return hechosDe(h, today).has(dia);
}

/** La mejor racha: `max(mejorAntes ?? 0, mejorRacha(conjunto))`; `mejorAntes` solo existe en copias antiguas. */
export function mejorDe(h: ConHechos, today: Day): number {
  return Math.max(h.mejorAntes ?? 0, mejorRacha(hechosDe(h, today)));
}

export type DatosHoy = {
  today: Day;
  timezone: string;
  habits: HabitoHoy[];
  archived: HabitoArchivado[];
  /** Pendientes con fecha hasta hoy. Una copia anterior a la 006 no las tiene: se lee como `[]`. */
  tasks: Task[];
  reviewDue: boolean;
  reviewCompleted: boolean;
};

/**
 * Una copia anterior a la 008 pasa a conjunto de fechas (`hechos`) con lo que sabía de `today`, y
 * deja de arrastrar `done`, `streakBefore` y `recientes`: nada de eso vale ya para otro día.
 * `mejorAntes` se conserva (`mejorDe` lo usa). Con `hechos` devuelve el mismo objeto.
 */
function conConjunto<T extends HabitoArchivado>(h: T, today: Day): T {
  if (h.hechos) return h;
  const copia: T = { ...h, hechos: [...hechosDe(h, today)].sort() };
  delete copia.done;
  delete copia.streakBefore;
  delete copia.recientes;
  return copia;
}

/**
 * ¿Ha cambiado el día mientras se veía Ayer? Ayer (`vistaDia`) solo lo es si hoy es el día siguiente:
 * con cualquier día posterior ya sería «anteayer» (spec 008, research D7). Un reloj hacia atrás no
 * cierra nada.
 */
export function diaCambiado(vistaDia: Day, hoyAhora: Day): boolean {
  return hoyAhora > addDays(vistaDia, 1);
}

/**
 * Los datos conocidos vistos desde un día posterior. Solo cambia `today` y el repaso: las rachas y
 * lo marcado salen del conjunto de fechas de cada hábito (spec 008, research D4), así que no hay
 * nada que arrastrar ni inflar.
 */
export function avanzarDia(datos: DatosHoy, dia: Day): DatosHoy {
  if (dia <= datos.today) return datos;
  return {
    ...datos,
    today: dia,
    habits: datos.habits.map((h) => conConjunto(h, datos.today)),
    archived: datos.archived.map((h) => conConjunto(h, datos.today)),
    reviewDue: false,
    reviewCompleted: false,
  };
}

/**
 * Todos los hábitos marcados en el día del repaso: el repaso de ese día queda hecho (FR-052). Entre
 * las 00:00 y las 04:00 el día del repaso es el anterior (el que se ve en Ayer): cuenta lo marcado
 * ahí aunque `today` sea otro (spec 008, research D8).
 */
export function todoMarcado(datos: DatosHoy, diaRepaso: Day): boolean {
  return datos.habits.length > 0 && datos.habits.every((h) => hechoEl(h, diaRepaso, datos.today));
}

/**
 * Si se muestra la tarjeta «Es hora del repaso». `hechoLocal` es el día que ya quedó hecho aquí y
 * que el servidor aún no ha confirmado: desmarcar después no lo deshace.
 */
export function repasoPendiente(datos: DatosHoy, diaRepaso: Day, hechoLocal: Day | null): boolean {
  if (!datos.reviewDue || datos.reviewCompleted || hechoLocal === diaRepaso) return false;
  return !todoMarcado(datos, diaRepaso);
}

/** Una copia guardada antes de la 006 no tiene `unfinished`: se lee como `[]`. */
export type DatosTareas = { today: Day; nowTime: string; pending: Task[]; done: Task[]; unfinished: Task[] };

export type DatosDiario = {
  today: Day;
  monday: Day;
  timezone: string;
  notes: { day: Day; body: string; updated_at: string }[];
};

/** Lo que necesita la hoja de tareas vencidas (spec 006). */
export type DatosVencidas = {
  today: Day;
  timezone: string;
  /** Pendientes con fecha hasta hoy. */
  tareas: Task[];
  /** El día en que se pulsó «Ahora no» en la cuenta. */
  aplazadaEl: Day | null;
};

/** Las ya preguntadas un día con «Todavía no», en este dispositivo. */
export type Preguntadas = { dia: Day; ids: string[] };

/** Claves de `localStorage` de la hoja, por cuenta. Se borran al cerrar sesión. */
export const claveAplazada = (userId: string) => `habitos:vencidas-aplazadas:${userId}`;
export const clavePreguntadas = (userId: string) => `habitos:vencidas-preguntadas:${userId}`;

/** Las vencidas por las que toca preguntar, de la más antigua a la más reciente. */
export function vencidasParaPreguntar(
  datos: DatosVencidas,
  cambios: Operacion[],
  ahora: { today: Day; time: string },
  preguntadas: Preguntadas | null,
): Task[] {
  const base: DatosTareas = { today: ahora.today, nowTime: ahora.time, pending: datos.tareas, done: [], unfinished: [] };
  const yaPreguntadas = new Set(preguntadas?.dia === ahora.today ? preguntadas.ids : []);
  return [...aplicarPendientesTareas(base, cambios).pending]
    .sort(ordenPendientes)
    .filter((t) => isOverdue(t, ahora.today, ahora.time) && !yaPreguntadas.has(t.id));
}

/** `false` si «Ahora no» ya se pulsó hoy: en la cuenta, aún en la cola o en este dispositivo. */
export function debePreguntar(datos: DatosVencidas, cambios: Operacion[], marcaLocal: string | null, hoy: Day): boolean {
  if (datos.aplazadaEl === hoy || marcaLocal === hoy) return false;
  return !cambios.some((op) => op.tipo === 'overdue.snooze' && op.datos.day === hoy);
}

// ===== Cambios sin confirmar encima de los datos (FR-002) =====

/** El hábito con `dia` añadido o quitado de su conjunto de fechas (también si venía de una copia antigua). */
export function conMarca<T extends HabitoArchivado>(h: T, dia: Day, hecho: boolean, today: Day): T {
  const conjunto = new Set(conConjunto(h, today).hechos);
  if (hecho) conjunto.add(dia);
  else conjunto.delete(dia);
  return { ...conConjunto(h, today), hechos: [...conjunto].sort() };
}

const porPosicion = <T extends { position: number }>(lista: T[]) => [...lista].sort((a, b) => a.position - b.position);

/**
 * Los cambios de hábitos en orden. Un marcado, de cualquier día, añade o quita ese día del conjunto de
 * fechas del hábito (`day` es la fecha absoluta que llevaba al tocar). Aplicarlos dos veces da el mismo resultado.
 */
export function aplicarPendientesHoy(datos: DatosHoy, cambios: Operacion[]): DatosHoy {
  let { habits, archived } = datos;
  for (const op of cambios) {
    const id = op.entityId;
    if (op.tipo === 'habit.log') {
      // De cualquier día (hoy, ayer…), también de un archivado: es lo que hace único el estado (FR-017).
      const { day, done } = op.datos;
      const marcar = <T extends HabitoArchivado>(h: T): T => (h.id === id ? conMarca(h, day, done, datos.today) : h);
      habits = habits.map(marcar);
      archived = archived.map(marcar);
    } else if (op.tipo === 'habit.create') {
      if ([...habits, ...archived].some((h) => h.id === id)) continue;
      const position = Math.max(-1, ...habits.map((h) => h.position)) + 1;
      const { name, description = null } = op.datos;
      habits = [...habits, { id: id!, name, description, position, hechos: [] }];
    } else if (op.tipo === 'habit.delete') {
      habits = habits.filter((h) => h.id !== id);
      archived = archived.filter((h) => h.id !== id);
    } else if (op.tipo === 'habit.reorder') {
      const orden = new Map(op.datos.ids.map((suId, i) => [suId, i]));
      habits = porPosicion(habits.map((h) => ({ ...h, position: orden.get(h.id) ?? h.position })));
    } else if (op.tipo === 'habit.update') {
      const { name, description, archived: archivar } = op.datos;
      const editar = <T extends HabitoArchivado>(h: T): T =>
        h.id !== id
          ? h
          : { ...h, name: name ?? h.name, description: description === undefined ? h.description : description };
      habits = habits.map(editar);
      archived = archived.map(editar);
      const activo = habits.find((h) => h.id === id);
      const guardado = archived.find((h) => h.id === id);
      if (archivar === true && activo) {
        habits = habits.filter((h) => h !== activo);
        archived = porPosicion([...archived, activo]);
      } else if (archivar === false && guardado) {
        archived = archived.filter((h) => h !== guardado);
        habits = porPosicion([...habits, guardado]); // conserva sus `hechos`
      }
    }
  }
  return { ...datos, habits, archived };
}

/** Avanza día a día hasta `dia`, aplicando los cambios de cada uno (la racha los tiene en cuenta). */
export function hoyConPendientes(datos: DatosHoy, cambios: Operacion[], dia: Day): DatosHoy {
  let visto = aplicarPendientesHoy(datos, cambios);
  while (visto.today < dia) visto = aplicarPendientesHoy(avanzarDia(visto, addDays(visto.today, 1)), cambios);
  return { ...visto, tasks: tareasDeHoy(datos.tasks ?? [], cambios, visto.today) };
}

/**
 * Las tareas que enseña Hoy, con la cola aplicada. Se aplica sobre todas las conocidas y se filtra
 * al final: una tarea creada para mañana aparece en cuanto cambia el día.
 */
function tareasDeHoy(tareas: Task[], cambios: Operacion[], hoy: Day): Task[] {
  const base: DatosTareas = { today: hoy, nowTime: '', pending: tareas, done: [], unfinished: [] };
  return aplicarPendientesTareas(base, cambios).pending.filter((t) => t.due_date !== null && t.due_date <= hoy);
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
  let unfinished = datos.unfinished ?? [];
  let tocado = false;
  const todas = () => [...pending, ...done, ...unfinished];
  const lista = (t: Task) => (t.done_at ? 'done' : t.unfinished_at ? 'unfinished' : 'pending');
  const sin = (l: Task[], id: string | null) => l.filter((t) => t.id !== id);
  for (const op of cambios) {
    const momento = new Date(op.creadaEn).toISOString();
    if (op.tipo === 'task.create') {
      if (todas().some((t) => t.id === op.entityId)) continue;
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
          unfinished_at: null,
          created_at: momento,
          updated_at: momento,
        },
      ];
    } else if (op.tipo === 'task.delete') {
      pending = sin(pending, op.entityId);
      done = sin(done, op.entityId);
      unfinished = sin(unfinished, op.entityId);
    } else if (op.tipo === 'task.update') {
      const actual = todas().find((t) => t.id === op.entityId);
      if (!actual) continue;
      const { title, note, dueDate, dueTime, done: hecha, unfinished: cerrada } = op.datos;
      const nueva: Task = {
        ...actual,
        title: title ?? actual.title,
        note: note === undefined ? actual.note : note,
        due_date: dueDate === undefined ? actual.due_date : dueDate,
        due_time: dueDate === null ? null : dueTime === undefined ? actual.due_time : dueTime,
        done_at: hecha ? (actual.done_at ?? momento) : hecha === false || cerrada ? null : actual.done_at,
        unfinished_at: cerrada
          ? (actual.unfinished_at ?? momento)
          : cerrada === false || hecha
            ? null
            : (actual.unfinished_at ?? null),
      };
      if (lista(nueva) === lista(actual)) {
        const cambiar = (l: Task[]) => l.map((t) => (t.id === nueva.id ? nueva : t));
        pending = cambiar(pending);
        done = cambiar(done);
        unfinished = cambiar(unfinished);
      } else {
        pending = sin(pending, nueva.id);
        done = sin(done, nueva.id);
        unfinished = sin(unfinished, nueva.id);
        if (nueva.done_at) done = [nueva, ...done];
        else if (nueva.unfinished_at) unfinished = [nueva, ...unfinished];
        else pending = [...pending, nueva];
      }
    } else continue;
    tocado = true;
  }
  if (tocado) return { ...datos, pending: [...pending].sort(ordenPendientes), done, unfinished };
  return datos.unfinished ? datos : { ...datos, unfinished };
}

