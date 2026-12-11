import { NextResponse } from 'next/server';
import { route, readJson, parse, searchParams } from '@/lib/server/api';
import { taskCreate, taskListQuery } from '@/lib/validation';
import { createTask, listDoneTasks, listPendingTasks, listUnfinishedTasks } from '@/features/tasks/queries';

/** GET /api/v1/tasks?status=pending|done|unfinished&limit=50&cursor=… */
export const GET = route(async ({ db, request }) => {
  const q = parse(taskListQuery, searchParams(request));
  if (q.status === 'done') return listDoneTasks(db, q.limit, q.cursor);
  if (q.status === 'unfinished') return listUnfinishedTasks(db, q.limit, q.cursor);
  return { items: await listPendingTasks(db, 500), nextCursor: null };
});

/** 201 si se crea; 200 si ya existía una tarea con ese `id` (reenvío de la cola). */
export const POST = route(async ({ db, request }) => {
  const { task, created } = await createTask(db, await readJson(request, taskCreate));
  return NextResponse.json({ data: task }, { status: created ? 201 : 200 });
});
