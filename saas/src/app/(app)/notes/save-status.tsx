import { TEXTO_CONFLICTO } from '@/lib/offline/diary';
import type { ConflictNotice, SaveState } from './use-note-saver';

const STATE_TEXT: Record<SaveState, string> = {
  idle: '',
  saving: 'Guardando…',
  saved: 'Guardado',
  unsaved: 'Sin guardar',
};

/** Indicador discreto del guardado (FR-013). */
export function SaveStatus({ state }: { state: SaveState }) {
  return (
    <span aria-live="polite" className={`text-xs ${state === 'unsaved' ? 'text-warn' : 'text-muted'}`}>
      {STATE_TEXT[state]}
    </span>
  );
}

/** Aviso de conflicto entre dispositivos (FR-030). */
export function ConflictMessage({ notice }: { notice: ConflictNotice }) {
  return (
    <p role="status" className={`my-1 rounded-xl px-3 py-2 text-sm ${notice === 'too_long' ? 'bg-danger-soft text-danger' : 'bg-accent-soft text-text'}`}>
      {TEXTO_CONFLICTO[notice]}
    </p>
  );
}
