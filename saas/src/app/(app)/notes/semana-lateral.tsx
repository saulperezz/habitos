'use client';
import Link from 'next/link';
import { Icono } from '@/components/ui/iconos';
import {
  hrefAnteriores,
  hrefDia,
  hrefEstaSemana,
  hrefSemana,
  semanaAnterior,
  semanaSiguiente,
  type ColumnaIzquierda,
} from '@/features/notes/rutas';
import { visibleDaysCurrentWeek, visibleDaysPastWeek, type WeekSummary } from '@/features/notes/weeks';
import { startOfWeek, type Day } from '@/lib/dates';
import { fechaDia } from './fechas';
import { ListaSemanas } from './past-weeks-list';
import { diasConTexto } from './semana-texto';
import type { useNoteSaver } from './use-note-saver';
import { WeekHeader } from './week-header';

type Saver = ReturnType<typeof useNoteSaver>;

/**
 * Columna izquierda del Diario de escritorio (007, FR-042 a FR-044): la semana con sus días y un
 * extracto de cada uno, o la lista de semanas anteriores. Todos los enlaces conservan el día de la
 * derecha. Los extractos salen del mismo guardado que el editor (`saver.valueOf`).
 */
export function SemanaLateral({
  izq,
  marcado,
  der,
  today,
  notes,
  weeks,
  saver,
}: {
  izq: ColumnaIzquierda;
  marcado: Day | null;
  der: Day;
  today: Day;
  notes: readonly { day: Day }[];
  weeks: WeekSummary[];
  saver: Saver;
}) {
  if (izq.tipo === 'anteriores') {
    return (
      <div className="diario-izq hidden lg:block">
        <Link href={hrefEstaSemana(der, today)} className="volver">
          <Icono nombre="atras" grosor={2.4} />
          Esta semana
        </Link>
        <h2 className="diario-izq-titulo">Notas anteriores</h2>
        {weeks.length === 0 ? (
          <p className="sin-notas">Aún no hay semanas anteriores con notas.</p>
        ) : (
          <ListaSemanas weeks={weeks} href={(monday) => hrefSemana(monday, der)} />
        )}
      </div>
    );
  }

  const { monday } = izq;
  const lunesActual = startOfWeek(today);
  const conTexto = diasConTexto(notes, saver);
  const dias = monday >= lunesActual ? visibleDaysCurrentWeek(monday, today, conTexto) : visibleDaysPastWeek(monday, conTexto);
  const siguiente = semanaSiguiente(monday);

  return (
    <div className="diario-izq hidden lg:block">
      <WeekHeader
        monday={monday}
        currentMonday={lunesActual}
        enlaces={{
          anterior: hrefSemana(semanaAnterior(monday), der),
          siguiente: hrefSemana(siguiente > lunesActual ? lunesActual : siguiente, der),
        }}
      />
      {dias.length === 0 ? (
        <p className="sin-notas">Esta semana no tiene notas.</p>
      ) : (
        <ul className="dias-lista">
          {dias.map((day) => {
            const texto = saver.valueOf(day).trim().slice(0, 240);
            const esHoy = day === today;
            return (
              <li key={day}>
                <Link
                  href={hrefDia(day)}
                  className={`dia-item ${esHoy ? 'hoy' : ''}`}
                  aria-current={day === marcado ? 'date' : undefined}
                >
                  <span className="fecha-dia">{esHoy ? `Hoy, ${fechaDia(day)}` : fechaDia(day)}</span>
                  <span className={`extracto ${texto ? '' : 'vacia'}`}>{texto || 'Escribe aquí…'}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Link href={hrefAnteriores(der)} className="btn texto ver-anteriores">
        Ver notas anteriores
      </Link>
    </div>
  );
}
