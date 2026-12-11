import Link from 'next/link';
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
        <Link href="/settings" aria-label="Ajustes" className="icono-btn ml-auto">
          <Icono nombre="ajustes" />
        </Link>
      </header>
      <PastillaEstado />
    </>
  );
}
