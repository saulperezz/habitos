import Link from 'next/link';
import { Icono } from '@/components/ui/iconos';
import { addDays, type Day } from '@/lib/dates';
import { rangoSemana, semanaDel } from './fechas';

/** «‹ Esta semana ›». La flecha › está desactivada en la semana actual. */
export function WeekHeader({ monday, currentMonday }: { monday: Day; currentMonday: Day }) {
  const prev = addDays(monday, -7);
  const next = addDays(monday, 7);
  const isCurrent = monday >= currentMonday;

  return (
    <div className="semana-cabeza">
      <Link href={`/notes?w=${prev}`} aria-label="Semana anterior" className="icono-btn relleno">
        <Icono nombre="atras" grosor={2.4} />
      </Link>
      <p>
        {isCurrent ? 'Esta semana' : semanaDel(monday)}
        <small>{rangoSemana(monday)}</small>
      </p>
      {isCurrent ? (
        <span role="link" aria-label="Semana siguiente" aria-disabled="true" className="icono-btn relleno">
          <Icono nombre="adelante" grosor={2.4} />
        </span>
      ) : (
        <Link
          href={next >= currentMonday ? '/notes?vista=semana' : `/notes?w=${next}`}
          aria-label="Semana siguiente"
          className="icono-btn relleno"
        >
          <Icono nombre="adelante" grosor={2.4} />
        </Link>
      )}
    </div>
  );
}
