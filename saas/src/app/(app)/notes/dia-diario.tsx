'use client';
import Link from 'next/link';
import { useMemo, useRef } from 'react';
import { useCopia } from '@/components/offline-provider';
import { Icono } from '@/components/ui/iconos';
import { PastillaEstado } from '@/components/ui/pastilla-estado';
import { useDia } from '@/components/use-dia';
import type { Note } from '@/lib/db/types';
import type { Day } from '@/lib/dates';
import { fechaDia, rutaSemana } from './fechas';
import { NoteField } from './note-field';
import { ConflictMessage, SaveStatus } from './save-status';
import { useNoteSaver } from './use-note-saver';

export function estaEscribiendo(): boolean {
  return document.activeElement instanceof HTMLElement && document.activeElement.hasAttribute('data-diario-campo');
}

/** `/notes`: el día de hoy, que funciona sin conexión y avanza solo al cambiar de día. */
export function HoyDiario({
  userId,
  timezone,
  today: todayProp,
  monday,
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
      monday,
      timezone,
      notes: notesProp.map(({ day, body, updated_at }) => ({ day, body, updated_at })),
    }),
    [todayProp, monday, timezone, notesProp],
  );
  const { notes, today: hoyConocido } = useCopia('diario', datos, generadoEn).datos;
  const saver = useNoteSaver(userId, notes);
  // Cambio de día con la app abierta o desde una copia: no mientras se escribe (FR-008, D11 de la 005).
  const today = useDia(timezone, hoyConocido, () => !estaEscribiendo(), saver.flush);
  return <EditorDia key={today} day={today} today={today} saver={saver} />;
}

/**
 * `?d=` de la semana en curso. Como la vista de semana, usa la copia del dispositivo: abierto sin
 * conexión enseña lo último guardado, no lo que tenía la página al guardarse.
 */
export function DiaDeLaSemana({
  userId,
  day,
  timezone,
  today,
  monday,
  notes: notesProp,
  generadoEn,
}: {
  userId: string;
  day: Day;
  timezone: string;
  today: Day;
  monday: Day;
  notes: Note[];
  generadoEn: string;
}) {
  const datos = useMemo(
    () => ({
      today,
      monday,
      timezone,
      notes: notesProp.map(({ day, body, updated_at }) => ({ day, body, updated_at })),
    }),
    [today, monday, timezone, notesProp],
  );
  const copia = useCopia('diario', datos, generadoEn).datos;
  // Una copia de una semana posterior ya no trae este día.
  const vigente = day >= copia.monday ? copia : datos;
  const saver = useNoteSaver(userId, vigente.notes);
  return <EditorDia day={day} today={vigente.today} saver={saver} />;
}

/** `/notes?d=<día>` de una semana anterior. */
export function DiaFijo({ userId, day, today, notes }: { userId: string; day: Day; today: Day; notes: Note[] }) {
  const saver = useNoteSaver(userId, notes);
  return <EditorDia day={day} today={today} saver={saver} />;
}

/** Un día futuro (solo se llega desde el calendario): no hay dónde escribir (FR-075). */
export function DiaFuturo({ day, today }: { day: Day; today: Day }) {
  return (
    <div data-papel>
      <CabeceraDia day={day} today={today} />
      <div className="no-llega">
        <strong>Aún no ha llegado</strong>
        <p>Podrás escribir la nota de este día cuando llegue.</p>
        <Link href="/notes" className="btn suave">
          Escribir la de hoy
        </Link>
      </div>
    </div>
  );
}

function CabeceraDia({ day, today, estado }: { day: Day; today: Day; estado?: React.ReactNode }) {
  return (
    <header className="dia-cabeza">
      <Link href={rutaSemana(day, today)} className="icono-btn" aria-label="Ver la semana">
        <Icono nombre="atras" grosor={2.4} />
      </Link>
      <div>
        <h1>{fechaDia(day)}</h1>
        {estado}
      </div>
    </header>
  );
}

function EditorDia({ day, today, saver }: { day: Day; today: Day; saver: ReturnType<typeof useNoteSaver> }) {
  const campo = useRef<HTMLTextAreaElement>(null);

  // Tocar bajo el texto escribe al final de la nota, no a la altura del dedo (FR-072). El foco se
  // pone dentro del mismo toque, que es lo único con lo que iOS abre el teclado.
  const escribirAlFinal = () => {
    const el = campo.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    el.setSelectionRange(el.value.length, el.value.length);
  };

  return (
    <div data-papel>
      <CabeceraDia day={day} today={today} estado={<SaveStatus state={saver.state} />} />
      <PastillaEstado />
      {saver.notices[day] && <ConflictMessage notice={saver.notices[day]} />}
      <div className="dia-escribir">
        <NoteField
          ref={campo}
          value={saver.valueOf(day)}
          onChange={(v) => saver.setText(day, v)}
          label={`Nota del ${fechaDia(day)}`}
          placeholder={day === today ? 'Escribe aquí…' : undefined}
        />
        <div className="dia-hueco" aria-hidden onPointerDown={(e) => e.preventDefault()} onClick={escribirAlFinal} />
      </div>
    </div>
  );
}
