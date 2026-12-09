'use client';
import { cloneElement, type ReactElement, type SyntheticEvent } from 'react';
import { useOffline } from './offline-provider';

const bloquear = (e: SyntheticEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

/**
 * Sin conexión, el hijo se ve desactivado y no navega ni ejecuta nada (FR-007). El envoltorio está
 * siempre, para que perder la conexión no vuelva a montar el hijo.
 */
export function NeedsConnection({
  children,
  texto = 'Necesita conexión',
  className = '',
  textoClassName = 'mt-1 text-center text-xs font-semibold text-muted',
}: {
  children: ReactElement<{ 'aria-disabled'?: boolean }>;
  texto?: string;
  className?: string;
  textoClassName?: string;
}) {
  const sin = useOffline().conexion === 'sin-conexion';
  return (
    <div
      className={`${className} ${sin ? '[&>[aria-disabled=true]]:opacity-50' : ''}`}
      onClickCapture={sin ? bloquear : undefined}
    >
      {sin ? cloneElement(children, { 'aria-disabled': true }) : children}
      {sin && <p className={textoClassName}>{texto}</p>}
    </div>
  );
}
