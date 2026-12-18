'use client';
import { useOptimistic, useRef, useState, useTransition } from 'react';
import { createTaskAction, deleteTaskAction, updateTaskAction } from '@/features/tasks/actions';
import { randomId } from '@/features/notes/pending-store';
import type { Task } from '@/lib/db/types';
import { addDays, type Day } from '@/lib/dates';
import { escribir, type Escritura } from '@/lib/offline/client';
import { camposCambiadosTarea } from '@/lib/offline/diff';
import type { DatosPorTipo } from '@/lib/offline/queue';
import { CamposTarea, fechaCorta, type ValoresTarea } from './campos-tarea';
import { useOffline } from './offline-provider';
import { Icono } from './ui/iconos';

type Resultado = { ok: true } | { ok: false; error: string };

function diaDeFila(day: Day, today: Day): string {
  if (day === today) return 'Hoy';
  if (day === addDays(today, 1)) return 'Mañana';
  if (day === addDays(today, -1)) return 'Ayer';
  return fechaCorta(day);
}

const falloDe = (r: Escritura<Resultado>) =>
  r.estado === 'error' ? r.mensaje : r.estado === 'enviado' && r.resultado?.ok === false ? r.resultado.error : null;

const editarTarea = (task: Task, datos: DatosPorTipo['task.update'], optimista?: () => void) =>
  escribir({
    op: { tipo: 'task.update', entityId: task.id, datos, etiqueta: task.title },
    accion: () => updateTaskAction(task.id, datos),
    optimista,
  });

/** Deshacer un borrado: la tarea se vuelve a crear con lo mismo que tenía. */
async function recuperarTarea(task: Task): Promise<string | null> {
  const id = randomId();
  const datos = { title: task.title, note: task.note, dueDate: task.due_date, dueTime: task.due_time?.slice(0, 5) ?? null };
  const alta = await escribir({
    op: { tipo: 'task.create', entityId: id, datos, etiqueta: task.title },
    accion: () => createTaskAction({ id, ...datos }),
  });
  const fallo = falloDe(alta);
  if (fallo || (!task.done_at && !task.unfinished_at)) return fallo;
  const estado = task.done_at ? { done: true } : { unfinished: true };
  return falloDe(await editarTarea({ ...task, id }, estado));
}

async function borrarTarea(task: Task, avisar: ReturnType<typeof useOffline>['avisar']): Promise<string | null> {
  const fallo = falloDe(
    await escribir({
      op: { tipo: 'task.delete', entityId: task.id, datos: {}, etiqueta: task.title },
      accion: () => deleteTaskAction(task.id),
    }),
  );
  if (!fallo) {
    avisar({
      texto: 'Tarea eliminada.',
      accion: {
        texto: 'Deshacer',
        alPulsar: () =>
          void recuperarTarea(task).then((otro) => {
            if (otro) avisar({ texto: otro });
          }),
      },
    });
  }
  return fallo;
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
  const [editando, setEditando] = useState(false);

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

  if (editando) {
    return (
      <li>
        <EditarTarea task={task} today={today} cerrar={() => setEditando(false)} />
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
        onClick={() => {
          setError(null);
          setEditando(true);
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

/** Edición en línea; solo se envían los campos cambiados respecto a como estaba al abrir (D4). */
function EditarTarea({ task, today, cerrar }: { task: Task; today: Day; cerrar: () => void }) {
  const { avisar } = useOffline();
  const [antes] = useState(() => ({ title: task.title, note: task.note, dueDate: task.due_date, dueTime: task.due_time }));
  const [valores, setValores] = useState<ValoresTarea>(() => ({
    title: antes.title,
    note: antes.note ?? '',
    dueDate: antes.dueDate ?? '',
    dueTime: antes.dueTime?.slice(0, 5) ?? '',
  }));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // Lo último enviado: al salir del formulario y al pulsar «Guardar» solo va lo que falte.
  const enviado = useRef(antes);

  const borrar = () =>
    start(async () => {
      const fallo = await borrarTarea(task, avisar);
      if (fallo) setError(fallo);
    });

  /** Envía lo cambiado; `alTerminar` solo si se ha guardado. */
  const guardar = (alTerminar?: () => void) => {
    // Sin título no se puede guardar: el formulario sigue abierto con lo escrito.
    if (!valores.title.trim()) return;
    const previo = enviado.current;
    const cambios = camposCambiadosTarea(previo, valores);
    if (Object.keys(cambios).length === 0) return alTerminar?.();
    enviado.current = {
      title: valores.title.trim(),
      note: valores.note,
      dueDate: valores.dueDate || null,
      dueTime: valores.dueTime || null,
    };
    start(async () => {
      const fallo = falloDe(await editarTarea(task, cambios));
      // Con un error la edición sigue abierta: no se pierde lo escrito.
      if (fallo) {
        enviado.current = previo;
        setError(fallo);
      } else {
        setError(null);
        alTerminar?.();
      }
    });
  };

  return (
    <form
      className="formulario en-linea"
      aria-label="Editar tarea"
      onSubmit={(e) => {
        e.preventDefault();
        guardar(cerrar);
      }}
      // Salir del formulario también guarda. Moverse entre sus campos, no.
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) guardar();
      }}
      // Los botones no roban el foco: en iOS, tocar «Cancelar» contaría como salir y guardaría.
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).closest('button')) e.preventDefault();
      }}
    >
      <CamposTarea valores={valores} onCambio={(c) => setValores((v) => ({ ...v, ...c }))} today={today} />
      {error && (
        <p className="error-campo" role="alert">
          {error}
        </p>
      )}
      <div className="acciones-form">
        <button className="btn amarillo" disabled={pending || !valores.title.trim()}>
          Guardar
        </button>
        <button type="button" className="btn suave" onClick={cerrar}>
          Cancelar
        </button>
        <button type="button" className="icono-btn empuja text-peligro" aria-label="Eliminar tarea" disabled={pending} onClick={borrar}>
          <Icono nombre="papelera" />
        </button>
      </div>
    </form>
  );
}
