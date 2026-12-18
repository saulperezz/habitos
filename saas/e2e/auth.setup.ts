import { mkdirSync, writeFileSync } from 'node:fs';
import { test as setup } from '@playwright/test';

const CUENTAS = ['prueba1', 'prueba2'] as const;

// Entra con cada cuenta de prueba (modo «Entrar» de login-form.tsx) y guarda la sesión y los datos
// que necesitan las pruebas (userId y zona horaria).
setup('sesiones de prueba1 y prueba2', async ({ browser, baseURL }) => {
  mkdirSync('e2e/.auth', { recursive: true });
  const datos: Record<string, { userId: string; timezone: string }> = {};
  for (const cuenta of CUENTAS) {
    const sufijo = cuenta.toUpperCase();
    const email = process.env[`E2E_${sufijo}_EMAIL`];
    const password = process.env[`E2E_${sufijo}_PASSWORD`];
    if (!email || !password) {
      throw new Error(`Faltan E2E_${sufijo}_EMAIL y E2E_${sufijo}_PASSWORD. Ver specs/007-vista-escritorio/quickstart.md §0.`);
    }
    const contexto = await browser.newContext({ baseURL });
    const page = await contexto.newPage();
    await page.goto('/login');
    await page.getByLabel('Correo').fill(email);
    await page.getByLabel('Contraseña').fill(password);
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();
    await page.waitForURL((url) => !url.pathname.startsWith('/login'));
    const respuesta = await page.request.get('/api/v1/me');
    const perfil = (await respuesta.json()) as Record<string, unknown>;
    const cuerpo = (perfil.data ?? perfil) as Record<string, unknown>;
    datos[cuenta] = {
      userId: String(cuerpo.id ?? cuerpo.userId),
      timezone: String(cuerpo.timezone ?? 'Europe/Madrid'),
    };
    await contexto.storageState({ path: `e2e/.auth/${cuenta}.json` });
    await contexto.close();
  }
  writeFileSync('e2e/.auth/cuentas.json', JSON.stringify(datos, null, 2));
});
