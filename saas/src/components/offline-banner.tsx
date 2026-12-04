'use client';
import { useOffline } from './offline-provider';

/** Estado de la conexión y de la cola (contrato cliente-sin-conexion §3). */
export function OfflineBanner() {
  const { conexion, pendientes, sincronizando } = useOffline();
  const sin = conexion === 'sin-conexion';
  const cambios = pendientes === 1 ? '1 cambio pendiente' : `${pendientes} cambios pendientes`;
  const texto = sin ? (pendientes > 0 ? `Sin conexión · ${cambios}` : 'Sin conexión') : sincronizando ? 'Sincronizando…' : '';

  // La región `status` está siempre para que los lectores de pantalla anuncien los cambios.
  return (
    <div role="status" aria-live="polite" className="sticky top-0 z-10 mx-auto max-w-xl px-4">
      {texto && (
        <p
          className={`rounded-xl px-3 py-1.5 text-center text-xs font-semibold ${sin ? 'border border-border bg-surface-2 text-text' : 'text-muted'}`}
        >
          {texto}
        </p>
      )}
    </div>
  );
}
