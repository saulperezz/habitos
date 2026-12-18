'use client';
import { useSyncExternalStore } from 'react';

/** Puntos de corte de la vista de escritorio (007, research D1): los mismos que `lg:` y `xl:`. */
export const ESCRITORIO = '(min-width: 1024px)';
export const CARRIL = '(min-width: 1280px)';

const suscribir = (consulta: string) => (aviso: () => void) => {
  const lista = window.matchMedia(consulta);
  lista.addEventListener('change', aviso);
  return () => lista.removeEventListener('change', aviso);
};
const suscribirEscritorio = suscribir(ESCRITORIO);

/**
 * ¿Ventana de escritorio? `false` en el servidor y en la primera hidratación: solo debe decidir
 * cosas que ocurren tras una acción de la persona (research D3).
 */
export function useEsEscritorio(): boolean {
  return useSyncExternalStore(
    suscribirEscritorio,
    () => window.matchMedia(ESCRITORIO).matches,
    () => false,
  );
}

/** Lo que tapa el teclado en pantalla de un iPad en horizontal (research D13). */
const MARGEN_TECLADO_PX = 120;

export type MedidasVentana = { alto: number; altoVisible: number; desplazamiento: number; escala: number };

/** ¿Hay un teclado en pantalla? Un zoom con los dedos o una ventana redimensionada no lo son. */
export function hayTeclado({ alto, altoVisible, desplazamiento, escala }: MedidasVentana): boolean {
  if (escala < 0.99 || escala > 1.01) return false;
  return alto - altoVisible - desplazamiento > MARGEN_TECLADO_PX;
}

/** Hábitos por columna cuando Hoy los reparte en dos columnas rellenas por columnas (research D10). */
export const filasPorColumna = (n: number): number => Math.max(1, Math.ceil(n / 2));

/** Da el foco al primer elemento visible que cumple el selector. Devuelve si lo encontró. */
export function enfocarVisible(selector: string, raiz: ParentNode = document): boolean {
  for (const el of raiz.querySelectorAll<HTMLElement>(selector)) {
    if (el.checkVisibility()) {
      // Un título (`h1`) admite el foco sin entrar en el orden del Tab.
      if (!el.hasAttribute('tabindex') && el.tabIndex < 0) el.setAttribute('tabindex', '-1');
      el.focus();
      return true;
    }
  }
  return false;
}
