'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { NeedsConnection } from './needs-connection';
import { PESTANAS, activa } from './pestanas';
import { Icono } from './ui/iconos';

export function BottomNav() {
  const path = usePathname();
  return (
    <nav aria-label="Principal" className="barra">
      <ul>
        {PESTANAS.map((t) => {
          const active = activa(path, t.href);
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
