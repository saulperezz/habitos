'use client';
import { useState } from 'react';
import { useOffline } from '@/components/offline-provider';
import { HojaInferior, type MotivoCierre } from '@/components/ui/hoja-inferior';
import { Icono } from '@/components/ui/iconos';
import { addDays, formatDay, type Day } from '@/lib/dates';
import { camposCambiadosHabito } from '@/lib/offline/diff';
import { hechosDe, mejorDe, type HabitoHoy } from '@/lib/offline/overlay';
import { rachaActual } from '@/lib/rachas';
import { borrarHabito, editarHabito, falloDe, reordenarHabitos, useCambio } from './cambios-habito';

type Modo = 'ver' | 'editar' | 'borrar';

const dias = (n: number) => (n === 1 ? 'día' : 'días');

/** Ficha de un hábito (FR-020 a FR-023): consultar, editar, ordenar, archivar y borrar. */
export function FichaHabito({
  habit,
  ids,
  today,
  onCerrar,
}: {
  habit: HabitoHoy;
  /** Orden actual de los hábitos de Hoy, para subirlo o bajarlo. */
  ids: string[];
  today: Day;
  onCerrar: () => void;
}) {
  const { avisar } = useOffline();
  const [modo, setModo] = useState<Modo>('ver');
  const [sucio, setSucio] = useState(false);
  // Un solo cálculo (008): la racha y la mejor racha salen del conjunto de fechas, sin sumas encima.
  const hechos = hechosDe(habit, today);
  const racha = rachaActual(hechos, today);
  const hayHistorial = habit.hechos !== undefined || habit.recientes !== undefined;

  // Con algo escrito sin guardar, un toque fuera o un gesto no lo tiran: hace falta un botón.
  const cerrar = (motivo: MotivoCierre) => {
    if (sucio && motivo !== 'boton') return;
    onCerrar();
  };

  const volver = () => {
    setSucio(false);
    setModo('ver');
  };

  // La hoja se cierra al momento; el resultado se cuenta en un aviso.
  const archivar = () => {
    onCerrar();
    void editarHabito(habit, { archived: true }).then((r) => {
      const fallo = falloDe(r);
      if (fallo) return avisar({ texto: fallo });
      avisar({
        texto: `«${habit.name}» archivado.`,
        accion: {
          texto: 'Deshacer',
          alPulsar: () =>
            void editarHabito(habit, { archived: false }).then((otro) => {
              const error = falloDe(otro);
              if (error) avisar({ texto: error });
            }),
        },
      });
    });
  };

  const borrar = () => {
    onCerrar();
    void borrarHabito(habit).then((r) => avisar({ texto: falloDe(r) ?? `«${habit.name}» borrado.` }));
  };

  if (modo === 'editar') {
    return (
      <HojaInferior titulo="Editar hábito" onCerrar={cerrar}>
        <EditarHabito habit={habit} ids={ids} onSucio={setSucio} onTerminar={volver} />
      </HojaInferior>
    );
  }

  return (
    <HojaInferior titulo={habit.name} onCerrar={cerrar}>
      {habit.description ? <p className="desc">{habit.description}</p> : <p className="desc vacia">Sin descripción.</p>}

      <div className="cifras">
        <div className="cifra-caja actual">
          <b>{racha}</b>
          <span>{dias(racha)} de racha</span>
        </div>
        {(habit.hechos !== undefined || habit.mejorAntes !== undefined) && (
          <div className="cifra-caja">
            <b>{mejorDe(habit, today)}</b>
            <span>tu mejor racha</span>
          </div>
        )}
      </div>

      {hayHistorial && <Ultimos14 hechos={hechos} today={today} />}

      {modo === 'borrar' ? (
        <div className="confirmar" role="alertdialog" aria-labelledby="confirmar-borrado">
          <p id="confirmar-borrado">
            <b>¿Borrar «{habit.name}»?</b>
          </p>
          <p>
            Se borra con todo su historial{racha > 0 ? ` y su racha de ${racha} ${dias(racha)}` : ''}. No se puede deshacer.
          </p>
          <p>Si solo quieres dejarlo por un tiempo, archívalo: podrás recuperarlo.</p>
          <div className="acciones-form flex-wrap">
            <button type="button" className="btn peligro-lleno basis-full" onClick={borrar}>
              Borrar hábito
            </button>
            <button type="button" className="btn suave flex-1" onClick={archivar}>
              Archivar
            </button>
            <button type="button" className="btn suave flex-1" onClick={volver}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="acciones-hoja">
          <button type="button" className="accion" onClick={() => setModo('editar')}>
            <Icono nombre="lapiz" />
            Editar
          </button>
          <button type="button" className="accion" onClick={archivar}>
            <Icono nombre="archivo" />
            Archivar
          </button>
          <button type="button" className="accion peligro" onClick={() => setModo('borrar')}>
            <Icono nombre="papelera" />
            Borrar
          </button>
        </div>
      )}
    </HojaInferior>
  );
}

const INICIALES = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

function Ultimos14({ hechos, today }: { hechos: ReadonlySet<Day>; today: Day }) {
  const hecho = hechos.has(today);
  const lista = Array.from({ length: 14 }, (_, i) => addDays(today, i - 13));
  const anteriores = lista.slice(0, 13).filter((d) => hechos.has(d)).length;
  return (
    <>
      <h3>Últimos 14 días</h3>
      <div
        className="dias"
        role="img"
        aria-label={`${anteriores} de los últimos 13 días hechos; hoy, ${hecho ? 'hecho' : 'sin hacer'}`}
      >
        {lista.map((d) => {
          const esHoy = d === today;
          const si = hechos.has(d);
          return (
            <span key={d} className={`dia ${si ? 'si' : ''} ${esHoy ? 'hoy' : ''}`} title={formatDay(d)}>
              <i />
              {INICIALES[new Date(`${d}T00:00:00Z`).getUTCDay()]}
            </span>
          );
        })}
      </div>
      <p className="leyenda">
        <span>
          <i className="bg-hecho" />
          Hecho
        </span>
        <span>
          <i className="bg-superficie-2 shadow-[inset_0_0_0_1.5px_var(--color-linea)]" />
          Sin hacer
        </span>
        <span>
          <i className="shadow-[inset_0_0_0_2px_var(--color-texto)]" />
          Hoy
        </span>
      </p>
    </>
  );
}

function EditarHabito({
  habit,
  ids,
  onSucio,
  onTerminar,
}: {
  habit: HabitoHoy;
  ids: string[];
  onSucio: (sucio: boolean) => void;
  onTerminar: () => void;
}) {
  const { pending, error, run } = useCambio();
  // Valores al abrir la edición: solo se envía lo que el usuario cambia (research D4 de la 005).
  const [antes] = useState(() => ({ name: habit.name, description: habit.description }));
  const [name, setName] = useState(habit.name);
  const [description, setDescription] = useState(habit.description ?? '');
  const index = ids.indexOf(habit.id);

  const escrito = (nombre: string, descripcion: string) =>
    onSucio(Object.keys(camposCambiadosHabito(antes, { name: nombre, description: descripcion })).length > 0);

  const mover = (delta: number) => {
    const next = [...ids];
    const j = index + delta;
    if (index < 0 || j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j]!, next[index]!];
    run(() => reordenarHabitos(next));
  };

  return (
    <form
      className="formulario plano"
      onSubmit={(e) => {
        e.preventDefault();
        const cambios = camposCambiadosHabito(antes, { name, description });
        if (Object.keys(cambios).length === 0) return onTerminar();
        // Con un error la edición sigue abierta: no se pierde lo escrito.
        run(() => editarHabito(habit, cambios), onTerminar);
      }}
    >
      <label className="campo">
        <span>Nombre</span>
        <input
          maxLength={40}
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            escrito(e.target.value, description);
          }}
        />
      </label>
      <label className="campo">
        <span>Descripción (opcional)</span>
        <textarea
          rows={3}
          maxLength={120}
          value={description}
          onChange={(e) => {
            setDescription(e.target.value);
            escrito(name, e.target.value);
          }}
        />
        <small className="campo-ayuda">Solo se ve en la ficha, no en la lista de Hoy.</small>
      </label>
      {ids.length > 1 && (
        <div className="campo">
          <span>Orden en Hoy</span>
          <div className="chips">
            <button type="button" className="chip" disabled={pending || index <= 0} onClick={() => mover(-1)}>
              Subir
            </button>
            <button type="button" className="chip" disabled={pending || index >= ids.length - 1} onClick={() => mover(1)}>
              Bajar
            </button>
          </div>
        </div>
      )}
      {error && (
        <p className="error-campo" role="alert">
          {error}
        </p>
      )}
      <div className="acciones-form">
        <button className="btn amarillo" disabled={pending || !name.trim()}>
          Guardar cambios
        </button>
        <button type="button" className="btn suave" onClick={onTerminar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
