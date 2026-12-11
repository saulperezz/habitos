'use client';
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { comprobarConexion } from '@/lib/offline/connectivity';
import { nowTimeIn, todayIn, type Day } from '@/lib/dates';

const CADA_MS = 60_000;

/**
 * Día actual en la zona del usuario, también sin conexión (research D11). Con acceso real al
 * servidor se vuelven a pedir los datos. `puedeCambiar` aplaza el cambio (p. ej. al escribir).
 */
export function useDia(timezone: string, hoyConocido: Day, puedeCambiar?: () => boolean, antes?: () => void): Day {
  const router = useRouter();
  const [calculado, setCalculado] = useState(hoyConocido);
  const opciones = useRef({ puedeCambiar, antes });
  useLayoutEffect(() => {
    opciones.current = { puedeCambiar, antes };
  });

  useEffect(() => {
    let esperando = false;
    const comprobar = () => {
      const actual = todayIn(timezone, new Date());
      if (actual === hoyConocido) return;
      if (opciones.current.puedeCambiar && !opciones.current.puedeCambiar()) {
        esperando = true;
        return;
      }
      esperando = false;
      opciones.current.antes?.();
      setCalculado(actual);
      // Solo con respuesta del servidor: un `refresh` sin red recargaría la página sin parar.
      void comprobarConexion().then((hay) => {
        if (hay) router.refresh();
      });
    };
    const alSalir = () => {
      if (esperando) setTimeout(comprobar, 0);
    };
    const alVolver = () => {
      if (document.visibilityState === 'visible') comprobar();
    };
    const inicial = setTimeout(comprobar, 0);
    const intervalo = setInterval(comprobar, CADA_MS);
    document.addEventListener('visibilitychange', alVolver);
    document.addEventListener('focusout', alSalir);
    return () => {
      clearTimeout(inicial);
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alVolver);
      document.removeEventListener('focusout', alSalir);
    };
  }, [hoyConocido, timezone, router]);

  return calculado > hoyConocido ? calculado : hoyConocido;
}

function cadaMinuto(oyente: () => void): () => void {
  const intervalo = setInterval(oyente, 15_000);
  document.addEventListener('visibilitychange', oyente);
  return () => {
    clearInterval(intervalo);
    document.removeEventListener('visibilitychange', oyente);
  };
}

/** Hora actual (`HH:MM`) en la zona del usuario. En el servidor es `''`: nada vence por hora. */
export function useHora(timezone: string): string {
  return useSyncExternalStore(
    cadaMinuto,
    () => nowTimeIn(timezone, new Date()),
    () => '',
  );
}
