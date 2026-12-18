'use client';
import { useState, useTransition } from 'react';
import { signOutAction } from '@/features/profile/actions';
import { unregisterPushAction } from '@/features/push/actions';
import { estadoConexion } from '@/lib/offline/connectivity';
import { borrarCopias } from '@/lib/offline/idb';
import { claveAplazada, clavePreguntadas } from '@/lib/offline/overlay';
import { PUSH_FLAG, PUSH_SYNC_FLAG, currentSubscription, safeStorage } from '@/lib/push-client';
import { NeedsConnection } from './needs-connection';
import { useOffline } from './offline-provider';
import { HojaInferior } from './ui/hoja-inferior';
import { Icono } from './ui/iconos';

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
  const [confirmando, setConfirmando] = useState(false);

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
      <NeedsConnection>
        <button
          type="button"
          className="btn suave ancho"
          disabled={pending}
          data-abre="cerrar-sesion"
          onClick={() => (pendientes > 0 ? setConfirmando(true) : salir())}
        >
          <Icono nombre="salir" />
          {pending ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </NeedsConnection>
      {confirmando && (
        <HojaInferior titulo="¿Cerrar sesión?" onCerrar={() => setConfirmando(false)}>
          <div className="mt-3 rounded-control bg-hecho p-3 text-sm text-hecho-texto">
            <p className="font-bold !text-hecho-texto">Hay {cambios} sin enviar.</p>
            <p className="mt-1 !text-hecho-texto">
              {pendientes === 1 ? 'Se queda guardado en este dispositivo y se enviará' : 'Se quedan guardados en este dispositivo y se enviarán'}{' '}
              cuando vuelvas a entrar con esta misma cuenta. Con otra cuenta no se mezclan.
            </p>
          </div>
          <div className="repaso-botones mt-3.5">
            <button
              type="button"
              className="btn negro grande"
              onClick={() => {
                setConfirmando(false);
                salir();
              }}
            >
              Cerrar sesión
            </button>
            <button type="button" className="btn suave grande" onClick={() => setConfirmando(false)}>
              Cancelar
            </button>
          </div>
        </HojaInferior>
      )}
    </>
  );
}
