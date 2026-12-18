'use client';
import Link from 'next/link';
import { Cabecera } from '@/components/ui/cabecera';
import type { Day } from '@/lib/dates';
import { fechaDia } from './fechas';
import { ConflictMessage, SaveStatus } from './save-status';
import type { useNoteSaver } from './use-note-saver';
import { WeekHeader } from './week-header';

type Saver = ReturnType<typeof useNoteSaver>;

/** Los días con texto, del servidor o escritos aquí y aún sin enviar. */
export function diasConTexto(notes: readonly { day: Day }[], saver: Saver): Set<Day> {
  const dias = new Set<Day>();
  for (const n of notes) if (saver.valueOf(n.day).trim() !== '') dias.add(n.day);
  for (const [day, body] of Object.entries(saver.local)) if (body.trim() !== '') dias.add(day);
  return dias;
}

/** Las notas como texto corrido, cada una con su fecha; tocar una abre ese día. */
export function Semana({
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
