'use client';
import Link from 'next/link';
import { useRef } from 'react';
import { Icono } from '@/components/ui/iconos';
import { PastillaEstado } from '@/components/ui/pastilla-estado';
import type { Day } from '@/lib/dates';
import { fechaDia, rutaSemana } from './fechas';
import { NoteField } from './note-field';
import { ConflictMessage, SaveStatus } from './save-status';
import type { useNoteSaver } from './use-note-saver';

export function estaEscribiendo(): boolean {
  return document.activeElement instanceof HTMLElement && document.activeElement.hasAttribute('data-diario-campo');
}

/** Un día futuro (solo se llega desde el calendario): no hay dónde escribir (FR-075). */
export function DiaFuturo({ day, today }: { day: Day; today: Day }) {
  return (
    <>
      <CabeceraDia day={day} today={today} />
      <div className="no-llega">
        <strong>Aún no ha llegado</strong>
        <p>Podrás escribir la nota de este día cuando llegue.</p>
        <Link href="/notes" className="btn suave">
          Escribir la de hoy
        </Link>
      </div>
    </>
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

export function EditorDia({ day, today, saver }: { day: Day; today: Day; saver: ReturnType<typeof useNoteSaver> }) {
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
    <>
      <CabeceraDia day={day} today={today} estado={<SaveStatus state={saver.state} />} />
      {/* En escritorio la pastilla de red va bajo el título «Diario», arriba del todo. */}
      <div className="contents lg:hidden">
        <PastillaEstado />
      </div>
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
    </>
  );
}
