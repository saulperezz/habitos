'use client';
import Link from 'next/link';
import { useMemo } from 'react';
import { useCopia } from '@/components/offline-provider';
import { Cabecera } from '@/components/ui/cabecera';
import { useDia } from '@/components/use-dia';
import { visibleDaysCurrentWeek, visibleDaysPastWeek } from '@/features/notes/weeks';
import type { Note } from '@/lib/db/types';
import { startOfWeek, type Day } from '@/lib/dates';
import { fechaDia } from './fechas';
import { ConflictMessage, SaveStatus } from './save-status';
import { useNoteSaver } from './use-note-saver';
import { WeekHeader } from './week-header';

type Saver = ReturnType<typeof useNoteSaver>;

/** Los días con texto, del servidor o escritos aquí y aún sin enviar. */
function diasConTexto(notes: readonly { day: Day }[], saver: Saver): Set<Day> {
  const dias = new Set<Day>();
  for (const n of notes) if (saver.valueOf(n.day).trim() !== '') dias.add(n.day);
  for (const [day, body] of Object.entries(saver.local)) if (body.trim() !== '') dias.add(day);
  return dias;
}

/** La semana en curso: de lunes a hoy, con hoy siempre (FR-073). */
export function SemanaActual({
  userId,
  timezone,
  today: todayProp,
  monday: mondayProp,
  notes: notesProp,
  generadoEn,
}: {
  userId: string;
  timezone: string;
  today: Day;
  monday: Day;
  notes: Note[];
  generadoEn: string;
}) {
  const datos = useMemo(
    () => ({
      today: todayProp,
      monday: mondayProp,
      timezone,
      notes: notesProp.map(({ day, body, updated_at }) => ({ day, body, updated_at })),
    }),
    [todayProp, mondayProp, timezone, notesProp],
  );
  const { notes, today: hoyConocido } = useCopia('diario', datos, generadoEn).datos;
  const saver = useNoteSaver(userId, notes);
  const today = useDia(timezone, hoyConocido, undefined, saver.flush);
  const monday = startOfWeek(today);
  const dias = visibleDaysCurrentWeek(monday, today, diasConTexto(notes, saver));
  return <Semana monday={monday} currentMonday={monday} today={today} dias={dias} saver={saver} />;
}

/** Una semana pasada: solo los días con nota. */
export function SemanaPasada({
  userId,
  monday,
  currentMonday,
  today,
  notes,
}: {
  userId: string;
  monday: Day;
  currentMonday: Day;
  today: Day;
  notes: Note[];
}) {
  const saver = useNoteSaver(userId, notes);
  const dias = visibleDaysPastWeek(monday, diasConTexto(notes, saver));
  return <Semana monday={monday} currentMonday={currentMonday} today={today} dias={dias} saver={saver} />;
}

/** Las notas como texto corrido, cada una con su fecha; tocar una abre ese día. */
function Semana({
  monday,
  currentMonday,
  today,
  dias,
  saver,
}: {
  monday: Day;
  currentMonday: Day;
  today: Day;
  dias: Day[];
  saver: Saver;
}) {
  return (
    <div data-papel>
      <Cabecera titulo="Diario" />
      <div className="diario-acciones">
        <Link href="/notes?vista=anteriores" className="btn texto">
          Ver notas anteriores
        </Link>
        <SaveStatus state={saver.state} suelto />
      </div>
      <WeekHeader monday={monday} currentMonday={currentMonday} />
      {dias.length === 0 ? (
        <p className="sin-notas">Esta semana no tiene notas.</p>
      ) : (
        <ul>
          {dias.map((day) => {
            const texto = saver.valueOf(day);
            const esHoy = day === today;
            return (
              <li key={day}>
                {saver.notices[day] && <ConflictMessage notice={saver.notices[day]} />}
                <Link href={esHoy ? '/notes' : `/notes?d=${day}`} className={`dia-leer ${esHoy ? 'hoy' : ''}`}>
                  <span className="fecha-dia">{esHoy ? `Hoy, ${fechaDia(day)}` : fechaDia(day)}</span>
                  <span className={`texto-dia ${texto ? '' : 'vacia'}`}>{texto || 'Escribe aquí…'}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
