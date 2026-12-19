'use client';
import Link from 'next/link';
import { useCallback, useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { borradores, useBorrador } from '@/lib/borradores';
import { filasPorColumna } from '@/lib/escritorio';
import { NeedsConnection } from '@/components/needs-connection';
import { useCopia, useOffline } from '@/components/offline-provider';
import { DialogoTarea } from '@/components/dialogo-tarea';
import { abrirAlta } from '@/components/envio-tarea';
import { TaskItem } from '@/components/task-item';
import { Cabecera } from '@/components/ui/cabecera';
import { Fila } from '@/components/ui/fila';
import { Icono } from '@/components/ui/iconos';
import { useDia, useHora } from '@/components/use-dia';
import { toggleHabitAction } from '@/features/habits/actions';
import { isOverdue } from '@/features/tasks/queries';
import { addDays, formatDay, todayIn, type Day } from '@/lib/dates';
import { escribir } from '@/lib/offline/client';
import { rachaActual } from '@/lib/rachas';
import {
  conMarca,
  diaCambiado,
  hechoEl,
  hechosDe,
  hoyConPendientes,
  repasoPendiente,
  todoMarcado,
  type DatosHoy,
  type HabitoArchivado,
  type HabitoHoy,
} from '@/lib/offline/overlay';
import { BandaAyer } from './banda-ayer';
import { falloDe } from './cambios-habito';
import { ConmutadorDia } from './conmutador-dia';
import { FichaHabito } from './ficha-habito';
import { ConfirmarBorrado, HabitManager, NuevoHabito, type Gestion } from './habit-manager';

const SUGERENCIAS = ['Beber 2 L de agua', 'Leer 10 minutos', 'Caminar 20 minutos', 'Dormir antes de las 12'];

type Hoja = { tipo: 'ficha'; id: string } | null;

/** La vista Ayer: el día natural anterior, fijado al entrar (spec 008, research D5). */
type Vista = { dia: Day } | null;

/** El borrador de «Nuevo hábito», compartido por las dos copias de la gestión (007, research D7). */
const HABITO_NUEVO = 'habito:nuevo';

/** Hoy: lo último conocido (servidor o copia), con los cambios sin enviar y desde el día actual. */
export function TodayView({ datos, generadoEn }: { datos: DatosHoy; generadoEn: string }) {
  const copia = useCopia('hoy', datos, generadoEn);
  const dia = useDia(copia.datos.timezone, copia.datos.today);
  const hora = useHora(copia.datos.timezone);
  const { cambios, avisar } = useOffline();
  const visto = hoyConPendientes(copia.datos, cambios, dia);
  const { today, archived, tasks, reviewCompleted } = visto;
  const [, startTransition] = useTransition();
  // La fila y el marcador cambian al tocar, sin esperar al servidor (SC-002). Cada toque es una
  // entrada `{ id, dia, hecho }` que se aplica al conjunto de fechas del hábito (research D5).
  const [habits, marcarYa] = useOptimistic(visto.habits, (lista, { id, dia, hecho }: { id: string; dia: Day; hecho: boolean }) =>
    lista.map((h) => (h.id === id ? conMarca(h, dia, hecho, today) : h)),
  );
  const [hoja, setHoja] = useState<Hoja>(null);
  const [vista, setVista] = useState<Vista>(null);
  // Hay hábitos activos → hay conmutador (FR-010). Sin ellos, Hoy enseña la bienvenida de siempre.
  const enAyer = vista !== null && habits.length > 0;
  const diaMarca = enAyer ? vista.dia : today;
  const fechaAyer = enAyer ? formatDay(vista.dia).replace(',', '') : '';

  // Historial de Ayer sin cambiar la URL (research D6): la verdad es el estado de React, no
  // `history.state`, que Next borra al revalidar. Con Ayer abierto, cualquier `popstate` es salir.
  const abierta = useRef(false);
  const saliendo = useRef(false);
  useEffect(() => {
    // Al montar (recarga, restauración de pestaña, volver de otra pantalla) la vista es siempre Hoy (FR-014).
    if ((window.history.state as { vista?: string } | null)?.vista === 'ayer') window.history.replaceState({}, '');
    const alVolver = () => {
      if (!abierta.current) return;
      abierta.current = false;
      saliendo.current = false;
      setVista(null);
    };
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);
  const entrarEnAyer = () => {
    if (abierta.current) return;
    window.history.pushState({ vista: 'ayer' }, '');
    abierta.current = true;
    setVista({ dia: addDays(today, -1) });
  };
  /** Único camino de salida: «Hoy», «Volver a Hoy», atrás del sistema y (008, D7) el cambio de día. */
  const salirDeAyer = useCallback(
    (opciones: { aviso?: boolean } = {}) => {
      if (!abierta.current || saliendo.current) return;
      saliendo.current = true;
      window.history.back();
      if (opciones.aviso) avisar({ texto: 'Ha empezado un nuevo día. Estás en Hoy.' });
    },
    [avisar],
  );
  // Medianoche con Ayer abierto (FR-038, research D7): `useDia` ya mira el día cada 60 s y al volver a la
  // app; cuando hoy deja de ser el día siguiente al que se ve, Ayer se cierra con un aviso.
  const diaVisto = vista?.dia;
  useEffect(() => {
    if (diaVisto && diaCambiado(diaVisto, today)) salirDeAyer({ aviso: true });
  }, [diaVisto, today, salirDeAyer]);
  // «Archivados» y el borrado se pintan una sola vez y comparten estado entre las dos copias (007, D9).
  const [archivadosAbierto, setArchivadosAbierto] = useState(false);
  const [aBorrar, setABorrar] = useState<HabitoArchivado | null>(null);
  const nuevoAbierto = useBorrador(HABITO_NUEVO)?.abierto === true;

  // Entre las 00:00 y las 04:00 el repaso sigue siendo el del día anterior.
  const diaRepaso = hora && hora < '04:00' ? addDays(today, -1) : today;
  const [repasoHecho, setRepasoHecho] = useState<Day | null>(null);
  const completo = todoMarcado({ ...visto, habits }, diaRepaso);
  if (completo && repasoHecho !== diaRepaso) setRepasoHecho(diaRepaso);
  const pendiente = repasoPendiente({ ...visto, habits }, diaRepaso, repasoHecho);

  const hechos = habits.filter((h) => hechoEl(h, diaMarca, today)).length;
  const total = habits.length;
  const faltan = total - hechos;
  const enFicha = hoja?.tipo === 'ficha' ? habits.find((h) => h.id === hoja.id) : undefined;
  const nuevo = (sugerencia = '') =>
    borradores.abrir(HABITO_NUEVO, { valores: { name: sugerencia, description: '' }, alta: true, antes: { name: sugerencia, description: '' } });

  const marcar = (h: HabitoHoy) =>
    startTransition(async () => {
      // El día es el que se veía al tocar (hoy, o el de Ayer), aunque se envíe más tarde (research D11 de la 005).
      const dia = diaMarca;
      const done = !hechoEl(h, dia, today);
      const enAyerAlTocar = enAyer;
      try {
        const envio = escribir({
          op: { tipo: 'habit.log', entityId: h.id, datos: { day: dia, done }, etiqueta: h.name },
          accion: () => toggleHabitAction(h.id, dia, done),
          optimista: () => marcarYa({ id: h.id, dia, hecho: done }),
        });
        // La marca ya va, con el día que se veía. Sin esperar a la respuesta, si con este toque ya es otro
        // día la vista vuelve a Hoy: como mucho entra ese único toque (research D7, M7).
        if (enAyerAlTocar && diaCambiado(dia, todayIn(copia.datos.timezone, new Date()))) salirDeAyer({ aviso: true });
        const r = await envio;
        const fallo = falloDe(r);
        if (fallo) avisar({ texto: fallo });
      } catch {
        // Un fallo del servidor deshace la marca (el optimista se descarta al acabar) y se avisa (FR-013).
        avisar({ texto: 'No se pudo guardar. Inténtalo de nuevo.' });
      }
    });

  const hacerRepaso = total > 0 && !pendiente && !reviewCompleted && !completo && repasoHecho !== diaRepaso && (
    <NeedsConnection texto="El repaso necesita conexión" className="mt-2 text-center">
      <Link href="/review" className="btn texto">
        Hacer el repaso ahora
      </Link>
    </NeedsConnection>
  );
  const gestion: Gestion = {
    hayHabitos: total > 0,
    archived,
    abierto: archivadosAbierto,
    onAlternar: () => setArchivadosAbierto(!archivadosAbierto),
    onNuevo: () => nuevo(),
    onBorrar: setABorrar,
  };

  return (
    <>
      <Cabecera fecha={formatDay(today).replace(',', '')} ayer={enAyer ? fechaAyer : undefined} />
      {total > 0 && <ConmutadorDia enAyer={enAyer} onAyer={entrarEnAyer} onHoy={() => salirDeAyer()} />}

      {total === 0 ? (
        <section className="vacio">
          <h2>Empieza con un hábito</h2>
          <p>Elige algo pequeño que quieras hacer cada día. Lo marcarás aquí con un toque y verás crecer la racha.</p>
          <button type="button" className="btn amarillo ancho grande" aria-haspopup="dialog" data-abre="habito:nuevo" onClick={() => nuevo()}>
            <Icono nombre="mas" grosor={2.4} />
            Nuevo hábito
          </button>
          <p className="sugerencias">O empieza con uno de estos</p>
          <div className="chips">
            {SUGERENCIAS.map((s) => (
              <button key={s} type="button" className="chip" aria-haspopup="dialog" data-abre="habito:nuevo" onClick={() => nuevo(s)}>
                {s}
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          {/* Franja de escritorio: el marcador y el repaso (por debajo de 1024 px no forma caja). */}
          <div className="bloque-resumen">
            <section className={`marcador ${faltan === 0 ? 'completo' : ''}`} aria-live="polite">
              <p className={`cifra ${faltan === 0 ? 'chispa' : ''}`}>
                <span className="sr-only">
                  {hechos} de {total} hábitos hechos{enAyer ? ' ayer' : ''}
                </span>
                <b aria-hidden>{hechos}</b>
                <span aria-hidden>/{total}</span>
              </p>
              <div>
                <p>
                  {faltan === 0
                    ? enAyer
                      ? '¡Ayer completo! Todos los hábitos, hechos.'
                      : '¡Día completo! Todos los hábitos, hechos.'
                    : hechos === 0
                      ? 'Aún sin marcar ninguno.'
                      : `Hechos ${enAyer ? 'ayer' : 'hoy'}. ${faltan === 1 ? 'Queda 1' : `Quedan ${faltan}`}.`}
                </p>
                <div className="segmentos" aria-hidden>
                  {habits.map((h, i) => (
                    <i key={h.id} className={i < hechos ? 'si' : ''} />
                  ))}
                </div>
              </div>
            </section>

            {enAyer ? (
              <BandaAyer fecha={fechaAyer} onVolver={() => salirDeAyer()} />
            ) : pendiente ? (
              <NeedsConnection texto="El repaso necesita conexión" className="mb-[var(--espacio-hueco)]">
                <Link href="/review" className="repaso">
                  <span className="flex-1">
                    <strong>Es hora del repaso</strong>
                    <small>Repasa tu día hábito a hábito en menos de un minuto.</small>
                  </span>
                  <span className="btn amarillo">Empezar</span>
                </Link>
              </NeedsConnection>
            ) : (
              reviewCompleted && (
                <NeedsConnection texto="El repaso necesita conexión" className="mb-[var(--espacio-hueco)]">
                  <Link href="/review" className="repaso hecho">
                    <span className="flex-1">
                      <strong>El repaso de hoy ya está hecho</strong>
                      <small>
                        {hechos} de {total} cumplidos
                      </small>
                    </span>
                    <span className="btn texto !text-tinta-texto-2">Ver</span>
                  </Link>
                </NeedsConnection>
              )
            )}
          </div>

          <div className="bloque-habitos">
            <ul
              className={`filas ${enAyer ? 'filas-ayer' : ''}`}
              aria-label={enAyer ? 'Hábitos de ayer' : 'Hábitos de hoy'}
              style={{ '--filas-habitos': filasPorColumna(total) } as React.CSSProperties}
            >
              {habits.map((h) => (
                <Fila
                  key={h.id}
                  nombre={h.name}
                  hecho={hechoEl(h, diaMarca, today)}
                  racha={rachaActual(hechosDe(h, today), diaMarca)}
                  onMarcar={() => marcar(h)}
                  onAbrir={() => setHoja({ tipo: 'ficha', id: h.id })}
                  idAbre={`ficha:${h.id}`}
                  soloMarcar={enAyer}
                />
              ))}
            </ul>
          </div>
        </>
      )}

      {/* Escritorio: «Nuevo hábito» y «Archivados» justo después de los hábitos (o de la bienvenida),
          para que el Tab siga el orden visual. Por debajo de 1024 px esta copia está oculta (FR-022). */}
      {!enAyer && (total > 0 || archived.length > 0) && (
        <div className="gestionar-escritorio hidden lg:block">
          <HabitManager {...gestion} />
          {hacerRepaso}
        </div>
      )}

      {enAyer ? (
        // Ayer: solo hábitos. En escritorio el carril se queda en su sitio para que la rejilla no salte (FR-016).
        <div className="bloque-tareas en-ayer">
          <div className="seccion-titulo !mt-4">
            <h2>Tareas de hoy</h2>
          </div>
          <div className="grupo carril-ayer">
            <p className="vacio-linea">
              Las tareas están en Hoy.
              <br />
              Aquí solo se marcan los hábitos de ayer.
            </p>
          </div>
        </div>
      ) : (
      <div className="bloque-tareas">
        <div className="seccion-titulo !mt-4">
          <h2>Tareas de hoy</h2>
          <Link href="/tasks">Ver todas</Link>
        </div>
        {tasks.length > 0 ? (
          <ul className="grupo">
            {tasks.map((t) => (
              <TaskItem key={t.id} task={t} today={today} overdue={isOverdue(t, today, hora)} showDate={false} showNote={false} />
            ))}
          </ul>
        ) : (
          <div className="grupo">
            <p className="vacio-linea">
              Nada para hoy. <Link href="/tasks">Añadir una tarea</Link>
            </p>
          </div>
        )}
        {/* Solo escritorio: en el móvil Hoy no tiene formulario de tarea (FR-023). */}
        <button
          type="button"
          className="btn suave ancho mt-2 hidden lg:flex"
          aria-haspopup="dialog"
          data-abre="tarea:nueva:hoy"
          onClick={() => abrirAlta('hoy', { title: '', note: '', dueDate: today, dueTime: '' })}
        >
          <Icono nombre="mas" grosor={2.4} />
          Añadir tarea
        </button>
      </div>
      )}

      {/* Móvil: la gestión al final, como siempre. Con la vista de escritorio esta copia se oculta. */}
      {!enAyer && (
        <div className="contents lg:hidden">
          <HabitManager {...gestion} />
          {hacerRepaso}
        </div>
      )}

      <DialogoTarea pantalla="hoy" today={today} />
      {aBorrar && <ConfirmarBorrado habit={aBorrar} onCerrar={() => setABorrar(null)} />}
      {enFicha && (
        <FichaHabito key={enFicha.id} habit={enFicha} ids={habits.map((h) => h.id)} today={today} onCerrar={() => setHoja(null)} />
      )}
      {nuevoAbierto && <NuevoHabito />}
    </>
  );
}
