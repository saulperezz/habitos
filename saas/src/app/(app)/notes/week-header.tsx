import Link from 'next/link';
import { Icono } from '@/components/ui/iconos';
import { addDays, type Day } from '@/lib/dates';
import { rangoSemana, semanaDel } from './fechas';

export type EnlacesSemana = { anterior: string; siguiente: string };

/**
 * «‹ Esta semana ›». La flecha › está desactivada en la semana actual. Por defecto los enlaces son
 * los del móvil; el escritorio pasa los suyos, que conservan el día de la derecha (007, FR-044).
 */
export function WeekHeader({
  monday,
  currentMonday,
  enlaces,
}: {
  monday: Day;
  currentMonday: Day;
  enlaces?: EnlacesSemana;
}) {
  const prev = addDays(monday, -7);
  const next = addDays(monday, 7);
  const isCurrent = monday >= currentMonday;
  const hrefAnterior = enlaces?.anterior ?? `/notes?w=${prev}`;
  const hrefSiguiente = enlaces?.siguiente ?? (next >= currentMonday ? '/notes?vista=semana' : `/notes?w=${next}`);

  return (
    <div className="semana-cabeza">
      <Link href={hrefAnterior} aria-label="Semana anterior" className="icono-btn relleno">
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
        <Link href={hrefSiguiente} aria-label="Semana siguiente" className="icono-btn relleno">
          <Icono nombre="adelante" grosor={2.4} />
        </Link>
      )}
    </div>
  );
}
