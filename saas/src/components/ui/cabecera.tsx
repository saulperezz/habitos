import Link from 'next/link';
import { Icono } from './iconos';
import { PastillaEstado } from './pastilla-estado';

/**
 * Cabecera de las pantallas con barra inferior: la fecha o el título, el botón de Ajustes (FR-007)
 * y, debajo, el estado de la conexión. En la vista Ayer (008), «Ayer» en grande con la fecha debajo.
 */
export function Cabecera({ titulo, fecha, ayer }: { titulo?: string; fecha?: string; ayer?: string }) {
  return (
    <>
      <header className={`cabecera ${ayer ? 'en-ayer' : ''}`}>
        {ayer ? (
          <h1 className="titulo-ayer">
            <span>Ayer</span>
            <small>{ayer}</small>
          </h1>
        ) : titulo ? (
          <h1 className="titulo-pantalla">{titulo}</h1>
        ) : (
          <h1 className="fecha">{fecha}</h1>
        )}
        <Link href="/settings" aria-label="Ajustes" className="icono-btn ml-auto">
          <Icono nombre="ajustes" />
        </Link>
      </header>
      <PastillaEstado />
    </>
  );
}
