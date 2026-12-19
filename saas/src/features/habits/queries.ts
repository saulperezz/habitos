import type { DB } from '@/lib/supabase/server';
import type { Habit } from '@/lib/db/types';
import { todayIn, type Day } from '@/lib/dates';
import { check } from '@/lib/errors';
import type { z } from 'zod';
import type { habitCreate, habitUpdate } from '@/lib/validation';

export type HabitWithLogs = Habit & { days: Day[] };

export async function listHabits(db: DB, range?: { from: Day; to: Day }): Promise<HabitWithLogs[]> {
  const habits = check(
    await db.from('habits').select('*').is('archived_at', null).order('position').order('created_at'),
  );
  if (!range || habits.length === 0) return habits.map((h) => ({ ...h, days: [] }));

  const logs = check(
    await db
      .from('habit_logs')
      .select('habit_id, day')
      .gte('day', range.from)
      .lte('day', range.to)
      .in('habit_id', habits.map((h) => h.id))
      .limit(100 * 400),
  );
  const byHabit = new Map<string, Day[]>();
  for (const l of logs) byHabit.set(l.habit_id, [...(byHabit.get(l.habit_id) ?? []), l.day]);
  return habits.map((h) => ({ ...h, days: (byHabit.get(h.id) ?? []).sort() }));
}

/** `max_rows` de Supabase (y el valor por defecto del proyecto alojado): tamaño de página de las lecturas. */
const PAGINA = 1000;

/**
 * Los hábitos con **todas** sus fechas hechas hasta `hasta` (spec 008, research D2), para las rachas
 * de Hoy. Solo activos, o también los archivados con `incluirArchivados`. Las marcas se leen
 * paginadas de 1000 en 1000, ordenadas por `(habit_id, day)`, hasta recibir una página incompleta:
 * una sola petición mientras haya menos de 1000 filas. `listHabits` (y por tanto la API) no cambia.
 */
export async function listHabitsConHechos(
  db: DB,
  hasta: Day,
  opciones: { incluirArchivados?: boolean } = {},
): Promise<HabitWithLogs[]> {
  let consulta = db.from('habits').select('*');
  if (!opciones.incluirArchivados) consulta = consulta.is('archived_at', null);
  const habits = check(await consulta.order('position').order('created_at'));
  if (habits.length === 0) return [];

  const ids = habits.map((h) => h.id);
  const porHabito = new Map<string, Day[]>();
  for (let desde = 0; ; desde += PAGINA) {
    const pagina = check(
      await db
        .from('habit_logs')
        .select('habit_id, day')
        .lte('day', hasta)
        .in('habit_id', ids)
        .order('habit_id')
        .order('day')
        .range(desde, desde + PAGINA - 1),
    );
    for (const l of pagina) {
      const dias = porHabito.get(l.habit_id);
      if (dias) dias.push(l.day);
      else porHabito.set(l.habit_id, [l.day]);
    }
    if (pagina.length < PAGINA) break;
  }
  return habits.map((h) => ({ ...h, days: porHabito.get(h.id) ?? [] }));
}

export type HabitoDelDia = { id: string; name: string };
export type HabitosDelDia = {
  hechos: (HabitoDelDia & { archivado: boolean })[];
  sinHacer: HabitoDelDia[];
  /** Los dos grupos juntos, en el orden de Hoy: así se pintan (los archivados quedan donde estén por `position`). */
  lista: (HabitoDelDia & { archivado: boolean; hecho: boolean })[];
};

/**
 * Los hábitos de un día para el Calendario (spec 008, research D9), de solo lectura:
 * - `hechos`: los que tienen marca ese día, archivados incluidos (con `archivado`);
 * - `sinHacer`: los activos sin marca cuya alta, pasada a la zona del perfil, es de ese día o anterior.
 * Dos lecturas en paralelo; la de marcas pide solo ese día. Orden de Hoy: `position` y `created_at`.
 */
export async function listHabitsDelDia(db: DB, dia: Day, timezone: string): Promise<HabitosDelDia> {
  const [habits, logs] = await Promise.all([
    db.from('habits').select('id, name, position, created_at, archived_at').order('position').order('created_at'),
    db.from('habit_logs').select('habit_id').eq('day', dia),
  ]);
  const hechosIds = new Set(check(logs).map((l) => l.habit_id));
  const todos = check(habits);
  const hechos = todos.filter((h) => hechosIds.has(h.id)).map((h) => ({ id: h.id, name: h.name, archivado: h.archived_at !== null }));
  const sinHacer = todos
    .filter((h) => !hechosIds.has(h.id) && h.archived_at === null && todayIn(timezone, new Date(h.created_at)) <= dia)
    .map((h) => ({ id: h.id, name: h.name }));
  const delDia = new Set([...hechos, ...sinHacer].map((h) => h.id));
  const lista = todos
    .filter((h) => delDia.has(h.id))
    .map((h) => ({ id: h.id, name: h.name, archivado: h.archived_at !== null, hecho: hechosIds.has(h.id) }));
  return { hechos, sinHacer, lista };
}

export async function listArchivedHabits(db: DB): Promise<Habit[]> {
  return check(
    await db.from('habits').select('*').not('archived_at', 'is', null).order('position').order('created_at'),
  );
}

/**
 * Alta idempotente (spec 005, research D2): con un `id` que ya existe en la cuenta devuelve esa
 * fila sin tocarla. La búsqueda previa evita llegar al disparador de límite en un reenvío.
 */
export async function createHabit(db: DB, input: z.infer<typeof habitCreate>): Promise<{ habit: Habit; created: boolean }> {
  const { id } = input;
  const buscar = async (suId: string) => check(await db.from('habits').select('*').eq('id', suId).maybeSingle());

  if (id) {
    const existente = await buscar(id);
    if (existente) return { habit: existente, created: false };
  }
  const last = check(
    await db.from('habits').select('position').is('archived_at', null).order('position', { ascending: false }).limit(1),
  );
  const alta = await db
    .from('habits')
    .insert({ id, name: input.name, description: input.description ?? null, position: (last[0]?.position ?? -1) + 1 })
    .select('*')
    .single();
  if (id && alta.error?.code === '23505') {
    // Otra petición lo creó entre medias; si no se ve, el id es de otra cuenta.
    const existente = await buscar(id);
    if (existente) return { habit: existente, created: false };
  }
  return { habit: check(alta), created: true };
}

export async function updateHabit(db: DB, id: string, input: z.infer<typeof habitUpdate>): Promise<Habit> {
  return check(
    await db
      .from('habits')
      .update({
        name: input.name,
        description: input.description,
        position: input.position,
        archived_at: input.archived === undefined ? undefined : input.archived ? new Date().toISOString() : null,
      })
      .eq('id', id)
      .select('*')
      .single(),
  );
}

export async function deleteHabit(db: DB, id: string): Promise<void> {
  // Sin `.single()`: repetir un borrado no es un error (research D3).
  check(await db.from('habits').delete().eq('id', id));
}

export async function reorderHabits(db: DB, ids: string[]): Promise<void> {
  // ≤100 hábitos por usuario: actualizaciones en paralelo, cada una protegida por RLS.
  const results = await Promise.all(ids.map((id, position) => db.from('habits').update({ position }).eq('id', id)));
  results.forEach((r) => check(r));
}

export async function setHabitDone(db: DB, habitId: string, day: Day, done: boolean): Promise<void> {
  if (done) {
    check(await db.from('habit_logs').upsert({ habit_id: habitId, day }, { onConflict: 'habit_id,day', ignoreDuplicates: true }));
  } else {
    check(await db.from('habit_logs').delete().eq('habit_id', habitId).eq('day', day));
  }
}
