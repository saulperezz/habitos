'use client';
import { useId, useState } from 'react';
import { DialogoTarea } from '@/components/dialogo-tarea';
import { TaskForm } from '@/components/task-form';
import { TaskItem } from '@/components/task-item';
import { Cabecera } from '@/components/ui/cabecera';
import { Icono } from '@/components/ui/iconos';
import { useCopia, useOffline } from '@/components/offline-provider';
import { isOverdue } from '@/features/tasks/queries';
import type { Task } from '@/lib/db/types';
import type { Day } from '@/lib/dates';
import { aplicarPendientesTareas, type DatosTareas } from '@/lib/offline/overlay';

/** Cuántas enseña cada plegable: las más recientes (FR-043). */
const RECIENTES = 20;

/** Tareas: lo último conocido (servidor o copia), con los cambios sin enviar encima. */
export function TasksView({ datos, generadoEn }: { datos: DatosTareas; generadoEn: string }) {
  const copia = useCopia('tareas', datos, generadoEn);
  const { cambios } = useOffline();
  const { today, nowTime, pending, done, unfinished } = aplicarPendientesTareas(copia.datos, cambios);

  const vencidas = pending.filter((t) => isOverdue(t, today, nowTime));
  const alDia = pending.filter((t) => !vencidas.includes(t));
  const grupos = [
    { titulo: 'Vencidas', lista: vencidas, peligro: true },
    { titulo: 'Hoy', lista: alDia.filter((t) => t.due_date !== null && t.due_date <= today) },
    { titulo: 'Próximos días', lista: alDia.filter((t) => t.due_date !== null && t.due_date > today) },
    { titulo: 'Sin fecha', lista: alDia.filter((t) => t.due_date === null) },
  ];

  return (
    <>
      <Cabecera titulo="Tareas" />
      <div className="tareas-principal">
      <TaskForm today={today} pantalla="tareas" />
      {pending.length === 0 ? (
        <div className="vacio mt-3 text-center">
          <span className="inline-grid size-14 place-items-center rounded-2xl bg-hecho text-hecho-texto">
            <Icono nombre="check" grosor={3} className="size-8" />
          </span>
          <h2 className="mt-3">Nada pendiente. ¡Bien hecho!</h2>
          <p>Lo que añadas aparecerá aquí, ordenado por fecha.</p>
        </div>
      ) : (
        grupos
          .filter((g) => g.lista.length > 0)
          .map((g) => (
            <section key={g.titulo}>
              <div className={`seccion-titulo ${g.peligro ? 'peligro' : ''}`}>
                <h2>{g.titulo}</h2>
                <span>{g.lista.length}</span>
              </div>
              <ul className="grupo">
                {g.lista.map((t) => (
                  <TaskItem key={t.id} task={t} today={today} overdue={g.peligro} />
                ))}
              </ul>
            </section>
          ))
      )}
      </div>
      <div className="tareas-carril">
        <div className="mt-(--espacio-bloque)">
          <Plegable titulo="No finalizadas" tareas={unfinished.slice(0, RECIENTES)} today={today} />
          <Plegable titulo="Completadas recientemente" tareas={done.slice(0, RECIENTES)} today={today} />
        </div>
      </div>
      <DialogoTarea pantalla="tareas" today={today} />
    </>
  );
}

function Plegable({ titulo, tareas, today }: { titulo: string; tareas: Task[]; today: Day }) {
  const [abierto, setAbierto] = useState(false);
  const id = useId();
  if (tareas.length === 0) return null;
  return (
    <div className="plegable">
      <button type="button" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto((v) => !v)}>
        <span>
          {titulo}
          <small>{tareas.length}</small>
        </span>
        <Icono nombre="abajo" />
      </button>
      {abierto && (
        <ul id={id} className="grupo">
          {tareas.map((t) => (
            <TaskItem key={t.id} task={t} today={today} />
          ))}
        </ul>
      )}
    </div>
  );
}
