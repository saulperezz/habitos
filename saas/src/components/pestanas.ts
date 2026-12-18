import type { NombreIcono } from './ui/iconos';

/** Las pestañas de la barra inferior y de la barra lateral (007, T016). */
export const PESTANAS: { href: string; label: string; icono: NombreIcono }[] = [
  { href: '/today', label: 'Hoy', icono: 'check' },
  { href: '/tasks', label: 'Tareas', icono: 'lista' },
  { href: '/calendar', label: 'Calendario', icono: 'cal' },
  { href: '/notes', label: 'Diario', icono: 'diario' },
];

/** ¿La ruta es la de esta pestaña o cuelga de ella? */
export const activa = (path: string, href: string) => path === href || path.startsWith(`${href}/`);
