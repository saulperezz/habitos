'use client';
import { useState, useTransition } from 'react';
import { createHabitAction, deleteHabitAction, moveHabitAction, updateHabitAction } from '@/features/habits/actions';
import { randomId } from '@/features/notes/pending-store';
import { escribir, type Escritura } from '@/lib/offline/client';
import { camposCambiadosHabito } from '@/lib/offline/diff';
import type { DatosPorTipo } from '@/lib/offline/queue';

type H = { id: string; name: string; description: string | null };
type Resultado = { ok: true } | { ok: false; error: string };

const falloDe = (r: Escritura<Resultado>) =>
  r.estado === 'error' ? r.mensaje : r.estado === 'enviado' && r.resultado?.ok === false ? r.resultado.error : null;

const editar = (habit: H, datos: DatosPorTipo['habit.update']) =>
  escribir({
    op: { tipo: 'habit.update', entityId: habit.id, datos, etiqueta: habit.name },
    accion: () => updateHabitAction(habit.id, datos),
  });

const borrar = (habit: H) =>
  escribir({
    op: { tipo: 'habit.delete', entityId: habit.id, datos: {}, etiqueta: habit.name },
    accion: () => deleteHabitAction(habit.id),
  });

const confirmarBorrado = (habit: H) => confirm(`¿Eliminar «${habit.name}» y todo su historial?`);

/** Ejecuta un cambio y guarda su error, si lo hay. */
function useCambio() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<Escritura<Resultado>>, alAceptar?: () => void) =>
    start(async () => {
      const fallo = falloDe(await fn());
      if (!fallo) alAceptar?.();
      setError(fallo);
    });
  return { pending, error, run };
}

export function HabitManager({ habits, archived }: { habits: H[]; archived: H[] }) {
  const [editing, setEditing] = useState(false);
  return (
    <section className="space-y-3">
      <AddHabit />
      {habits.length > 0 && (
        <button type="button" className="min-h-11 text-sm font-semibold text-muted hover:text-text" onClick={() => setEditing(!editing)}>
          {editing ? 'Listo' : 'Editar hábitos'}
        </button>
      )}
      {editing && (
        <ul className="space-y-2">
          {habits.map((h, i) => (
            <EditableHabit key={h.id} habit={h} index={i} ids={habits.map((x) => x.id)} />
          ))}
        </ul>
      )}
      {archived.length > 0 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-muted">
            Archivados ({archived.length})
          </summary>
          <ul className="space-y-2">
            {archived.map((h) => (
              <ArchivedHabit key={h.id} habit={h} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

function AddHabit() {
  const { pending, error, run } = useCambio();
  const [name, setName] = useState('');

  return (
    <form
      className="flex flex-wrap gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        // El id lo pone el dispositivo: reenviar el alta no la duplica (research D2).
        const id = randomId();
        run(
          () =>
            escribir({
              op: { tipo: 'habit.create', entityId: id, datos: { name }, etiqueta: name.trim() },
              accion: () => createHabitAction({ id, name }),
            }),
          () => setName(''),
        );
      }}
    >
      <label htmlFor="new-habit" className="sr-only">Nuevo hábito</label>
      <input id="new-habit" className="input min-w-0 flex-1" placeholder="Nuevo hábito (p. ej. Leer 10 min)" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} required />
      <button className="btn-primary shrink-0" disabled={pending || !name.trim()}>Añadir</button>
      {error && <p className="error w-full" role="alert">{error}</p>}
    </form>
  );
}

function EditableHabit({ habit, index, ids }: { habit: H; index: number; ids: string[] }) {
  const { pending, error, run } = useCambio();
  // Valores al abrir la edición: solo se envía lo que el usuario cambia (research D4).
  const [antes, setAntes] = useState(() => ({ name: habit.name, description: habit.description }));
  const [name, setName] = useState(habit.name);
  const [description, setDescription] = useState(habit.description ?? '');

  const guardar = () => {
    const cambios = camposCambiadosHabito(antes, { name, description });
    if (Object.keys(cambios).length === 0) return;
    run(
      () => editar(habit, cambios),
      () => setAntes((previo) => ({ ...previo, ...cambios })),
    );
  };

  const move = (delta: number) => {
    const next = [...ids];
    const j = index + delta;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j]!, next[index]!];
    run(() =>
      escribir({
        op: { tipo: 'habit.reorder', entityId: null, datos: { ids: next }, etiqueta: 'Orden de los hábitos' },
        accion: () => moveHabitAction(next),
      }),
    );
  };

  return (
    <li className="card space-y-2">
      <input className="input" aria-label="Nombre" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      <input className="input" aria-label="Descripción" placeholder="Descripción (opcional)" maxLength={120} value={description} onChange={(e) => setDescription(e.target.value)} />
      {error && <p className="error" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" disabled={pending} onClick={guardar}>Guardar</button>
        <button type="button" className="btn-ghost min-w-11" aria-label="Subir" disabled={pending || index === 0} onClick={() => move(-1)}>↑</button>
        <button type="button" className="btn-ghost min-w-11" aria-label="Bajar" disabled={pending || index === ids.length - 1} onClick={() => move(1)}>↓</button>
        <button type="button" className="btn-ghost" disabled={pending} onClick={() => run(() => editar(habit, { archived: true }))}>Archivar</button>
        <button
          type="button"
          className="btn-danger ml-auto"
          disabled={pending}
          onClick={() => {
            if (confirmarBorrado(habit)) run(() => borrar(habit));
          }}
        >
          Eliminar
        </button>
      </div>
    </li>
  );
}

function ArchivedHabit({ habit }: { habit: H }) {
  const { pending, error, run } = useCambio();
  return (
    <li className="card space-y-2">
      <p className="font-semibold break-words">{habit.name}</p>
      {habit.description && <p className="text-sm break-words text-muted">{habit.description}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" disabled={pending} onClick={() => run(() => editar(habit, { archived: false }))}>Recuperar</button>
        <button
          type="button"
          className="btn-danger ml-auto"
          disabled={pending}
          onClick={() => {
            if (confirmarBorrado(habit)) run(() => borrar(habit));
          }}
        >
          Eliminar
        </button>
      </div>
    </li>
  );
}
