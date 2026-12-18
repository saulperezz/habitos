'use client';
import { useMemo } from 'react';
import { useCopia } from '@/components/offline-provider';
import { PastillaEstado } from '@/components/ui/pastilla-estado';
import { useDia } from '@/components/use-dia';
import { resolverDiario, type ParametrosDiario } from '@/features/notes/rutas';
import { visibleDaysCurrentWeek, visibleDaysPastWeek, type WeekSummary } from '@/features/notes/weeks';
import type { Note } from '@/lib/db/types';
import { startOfWeek, type Day } from '@/lib/dates';
import { DiaFuturo, EditorDia, estaEscribiendo } from './dia-diario';
import { PastWeeksList } from './past-weeks-list';
import { Semana, diasConTexto } from './semana-texto';
import { SemanaLateral } from './semana-lateral';
import { useNoteSaver } from './use-note-saver';

/**
 * El Diario de móvil y de escritorio (007, research D12). **Un solo** `useNoteSaver`, `useCopia` y
 * `useDia` por página: la pieza del móvil y la del escritorio comparten guardado, así que nunca
 * hay dos guardados reintentando las mismas notas (principio IV).
 *
 * - Si la vista del móvil es el editor de `der` (`/notes`, `?d=`), el envoltorio no forma caja por
 *   debajo de 1024 px y el editor se ve como siempre.
 * - Si no (semana, semana pasada, lista de anteriores), se pinta además la pieza del móvil con
 *   `lg:hidden` y el envoltorio de escritorio lleva `hidden lg:grid`.
 */
export function DiarioVista({
  userId,
  timezone,
  today: todayProp,
  monday,
  notes: todas,
  weeks,
  params,
  generadoEn,
}: {
  userId: string;
  timezone: string;
  today: Day;
  monday: Day;
  notes: Note[];
  weeks: WeekSummary[];
  params: ParametrosDiario;
  generadoEn: string;
}) {
  const datos = useMemo(
    () => ({
      today: todayProp,
      monday,
      timezone,
      notes: todas.filter((n) => n.day >= monday).map(({ day, body, updated_at }) => ({ day, body, updated_at })),
    }),
    [todayProp, monday, timezone, todas],
  );
  const { notes: deLaSemana, today: hoyConocido } = useCopia('diario', datos, generadoEn).datos;
  // Las semanas pasadas no tienen copia: son siempre las del servidor.
  const pasadas = useMemo(
    () => todas.filter((n) => n.day < monday).map(({ day, body, updated_at }) => ({ day, body, updated_at })),
    [todas, monday],
  );
  const notes = useMemo(() => [...deLaSemana, ...pasadas], [deLaSemana, pasadas]);
  const saver = useNoteSaver(userId, notes);
  // Cambio de día con la app abierta o desde una copia: no mientras se escribe (FR-008, D11 de la 005).
  const today = useDia(timezone, hoyConocido, () => !estaEscribiendo(), saver.flush);

  const { movil, escritorio } = resolverDiario(params, today);
  const lunesActual = startOfWeek(today);
  const movilEsEditor = movil.tipo === 'hoy' || movil.tipo === 'dia-semana' || movil.tipo === 'fijo' || movil.tipo === 'futuro';
  const der = escritorio.der;

  const editor =
    der > today ? <DiaFuturo day={der} today={today} /> : <EditorDia key={der} day={der} today={today} saver={saver} />;

  let pieza: React.ReactNode = null;
  if (movil.tipo === 'anteriores') pieza = <PastWeeksList weeks={weeks} />;
  else if (movil.tipo === 'semana-actual') {
    const dias = visibleDaysCurrentWeek(lunesActual, today, diasConTexto(notes, saver));
    pieza = <Semana monday={lunesActual} currentMonday={lunesActual} today={today} dias={dias} saver={saver} />;
  } else if (movil.tipo === 'semana-pasada') {
    const dias = visibleDaysPastWeek(movil.monday, diasConTexto(notes, saver));
    pieza = <Semana monday={movil.monday} currentMonday={lunesActual} today={today} dias={dias} saver={saver} />;
  }

  return (
    <div data-papel>
      {/* Escritorio: el título y la pastilla de red, arriba del todo. */}
      <div className="diario-cab hidden lg:block">
        <h1 className="titulo-pantalla">Diario</h1>
        <PastillaEstado />
      </div>
      <div className={`diario-escritorio ${movilEsEditor ? 'contents lg:grid' : 'hidden lg:grid'}`}>
        <SemanaLateral
          izq={escritorio.izq}
          marcado={escritorio.marcado}
          der={der}
          today={today}
          notes={notes}
          weeks={weeks}
          saver={saver}
        />
        <div className="diario-der contents lg:block">{editor}</div>
      </div>
      {!movilEsEditor && <div className="lg:hidden">{pieza}</div>}
    </div>
  );
}
