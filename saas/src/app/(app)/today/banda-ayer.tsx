'use client';

/**
 * Banda «Estás marcando ayer» (FR-012): deja claro qué día se marca y mantiene «Volver a Hoy» a la
 * vista (en el iPhone instalado no hay botón de atrás). Con la misma estructura y tipografía que el
 * aviso del repaso, para que ocupe su sitio sin mover la rejilla de escritorio (FR-016).
 */
export function BandaAyer({ fecha, onVolver }: { fecha: string; onVolver: () => void }) {
  return (
    <div className="repaso banda-ayer" role="note">
      <span className="flex-1">
        <strong>Estás marcando ayer</strong>
        <small>Lo que marques cuenta para el {fecha}.</small>
      </span>
      <button type="button" className="btn amarillo compacto" onClick={onVolver}>
        Volver a Hoy
      </button>
    </div>
  );
}
