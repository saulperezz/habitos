import { readFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';

export type NombreCuenta = 'prueba1' | 'prueba2';
export type Cuenta = { userId: string; timezone: string };

export const ANCHOS_MOVIL = [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
] as const;

export const rutaSesion = (cuenta: NombreCuenta) => `e2e/.auth/${cuenta}.json`;

/** Datos de la cuenta que guardó `auth.setup.ts`. */
export function datosCuenta(cuenta: NombreCuenta): Cuenta {
  const todas = JSON.parse(readFileSync('e2e/.auth/cuentas.json', 'utf8')) as Record<NombreCuenta, Cuenta>;
  return todas[cuenta];
}

/** Hoy (YYYY-MM-DD) en la zona horaria de la cuenta. */
export function hoyEn(timezone: string, ahora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}

/** Aborta toda petición que no sea GET (Server Actions incluidas): las capturas no escriben nada. */
export async function bloquearEscrituras(page: Page): Promise<void> {
  await page.route('**/*', (ruta) => (ruta.request().method() === 'GET' ? ruta.fallback() : ruta.abort()));
}

/** Marca las vencidas como aplazadas hoy para que la hoja de vencidas no se abra sola. */
export async function suprimirVencidas(page: Page, cuenta: Cuenta): Promise<void> {
  const clave = `habitos:vencidas-aplazadas:${cuenta.userId}`;
  const hoy = hoyEn(cuenta.timezone);
  await page.addInitScript(([k, v]) => window.localStorage.setItem(k as string, v as string), [clave, hoy]);
}

/** Primer elemento visible que cumple el selector. */
export async function primerVisible(page: Page, selector: string): Promise<Locator> {
  const todos = page.locator(selector);
  const n = await todos.count();
  for (let i = 0; i < n; i++) if (await todos.nth(i).isVisible()) return todos.nth(i);
  return todos.first();
}

export type Caja = { x: number; y: number; width: number; height: number };

/** ¿Se cruzan dos cajas? */
export function cajasSeCruzan(a: Caja, b: Caja): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Título único para lo que crean las pruebas: `e2e-<fecha-hora>`. */
export function crearTitulo(): string {
  return `e2e-${new Date().toISOString().replace(/[:.]/g, '-')}`;
}

/** Desplazamiento horizontal y zonas interactivas menores de 44×44 (cuenta el ::after de las chips). */
export async function revisarGeometria(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const problemas: string[] = [];
    const raiz = document.documentElement;
    if (raiz.scrollWidth > raiz.clientWidth) problemas.push(`desplazamiento horizontal ${raiz.scrollWidth}>${raiz.clientWidth}`);
    for (const el of document.querySelectorAll<HTMLElement>('button, a, input, textarea, select, [role="link"]')) {
      if (!el.checkVisibility()) continue;
      const caja = el.getBoundingClientRect();
      if (!caja.width) continue;
      if (el.closest('.saltar') && !el.matches(':focus')) continue;
      if (el.matches('.sr-only')) continue; // el selector de archivos oculto: no es un objetivo táctil
      const alto = caja.height + (el.matches('.chip') && getComputedStyle(el, '::after').content !== 'none' ? 4 : 0);
      if (caja.width < 44 || alto < 44) {
        const nombre = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 24);
        problemas.push(`pequeño ${Math.round(caja.width)}x${Math.round(caja.height)} «${nombre}»`);
      }
    }
    return problemas;
  });
}
