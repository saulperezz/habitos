import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { listArchivedHabits, listHabits } from '@/features/habits/queries';
import { getReview } from '@/features/review/queries';
import { addDays, currentStreak } from '@/lib/dates';
import { TodayView } from './today-view';

export const metadata: Metadata = { title: 'Hoy' };

export default async function TodayPage() {
  const { db, profile, today, nowTime, reviewDay } = await requireSession();
  const generadoEn = new Date().toISOString();
  const [habits, archivados, review] = await Promise.all([
    listHabits(db, { from: addDays(today, -365), to: today }),
    listArchivedHabits(db),
    getReview(db, reviewDay),
  ]);

  const yesterday = addDays(today, -1);
  const items = habits.map((h) => {
    const days = new Set(h.days);
    return {
      id: h.id,
      name: h.name,
      description: h.description,
      position: h.position,
      done: days.has(today),
      streakBefore: currentStreak(days, yesterday),
    };
  });
  const archived = archivados.map(({ id, name, description, position }) => ({ id, name, description, position }));
  const reviewDue =
    profile.review_enabled && habits.length > 0 && !review.completed && (reviewDay !== today || nowTime >= profile.review_time.slice(0, 5));

  return (
    <TodayView
      datos={{ today, timezone: profile.timezone, habits: items, archived, reviewDue, reviewCompleted: review.completed }}
      generadoEn={generadoEn}
    />
  );
}
