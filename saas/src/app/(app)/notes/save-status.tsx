import { TEXTO_CONFLICTO } from '@/lib/offline/diary';
import type { ConflictNotice, SaveState } from './use-note-saver';

const STATE_TEXT: Record<SaveState, string> = {
  idle: '',
  saving: 'Guardando…',
  saved: 'Guardado',
  unsaved: 'Sin guardar',
};

/** Indicador discreto del guardado. Cuelga bajo la fecha del día; con `suelto`, va en línea. */
export function SaveStatus({ state, suelto = false }: { state: SaveState; suelto?: boolean }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={`estado-guardado ${suelto ? '!static' : ''} ${state === 'unsaved' ? '!text-peligro' : ''}`}
    >
      {STATE_TEXT[state]}
    </span>
  );
}

/** Aviso de conflicto entre dispositivos. */
export function ConflictMessage({ notice }: { notice: ConflictNotice }) {
  return (
    <p
      role="status"
      className={`my-2 rounded-control px-3 py-2 text-sm ${notice === 'too_long' ? 'bg-peligro-suave text-peligro' : 'bg-superficie-2 text-texto'}`}
    >
      {TEXTO_CONFLICTO[notice]}
    </p>
  );
}
