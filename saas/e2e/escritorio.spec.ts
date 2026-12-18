// Pruebas de la vista de escritorio (007, FR-102). Se escriben por fases y se ejecutan en la fase 9
// (necesitan las sesiones de prueba1 y prueba2: quickstart §0). Cada cuenta, en su describe.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { datosCuenta, rutaSesion } from './utilidades';

const ESCRITORIO = { width: 1280, height: 800 };
const MOVIL = { width: 390, height: 844 };

/** Reglas comunes de un diálogo abierto con el teclado a 1280×800 (FR-070, FR-071, T013). */
async function comprobarDialogo(page: Page, abrir: Locator, nombreDialogo?: string | RegExp) {
  await abrir.focus();
  await page.keyboard.press('Enter');
  const dialogo = nombreDialogo ? page.getByRole('dialog', { name: nombreDialogo }) : page.getByRole('dialog');
  await expect(dialogo).toBeVisible();

  const caja = (await dialogo.boundingBox())!;
  expect(Math.round(caja.width)).toBe(430);
  expect(Math.abs(caja.x + caja.width / 2 - ESCRITORIO.width / 2)).toBeLessThanOrEqual(1);
  if (caja.height < ESCRITORIO.height - 64) {
    expect(Math.abs(caja.y + caja.height / 2 - ESCRITORIO.height / 2)).toBeLessThanOrEqual(1);
  }
  expect(caja.y).toBeGreaterThanOrEqual(31);
  expect(caja.y + caja.height).toBeLessThanOrEqual(ESCRITORIO.height - 31);

  // El foco entra: primer campo o el propio diálogo, nunca un botón.
  const foco = await page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    return { etiqueta: a?.tagName, dentro: !!a?.closest('dialog'), esDialogo: a?.tagName === 'DIALOG' };
  });
  expect(foco.dentro).toBe(true);
  expect(foco.etiqueta).not.toBe('BUTTON');

  // Tab y Mayús+Tab no salen del diálogo.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
  }
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
  }

  // Esc cierra y el foco vuelve a quien la abrió.
  await page.keyboard.press('Escape');
  await expect(dialogo).toBeHidden();
  await expect(abrir).toBeFocused();

  // ✕ cierra.
  await abrir.focus();
  await page.keyboard.press('Enter');
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Cerrar' }).click();
  await expect(dialogo).toBeHidden();
  await expect(abrir).toBeFocused();

  // Un clic en el velo cierra, también por debajo de la caja.
  for (const [x, y] of [[20, 20], [ESCRITORIO.width / 2, ESCRITORIO.height - 6]] as const) {
    await abrir.focus();
    await page.keyboard.press('Enter');
    await expect(dialogo).toBeVisible();
    await page.mouse.click(x, y);
    await expect(dialogo).toBeHidden();
    await expect(abrir).toBeFocused();
  }
}

test.describe('marco de escritorio (prueba2)', () => {
  test.use({ storageState: rutaSesion('prueba2'), viewport: ESCRITORIO });

  // FR-102 (a), US7-7, SC-006, FR-017.
  for (const ruta of ['/today', '/tasks', '/calendar', '/notes', '/settings']) {
    test(`«Saltar al contenido» en ${ruta}`, async ({ page }) => {
      await page.goto(ruta);
      await page.waitForLoadState('networkidle');
      await page.keyboard.press('Tab');
      const saltar = page.getByRole('link', { name: 'Saltar al contenido' });
      await expect(saltar).toBeFocused();
      await expect(saltar).toBeVisible();
      // Encima de todo.
      const encima = await saltar.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const arriba = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return arriba === el || el.contains(arriba);
      });
      expect(encima).toBe(true);
      await page.keyboard.press('Enter');
      const h1 = page.locator('main h1:visible').first();
      await expect(h1).toBeFocused();
    });
  }

  test('en el móvil «Saltar al contenido» no entra en el Tab', async ({ page }) => {
    await page.setViewportSize(MOVIL);
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeHidden();
    expect(await page.evaluate(() => document.activeElement?.textContent ?? '')).not.toContain('Saltar al contenido');
  });

  test('el foco se queda en el enlace de la barra lateral al cambiar de pantalla', async ({ page }) => {
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    const tareas = page.locator('.lateral').getByRole('link', { name: 'Tareas' });
    await tareas.click();
    await page.waitForURL('**/tasks');
    await expect(tareas).toBeFocused();
    await expect(tareas).toHaveAttribute('aria-current', 'page');
  });

  // FR-102 (d): las hojas que ya existen.
  test('ficha del hábito (ver, editar y confirmar borrado) como diálogo', async ({ page }) => {
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    const fila = page.locator('.fila .abrir:visible').first();
    await comprobarDialogo(page, fila);
  });

  test('nuevo hábito como diálogo', async ({ page }) => {
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    await comprobarDialogo(page, page.locator('[data-abre="habito:nuevo"]:visible').first(), 'Nuevo hábito');
  });

  test('cerrar sesión como diálogo', async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    // Solo hay diálogo si hay cambios pendientes de enviar: si no, la prueba se salta.
    const boton = page.locator('[data-abre="cerrar-sesion"]');
    test.skip((await boton.count()) === 0, 'no hay botón de cerrar sesión');
    await boton.click();
    const dialogo = page.getByRole('dialog', { name: '¿Cerrar sesión?' });
    test.skip(!(await dialogo.isVisible().catch(() => false)), 'sin cambios pendientes no hay diálogo de confirmación');
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
  });
});

// FR-073, US7-6, T013a: la hoja de tareas vencidas, sin suprimirla.
test.describe('hoja de tareas vencidas (prueba1)', () => {
  test.use({ storageState: rutaSesion('prueba1'), viewport: ESCRITORIO });

  test('es un diálogo centrado con las reglas de la 006', async ({ page }) => {
    const cuenta = datosCuenta('prueba1');
    await page.addInitScript((clave) => window.localStorage.removeItem(clave), `habitos:vencidas-aplazadas:${cuenta.userId}`);
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    const dialogo = page.getByRole('dialog', { name: 'Tareas vencidas' });
    test.skip(!(await dialogo.isVisible().catch(() => false)), 'prueba1 no tiene tareas vencidas');
    const caja = (await dialogo.boundingBox())!;
    expect(Math.round(caja.width)).toBe(430);
    expect(Math.abs(caja.x + caja.width / 2 - ESCRITORIO.width / 2)).toBeLessThanOrEqual(1);
    expect(caja.y).toBeGreaterThanOrEqual(31);
    expect(caja.y + caja.height).toBeLessThanOrEqual(ESCRITORIO.height - 31);
    expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => !!document.activeElement?.closest('dialog'))).toBe(true);
    }
  });
});
