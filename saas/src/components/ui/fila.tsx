'use client';
import { Icono } from './iconos';

/**
 * Fila de hábito (FR-006, FR-012): el círculo marca o desmarca y el nombre abre la ficha. Son dos
 * botones distintos para que marcar nunca abra nada por error.
 */
export function Fila({
  nombre,
  hecho,
  racha,
  onMarcar,
  onAbrir,
  idAbre,
  soloMarcar = false,
}: {
  nombre: string;
  hecho: boolean;
  racha: number;
  onMarcar: () => void;
  onAbrir: () => void;
  /** Marca el botón para devolverle el foco al cerrar la ficha (007, research D6). */
  idAbre?: string;
  /** Ayer (008): el nombre no es un botón; solo el círculo marca. */
  soloMarcar?: boolean;
}) {
  const dias = racha === 1 ? 'día' : 'días';
  const contenido = (
    <>
      <span className="nombre" title={nombre}>
        {nombre}
      </span>
      <span className={`racha ${racha ? '' : 'cero'}`}>
        <b aria-hidden>{racha}</b>
        <span aria-hidden>{dias}</span>
        <span className="sr-only">
          {racha} {dias} de racha
        </span>
      </span>
    </>
  );
  return (
    <li className={`fila ${hecho ? 'si' : ''}`}>
      <button type="button" className="marcar" aria-pressed={hecho} aria-label={`Marcar ${nombre}`} onClick={onMarcar}>
        <span className="circulo">
          <Icono nombre="check" grosor={3.2} />
        </span>
      </button>
      {soloMarcar ? (
        <span className="abrir solo">{contenido}</span>
      ) : (
        <button type="button" className="abrir" aria-haspopup="dialog" data-abre={idAbre} onClick={onAbrir}>
          {contenido}
        </button>
      )}
    </li>
  );
}
