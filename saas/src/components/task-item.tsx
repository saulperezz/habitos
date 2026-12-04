'use client';
import { useOptimistic, useState, useTransition } from 'react';
import { deleteTaskAction, updateTaskAction } from '@/features/tasks/actions';
import type { Task } from '@/lib/db/types';
import { formatDay } from '@/lib/dates';
import { escribir, type Escritura } from '@/lib/offline/client';
import { camposCambiadosTarea } from '@/lib/offline/diff';
import type { DatosPorTipo } from '@/lib/offline/queue';

type Resultado = { ok: true } | { ok: false; error: string };

const falloDe = (r: Escritura<Resultado>) =>
  r.estado === 'error' ? r.mensaje : r.estado === 'enviado' && r.resultado?.ok === false ? r.resultado.error : null;

export function TaskItem({ task, overdue, showDate = true }: { task: Task; overdue?: boolean; showDate?: boolean }) {
  const [, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useOptimistic(Boolean(task.done_at));
  const [editando, setEditando] = useState(false);

  const editar = (datos: DatosPorTipo['task.update'], optimista?: () => void) =>
    escribir({
      op: { tipo: 'task.update', entityId: task.id, datos, etiqueta: task.title },
      accion: () => updateTaskAction(task.id, datos),
      optimista,
    });

  const toggle = () =>
    start(async () => {
      setError(falloDe(await editar({ done: !done }, () => setDone(!done))));
    });

  const borrar = () =>
    start(async () => {
      const r = await escribir({
        op: { tipo: 'task.delete', entityId: task.id, datos: {}, etiqueta: task.title },
        accion: () => deleteTaskAction(task.id),
      });
      setError(falloDe(r));
    });

  const when = [
    showDate && task.due_date ? formatDay(task.due_date, { weekday: 'short', day: 'numeric', month: 'short' }) : null,
    task.due_time ? task.due_time.slice(0, 5) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  if (editando) {
    return (
      <li className="card">
        <EditarTarea task={task} guardar={editar} cerrar={() => setEditando(false)} />
      </li>
    );
  }

  return (
    <li className="card flex items-start gap-3">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={done}
        aria-label={done ? 'Marcar como pendiente' : 'Marcar como hecha'}
        className="-m-2 grid size-11 shrink-0 place-items-center"
      >
        <span
          aria-hidden
          className={`grid size-7 place-items-center rounded-lg border-2 text-xs font-bold ${done ? 'border-accent bg-accent text-accent-ink' : 'border-border'}`}
        >
          {done ? '✓' : ''}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <p className={`font-semibold break-words ${done ? 'text-muted line-through' : ''}`}>{task.title}</p>
        {task.note && <p className="text-sm break-words text-muted">{task.note}</p>}
        {when && (
          <p className={`mt-0.5 text-xs font-semibold first-letter:uppercase ${overdue ? 'text-danger' : 'text-muted'}`}>
            {overdue ? 'Vencida · ' : ''}
            {when}
          </p>
        )}
        {error && <p className="error mt-2" role="alert">{error}</p>}
      </div>
      <div className="-my-2 -mr-2 flex shrink-0">
        <button
          type="button"
          aria-label="Editar tarea"
          className="grid size-11 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-text"
          onClick={() => {
            setError(null);
            setEditando(true);
          }}
        >
          ✎
        </button>
        <button
          type="button"
          aria-label="Eliminar tarea"
          className="grid size-11 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-danger"
          onClick={borrar}
        >
          ✕
        </button>
      </div>
    </li>
  );
}

/** Edición en línea; solo se envían los campos cambiados respecto a como estaba al abrir (D4). */
function EditarTarea({
  task,
  guardar,
  cerrar,
}: {
  task: Task;
  guardar: (datos: DatosPorTipo['task.update']) => Promise<Escritura<Resultado>>;
  cerrar: () => void;
}) {
  const [antes] = useState(() => ({ title: task.title, note: task.note, dueDate: task.due_date, dueTime: task.due_time }));
  const [title, setTitle] = useState(antes.title);
  const [note, setNote] = useState(antes.note ?? '');
  const [dueDate, setDueDate] = useState(antes.dueDate ?? '');
  const [dueTime, setDueTime] = useState(antes.dueTime?.slice(0, 5) ?? '');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const cambios = camposCambiadosTarea(antes, { title, note, dueDate, dueTime: dueDate ? dueTime : '' });
        if (Object.keys(cambios).length === 0) return cerrar();
        start(async () => {
          const fallo = falloDe(await guardar(cambios));
          // Con un error la edición sigue abierta: no se pierde lo escrito.
          if (fallo) setError(fallo);
          else cerrar();
        });
      }}
    >
      <label className="block">
        <span className="label">Título</span>
        <input className="input" maxLength={80} required value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      <label className="block">
        <span className="label">Nota</span>
        <input className="input" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">Fecha</span>
          <input type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Hora (opcional)</span>
          <input type="time" className="input" disabled={!dueDate} value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
        </label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending || !title.trim()}>Guardar</button>
        <button type="button" className="btn-ghost" onClick={cerrar}>Cancelar</button>
      </div>
    </form>
  );
}
