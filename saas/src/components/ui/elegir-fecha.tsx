'use client';
import { useEffect, useRef, useState } from 'react';
import { useEsEscritorio } from '@/lib/escritorio';

/**
 * El chip «Otro día» (spec 008, research D11): un `<label class="chip">` con un `<input type="date">`
 * invisible encima.
 * - Por debajo de 1024 px es exactamente el de siempre: tocar el campo abre el selector del sistema.
 * - En escritorio un clic en el campo solo enfoca sus partes, así que se abre el calendario por código
 *   (`showPicker`, que exige un gesto: el clic o Intro/Espacio lo son). Si el navegador no lo tiene o
 *   falla, el campo se muestra como un `<input type="date">` normal, con el foco, hasta que se pulsa
 *   Intro o Esc o se pierde el foco.
 */
export function ChipOtroDia({
  texto,
  activo,
  value,
  min,
  onCambio,
  name,
  onFocus,
}: {
  /** Lo que se lee en el chip: «Otro día» o la fecha elegida («dom 20 dic»). */
  texto: string;
  activo?: boolean;
  /** Controlado si se da; sin `value` el campo es libre (las vencidas reprograman al elegir). */
  value?: string;
  min?: string;
  onCambio: (valor: string) => void;
  name?: string;
  onFocus?: () => void;
}) {
  const escritorio = useEsEscritorio();
  const campo = useRef<HTMLInputElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (visible) campo.current?.focus();
  }, [visible]);

  const abrir = () => {
    try {
      if (typeof campo.current?.showPicker !== 'function') throw new Error('sin showPicker');
      campo.current.showPicker();
    } catch {
      setVisible(true);
    }
  };

  const manejadores = escritorio
    ? {
        onClick: () => {
          if (!visible) abrir();
        },
        onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
          if (visible) {
            if (e.key === 'Enter' || e.key === 'Escape') {
              e.preventDefault(); // ni envía el formulario ni cierra la hoja
              e.stopPropagation();
              setVisible(false);
            }
            return;
          }
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            abrir();
          }
        },
        onBlur: () => setVisible(false),
      }
    : {};

  return (
    <label className="chip first-letter:uppercase" data-activo={activo || undefined} data-visible={(visible && escritorio) || undefined}>
      {texto}
      <input
        ref={campo}
        type="date"
        aria-label="Otro día"
        name={name}
        min={min}
        {...(value === undefined ? {} : { value })}
        onFocus={onFocus}
        onChange={(e) => onCambio(e.target.value)}
        {...manejadores}
      />
    </label>
  );
}
