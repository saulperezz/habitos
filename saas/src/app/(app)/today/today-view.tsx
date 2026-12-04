'use client';
import Link from 'next/link';
import { HabitChecklist } from '@/components/habit-checklist';
import { NeedsConnection } from '@/components/needs-connection';
import { useCopia, useOffline } from '@/components/offline-provider';
import { useDia } from '@/components/use-dia';
import { formatDay } from '@/lib/dates';
import { hoyConPendientes, type DatosHoy } from '@/lib/offline/overlay';
import { HabitManager } from './habit-manager';

/** Hoy: lo último conocido (servidor o copia), con los cambios sin enviar y desde el día actual. */
export function TodayView({ datos, generadoEn }: { datos: DatosHoy; generadoEn: string }) {
  const copia = useCopia('hoy', datos, generadoEn);
  const dia = useDia(copia.datos.timezone, copia.datos.today);
  const { cambios } = useOffline();
  const { today, habits, reviewDue, reviewCompleted } = hoyConPendientes(copia.datos, cambios, dia);
  const doneCount = habits.filter((h) => h.done).length;

  return (
    <div className="space-y-6">
      <section>
        <p className="text-sm text-muted first-letter:uppercase">{formatDay(today)}</p>
        <h1 className="text-2xl font-bold">
          {habits.length === 0 ? 'Empieza con un hábito' : doneCount === habits.length ? '¡Día completo! 🎉' : `${doneCount} de ${habits.length} hechos`}
        </h1>
        {habits.length > 0 && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={habits.length} aria-valuenow={doneCount}>
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(doneCount / habits.length) * 100}%` }} />
          </div>
        )}
      </section>

      {reviewDue && (
        <NeedsConnection>
          <Link href="/review" className="card flex items-center justify-between gap-3 border-accent">
            <span>
              <strong className="block">Es hora del repaso</strong>
              <span className="text-sm text-muted">Repasa tu día hábito a hábito en menos de un minuto.</span>
            </span>
            <span className="btn-primary shrink-0">Empezar</span>
          </Link>
        </NeedsConnection>
      )}

      {habits.length > 0 && <HabitChecklist habits={habits} day={today} />}

      <HabitManager habits={habits.map(({ id, name, description }) => ({ id, name, description }))} />

      {habits.length > 0 && !reviewDue && (
        <NeedsConnection>
          <Link href="/review" className="btn-ghost w-full">
            {reviewCompleted ? 'Repetir el repaso' : 'Hacer el repaso ahora'}
          </Link>
        </NeedsConnection>
      )}
    </div>
  );
}
