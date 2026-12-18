'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NeedsConnection } from './needs-connection';
import { PESTANAS, activa } from './pestanas';
import { Icono, type NombreIcono } from './ui/iconos';

/**
 * Barra lateral de la vista de escritorio (007, FR-010 a FR-013). Oculta por debajo de 1024 px
 * (`hidden lg:flex`), así que no se ve ni entra en el Tab del móvil (FR-002).
 */
export function BarraLateral() {
  const path = usePathname();
  const enlace = (href: string, label: string, icono: NombreIcono) => {
    const marcada = activa(path, href);
    const contenido = (
      <Link href={href} aria-current={marcada ? 'page' : undefined}>
        <i>
          <Icono nombre={icono} grosor={marcada ? 2.4 : 2} />
        </i>
        {label}
      </Link>
    );
    // Sin conexión, Calendario se ve apagado con «Necesita conexión» visible (FR-013).
    return href === '/calendar' ? <NeedsConnection>{contenido}</NeedsConnection> : contenido;
  };
  return (
    <nav aria-label="Principal" className="lateral hidden lg:flex">
      <p className="nombre-app">Mis Hábitos</p>
      <ul>
        {PESTANAS.map((t) => (
          <li key={t.href}>{enlace(t.href, t.label, t.icono)}</li>
        ))}
      </ul>
      <div className="pie">{enlace('/settings', 'Ajustes', 'ajustes')}</div>
    </nav>
  );
}
