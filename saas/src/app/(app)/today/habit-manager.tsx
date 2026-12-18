'use client';
import { useState } from 'react';
import { createHabitAction } from '@/features/habits/actions';
import { randomId } from '@/features/notes/pending-store';
import { useOffline } from '@/components/offline-provider';
import { HojaInferior, type MotivoCierre } from '@/components/ui/hoja-inferior';
import { Icono } from '@/components/ui/iconos';
import { formatDay } from '@/lib/dates';
import { escribir } from '@/lib/offline/client';
import type { HabitoArchivado } from '@/lib/offline/overlay';
import { borrarHabito, editarHabito, falloDe, useCambio } from './cambios-habito';

/** Final de Hoy (FR-014): «Nuevo hábito» y la lista plegable de archivados. */
export function HabitManager({
  hayHabitos,
  archived,
  onNuevo,
}: {
  hayHabitos: boolean;
  archived: HabitoArchivado[];
  onNuevo: () => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [aBorrar, setABorrar] = useState<HabitoArchivado | null>(null);

  return (
    <section className="mt-[var(--espacio-bloque)]">
      {/* Sin hábitos, el botón está arriba, en la bienvenida. */}
      {hayHabitos && (
        <button type="button" className="fila-nueva" aria-haspopup="dialog" data-abre="habito:nuevo" onClick={onNuevo}>
          <Icono nombre="mas" grosor={2.4} />
          Nuevo hábito
        </button>
      )}
      {archived.length > 0 && (
        <div className="plegable">
          <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>
            <span>
              Archivados<small>{archived.length}</small>
            </span>
            <Icono nombre="abajo" />
          </button>
          {abierto && (
            <ul className="grupo">
              {archived.map((h) => (
                <Archivado key={h.id} habit={h} onBorrar={() => setABorrar(h)} />
              ))}
            </ul>
          )}
        </div>
      )}
      {aBorrar && <ConfirmarBorrado habit={aBorrar} onCerrar={() => setABorrar(null)} />}
    </section>
  );
}

function Archivado({ habit, onBorrar }: { habit: HabitoArchivado; onBorrar: () => void }) {
  const { pending, error, run } = useCambio();
  return (
    <li className="tarea items-center py-1.5 pr-2 pl-4">
      <span className="min-w-0 flex-1 break-words">
        <strong className="font-[650]">{habit.name}</strong>
        {habit.archivedAt && (
          <span className="tarea-meta">
            Archivado el {formatDay(habit.archivedAt.slice(0, 10), { day: 'numeric', month: 'long' })}
          </span>
        )}
        {error && (
          <span className="error-campo block" role="alert">
            {error}
          </span>
        )}
      </span>
      <button type="button" className="icono-btn text-texto-2" aria-label={`Borrar «${habit.name}»`} data-abre={`borrar:${habit.id}`} onClick={onBorrar}>
        <Icono nombre="papelera" />
      </button>
      <button
        type="button"
        className="btn suave compacto"
        disabled={pending}
        onClick={() => run(() => editarHabito(habit, { archived: false }))}
      >
        Recuperar
      </button>
    </li>
  );
}

function ConfirmarBorrado({ habit, onCerrar }: { habit: HabitoArchivado; onCerrar: () => void }) {
  const { avisar } = useOffline();
  return (
    <HojaInferior titulo={`¿Borrar «${habit.name}»?`} onCerrar={onCerrar}>
      <div className="confirmar">
        <p>Se borra con todo su historial. No se puede deshacer.</p>
        <div className="acciones-form">
          <button
            type="button"
            className="btn peligro-lleno flex-1"
            onClick={() => {
              onCerrar();
              void borrarHabito(habit).then((r) => avisar({ texto: falloDe(r) ?? `«${habit.name}» borrado.` }));
            }}
          >
            Borrar hábito
          </button>
          <button type="button" className="btn suave" onClick={onCerrar}>
            Cancelar
          </button>
        </div>
      </div>
    </HojaInferior>
  );
}

/** Alta en una hoja (captura 24). Con una sugerencia, el nombre ya viene escrito. */
export function NuevoHabito({ sugerencia, onCerrar }: { sugerencia: string; onCerrar: () => void }) {
  const { avisar } = useOffline();
  const { pending, error, run } = useCambio();
  const [name, setName] = useState(sugerencia);
  const [description, setDescription] = useState('');

  // Con algo escrito, un toque fuera o un gesto no lo tiran: hace falta el botón de cerrar.
  const cerrar = (motivo: MotivoCierre) => {
    if (motivo !== 'boton' && (description !== '' || name !== sugerencia)) return;
    onCerrar();
  };

  return (
    <HojaInferior titulo="Nuevo hábito" onCerrar={cerrar}>
      <form
        className="formulario plano"
        onSubmit={(e) => {
          e.preventDefault();
          // El id lo pone el dispositivo: reenviar el alta no la duplica (research D2 de la 005).
          const id = randomId();
          const datos = { name, description };
          run(
            () =>
              escribir({
                op: { tipo: 'habit.create', entityId: id, datos, etiqueta: name.trim() },
                accion: () => createHabitAction({ id, ...datos }),
              }),
            () => {
              onCerrar();
              avisar({ texto: 'Hábito creado.' });
            },
          );
        }}
      >
        <label className="campo">
          <span>Nombre</span>
          <input
            autoFocus
            required
            maxLength={40}
            placeholder="Por ejemplo: Leer 20 minutos"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="campo">
          <span>Descripción (opcional)</span>
          <textarea
            rows={3}
            maxLength={120}
            placeholder="Cómo o para qué, por si un día lo olvidas"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <p className="campo-ayuda">Aparecerá en Hoy para marcarlo cada día. Lo puedes archivar cuando quieras.</p>
        {error && (
          <p className="error-campo" role="alert">
            {error}
          </p>
        )}
        <button className="btn amarillo grande ancho" disabled={pending || !name.trim()}>
          Crear hábito
        </button>
      </form>
    </HojaInferior>
  );
}
