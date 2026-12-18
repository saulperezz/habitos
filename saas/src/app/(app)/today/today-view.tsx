'use client';
import Link from 'next/link';
import { useOptimistic, useState, useTransition } from 'react';
import { NeedsConnection } from '@/components/needs-connection';
import { useCopia, useOffline } from '@/components/offline-provider';
import { TaskItem } from '@/components/task-item';
import { Cabecera } from '@/components/ui/cabecera';
import { Fila } from '@/components/ui/fila';
import { Icono } from '@/components/ui/iconos';
import { useDia, useHora } from '@/components/use-dia';
import { toggleHabitAction } from '@/features/habits/actions';
import { isOverdue } from '@/features/tasks/queries';
import { addDays, formatDay, type Day } from '@/lib/dates';
import { escribir } from '@/lib/offline/client';
import { hoyConPendientes, repasoPendiente, todoMarcado, type DatosHoy, type HabitoHoy } from '@/lib/offline/overlay';
import { falloDe } from './cambios-habito';
import { FichaHabito } from './ficha-habito';
import { HabitManager, NuevoHabito } from './habit-manager';

const SUGERENCIAS = ['Beber 2 L de agua', 'Leer 10 minutos', 'Caminar 20 minutos', 'Dormir antes de las 12'];

type Hoja = { tipo: 'ficha'; id: string } | { tipo: 'nuevo'; sugerencia: string } | null;

/** Hoy: lo último conocido (servidor o copia), con los cambios sin enviar y desde el día actual. */
export function TodayView({ datos, generadoEn }: { datos: DatosHoy; generadoEn: string }) {
  const copia = useCopia('hoy', datos, generadoEn);
  const dia = useDia(copia.datos.timezone, copia.datos.today);
  const hora = useHora(copia.datos.timezone);
  const { cambios, avisar } = useOffline();
  const visto = hoyConPendientes(copia.datos, cambios, dia);
  const { today, archived, tasks, reviewCompleted } = visto;
  const [, startTransition] = useTransition();
  // La fila y el marcador cambian al tocar, sin esperar al servidor (SC-002).
  const [habits, marcarYa] = useOptimistic(visto.habits, (lista, { id, done }: { id: string; done: boolean }) =>
    lista.map((h) => (h.id === id ? { ...h, done } : h)),
  );
  const [hoja, setHoja] = useState<Hoja>(null);

  // Entre las 00:00 y las 04:00 el repaso sigue siendo el del día anterior.
  const diaRepaso = hora && hora < '04:00' ? addDays(today, -1) : today;
  const [repasoHecho, setRepasoHecho] = useState<Day | null>(null);
  const completo = todoMarcado({ ...visto, habits }, diaRepaso);
  if (completo && repasoHecho !== diaRepaso) setRepasoHecho(diaRepaso);
  const pendiente = repasoPendiente({ ...visto, habits }, diaRepaso, repasoHecho);

  const hechos = habits.filter((h) => h.done).length;
  const total = habits.length;
  const faltan = total - hechos;
  const enFicha = hoja?.tipo === 'ficha' ? habits.find((h) => h.id === hoja.id) : undefined;
  const nuevo = (sugerencia = '') => setHoja({ tipo: 'nuevo', sugerencia });

  const marcar = (h: HabitoHoy) =>
    startTransition(async () => {
      const done = !h.done;
      const r = await escribir({
        // El día es el que se veía al tocar, aunque se envíe más tarde (research D11 de la 005).
        op: { tipo: 'habit.log', entityId: h.id, datos: { day: today, done }, etiqueta: h.name },
        accion: () => toggleHabitAction(h.id, today, done),
        optimista: () => marcarYa({ id: h.id, done }),
      });
      const fallo = falloDe(r);
      if (fallo) avisar({ texto: fallo });
    });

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

          <ul className="filas" aria-label="Hábitos de hoy">
            {habits.map((h) => (
              <Fila
                key={h.id}
                nombre={h.name}
                hecho={h.done}
                racha={h.streakBefore + (h.done ? 1 : 0)}
                onMarcar={() => marcar(h)}
                onAbrir={() => setHoja({ tipo: 'ficha', id: h.id })}
                idAbre={`ficha:${h.id}`}
              />
            ))}
          </ul>
        </>
      )}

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

      <HabitManager hayHabitos={total > 0} archived={archived} onNuevo={() => nuevo()} />

      {total > 0 && !pendiente && !reviewCompleted && !completo && repasoHecho !== diaRepaso && (
        <NeedsConnection texto="El repaso necesita conexión" className="mt-2 text-center">
          <Link href="/review" className="btn texto">
            Hacer el repaso ahora
          </Link>
        </NeedsConnection>
      )}

      {enFicha && (
        <FichaHabito key={enFicha.id} habit={enFicha} ids={habits.map((h) => h.id)} today={today} onCerrar={() => setHoja(null)} />
      )}
      {hoja?.tipo === 'nuevo' && <NuevoHabito sugerencia={hoja.sugerencia} onCerrar={() => setHoja(null)} />}
    </>
  );
}
