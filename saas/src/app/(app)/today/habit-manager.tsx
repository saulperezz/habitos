'use client';
import { createHabitAction } from '@/features/habits/actions';
import { useOffline } from '@/components/offline-provider';
import { HojaInferior, type MotivoCierre } from '@/components/ui/hoja-inferior';
import { Icono } from '@/components/ui/iconos';
import { borradores, useBorrador } from '@/lib/borradores';
import { formatDay } from '@/lib/dates';
import { escribir } from '@/lib/offline/client';
import type { HabitoArchivado } from '@/lib/offline/overlay';
import { borrarHabito, editarHabito, falloDe, useCambio } from './cambios-habito';

/** Lo que necesita la gestión de hábitos; el estado vive en `TodayView`, que pinta dos copias (007, D9). */
export type Gestion = {
  hayHabitos: boolean;
  archived: HabitoArchivado[];
  abierto: boolean;
  onAlternar: () => void;
  onNuevo: () => void;
  onBorrar: (habit: HabitoArchivado) => void;
};

/** Final de Hoy (FR-014): «Nuevo hábito» y la lista plegable de archivados. */
export function HabitManager({ hayHabitos, archived, abierto, onAlternar, onNuevo, onBorrar }: Gestion) {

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
          <button type="button" aria-expanded={abierto} onClick={onAlternar}>
            <span>
              Archivados<small>{archived.length}</small>
            </span>
            <Icono nombre="abajo" />
          </button>
          {abierto && (
            <ul className="grupo">
              {archived.map((h) => (
                <Archivado key={h.id} habit={h} onBorrar={() => onBorrar(h)} />
              ))}
            </ul>
          )}
        </div>
      )}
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

export function ConfirmarBorrado({ habit, onCerrar }: { habit: HabitoArchivado; onCerrar: () => void }) {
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

const HABITO_NUEVO = 'habito:nuevo';

/**
 * Alta en una hoja (captura 24). Lo escrito, el id del alta y el foco viven en el borrador
 * `habito:nuevo`, compartido por las dos piezas de Hoy (007, FR-062, FR-063). Con una sugerencia,
 * el nombre ya viene escrito.
 */
export function NuevoHabito() {
  const { avisar } = useOffline();
  const { pending, error, run } = useCambio();
  const borrador = useBorrador(HABITO_NUEVO);
  if (!borrador) return null;
  const name = borrador.valores.name ?? '';
  const description = borrador.valores.description ?? '';
  const sugerencia = borrador.antes?.name ?? '';
  const enviando = pending || borrador.enviando;

  // Con algo escrito, un toque fuera o un gesto no lo tiran: hace falta el botón de cerrar.
  const cerrar = (motivo: MotivoCierre) => {
    if (motivo !== 'boton' && (description !== '' || name !== sugerencia)) return;
    borradores.cerrar(HABITO_NUEVO);
  };
  const campo = (nombre: string) => ({
    name: nombre,
    onFocus: () => borradores.enfocar(HABITO_NUEVO, nombre),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => borradores.cambiar(HABITO_NUEVO, { [nombre]: e.target.value }),
  });

  return (
    <HojaInferior titulo="Nuevo hábito" onCerrar={cerrar}>
      <form
        className="formulario plano"
        onSubmit={(e) => {
          e.preventDefault();
          // El id lo pone el dispositivo al abrir: reenviar el alta no la duplica (research D2 de la 005).
          const envio = borradores.empezarEnvio(HABITO_NUEVO);
          if (!envio?.idAlta) return;
          const id = envio.idAlta;
          const datos = { name: envio.valores.name ?? '', description: envio.valores.description ?? '' };
          run(
            async () => {
              const r = await escribir({
                op: { tipo: 'habit.create', entityId: id, datos, etiqueta: datos.name.trim() },
                accion: () => createHabitAction({ id, ...datos }),
              });
              const fallo = falloDe(r);
              if (fallo) borradores.terminarEnvio(HABITO_NUEVO, { ok: false, error: fallo });
              return r;
            },
            () => {
              borradores.terminarEnvio(HABITO_NUEVO, { ok: true });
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
            {...campo('name')}
          />
        </label>
        <label className="campo">
          <span>Descripción (opcional)</span>
          <textarea
            rows={3}
            maxLength={120}
            placeholder="Cómo o para qué, por si un día lo olvidas"
            value={description}
            {...campo('description')}
          />
        </label>
        <p className="campo-ayuda">Aparecerá en Hoy para marcarlo cada día. Lo puedes archivar cuando quieras.</p>
        {(error ?? borrador.error) && (
          <p className="error-campo" role="alert">
            {error ?? borrador.error}
          </p>
        )}
        <button className="btn amarillo grande ancho" disabled={enviando || !name.trim()}>
          Crear hábito
        </button>
      </form>
    </HojaInferior>
  );
}
