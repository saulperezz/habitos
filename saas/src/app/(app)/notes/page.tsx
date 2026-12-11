import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { listNotes, listNotesBefore } from '@/features/notes/queries';
import { groupWeeks } from '@/features/notes/weeks';
import { addDays, isValidDay, startOfWeek } from '@/lib/dates';
import { DiaDeLaSemana, DiaFijo, DiaFuturo, HoyDiario } from './dia-diario';
import { PastWeeksList } from './past-weeks-list';
import { SemanaActual, SemanaPasada } from './semana-texto';

export const metadata: Metadata = { title: 'Diario' };

type Search = { d?: string; w?: string; vista?: string };

/**
 * Diario (spec 006, research D10): `/notes` hoy en vista de día · `?d=<día>` un día ·
 * `?vista=semana` la semana en curso · `?w=<día>` otra semana · `?vista=anteriores` la lista.
 */
export default async function NotesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { db, user, profile, today } = await requireSession();
  const { d, w, vista } = await searchParams;
  const currentMonday = startOfWeek(today);
  const generadoEn = new Date().toISOString();

  if (vista === 'anteriores') {
    const weeks = groupWeeks(await listNotesBefore(db, currentMonday));
    return <PastWeeksList weeks={weeks} />;
  }

  const dia = d && isValidDay(d) ? d : null;
  if (dia && dia > today) return <DiaFuturo day={dia} today={today} />;
  if (dia && dia < currentMonday) {
    return <DiaFijo key={dia} userId={user.id} day={dia} today={today} notes={await listNotes(db, dia, dia)} />;
  }

  const pedida = w && isValidDay(w) ? startOfWeek(w) : null;
  if (pedida && pedida < currentMonday) {
    const notes = await listNotes(db, pedida, addDays(pedida, 6));
    return (
      <SemanaPasada key={pedida} userId={user.id} monday={pedida} currentMonday={currentMonday} today={today} notes={notes} />
    );
  }

  const datos = {
    userId: user.id,
    timezone: profile.timezone,
    today,
    monday: currentMonday,
    notes: await listNotes(db, currentMonday, today),
    generadoEn,
  };
  if (dia) return <DiaDeLaSemana key={dia} day={dia} {...datos} />;
  return vista === 'semana' || pedida ? <SemanaActual {...datos} /> : <HoyDiario {...datos} />;
}
