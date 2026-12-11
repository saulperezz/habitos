'use client';
import { TaskForm } from '@/components/task-form';
import { TaskItem } from '@/components/task-item';
import { Cabecera } from '@/components/ui/cabecera';
import { useCopia, useOffline } from '@/components/offline-provider';
import { isOverdue } from '@/features/tasks/queries';
import { aplicarPendientesTareas, type DatosTareas } from '@/lib/offline/overlay';

/** Tareas: lo último conocido (servidor o copia), con los cambios sin enviar encima. */
export function TasksView({ datos, generadoEn }: { datos: DatosTareas; generadoEn: string }) {
  const copia = useCopia('tareas', datos, generadoEn);
  const { cambios } = useOffline();
  const { today, nowTime, pending, done } = aplicarPendientesTareas(copia.datos, cambios);

  return (
    <div className="space-y-6">
      <Cabecera titulo="Tareas" />
      <TaskForm />
      <section className="space-y-2">
        <h2 className="label">Pendientes · {pending.length}</h2>
        {pending.length === 0 ? (
          <p className="text-sm text-muted">Nada pendiente. ¡Bien hecho!</p>
        ) : (
          <ul className="space-y-2">
            {pending.map((t) => (
              <TaskItem key={t.id} task={t} today={today} overdue={isOverdue(t, today, nowTime)} />
            ))}
          </ul>
        )}
      </section>
      {done.length > 0 && (
        <section className="space-y-2">
          <h2 className="label">Completadas recientemente</h2>
          <ul className="space-y-2">
            {done.map((t) => (
              <TaskItem key={t.id} task={t} today={today} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
