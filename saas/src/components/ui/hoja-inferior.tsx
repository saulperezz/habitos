'use client';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { ESCRITORIO, enfocarVisible } from '@/lib/escritorio';
import { Icono } from './iconos';

export type MotivoCierre = 'boton' | 'fuera' | 'deslizar' | 'escape';

/** Cuánto hay que arrastrar el asa hacia abajo para cerrar. */
const ARRASTRE_PX = 60;

/**
 * Hoja que sube desde abajo, sobre un `<dialog>` modal: el foco queda dentro y Esc la cierra.
 * Está abierta mientras está montada; `onCerrar` dice por dónde se quiso cerrar.
 */
export function HojaInferior({
  titulo,
  etiqueta,
  onCerrar,
  children,
}: {
  /** Con título, la hoja pone su cabecera con el botón de cerrar. Sin él, hace falta `etiqueta`. */
  titulo?: ReactNode;
  etiqueta?: string;
  onCerrar: (motivo: MotivoCierre) => void;
  children: ReactNode;
}) {
  const hoja = useRef<HTMLDialogElement>(null);
  const inicio = useRef<number | null>(null);
  const idTitulo = useId();

  useEffect(() => {
    const dialogo = hoja.current!;
    // Quién la abrió, para devolverle el foco al cerrar (007, research D6).
    const abre = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const abreId = abre?.dataset.abre;
    if (!dialogo.open) dialogo.showModal();
    if (window.matchMedia(ESCRITORIO).matches) {
      // Escritorio: el foco entra en el primer campo o, si no hay, en el propio diálogo (FR-071).
      if (!enfocarVisible('input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled])', dialogo)) {
        dialogo.focus();
      }
    } else if (document.activeElement instanceof HTMLButtonElement) dialogo.focus();
    return () => {
      dialogo.close();
      if (!window.matchMedia(ESCRITORIO).matches) return;
      // Cerrar devuelve el foco al control que abrió; si ese ya no está, a uno equivalente o al título.
      setTimeout(() => {
        const activo = document.activeElement;
        if (activo && activo !== document.body) return;
        if (abre?.isConnected && abre.checkVisibility()) return abre.focus();
        if (abreId && enfocarVisible(`[data-abre="${abreId}"]`)) return;
        enfocarVisible('main h1');
      }, 0);
    };
  }, []);

  return (
    <dialog
      ref={hoja}
      className="hoja"
      tabIndex={-1}
      aria-labelledby={titulo ? idTitulo : undefined}
      aria-label={titulo ? undefined : etiqueta}
      onCancel={(e) => {
        e.preventDefault();
        onCerrar('escape');
      }}
      // El navegador puede cerrarlo sin pasar por `cancel` (segundo Esc seguido).
      onClose={(e) => {
        if (e.target !== hoja.current || hoja.current.open) return;
        onCerrar('escape');
        // Si quien la usa decide no cerrarla (hay algo escrito), vuelve a abrirse.
        setTimeout(() => {
          const dialogo = hoja.current;
          if (dialogo?.isConnected && !dialogo.open) dialogo.showModal();
        }, 0);
      }}
      onPointerDown={(e) => {
        // El velo es parte del <dialog>: fuera de su caja = tocar fuera.
        if (e.target !== hoja.current) return;
        const caja = hoja.current.getBoundingClientRect();
        if (e.clientY < caja.top || e.clientY > caja.bottom || e.clientX < caja.left || e.clientX > caja.right) onCerrar('fuera');
      }}
    >
      <span
        className="hoja-agarre"
        aria-hidden
        onPointerDown={(e) => {
          inicio.current = e.clientY;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerUp={(e) => {
          if (inicio.current !== null && e.clientY - inicio.current > ARRASTRE_PX) onCerrar('deslizar');
          inicio.current = null;
        }}
        onPointerCancel={() => {
          inicio.current = null;
        }}
      >
        <span className="asa" />
      </span>
      {titulo && (
        <div className="hoja-cabeza">
          <h2 id={idTitulo}>{titulo}</h2>
          <button type="button" className="icono-btn relleno" aria-label="Cerrar" onClick={() => onCerrar('boton')}>
            <Icono nombre="cerrar" grosor={2.4} />
          </button>
        </div>
      )}
      {children}
    </dialog>
  );
}
