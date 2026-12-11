/** Los iconos del prototipo (mockups/app/app.js): trazos sobre una rejilla de 24×24. */
const TRAZOS = {
  check: 'M5 12.5l4.5 4.5L19 7',
  lista: 'M4 6h16M4 12h16M4 18h10',
  cal: 'M4 7h16v13H4zM4 11h16M9 3v4M15 3v4',
  diario: 'M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4',
  ajustes:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  cerrar: 'M6 6l12 12M18 6L6 18',
  mas: 'M12 5v14M5 12h14',
  atras: 'M15 5l-7 7 7 7',
  adelante: 'M9 5l7 7-7 7',
  abajo: 'M6 9l6 6 6-6',
  arriba: 'M6 15l6-6 6 6',
  lapiz: 'M4 20h4L19 9l-4-4L4 16z',
  archivo: 'M3 5h18v4H3zM5 9v10h14V9M10 13h4',
  papelera: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  nube: 'M3 3l18 18M8.6 8.6A5 5 0 0 0 7 18h10.5M19.4 16.2A3.5 3.5 0 0 0 16.5 9.2 5 5 0 0 0 11 5.1',
  sync: 'M20 12a8 8 0 0 1-14.3 4.9M4 12a8 8 0 0 1 14.3-4.9M18.5 3v4h-4M5.5 21v-4h4',
  campana: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  descarga: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  subida: 'M12 20V9M7 14l5-5 5 5M5 4h14',
  salir: 'M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10',
  aviso: 'M12 4l9 16H3zM12 10v4.5M12 17.2v.3',
  ok: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12.5l2.8 2.8L16.5 9.5',
};

export type NombreIcono = keyof typeof TRAZOS;

export function Icono({ nombre, grosor = 2, className }: { nombre: NombreIcono; grosor?: number; className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
