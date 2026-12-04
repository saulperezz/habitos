import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { listDoneTasks, listPendingTasks } from '@/features/tasks/queries';
import { TasksView } from './tasks-view';

export const metadata: Metadata = { title: 'Tareas' };

export default async function TasksPage() {
  const { db, today, nowTime } = await requireSession();
  const generadoEn = new Date().toISOString();
  const [pending, done] = await Promise.all([listPendingTasks(db), listDoneTasks(db, 20)]);

  return <TasksView datos={{ today, nowTime, pending, done: done.items }} generadoEn={generadoEn} />;
}
