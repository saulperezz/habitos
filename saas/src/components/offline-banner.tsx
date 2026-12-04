'use client';
import { useOffline } from './offline-provider';

/** Estado de la conexión y de la cola (contrato cliente-sin-conexion §3). */
export function OfflineBanner() {
  const { conexion, pendientes, cola, sincronizando, enPausaPorSesion, avisos, cerrarAviso } = useOffline();
  const sin = conexion === 'sin-conexion';
  const cambios = pendientes === 1 ? '1 cambio pendiente' : `${pendientes} cambios pendientes`;
  const pausa = !sin && enPausaPorSesion && cola.length > 0;
  const texto = sin ? (pendientes > 0 ? `Sin conexión · ${cambios}` : 'Sin conexión') : sincronizando && !pausa ? 'Sincronizando…' : '';

  // La región `status` está siempre para que los lectores de pantalla anuncien los cambios.
  return (
    <>
    <div role="status" aria-live="polite" className="sticky top-0 z-10 mx-auto max-w-xl px-4">
      {pausa && (
        <p className="flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-2 pl-3 text-xs font-semibold text-text">
          Inicia sesión para enviar {pendientes === 1 ? '1 cambio' : `${pendientes} cambios`}
          {/* Navegación completa: la sesión de esta página ya no vale. */}
          <a href="/login" className="grid min-h-11 min-w-11 place-items-center px-2 text-accent underline">Entrar</a>
        </p>
      )}
      {!pausa && texto && (
        <p
          className={`rounded-xl px-3 py-1.5 text-center text-xs font-semibold ${sin ? 'border border-border bg-surface-2 text-text' : 'text-muted'}`}
        >
          {texto}
        </p>
      )}
    </div>
    {/* Cambios descartados: apilados encima de la barra inferior (contrato §4). */}
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--barra-h,3.5rem)+env(safe-area-inset-bottom)+0.5rem)] z-30 mx-auto flex max-w-xl flex-col gap-2 px-4">
      {avisos.map((a) => (
        <div
          key={a.id}
          role="alert"
          onClick={() => cerrarAviso(a.id)}
          className="pointer-events-auto flex items-center gap-2 rounded-xl border border-border bg-surface py-1 pr-1 pl-3 text-sm text-text shadow-lg"
        >
          <p className="min-w-0 flex-1 py-1 break-words">{a.texto}</p>
          <button type="button" aria-label="Cerrar aviso" className="grid size-11 shrink-0 place-items-center rounded-lg text-muted">
            ✕
          </button>
        </div>
      ))}
    </div>
    </>
  );
}
