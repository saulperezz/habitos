// SC-003, FR-003 y casos límite: sin desplazamiento horizontal ni zonas menores de 44×44 de 360 a
// 1536 px, y el cambio de vista exacto en 1023/1024 px. Cuenta prueba1, sin escribir nada.
import { expect, test } from '@playwright/test';
import { bloquearEscrituras, datosCuenta, revisarGeometria, rutaSesion, suprimirVencidas } from './utilidades';

const ANCHOS = [360, 390, 430, 768, 1023, 1024, 1280, 1366, 1440, 1536];
const RUTAS = ['/today', '/tasks', '/calendar', '/notes', '/notes?vista=anteriores', '/review', '/settings'];

test.use({ storageState: rutaSesion('prueba1') });

for (const ancho of ANCHOS) {
  const alto = ancho >= 1024 ? 800 : 844;
  test.describe(`${ancho} px`, () => {
    test.use({ viewport: { width: ancho, height: alto } });

    for (const ruta of [...RUTAS, '/login']) {
      test(`${ruta}`, async ({ page, browser }) => {
        if (ruta === '/login') {
          const anonimo = await browser.newContext({
            viewport: { width: ancho, height: alto },
          });
          const p = await anonimo.newPage();
          await p.goto('/login');
          await p.waitForLoadState('networkidle');
          expect(await revisarGeometria(p)).toEqual([]);
          await anonimo.close();
          return;
        }
        await bloquearEscrituras(page);
        await suprimirVencidas(page, datosCuenta('prueba1'));
        await page.goto(ruta);
        await page.waitForLoadState('networkidle');
        expect(await revisarGeometria(page)).toEqual([]);

        const lateral = page.locator('.lateral');
        const barra = page.locator('.barra');
        if (ruta !== '/review') {
          if (ancho >= 1024) {
            await expect(lateral).toBeVisible();
            await expect(barra).toBeHidden();
          } else {
            await expect(barra).toBeVisible();
            await expect(lateral).toBeHidden();
          }
        }
        // El Repaso es de pantalla completa en el móvil y la tableta, como en master.
        if (ancho > 430 && ancho < 1024 && ruta !== '/review') {
          const caja = await page.locator('main').first().boundingBox();
          expect(caja?.width ?? 0).toBeLessThanOrEqual(430);
          const centro = (caja?.x ?? 0) + (caja?.width ?? 0) / 2;
          expect(Math.abs(centro - ancho / 2)).toBeLessThanOrEqual(1);
        }
      });
    }
  });
}
