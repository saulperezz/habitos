'use client';
import { useOptimistic, useState, useTransition } from 'react';
import { useBorrador } from '@/lib/borradores';
import type { Task } from '@/lib/db/types';
import { addDays, type Day } from '@/lib/dates';
import { useEsEscritorio } from '@/lib/escritorio';
import { fechaCorta } from './campos-tarea';
import { abrirEdicion, borrarTarea, claveEditar, editarTarea, falloDe } from './envio-tarea';
import { FormularioTarea } from './formulario-tarea';
import { useOffline } from './offline-provider';
import { Icono } from './ui/iconos';

function diaDeFila(day: Day, today: Day): string {
  if (day === today) return 'Hoy';
  if (day === addDays(today, 1)) return 'Mañana';
  if (day === addDays(today, -1)) return 'Ayer';
  return fechaCorta(day);
}

export function TaskItem({
  task,
  today,
  overdue,
  showDate = true,
  showNote = true,
}: {
  task: Task;
  today: Day;
  overdue?: boolean;
  showDate?: boolean;
  showNote?: boolean;
}) {
  const [, start] = useTransition();
  const { avisar } = useOffline();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useOptimistic(Boolean(task.done_at));
  // La edición vive en un borrador: en el móvil la enseña la fila; en escritorio, el diálogo (007, D8).
  const editando = useBorrador(claveEditar(task.id))?.abierto === true;
  const escritorio = useEsEscritorio();

  const toggle = () =>
    start(async () => {
      setError(falloDe(await editarTarea(task, { done: !done }, () => setDone(!done))));
    });

  const reabrir = () =>
    start(async () => {
      setError(falloDe(await editarTarea(task, { unfinished: false })));
    });
  const borrar = () =>
    start(async () => {
      setError(await borrarTarea(task, avisar));
    });

  if (editando && !escritorio) {
    return (
      <li>
        <FormularioTarea clave={claveEditar(task.id)} today={today} />
      </li>
    );
  }

  const hora = task.due_time?.slice(0, 5);
  const conFecha = task.due_date && (showDate || overdue);
  const cuando = conFecha ? `${diaDeFila(task.due_date!, today)}${hora ? `, ${hora}` : ''}` : hora;

  return (
    <li className={`tarea ${done ? 'hecha' : ''} ${overdue && !done ? 'vencida' : ''}`}>
      <button
        type="button"
        className="tarea-marcar"
        onClick={toggle}
        aria-pressed={done}
        aria-label={`Marcar «${task.title}» como ${done ? 'pendiente' : 'hecha'}`}
      >
        <span className="cuadro">
          <Icono nombre="check" grosor={3.2} />
        </span>
      </button>
      <button
        type="button"
        className="tarea-abrir"
        data-abre={claveEditar(task.id)}
        onClick={() => {
          setError(null);
          abrirEdicion(task);
        }}
      >
        <span className="sr-only">Editar </span>
        <strong title={task.title}>{task.title}</strong>
        {showNote && task.note && <span className="tarea-nota">{task.note}</span>}
        {(cuando || (overdue && !done) || task.unfinished_at) && (
          <span className="tarea-meta">
            {overdue && !done && <span className="etiqueta vencida">Vencida</span>}
            {task.unfinished_at && !done && <span className="etiqueta">No la terminaste</span>}
            {cuando && <span>{cuando}</span>}
          </span>
        )}
        {error && (
          <span className="error-campo" role="alert">
            {error}
          </span>
        )}
      </button>
      {task.unfinished_at && !done && (
        <span className="tarea-fin flex items-center gap-1">
          <button type="button" className="btn suave compacto" aria-label={`Reabrir «${task.title}»`} onClick={reabrir}>
            Reabrir
          </button>
          <button type="button" className="icono-btn text-peligro" aria-label={`Eliminar «${task.title}»`} onClick={borrar}>
            <Icono nombre="papelera" />
          </button>
        </span>
      )}
    </li>
  );
}
