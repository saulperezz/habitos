'use client';
import { ChipOtroDia } from '@/components/ui/elegir-fecha';
import { addDays, formatDay, type Day } from '@/lib/dates';

/** «lun 7 dic»: la fecha corta de las filas y los botones (la mayúscula la pone el CSS). */
export const fechaCorta = (day: Day) => formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');

export type ValoresTarea = { title: string; note: string; dueDate: string; dueTime: string };

/**
 * Los campos de una tarea, iguales al crearla y al editarla. Con `fechaFija` (calendario) la fecha
 * viene dada y no se muestra.
 */
export function CamposTarea({
  valores,
  onCambio,
  today,
  fechaFija = false,
  onFoco,
}: {
  valores: ValoresTarea;
  onCambio: (cambio: Partial<ValoresTarea>) => void;
  today: Day;
  fechaFija?: boolean;
  /** Avisa de qué campo recibe el foco, para devolvérselo al cruzar los 1024 px (007, FR-062). */
  onFoco?: (campo: string) => void;
}) {
  const { title, note, dueDate, dueTime } = valores;
  const manana = addDays(today, 1);
  const otra = dueDate !== '' && dueDate !== today && dueDate !== manana;
  const foco = (campo: string) => ({ name: campo, onFocus: () => onFoco?.(campo) });
  const poner = (dia: string) => onCambio(dia ? { dueDate: dia } : { dueDate: '', dueTime: '' });

  return (
    <>
      <label className="campo">
        <span>Título</span>
        <input
          autoFocus
          required
          maxLength={80}
          {...foco('title')}
          placeholder="Qué hay que hacer"
          value={title}
          onChange={(e) => onCambio({ title: e.target.value })}
        />
      </label>
      <label className="campo">
        <span>Nota (opcional)</span>
        <input
          maxLength={200}
          {...foco('note')}
          placeholder="Un detalle que no quieras olvidar"
          value={note}
          onChange={(e) => onCambio({ note: e.target.value })}
        />
      </label>
      {!fechaFija && (
        <div className="campo" role="group" aria-label="Fecha">
          <span>Fecha</span>
          <div className="chips">
            <button type="button" className="chip" aria-pressed={dueDate === today} onClick={() => poner(today)}>
              Hoy
            </button>
            <button type="button" className="chip" aria-pressed={dueDate === manana} onClick={() => poner(manana)}>
              Mañana
            </button>
            <ChipOtroDia
              texto={otra ? fechaCorta(dueDate) : 'Otro día'}
              activo={otra}
              value={dueDate}
              onCambio={poner}
              name="dueDate"
              onFocus={() => onFoco?.('dueDate')}
            />
            <button type="button" className="chip" aria-pressed={dueDate === ''} onClick={() => poner('')}>
              Sin fecha
            </button>
          </div>
        </div>
      )}
      <label className="campo">
        <span>Hora (opcional)</span>
        <input
          type="time"
          className="max-w-40"
          disabled={!dueDate}
          {...foco('dueTime')}
          value={dueTime}
          onChange={(e) => onCambio({ dueTime: e.target.value })}
        />
      </label>
    </>
  );
}
