'use client';
import { useRef, useTransition } from 'react';
import { signOutAction } from '@/features/profile/actions';
import { unregisterPushAction } from '@/features/push/actions';
import { estadoConexion } from '@/lib/offline/connectivity';
import { borrarCopias } from '@/lib/offline/idb';
import { claveAplazada, clavePreguntadas } from '@/lib/offline/overlay';
import { PUSH_FLAG, PUSH_SYNC_FLAG, currentSubscription, safeStorage } from '@/lib/push-client';
import { NeedsConnection } from './needs-connection';
import { useOffline } from './offline-provider';

/** Da de baja los avisos de ESTE dispositivo (FR-005) y cierra sesión. Lo primero nunca bloquea lo segundo. */
async function forgetThisDevice(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await unregisterPushAction(sub.endpoint);
  await sub.unsubscribe();
}

const conLimite = (tarea: Promise<unknown>) =>
  Promise.race([tarea.catch(() => undefined), new Promise((r) => setTimeout(r, 3000))]);

/**
 * Cierra la sesión (spec 005, contrato §6): borra las copias y las páginas guardadas de la cuenta,
 * pero **no** la cola ni los borradores del diario, que se envían al volver a entrar.
 */
export function SignOutButton() {
  const [pending, start] = useTransition();
  const { userId, pendientes } = useOffline();
  const dialogo = useRef<HTMLDialogElement>(null);

  const salir = () =>
    start(async () => {
      // La conexión pudo perderse con el diálogo abierto: sin servidor no se cierra ni se borra nada.
      if (estadoConexion() !== 'con-conexion') return;
      await conLimite(forgetThisDevice());
      safeStorage.remove('localStorage', PUSH_FLAG);
      safeStorage.remove('sessionStorage', PUSH_SYNC_FLAG);
      await conLimite(borrarCopias(userId));
      safeStorage.remove('localStorage', claveAplazada(userId));
      safeStorage.remove('localStorage', clavePreguntadas(userId));
      navigator.serviceWorker?.controller?.postMessage({ t: 'olvidar-paginas' });
      await signOutAction();
    });

  const cambios = pendientes === 1 ? '1 cambio' : `${pendientes} cambios`;

  return (
    <>
      <NeedsConnection className="mt-2">
        <button
          type="button"
          className="btn-ghost"
          disabled={pending}
          onClick={() => (pendientes > 0 ? dialogo.current?.showModal() : salir())}
        >
          {pending ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </NeedsConnection>
      <dialog
        ref={dialogo}
        aria-labelledby="salir-titulo"
        aria-describedby="salir-texto"
        className="m-auto w-[min(22rem,calc(100vw-2rem))] rounded-card border border-border bg-surface p-4 text-text backdrop:bg-black/50"
      >
        <h2 id="salir-titulo" className="text-lg font-bold">¿Cerrar sesión?</h2>
        <p id="salir-texto" className="mt-2 text-sm">
          Tienes {cambios} sin enviar. Se enviarán cuando vuelvas a entrar con esta cuenta en este dispositivo.
        </p>
        <form method="dialog" className="mt-4 flex flex-wrap justify-end gap-2">
          <button className="btn-ghost">Cancelar</button>
          <button className="btn-primary" onClick={salir}>Cerrar sesión</button>
        </form>
      </dialog>
    </>
  );
}
