import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { listNotes, listNotesBefore } from '@/features/notes/queries';
import { resolverDiario } from '@/features/notes/rutas';
import { groupWeeks } from '@/features/notes/weeks';
import { addDays, startOfWeek } from '@/lib/dates';
import { DiarioVista } from './diario-vista';

export const metadata: Metadata = { title: 'Diario' };

type Search = { d?: string; w?: string; vista?: string };

/**
 * Diario (spec 006, research D10; 007, research D12): `/notes` hoy · `?d=<día>` un día ·
 * `?vista=semana` la semana en curso · `?w=<día>` otra semana · `?vista=anteriores` la lista.
 * En escritorio las combinaciones (`?w=&d=`, `?vista=anteriores&d=`) enseñan semana y día a la vez.
 * `resolverDiario` decide qué ve cada vista; aquí solo se piden las notas que hacen falta.
 */
export default async function NotesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const { db, user, profile, today } = await requireSession();
  const params = await searchParams;
  const currentMonday = startOfWeek(today);
  const generadoEn = new Date().toISOString();
  const { movil, escritorio } = resolverDiario(params, today);

  // Siempre la semana en curso (es la copia del dispositivo); más la semana de la izquierda y el
  // día de la derecha si caen fuera de ella.
  const rangos: [string, string][] = [[currentMonday, today]];
  if (escritorio.izq.tipo === 'semana' && escritorio.izq.monday < currentMonday) {
    rangos.push([escritorio.izq.monday, addDays(escritorio.izq.monday, 6)]);
  }
  if (escritorio.der < currentMonday && !rangos.some(([a, b]) => escritorio.der >= a && escritorio.der <= b)) {
    rangos.push([escritorio.der, escritorio.der]);
  }
  if (movil.tipo === 'semana-pasada' && !rangos.some(([a]) => a === movil.monday)) {
    rangos.push([movil.monday, addDays(movil.monday, 6)]);
  }
  const [listas, anteriores] = await Promise.all([
    Promise.all(rangos.map(([desde, hasta]) => listNotes(db, desde, hasta))),
    escritorio.izq.tipo === 'anteriores' || movil.tipo === 'anteriores' ? listNotesBefore(db, currentMonday) : Promise.resolve([]),
  ]);
  const notes = [...new Map(listas.flat().map((n) => [n.day, n])).values()];

  return (
    <DiarioVista
      userId={user.id}
      timezone={profile.timezone}
      today={today}
      monday={currentMonday}
      notes={notes}
      weeks={groupWeeks(anteriores)}
      params={params}
      generadoEn={generadoEn}
    />
  );
}
