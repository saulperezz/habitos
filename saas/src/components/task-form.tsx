'use client';
import { useState, useTransition } from 'react';
import { createTaskAction } from '@/features/tasks/actions';
import { randomId } from '@/features/notes/pending-store';
import type { Day } from '@/lib/dates';
import { escribir } from '@/lib/offline/client';
import { CamposTarea, type ValoresTarea } from './campos-tarea';
import { Icono } from './ui/iconos';

/** Alta de tarea: una barra que se despliega. Con `fixedDate` (calendario) la fecha viene dada. */
export function TaskForm({ today, fixedDate }: { today: Day; fixedDate?: Day }) {
  const vacia = (): ValoresTarea => ({ title: '', note: '', dueDate: fixedDate ?? today, dueTime: '' });
  const [abierto, setAbierto] = useState(false);
  const [valores, setValores] = useState<ValoresTarea>(vacia);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const abrir = () => {
    setValores(vacia());
    setError(null);
    setAbierto(true);
  };

  if (!abierto) {
    return (
      <div className="nueva-tarea">
        <input
          readOnly
          placeholder={fixedDate ? 'Añadir tarea para este día…' : 'Añadir tarea…'}
          aria-label={fixedDate ? 'Nueva tarea para este día' : 'Nueva tarea'}
          onClick={abrir}
          onKeyDown={(e) => e.key === 'Enter' && abrir()}
        />
        <button type="button" className={`btn compacto ${fixedDate ? 'suave' : 'amarillo'}`} onClick={abrir}>
          <Icono nombre="mas" grosor={2.6} />
          Añadir
        </button>
      </div>
    );
  }

  return (
    <form
      className="formulario en-linea mt-3"
      aria-label="Nueva tarea"
      onSubmit={(e) => {
        e.preventDefault();
        // El id lo pone el dispositivo: reenviar el alta no la duplica (research D2).
        const id = randomId();
        const { title, note, dueDate } = valores;
        const datos = { title, note, dueDate, dueTime: dueDate ? valores.dueTime : '' };
        start(async () => {
          const r = await escribir({
            op: { tipo: 'task.create', entityId: id, datos, etiqueta: title.trim() },
            accion: () => createTaskAction({ id, ...datos }),
          });
          const fallo = r.estado === 'error' ? r.mensaje : r.estado === 'enviado' && r.resultado?.ok === false ? r.resultado.error : null;
          // Con un error el formulario sigue abierto: no se pierde lo escrito.
          if (fallo) setError(fallo);
          else setAbierto(false);
        });
      }}
    >
      <CamposTarea
        valores={valores}
        onCambio={(c) => setValores((v) => ({ ...v, ...c }))}
        today={today}
        fechaFija={Boolean(fixedDate)}
      />
      {error && (
        <p className="error-campo" role="alert">
          {error}
        </p>
      )}
      <div className="acciones-form">
        <button className="btn amarillo" disabled={pending || !valores.title.trim()}>
          Añadir tarea
        </button>
        <button type="button" className="btn suave" onClick={() => setAbierto(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
