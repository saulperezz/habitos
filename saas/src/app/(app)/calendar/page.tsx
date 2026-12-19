import type { Metadata } from 'next';
import Link from 'next/link';
import { requireSession } from '@/lib/server/session';
import { isOverdue, listTasksInRange } from '@/features/tasks/queries';
import { listHabitsDelDia } from '@/features/habits/queries';
import { listNotes } from '@/features/notes/queries';
import { addDays, formatDay, formatMonth, isValidDay, monthGrid, shiftMonth } from '@/lib/dates';
import { DialogoTarea } from '@/components/dialogo-tarea';
import { TaskForm } from '@/components/task-form';
import { TaskItem } from '@/components/task-item';
import { Cabecera } from '@/components/ui/cabecera';
import { Icono } from '@/components/ui/iconos';
import { HabitosDelDia } from './habitos-del-dia';
import { BloqueoSinConexion, SoloConConexion } from './solo-con-conexion';

export const metadata: Metadata = { title: 'Calendario' };

const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

/**
 * El mes, con qué días tienen tareas o nota, y el día elegido (FR-060, FR-061). Los hábitos solo salen en
 * el día elegido, de solo lectura y hasta hoy (spec 008, research D9); el mes no los marca.
 */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ m?: string; d?: string }> }) {
  const { db, today, nowTime, profile } = await requireSession();
  const sp = await searchParams;
  const selected = sp.d && isValidDay(sp.d) ? sp.d : today;
  const month = sp.m && /^\d{4}-\d{2}$/.test(sp.m) && isValidDay(`${sp.m}-01`) ? sp.m : selected.slice(0, 7);
  const cells = monthGrid(month);
  const from = `${month}-01`;
  const to = cells[cells.length - 1]!;

  // Un día futuro no tiene historial de hábitos: ni se consulta (research D9).
  const [tasks, notes, habitosDia] = await Promise.all([
    listTasksInRange(db, from, to),
    listNotes(db, from, to),
    selected <= today ? listHabitsDelDia(db, selected, profile.timezone) : null,
  ]);

  const pendientes = tasks.filter((t) => !t.done_at && !t.unfinished_at);
  const noteDays = new Set(notes.filter((n) => n.body.trim() !== '').map((n) => n.day));

  const selectedInMonth = selected.startsWith(month);
  // Del día elegido, todas: las completadas salen con su estilo de hecho.
  const dayTasks = selectedInMonth ? tasks.filter((t) => t.due_date === selected) : [];
  const note = notes.find((n) => n.day === selected);

  return (
    <>
      <Cabecera titulo="Calendario" />
      <div className="cal-mes">
      <div className="mes-cabeza">
        <Link href={`/calendar?m=${shiftMonth(month, -1)}`} className="icono-btn relleno" aria-label="Mes anterior">
          <Icono nombre="atras" grosor={2.4} />
        </Link>
        <h2>{formatMonth(month)}</h2>
        <Link href={`/calendar?m=${shiftMonth(month, 1)}`} className="icono-btn relleno" aria-label="Mes siguiente">
          <Icono nombre="adelante" grosor={2.4} />
        </Link>
      </div>

      <div className="mes">
        <div className="mes-dias" aria-hidden>
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="mes-rejilla">
          {cells.map((d, i) => {
            if (!d) return <span key={`e${i}`} />;
            const suyas = pendientes.filter((t) => t.due_date === d);
            const vencida = suyas.some((t) => isOverdue(t, today, nowTime));
            const conNota = noteDays.has(d);
            const etiqueta = [
              formatDay(d),
              suyas.length > 0 && `${suyas.length} ${suyas.length === 1 ? 'tarea' : 'tareas'}${vencida ? ' (vencidas)' : ''}`,
              conNota && 'con nota',
            ]
              .filter(Boolean)
              .join(', ');
            return (
              <Link
                key={d}
                href={`/calendar?m=${month}&d=${d}`}
                scroll={false}
                aria-label={etiqueta}
                aria-current={d === selected ? 'date' : undefined}
                className={`celda ${d < today ? 'pasado' : ''} ${d === today ? 'hoy' : ''}`}
              >
                {Number(d.slice(8))}
                <span className="marcas">
                  {suyas.length > 0 && <i className={`t ${vencida ? 'venc' : ''}`} />}
                  {conNota && <i className="n" />}
                </span>
              </Link>
            );
          })}
        </div>
        <p className="leyenda px-2 pt-1">
          <span>
            <i className="!w-3.5 bg-hecho" />
            Tareas
          </span>
          <span>
            <i className="!w-3.5 bg-peligro" />
            Vencidas
          </span>
          <span>
            <i className="!rounded-full border-2 border-current" />
            Nota del diario
          </span>
        </p>
        <BloqueoSinConexion />
      </div>
      </div>

      {selectedInMonth && (
        <SoloConConexion>
          <section className="dia-lista">
            <h2>{formatDay(selected).replace(',', '')}</h2>
            {dayTasks.length > 0 ? (
              <ul className="grupo">
                {dayTasks.map((t) => (
                  <TaskItem key={t.id} task={t} today={today} showDate={false} showNote={false} overdue={isOverdue(t, today, nowTime)} />
                ))}
              </ul>
            ) : (
              <div className="grupo">
                <p className="vacio-linea">Sin tareas este día.</p>
              </div>
            )}
            {habitosDia && <HabitosDelDia datos={habitosDia} esHoy={selected === today} marcarEnHoy={selected >= addDays(today, -1)} />}
            <div className="mt-2">
              <TaskForm key={selected} today={today} fixedDate={selected} pantalla="calendario" />
            </div>
            <Link href={`/notes?d=${selected}`} className="nota-dia">
              <b>Diario</b>
              {note?.body.trim() ? <span>{note.body}</span> : <span className="text-texto-2">Escribir una nota para este día…</span>}
            </Link>
          </section>
        </SoloConConexion>
      )}
      <DialogoTarea pantalla="calendario" today={today} />
    </>
  );
}
