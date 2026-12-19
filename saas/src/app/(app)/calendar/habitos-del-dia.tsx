import Link from 'next/link';
import { Icono } from '@/components/ui/iconos';
import type { HabitosDelDia as Datos } from '@/features/habits/queries';

/**
 * Los hábitos del día elegido en el Calendario, de solo lectura (spec 008, FR-022, research D9): lo hecho,
 * lo que se quedó sin hacer y, en hoy, lo pendiente. Marcar o desmarcar se hace en Hoy, por eso el enlace
 * «Marcar en Hoy» solo sale en hoy y en ayer.
 */
export function HabitosDelDia({ datos, esHoy, marcarEnHoy }: { datos: Datos; esHoy: boolean; marcarEnHoy: boolean }) {
  const { lista, hechos } = datos;
  if (lista.length === 0) return null;
  return (
    <div className="habitos-dia">
      <div className="seccion-titulo">
        <h2>Hábitos</h2>
        <span>
          {hechos.length} de {lista.length} hechos
        </span>
      </div>
      <ul className="lista-lectura" aria-label="Hábitos de este día, solo lectura">
        {lista.map((h) => (
          <li key={h.id} className={h.hecho ? 'si' : 'no'}>
            <span className="circulo" aria-hidden>
              {h.hecho && <Icono nombre="check" grosor={3} />}
            </span>
            <span className="nombre">{h.name}</span>
            {h.archivado && <small className="etiqueta">Archivado</small>}
            {!h.hecho && <small>{esHoy ? 'Pendiente' : 'Sin hacer'}</small>}
            <span className="sr-only">, {h.hecho ? 'hecho' : esHoy ? 'pendiente' : 'sin hacer'}</span>
          </li>
        ))}
      </ul>
      {marcarEnHoy && (
        <Link href="/today" className="btn suave ancho ir-hoy">
          Marcar en Hoy
        </Link>
      )}
    </div>
  );
}
