'use client';
import Link from 'next/link';
import { useOptimistic, useState, useTransition } from 'react';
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
import { addDays, formatDay, type Day } from '@/lib/dates';
import { escribir } from '@/lib/offline/client';
import { rachaActual } from '@/lib/rachas';
import {
  conMarca,
  hechoEl,
  hechosDe,
  hoyConPendientes,
  repasoPendiente,
  todoMarcado,
  type DatosHoy,
  type HabitoArchivado,
  type HabitoHoy,
} from '@/lib/offline/overlay';
import { falloDe } from './cambios-habito';
import { FichaHabito } from './ficha-habito';
import { ConfirmarBorrado, HabitManager, NuevoHabito, type Gestion } from './habit-manager';

const SUGERENCIAS = ['Beber 2 L de agua', 'Leer 10 minutos', 'Caminar 20 minutos', 'Dormir antes de las 12'];

type Hoja = { tipo: 'ficha'; id: string } | null;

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

  const hechos = habits.filter((h) => hechoEl(h, today, today)).length;
  const total = habits.length;
  const faltan = total - hechos;
  const enFicha = hoja?.tipo === 'ficha' ? habits.find((h) => h.id === hoja.id) : undefined;
  const nuevo = (sugerencia = '') =>
    borradores.abrir(HABITO_NUEVO, { valores: { name: sugerencia, description: '' }, alta: true, antes: { name: sugerencia, description: '' } });

  const marcar = (h: HabitoHoy) =>
    startTransition(async () => {
      const done = !hechoEl(h, today, today);
      const r = await escribir({
        // El día es el que se veía al tocar, aunque se envíe más tarde (research D11 de la 005).
        op: { tipo: 'habit.log', entityId: h.id, datos: { day: today, done }, etiqueta: h.name },
        accion: () => toggleHabitAction(h.id, today, done),
        optimista: () => marcarYa({ id: h.id, dia: today, hecho: done }),
      });
      const fallo = falloDe(r);
      if (fallo) avisar({ texto: fallo });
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
      <Cabecera fecha={formatDay(today).replace(',', '')} />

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
                  {hechos} de {total} hábitos hechos
                </span>
                <b aria-hidden>{hechos}</b>
                <span aria-hidden>/{total}</span>
              </p>
              <div>
                <p>
                  {faltan === 0
                    ? '¡Día completo! Todos los hábitos, hechos.'
                    : hechos === 0
                      ? 'Aún sin marcar ninguno.'
                      : `Hechos hoy. ${faltan === 1 ? 'Queda 1' : `Quedan ${faltan}`}.`}
                </p>
                <div className="segmentos" aria-hidden>
                  {habits.map((h, i) => (
                    <i key={h.id} className={i < hechos ? 'si' : ''} />
                  ))}
                </div>
              </div>
            </section>

            {pendiente ? (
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
            <ul className="filas" aria-label="Hábitos de hoy" style={{ '--filas-habitos': filasPorColumna(total) } as React.CSSProperties}>
              {habits.map((h) => (
                <Fila
                  key={h.id}
                  nombre={h.name}
                  hecho={hechoEl(h, today, today)}
                  racha={rachaActual(hechosDe(h, today), today)}
                  onMarcar={() => marcar(h)}
                  onAbrir={() => setHoja({ tipo: 'ficha', id: h.id })}
                  idAbre={`ficha:${h.id}`}
                />
              ))}
            </ul>
          </div>
        </>
      )}

      {/* Escritorio: «Nuevo hábito» y «Archivados» justo después de los hábitos (o de la bienvenida),
          para que el Tab siga el orden visual. Por debajo de 1024 px esta copia está oculta (FR-022). */}
      {(total > 0 || archived.length > 0) && (
        <div className="gestionar-escritorio hidden lg:block">
          <HabitManager {...gestion} />
          {hacerRepaso}
        </div>
      )}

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

      {/* Móvil: la gestión al final, como siempre. Con la vista de escritorio esta copia se oculta. */}
      <div className="contents lg:hidden">
        <HabitManager {...gestion} />
        {hacerRepaso}
      </div>

      <DialogoTarea pantalla="hoy" today={today} />
      {aBorrar && <ConfirmarBorrado habit={aBorrar} onCerrar={() => setABorrar(null)} />}
      {enFicha && (
        <FichaHabito key={enFicha.id} habit={enFicha} ids={habits.map((h) => h.id)} today={today} onCerrar={() => setHoja(null)} />
      )}
      {nuevoAbierto && <NuevoHabito />}
    </>
  );
}
