import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { listArchivedHabits, listHabits } from '@/features/habits/queries';
import { getReview } from '@/features/review/queries';
import { listOverdueCandidates } from '@/features/tasks/queries';
import { addDays, currentStreak, longestStreak } from '@/lib/dates';
import { TodayView } from './today-view';

export const metadata: Metadata = { title: 'Hoy' };

export default async function TodayPage() {
  const { db, profile, today, nowTime, reviewDay } = await requireSession();
  const generadoEn = new Date().toISOString();
  const [habits, archivados, review, tasks] = await Promise.all([
    listHabits(db, { from: addDays(today, -365), to: today }),
    listArchivedHabits(db),
    getReview(db, reviewDay),
    listOverdueCandidates(db, today),
  ]);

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
      done: days.has(today),
      streakBefore: currentStreak(days, yesterday),
      recientes: anteriores.filter((d) => d >= hace13),
      mejorAntes: longestStreak(new Set(anteriores)),
    };
  });
  const archived = archivados.map(({ id, name, description, position, archived_at }) => ({
    id,
    name,
    description,
    position,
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
