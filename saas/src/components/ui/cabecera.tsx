import Link from 'next/link';
import { NeedsConnection } from '@/components/needs-connection';
import { Icono } from './iconos';
import { PastillaEstado } from './pastilla-estado';

/**
 * Cabecera de las pantallas con barra inferior: la fecha o el título, el botón de Ajustes (FR-007)
 * y, debajo, el estado de la conexión.
 */
export function Cabecera({ titulo, fecha }: { titulo?: string; fecha?: string }) {
  return (
    <>
      <header className="cabecera">
        {titulo ? <h1 className="titulo-pantalla">{titulo}</h1> : <p className="fecha">{fecha}</p>}
        <NeedsConnection className="ml-auto flex flex-row-reverse items-center gap-1" textoClassName="necesita !mt-0">
          <Link href="/settings" aria-label="Ajustes" className="icono-btn">
            <Icono nombre="ajustes" />
          </Link>
        </NeedsConnection>
      </header>
      <PastillaEstado />
    </>
  );
}
