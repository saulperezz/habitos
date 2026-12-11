import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { listHabits } from '@/features/habits/queries';
import { getReview } from '@/features/review/queries';
import { formatDay } from '@/lib/dates';
import { ReviewFlow } from './review-flow';

export const metadata: Metadata = { title: 'Repaso' };

/** El repaso del día (regla de las 04:00, FR-053). Sin barra inferior: la quita el layout. */
export default async function ReviewPage() {
  const { db, reviewDay } = await requireSession();
  const [habits, review] = await Promise.all([listHabits(db, { from: reviewDay, to: reviewDay }), getReview(db, reviewDay)]);
  return (
    <ReviewFlow
      day={reviewDay}
      dayLabel={formatDay(reviewDay).replace(',', '')}
      habits={habits.map((h) => ({ id: h.id, name: h.name, description: h.description }))}
      marked={habits.filter((h) => h.days.includes(reviewDay)).map((h) => h.id)}
      completed={review.completed}
    />
  );
}
