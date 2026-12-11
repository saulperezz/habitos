'use client';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCopia, useOffline } from '@/components/offline-provider';
import { HojaInferior } from '@/components/ui/hoja-inferior';
import { snoozeOverdueAction } from '@/features/profile/actions';
import { updateTaskAction } from '@/features/tasks/actions';
import type { Task } from '@/lib/db/types';
import { addDays, formatDay, nowTimeIn, todayIn, type Day } from '@/lib/dates';
import { escribir } from '@/lib/offline/client';
import { leerCopia, listarCambios } from '@/lib/offline/idb';
import {
  claveAplazada,
  clavePreguntadas,
  debePreguntar,
  elegirCopia,
  vencidasParaPreguntar,
  type DatosVencidas,
  type Preguntadas,
} from '@/lib/offline/overlay';
import type { DatosPorTipo } from '@/lib/offline/queue';
import { safeStorage } from '@/lib/push-client';

type Pregunta = { tareas: Task[]; i: number };

function leerPreguntadas(userId: string): Preguntadas | null {
  try {
    const guardado = JSON.parse(safeStorage.get('localStorage', clavePreguntadas(userId)) ?? 'null');
    return guardado && typeof guardado.dia === 'string' && Array.isArray(guardado.ids) ? guardado : null;
  } catch {
    return null;
  }
}

const escribiendoEnElDiario = () => document.activeElement?.hasAttribute('data-diario-campo') ?? false;

function cuandoVencia(t: Task, hoy: Day): string {
  const hora = t.due_time ? ` a las ${t.due_time.slice(0, 5)}` : '';
  if (t.due_date === hoy) return `Vencía hoy${hora}`;
  if (t.due_date === addDays(hoy, -1)) return `Vencía ayer${hora}`;
  return `Vencía el ${formatDay(t.due_date!).replace(',', '')}`;
}

/**
 * Al abrir la app, pregunta una a una por las tareas vencidas (spec 006, research D8). Cualquier
 * cierre sin haber respondido todas la aplaza hasta mañana.
 */
export function VencidasHoja({
  tareas,
  today,
  timezone,
  aplazadaEl,
  generadoEn,
}: DatosVencidas & { generadoEn: string }) {
  const { userId, avisar } = useOffline();
  const pathname = usePathname();
  const datos = useMemo(() => ({ today, timezone, tareas, aplazadaEl }), [today, timezone, tareas, aplazadaEl]);
  useCopia('vencidas', datos, generadoEn);

  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const [reprogramando, setReprogramando] = useState(false);
  // Hay que preguntar, pero se está escribiendo en el Diario: se espera a salir de él.
  const [esperando, setEsperando] = useState(false);

  // Se evalúa al abrir la app, no cada vez que el servidor vuelve a pintar el layout.
  const props = useRef({ datos, generadoEn });
  useEffect(() => {
    props.current = { datos, generadoEn };
  }, [datos, generadoEn]);

  const evaluar = useCallback(async () => {
    const guardada = await leerCopia<DatosVencidas>(userId, 'vencidas').catch(() => null);
    const vigentes = elegirCopia(props.current, guardada).datos;
    const cola = await listarCambios(userId).catch(() => []);
    const hoy = todayIn(vigentes.timezone);
    const marca = safeStorage.get('localStorage', claveAplazada(userId));
    if (!debePreguntar(vigentes, cola, marca, hoy)) return;
    const lista = vencidasParaPreguntar(
      vigentes,
      cola,
      { today: hoy, time: nowTimeIn(vigentes.timezone) },
      leerPreguntadas(userId),
    );
    if (lista.length === 0) return;
    if (escribiendoEnElDiario()) return setEsperando(true);
    setEsperando(false);
    setReprogramando(false);
    setPregunta((abierta) => abierta ?? { tareas: lista, i: 0 });
  }, [userId]);

  useEffect(() => {
    const alArrancar = setTimeout(() => void evaluar(), 0);
    let estuvoOculta = false;
    const alCambiar = () => {
      if (document.visibilityState === 'hidden') estuvoOculta = true;
      else if (estuvoOculta) {
        estuvoOculta = false;
        void evaluar();
      }
    };
    document.addEventListener('visibilitychange', alCambiar);
    return () => {
      clearTimeout(alArrancar);
      document.removeEventListener('visibilitychange', alCambiar);
    };
  }, [evaluar]);

  useEffect(() => {
    if (!esperando || pathname.startsWith('/notes')) return;
    const alSalir = setTimeout(() => void evaluar(), 0);
    return () => clearTimeout(alSalir);
  }, [esperando, pathname, evaluar]);

  const aplazar = useCallback(() => {
    setPregunta(null);
    const day = todayIn(props.current.datos.timezone); // día natural, no el del repaso
    safeStorage.set('localStorage', claveAplazada(userId), day);
    void escribir({
      op: { tipo: 'overdue.snooze', entityId: null, datos: { day }, etiqueta: 'Tareas vencidas' },
      accion: () => snoozeOverdueAction(day),
    }).catch(() => {}); // ya queda guardado en el dispositivo
  }, [userId]);

  // Cerrar la app o cambiar a otra con la hoja abierta también es «Ahora no».
  const abierta = pregunta !== null;
  useEffect(() => {
    if (!abierta) return;
    let hecho = false;
    const alOcultar = () => {
      if (hecho) return;
      hecho = true;
      aplazar();
    };
    const alCambiar = () => {
      if (document.visibilityState === 'hidden') alOcultar();
    };
    document.addEventListener('visibilitychange', alCambiar);
    window.addEventListener('pagehide', alOcultar);
    return () => {
      document.removeEventListener('visibilitychange', alCambiar);
      window.removeEventListener('pagehide', alOcultar);
    };
  }, [abierta, aplazar]);

  if (!pregunta) return null;
  const tarea = pregunta.tareas[pregunta.i]!;
  const total = pregunta.tareas.length;
  const hoy = todayIn(timezone);

  const siguiente = () => {
    setReprogramando(false);
    if (pregunta.i + 1 < total) return setPregunta({ ...pregunta, i: pregunta.i + 1 });
    setPregunta(null);
    avisar({ texto: total === 1 ? 'Tarea actualizada.' : 'Listo: las tareas vencidas están al día.' });
  };

  // Se pasa a la siguiente al momento; si el cambio no se puede guardar, se avisa.
  const responder = (cambio: DatosPorTipo['task.update']) => {
    const { id, title } = tarea;
    const fallo = (mensaje: string) => avisar({ texto: `No se ha guardado “${title}”: ${mensaje.replace(/\.$/, '')}.` });
    void escribir({
      op: { tipo: 'task.update', entityId: id, datos: cambio, etiqueta: title },
      accion: () => updateTaskAction(id, cambio),
    })
      .then((r) => {
        if (r.estado === 'error') fallo(r.mensaje);
        else if (r.estado === 'enviado' && !r.resultado.ok) fallo(r.resultado.error);
      })
      .catch(() => fallo('El servidor no lo ha aceptado'));
    siguiente();
  };

  const reprogramar = (dueDate: Day) => {
    const previas = leerPreguntadas(userId);
    const ids = previas?.dia === hoy ? previas.ids : [];
    safeStorage.set('localStorage', clavePreguntadas(userId), JSON.stringify({ dia: hoy, ids: [...ids, tarea.id] }));
    responder({ dueDate });
  };

  return (
    <HojaInferior etiqueta="Tareas vencidas" onCerrar={aplazar}>
      <div className="vencida-paso">
        <h2 aria-live="polite">
          {total === 1 ? 'Tienes una tarea vencida' : `Tareas vencidas: ${pregunta.i + 1} de ${total}`}
        </h2>
        {total > 1 && (
          <span className="puntos" aria-hidden>
            {pregunta.tareas.map((t, i) => (
              <i key={t.id} className={i < pregunta.i ? 'ya' : i === pregunta.i ? 'ahora' : ''} />
            ))}
          </span>
        )}
      </div>
      <div className="vencida-tarjeta">
        <strong>{tarea.title}</strong>
        <span>{cuandoVencia(tarea, hoy)}</span>
      </div>
      <p className="pregunta">¿La terminaste?</p>
      <div className="botones-vencida">
        <button type="button" className="btn amarillo grande" onClick={() => responder({ done: true })}>
          Sí
        </button>
        <button type="button" className="btn suave grande" onClick={() => responder({ unfinished: true })}>
          No la terminé
        </button>
        <button
          type="button"
          className="btn borde grande ancho2"
          aria-expanded={reprogramando}
          onClick={() => setReprogramando((v) => !v)}
        >
          Todavía no
        </button>
      </div>
      {reprogramando && (
        <div className="reprogramar">
          <p>¿Para cuándo la dejas?</p>
          <div className="chips">
            <button type="button" className="chip" onClick={() => reprogramar(hoy)}>
              Hoy
            </button>
            <button type="button" className="chip" onClick={() => reprogramar(addDays(hoy, 1))}>
              Mañana
            </button>
            <label className="chip">
              Otro día
              <input
                key={tarea.id}
                type="date"
                aria-label="Otro día"
                min={hoy}
                onChange={(e) => {
                  if (e.target.value >= hoy) reprogramar(e.target.value);
                }}
              />
            </label>
          </div>
        </div>
      )}
      <div className="mt-1.5 text-center">
        <button type="button" className="btn texto" onClick={aplazar}>
          Ahora no, decidiré luego
        </button>
      </div>
    </HojaInferior>
  );
}
