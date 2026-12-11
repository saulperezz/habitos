import type { DB } from '@/lib/supabase/server';
import type { Task } from '@/lib/db/types';
import type { Day } from '@/lib/dates';
import { AppError, check } from '@/lib/errors';
import type { z } from 'zod';
import type { taskCreate, taskUpdate } from '@/lib/validation';

/** Tarea vencida: pendiente con fecha pasada, u hoy con hora ya pasada. */
export function isOverdue(
  t: Pick<Task, 'done_at' | 'due_date' | 'due_time'> & { unfinished_at?: string | null },
  today: Day,
  nowTime: string,
): boolean {
  if (t.done_at || t.unfinished_at || !t.due_date) return false;
  return t.due_date < today || (t.due_date === today && !!t.due_time && t.due_time.slice(0, 5) < nowTime);
}

/** Cursor opaco para paginar las cerradas por su fecha de cierre desc (keyset, sin OFFSET). */
function encodeCursor(closedAt: string | null, id: string) {
  return Buffer.from(JSON.stringify([closedAt, id])).toString('base64url');
}
function decodeCursor(cursor: string): [string, string] {
  try {
    const v = JSON.parse(Buffer.from(cursor, 'base64url').toString());
    if (Array.isArray(v) && typeof v[0] === 'string' && typeof v[1] === 'string') return [v[0], v[1]];
  } catch {}
  throw new AppError('bad_request', 'Cursor inválido.');
}

export async function listPendingTasks(db: DB, limit = 500): Promise<Task[]> {
  // Orden: por fecha (sin fecha al final), sin hora antes que con hora, luego por creación.
  return check(
    await db
      .from('tasks')
      .select('*')
      .is('done_at', null)
      .is('unfinished_at', null)
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('due_time', { ascending: true, nullsFirst: true })
      .order('created_at')
      .limit(limit),
  );
}

/** Pendientes con fecha hasta hoy: de ellas salen las vencidas (con `isOverdue`). */
export async function listOverdueCandidates(db: DB, today: Day, limit = 500): Promise<Task[]> {
  return check(
    await db
      .from('tasks')
      .select('*')
      .is('done_at', null)
      .is('unfinished_at', null)
      .lte('due_date', today)
      .order('due_date', { ascending: true })
      .order('due_time', { ascending: true, nullsFirst: true })
      .order('created_at')
      .limit(limit),
  );
}

export type Pagina = { items: Task[]; nextCursor: string | null };

async function listClosedTasks(db: DB, columna: 'done_at' | 'unfinished_at', limit: number, cursor?: string): Promise<Pagina> {
  let q = db.from('tasks').select('*').not(columna, 'is', null);
  if (cursor) {
    const [closedAt, id] = decodeCursor(cursor);
    q = q.or(`${columna}.lt.${closedAt},and(${columna}.eq.${closedAt},id.lt.${id})`);
  }
  const items = check(await q.order(columna, { ascending: false }).order('id', { ascending: false }).limit(limit + 1));
  const hasMore = items.length > limit;
  const page = hasMore ? items.slice(0, limit) : items;
  const ultima = page[page.length - 1];
  return { items: page, nextCursor: hasMore ? encodeCursor(ultima![columna], ultima!.id) : null };
}

export const listDoneTasks = (db: DB, limit = 50, cursor?: string) => listClosedTasks(db, 'done_at', limit, cursor);

export const listUnfinishedTasks = (db: DB, limit = 20, cursor?: string) =>
  listClosedTasks(db, 'unfinished_at', limit, cursor);

export async function listTasksInRange(db: DB, from: Day, to: Day): Promise<Task[]> {
  return check(
    await db.from('tasks').select('*').gte('due_date', from).lte('due_date', to).order('due_time', { nullsFirst: true }).limit(2000),
  );
}

/**
 * Alta idempotente (spec 005, research D2): con un `id` que ya existe en la cuenta devuelve esa
 * fila sin tocarla. La búsqueda previa evita llegar al disparador de límite en un reenvío.
 */
export async function createTask(db: DB, input: z.infer<typeof taskCreate>): Promise<{ task: Task; created: boolean }> {
  const { id } = input;
  const buscar = async (suId: string) => check(await db.from('tasks').select('*').eq('id', suId).maybeSingle());

  if (id) {
    const existente = await buscar(id);
    if (existente) return { task: existente, created: false };
  }
  const alta = await db
    .from('tasks')
    .insert({ id, title: input.title, note: input.note ?? null, due_date: input.dueDate ?? null, due_time: input.dueTime ?? null })
    .select('*')
    .single();
  if (id && alta.error?.code === '23505') {
    // Otra petición lo creó entre medias; si no se ve, el id es de otra cuenta.
    const existente = await buscar(id);
    if (existente) return { task: existente, created: false };
  }
  return { task: check(alta), created: true };
}

export async function updateTask(db: DB, id: string, input: z.infer<typeof taskUpdate>): Promise<Task> {
  const clearsDate = input.dueDate === null;
  const ahora = new Date().toISOString();
  // Completada y no finalizada se excluyen: activar una borra la otra en la misma sentencia.
  const doneAt = input.done ? ahora : input.done === false || input.unfinished ? null : undefined;
  const unfinishedAt = input.unfinished ? ahora : input.unfinished === false || input.done ? null : undefined;
  return check(
    await db
      .from('tasks')
      .update({
        title: input.title,
        note: input.note,
        due_date: input.dueDate,
        due_time: clearsDate ? null : input.dueTime,
        done_at: doneAt,
        unfinished_at: unfinishedAt,
      })
      .eq('id', id)
      .select('*')
      .single(),
  );
}

export async function deleteTask(db: DB, id: string): Promise<void> {
  // Sin `.single()`: repetir un borrado no es un error (research D3).
  check(await db.from('tasks').delete().eq('id', id));
}
