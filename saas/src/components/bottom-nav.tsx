'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NeedsConnection } from './needs-connection';
import { Icono, type NombreIcono } from './ui/iconos';

const TABS: { href: string; label: string; icono: NombreIcono }[] = [
  { href: '/today', label: 'Hoy', icono: 'check' },
  { href: '/tasks', label: 'Tareas', icono: 'lista' },
  { href: '/calendar', label: 'Calendario', icono: 'cal' },
  { href: '/notes', label: 'Diario', icono: 'diario' },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="barra">
      <ul>
        {TABS.map((t) => {
          const active = path === t.href || path.startsWith(`${t.href}/`);
          const enlace = (
            <Link href={t.href} aria-current={active ? 'page' : undefined}>
              <i>
                <Icono nombre={t.icono} grosor={active ? 2.4 : 2} />
              </i>
              {t.label}
            </Link>
          );
          return (
            <li key={t.href}>
              {t.href === '/calendar' ? <NeedsConnection textoClassName="sr-only">{enlace}</NeedsConnection> : enlace}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
