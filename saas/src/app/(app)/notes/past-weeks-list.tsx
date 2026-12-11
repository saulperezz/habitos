import Link from 'next/link';
import { Icono } from '@/components/ui/iconos';
import { PastillaEstado } from '@/components/ui/pastilla-estado';
import type { WeekSummary } from '@/features/notes/weeks';
import { rangoSemana } from './fechas';

/** Lista de semanas anteriores con notas, de la más reciente a la más antigua. */
export function PastWeeksList({ weeks }: { weeks: WeekSummary[] }) {
  return (
    <div data-papel>
      <header className="cabecera">
        <Link href="/notes?vista=semana" className="volver">
          <Icono nombre="atras" grosor={2.4} />
          Esta semana
        </Link>
      </header>
      <PastillaEstado />
      <h1 className="titulo-pantalla">Notas anteriores</h1>
      {weeks.length === 0 ? (
        <p className="sin-notas">Aún no hay semanas anteriores con notas.</p>
      ) : (
        <ul className="semanas-lista">
          {weeks.map((w) => (
            <li key={w.monday}>
              <Link href={`/notes?w=${w.monday}`}>
                <strong>{rangoSemana(w.monday)}</strong>
                <span>
                  {w.daysWithText} {w.daysWithText === 1 ? 'día' : 'días'} con nota. {w.excerpt}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
