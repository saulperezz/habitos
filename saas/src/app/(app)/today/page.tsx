import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { listHabitsConHechos } from '@/features/habits/queries';
import { getReview } from '@/features/review/queries';
import { listOverdueCandidates } from '@/features/tasks/queries';
import { addDays } from '@/lib/dates';
import { mejorRacha, rachaActual } from '@/lib/rachas';
import { TodayView } from './today-view';

export const metadata: Metadata = { title: 'Hoy' };

export default async function TodayPage() {
  const { db, profile, today, nowTime, reviewDay } = await requireSession();
  const generadoEn = new Date().toISOString();
  const [todos, review, tasks] = await Promise.all([
    listHabitsConHechos(db, today, { incluirArchivados: true }),
    getReview(db, reviewDay),
    listOverdueCandidates(db, today),
  ]);

  const habits = todos.filter((h) => h.archived_at === null);
  const archivados = todos.filter((h) => h.archived_at !== null);
  const yesterday = addDays(today, -1);
  const hace13 = addDays(today, -13);
  const items = habits.map((h) => {
    const days = new Set(h.days);
    const anteriores = h.days.filter((d) => d < today);
    return {
      id: h.id,
      name: h.name,
      description: h.description,
      position: h.position,
      hechos: h.days,
      done: days.has(today),
      streakBefore: rachaActual(days, yesterday),
      recientes: anteriores.filter((d) => d >= hace13),
      mejorAntes: mejorRacha(new Set(anteriores)),
    };
  });
  const archived = archivados.map(({ id, name, description, position, archived_at, days }) => ({
    id,
    name,
    description,
    position,
    hechos: days,
    archivedAt: archived_at,
  }));
  const reviewDue =
    profile.review_enabled && habits.length > 0 && !review.completed && (reviewDay !== today || nowTime >= profile.review_time.slice(0, 5));

  return (
    <TodayView
      datos={{ today, timezone: profile.timezone, habits: items, archived, tasks, reviewDue, reviewCompleted: review.completed }}
      generadoEn={generadoEn}
    />
  );
}
