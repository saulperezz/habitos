'use client';
import { useOffline } from '@/components/offline-provider';
import { Icono } from './iconos';

/**
 * Avisos apilados sobre la barra inferior: los cambios descartados al sincronizar (contrato
 * cliente-sin-conexion §4) y las confirmaciones de la app, con una acción opcional («Deshacer»).
 */
export function AvisoBreve() {
  const { avisos, cerrarAviso } = useOffline();
  return (
    <div className="avisos">
      {avisos.map((a) => (
        <div key={a.id} role="alert" className="aviso" onClick={() => cerrarAviso(a.id)}>
          <p>{a.texto}</p>
          {a.accion && (
            <button
              type="button"
              className="accion-aviso"
              onClick={(e) => {
                e.stopPropagation();
                a.accion!.alPulsar();
                cerrarAviso(a.id);
              }}
            >
              {a.accion.texto}
            </button>
          )}
          <button type="button" className="icono-btn" aria-label="Cerrar aviso">
            <Icono nombre="cerrar" grosor={2.2} />
          </button>
        </div>
      ))}
    </div>
  );
}
