'use client';

/**
 * «Ayer | Hoy» (spec 008, opción A de los mockups). Dos botones de 44×44 como mínimo; el activo lleva
 * `aria-pressed`. Se ve en Hoy y en Ayer, solo con hábitos activos (FR-010).
 */
export function ConmutadorDia({ enAyer, onAyer, onHoy }: { enAyer: boolean; onAyer: () => void; onHoy: () => void }) {
  return (
    <div className="conmutador" role="group" aria-label="Día que se marca">
      <button type="button" aria-pressed={enAyer} onClick={onAyer}>
        Ayer
      </button>
      <button type="button" aria-pressed={!enAyer} onClick={onHoy}>
        Hoy
      </button>
    </div>
  );
}
