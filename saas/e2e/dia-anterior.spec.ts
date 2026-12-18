// 008 · Día anterior: rachas, vista Ayer, estado único, medianoche, Calendario y «Otro día».
// Cuenta prueba2 (la que escribe): `sembrar` y `limpiar` de datos-dia-anterior.ts en cada prueba.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { limpiar, sembrar } from './datos-dia-anterior';
import { datosCuenta, hoyEn, rutaSesion, suprimirVencidas } from './utilidades';

const cuenta = datosCuenta('prueba2');
const hoy = () => hoyEn(cuenta.timezone);

test.use({ storageState: rutaSesion('prueba2') });

test.beforeEach(async ({ request }) => {
  await sembrar(request, hoy());
});
test.afterEach(async ({ request }) => {
  await limpiar(request);
});

/** La fila de un hábito de la lista de Hoy o de Ayer. */
export const fila = (page: Page, nombre: string): Locator =>
  page.locator('ul.filas li.fila').filter({ hasText: nombre });
export const racha = (f: Locator) => f.locator('.racha b');
export const marcar = (page: Page, nombre: string) => page.getByRole('button', { name: `Marcar e2e-008 ${nombre}` });

async function abrirHoy(page: Page) {
  await suprimirVencidas(page, cuenta);
  await page.goto('/today');
  await expect(fila(page, 'Menjar')).toBeVisible();
}

const TAMANOS = [
  { nombre: '390×844', viewport: { width: 390, height: 844 } },
  { nombre: '1280×800', viewport: { width: 1280, height: 800 } },
];

for (const t of TAMANOS) {
  test.describe(`Rachas en Hoy · ${t.nombre}`, () => {
    test.use({ viewport: t.viewport });

    test('«Menjar»: 0 en la fila, 0 y 3 en la ficha; al marcar hoy, 1 y 3; recargando, igual', async ({ page }) => {
      await abrirHoy(page);
      const menjar = fila(page, 'Menjar');
      await expect(racha(menjar)).toHaveText('0');

      const ficha = page.locator('dialog[open]');
      await menjar.locator('button.abrir').click();
      await expect(ficha.locator('.cifra-caja.actual b')).toHaveText('0');
      await expect(ficha.locator('.cifra-caja:not(.actual) b')).toHaveText('3');
      await ficha.getByRole('button', { name: 'Cerrar' }).click();
      await expect(ficha).toHaveCount(0);

      await marcar(page, 'Menjar').click();
      await expect(racha(menjar)).toHaveText('1');
      await menjar.locator('button.abrir').click();
      await expect(ficha.locator('.cifra-caja.actual b')).toHaveText('1');
      await expect(ficha.locator('.cifra-caja:not(.actual) b')).toHaveText('3');
      await ficha.getByRole('button', { name: 'Cerrar' }).click();

      await page.reload();
      await expect(racha(fila(page, 'Menjar'))).toHaveText('1');
      await fila(page, 'Menjar').locator('button.abrir').click();
      await expect(ficha.locator('.cifra-caja.actual b')).toHaveText('1');
      await expect(ficha.locator('.cifra-caja:not(.actual) b')).toHaveText('3');
    });
  });
}
