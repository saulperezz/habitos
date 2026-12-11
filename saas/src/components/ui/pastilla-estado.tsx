'use client';
import { useOffline } from '@/components/offline-provider';
import { Icono } from './iconos';

const contar = (n: number, uno: string, varios: string) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);

/** Estado de la conexión y de la cola, bajo la cabecera (contrato cliente-sin-conexion §3). */
export function PastillaEstado() {
  const { conexion, pendientes, cola, sincronizando, enPausaPorSesion } = useOffline();
  const sin = conexion === 'sin-conexion';
  const cambios = contar(pendientes, 'cambio pendiente', 'cambios pendientes');

  let contenido = null;
  if (sin) {
    contenido = (
      <p className="estado-red">
        <Icono nombre="nube" />
        <b>Sin conexión</b>
        {pendientes > 0 && <span>{cambios}</span>}
      </p>
    );
  } else if (enPausaPorSesion && cola.length > 0) {
    contenido = (
      <p className="estado-red">
        Inicia sesión para enviar {contar(pendientes, 'cambio', 'cambios')}
        {/* Navegación completa: la sesión de esta página ya no vale. */}
        <a href="/login">Entrar</a>
      </p>
    );
  } else if (sincronizando) {
    contenido = (
      <p className="estado-red suave">
        <span className="giro">
          <Icono nombre="sync" />
        </span>
        Sincronizando…
      </p>
    );
  } else if (cola.length > 0) {
    // El texto del Diario que aún se está escribiendo no cuenta aquí: parpadearía al teclear.
    contenido = <p className="estado-red suave">{cambios}</p>;
  }

  // La región `status` está siempre para que los lectores de pantalla anuncien los cambios.
  return (
    <div role="status" aria-live="polite" data-estado-red>
      {contenido}
    </div>
  );
}
