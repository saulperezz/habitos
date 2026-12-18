'use client';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

/** El repaso ocupa toda la pantalla: sin la barra inferior ni los márgenes de las demás. */
const aPantallaCompleta = (pathname: string) => pathname === '/review';

export function Principal({ children }: { children: ReactNode }) {
  return <main id="contenido" className={aPantallaCompleta(usePathname()) ? undefined : 'pantalla'}>
      {children}
    </main>;
}

export function SalvoEnRepaso({ children }: { children: ReactNode }) {
  return aPantallaCompleta(usePathname()) ? null : children;
}
