// 008 · Día anterior: rachas, vista Ayer, estado único, medianoche, Calendario y «Otro día».
// Cuenta prueba2 (la que escribe): `sembrar` y `limpiar` de datos-dia-anterior.ts en cada prueba.
import { expect, test, type APIRequestContext, type Locator, type Page } from '@playwright/test';
import { addDays, formatDay, reviewDayIn } from '../src/lib/dates';
import { conMarcaEn, crearTarea, instante, limpiar, limpiarTareas, pedir, restaurarDia, sembrar, tareaPorId, tareasConPrefijo } from './datos-dia-anterior';
import { datosCuenta, hoyEn, reiniciarRepaso, rutaSesion, suprimirVencidas } from './utilidades';

const cuenta = datosCuenta('prueba2');
const hoy = () => hoyEn(cuenta.timezone);

test.use({ storageState: rutaSesion('prueba2') });
// Sembrar hace ~25 peticiones y la API limita a 120 por minuto: `pedir` espera si hace falta (429).
test.describe.configure({ timeout: 150_000 });

test.beforeEach(async ({ request }) => {
  await sembrar(request, hoy());
});
test.afterEach(async ({ request }) => {
  await limpiar(request);
});

/**
 * Para las pruebas que marcan hábitos que no son suyos (los de la cuenta): devuelve la función que
 * quita esas marcas de `dias` al acabar.
 */
async function vigilar(request: APIRequestContext, ...dias: string[]) {
  const antes = new Map<string, Set<string>>();
  for (const d of dias) antes.set(d, await conMarcaEn(request, d));
  return async () => {
    for (const d of dias) await restaurarDia(request, d, antes.get(d)!);
  };
}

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

// ===== Historia 2: marcar ayer desde Hoy =====

const conmutador = (page: Page) => page.getByRole('group', { name: 'Día que se marca' });
const botonDia = (page: Page, nombre: 'Ayer' | 'Hoy') => conmutador(page).getByRole('button', { name: nombre, exact: true });
const listaAyer = (page: Page) => page.getByRole('list', { name: 'Hábitos de ayer' });
const filaAyer = (page: Page, nombre: string) => listaAyer(page).locator('li.fila').filter({ hasText: nombre });

async function abrirAyer(page: Page) {
  await abrirHoy(page);
  await botonDia(page, 'Ayer').click();
  await expect(listaAyer(page)).toBeVisible();
}

const TRES = [
  { nombre: '360×780', viewport: { width: 360, height: 780 } },
  { nombre: '390×844', viewport: { width: 390, height: 844 } },
  { nombre: '1280×800', viewport: { width: 1280, height: 800 } },
];

for (const t of TRES) {
  test.describe(`Ayer · ${t.nombre}`, () => {
    test.use({ viewport: t.viewport });

    test('el conmutador, la vista Ayer, sin tareas ni gestión, y marcar «Menjar»', async ({ page }) => {
      await abrirHoy(page);
      await expect(botonDia(page, 'Hoy')).toHaveAttribute('aria-pressed', 'true');
      await expect(botonDia(page, 'Ayer')).toHaveAttribute('aria-pressed', 'false');
      const caja = await botonDia(page, 'Ayer').boundingBox();
      expect(caja!.height).toBeGreaterThanOrEqual(44);
      expect(caja!.width).toBeGreaterThanOrEqual(44);

      await botonDia(page, 'Ayer').click();
      const ayer = addDays(hoy(), -1);
      await expect(page.getByRole('heading', { level: 1, name: /^Ayer/ })).toContainText(formatDay(ayer).replace(',', ''));
      await expect(page.getByText('Estás marcando ayer')).toBeVisible();
      await expect(page.getByRole('button', { name: 'Volver a Hoy' })).toBeVisible();
      await expect(page.locator('.marcador')).toContainText('hábitos hechos ayer');
      await expect(botonDia(page, 'Ayer')).toHaveAttribute('aria-pressed', 'true');

      // Solo hábitos: nada de repaso, «Nuevo hábito», «Archivados» ni «20 flexiones».
      await expect(page.getByRole('button', { name: /Nuevo hábito/ })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Archivados/ })).toHaveCount(0);
      await expect(page.getByText('20 flexiones')).toHaveCount(0);
      await expect(page.getByText(/Es hora del repaso|repaso de hoy/)).toHaveCount(0);
      await expect(page.getByRole('button', { name: /Añadir tarea/ })).toHaveCount(0);
      if (t.viewport.width >= 1280) {
        await expect(page.getByText('Las tareas están en Hoy.')).toBeVisible();
        await expect(page.getByText('Aquí solo se marcan los hábitos de ayer.')).toBeVisible();
      } else {
        await expect(page.getByRole('heading', { name: 'Tareas de hoy' })).toBeHidden();
      }

      const menjar = filaAyer(page, 'Menjar');
      await expect(racha(menjar)).toHaveText('3');
      await marcar(page, 'Menjar').click();
      await expect(racha(menjar)).toHaveText('4');

      // El nombre no hace nada: no abre la ficha.
      await menjar.getByText('e2e-008 Menjar').click();
      await expect(page.locator('dialog[open]')).toHaveCount(0);
    });
  });
}

test.describe('Ayer · casos', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('con todos marcados sale «¡Ayer completo! Todos los hábitos, hechos.»', async ({ page, request }) => {
    const restaurar = await vigilar(request, addDays(hoy(), -1));
    try {
    await abrirAyer(page);
    const botones = listaAyer(page).getByRole('button', { name: /^Marcar / });
    const n = await botones.count();
    for (let i = 0; i < n; i++) {
      const b = botones.nth(i);
      if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click();
    }
    await expect(page.getByText('¡Ayer completo! Todos los hábitos, hechos.')).toBeVisible();
    } finally {
      await restaurar();
    }
  });

  test('L4: un hábito creado hoy aparece en Ayer', async ({ page, request }) => {
    const r = await pedir(() => request.post('/api/v1/habits', { data: { name: 'e2e-008 Recién creado' } }));
    expect(r.ok()).toBe(true);
    await abrirAyer(page);
    await expect(filaAyer(page, 'Recién creado')).toBeVisible();
    await expect(racha(filaAyer(page, 'Recién creado'))).toHaveText('0');
  });

  test('M2 (FR-011): a la 01:30 Ayer sigue siendo el día natural anterior, no anteayer', async ({ page }) => {
    await page.clock.install({ time: instante(hoy(), '01:30', cuenta.timezone) });
    await abrirAyer(page);
    await expect(page.getByRole('heading', { level: 1, name: /^Ayer/ })).toContainText(formatDay(addDays(hoy(), -1)).replace(',', ''));
    await expect(page.getByRole('heading', { level: 1, name: /^Ayer/ })).not.toContainText(formatDay(addDays(hoy(), -2)).replace(',', ''));
  });

  test('M3 (FR-013): si el servidor falla al marcar en Ayer, la marca se deshace y sale el aviso', async ({ page, request }) => {
    await abrirAyer(page);
    const menjar = filaAyer(page, 'Menjar');
    // El hábito deja de existir en el servidor: la acción responde con un error real.
    const habitos = ((await (await pedir(() => request.get('/api/v1/habits'))).json()) as { data: { id: string; name: string }[] }).data;
    const id = habitos.find((h) => h.name.endsWith('Menjar'))!.id;
    expect((await pedir(() => request.delete(`/api/v1/habits/${id}`))).ok()).toBe(true);
    await marcar(page, 'Menjar').click();
    await expect(page.getByRole('status').or(page.getByRole('alert')).filter({ hasText: /\S/ }).first()).toBeVisible();
    await expect(racha(menjar)).toHaveText('3');
    await expect(menjar.getByRole('button', { name: /^Marcar / })).toHaveAttribute('aria-pressed', 'false');
  });
});

test.describe('Ayer · M4 (FR-016): la rejilla de escritorio no salta', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('la cabecera mide 64 px y la primera fila de hábitos está en el mismo sitio en Hoy y en Ayer', async ({ page }) => {
    await abrirHoy(page);
    const medidas = async (lista: Locator) => ({
      cab: (await page.locator('header.cabecera').boundingBox())!.height,
      fila: (await lista.locator('li.fila').first().boundingBox())!.y,
      conm: (await conmutador(page).boundingBox())!.y,
    });
    const enHoy = await medidas(page.getByRole('list', { name: 'Hábitos de hoy' }));
    await botonDia(page, 'Ayer').click();
    await expect(listaAyer(page)).toBeVisible();
    const enAyer = await medidas(listaAyer(page));
    expect(enHoy.cab).toBe(64);
    expect(enAyer.cab).toBe(64);
    expect(enAyer.conm).toBe(enHoy.conm);
    expect(enAyer.fila).toBe(enHoy.fila);
  });
});

// ===== Atrás sin cambiar la URL (research D6) =====

test.describe('Atrás con Ayer abierto', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('el atrás del sistema vuelve a Hoy sin cambiar la URL ni recargar; también «Hoy» y «Volver a Hoy»; recargar abre Hoy', async ({ page }) => {
    await abrirHoy(page);
    const url0 = page.url();
    const urls: string[] = [];
    page.on('framenavigated', (f) => {
      if (f === page.mainFrame()) urls.push(f.url());
    });
    await page.evaluate(() => {
      (window as unknown as { __sinRecarga: boolean }).__sinRecarga = true;
    });
    const sinRecarga = () => page.evaluate(() => (window as unknown as { __sinRecarga?: boolean }).__sinRecarga === true);
    const enHoy = async () => {
      await expect(page.getByRole('list', { name: 'Hábitos de hoy' })).toBeVisible();
      await expect(botonDia(page, 'Hoy')).toHaveAttribute('aria-pressed', 'true');
      expect(page.url()).toBe(url0);
      expect(await sinRecarga()).toBe(true);
    };

    // 1) Entrar, marcar (la revalidación borra el estado propio de Next) y «atrás» del navegador.
    await botonDia(page, 'Ayer').click();
    await expect(listaAyer(page)).toBeVisible();
    await marcar(page, 'Menjar').click();
    await expect(racha(filaAyer(page, 'Menjar'))).toHaveText('4');
    await page.goBack();
    await enHoy();

    // 2) Entrar y salir con «Hoy».
    await botonDia(page, 'Ayer').click();
    await expect(listaAyer(page)).toBeVisible();
    await botonDia(page, 'Hoy').click();
    await enHoy();

    // 3) Entrar y salir con «Volver a Hoy».
    await botonDia(page, 'Ayer').click();
    await expect(listaAyer(page)).toBeVisible();
    await page.getByRole('button', { name: 'Volver a Hoy' }).click();
    await enHoy();
    expect(urls.every((u) => u === url0)).toBe(true);

    // 4) Recargar estando en Ayer abre Hoy, y el estado del historial ya no lleva la vista.
    await botonDia(page, 'Ayer').click();
    await expect(listaAyer(page)).toBeVisible();
    await page.reload();
    await expect(page.getByRole('list', { name: 'Hábitos de hoy' })).toBeVisible();
    expect(await page.evaluate(() => (history.state as { vista?: string } | null)?.vista)).toBeUndefined();
  });
});

// ===== Repaso desde Ayer (FR-021) =====

test.describe('Repaso desde Ayer', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a la 01:00, con el aviso del repaso visible, marcar todo en Ayer y volver a Hoy → el aviso ha desaparecido', async ({ page, request }) => {
    const restaurar = await vigilar(request, addDays(hoy(), -1));
    // El aviso depende de la hora real del servidor: se adelanta la hora del repaso a las 00:00 y se
    // reinicia el repaso del día que el servidor considera (`reviewDayIn`); al acabar se restaura.
    const perfil = ((await (await pedir(() => request.get('/api/v1/me'))).json()) as { data: { review_time?: string; reviewTime?: string; review_enabled?: boolean; reviewEnabled?: boolean } }).data;
    const horaAntes = (perfil.reviewTime ?? perfil.review_time ?? '21:00').slice(0, 5);
    const activoAntes = perfil.reviewEnabled ?? perfil.review_enabled ?? true;
    try {
      await pedir(() => request.patch('/api/v1/me', { data: { reviewTime: '00:00', reviewEnabled: true } }));
      await suprimirVencidas(page, cuenta);
      await page.goto('/today');
      await reiniciarRepaso(page, reviewDayIn(cuenta.timezone));
      await page.clock.install({ time: instante(hoy(), '01:00', cuenta.timezone) });
      await page.reload();
      const aviso = page.getByText('Es hora del repaso');
      await expect(aviso).toBeVisible();
      await botonDia(page, 'Ayer').click();
      const botones = listaAyer(page).getByRole('button', { name: /^Marcar / });
      const n = await botones.count();
      for (let i = 0; i < n; i++) {
        const b = botones.nth(i);
        if ((await b.getAttribute('aria-pressed')) !== 'true') await b.click();
      }
      await expect(page.getByText('¡Ayer completo! Todos los hábitos, hechos.')).toBeVisible();
      await page.getByRole('button', { name: 'Volver a Hoy' }).click();
      await expect(page.getByRole('list', { name: 'Hábitos de hoy' })).toBeVisible();
      await expect(aviso).toHaveCount(0);
    } finally {
      await pedir(() => request.patch('/api/v1/me', { data: { reviewTime: horaAntes, reviewEnabled: activoAntes } }));
      await restaurar();
    }
  });
});

// ===== Historia 3: un solo estado entre Ayer y Hoy (FR-017) =====

const hecho = (page: Page, nombre: string) => marcar(page, nombre).evaluate((b) => b.getAttribute('aria-pressed') === 'true');

async function abrirFicha(page: Page, nombre: string) {
  await fila(page, nombre).locator('button.abrir').click();
  return page.locator('dialog[open]');
}
const cerrarFicha = async (page: Page) => {
  await page.locator('dialog[open]').getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
};

/** El mismo recorrido con y sin conexión; `sinRed` pone el contexto sin conexión después de cargar Hoy. */
async function recorridoEstadoUnico(page: Page, sinRed: (() => Promise<void>) | null) {
  await abrirHoy(page);
  await sinRed?.();
  const ayer = addDays(hoy(), -1);
  const diaHecho = (ficha: Locator, dia: string) => ficha.locator(`.dia[title="${formatDay(dia)}"]`);

  // «Meditar» (hecho H−2, sin H−1): marcarlo en Ayer y volver a Hoy.
  await botonDia(page, 'Ayer').click();
  await expect(racha(filaAyer(page, 'Meditar'))).toHaveText('1');
  await marcar(page, 'Meditar').click();
  await expect(racha(filaAyer(page, 'Meditar'))).toHaveText('2');
  await botonDia(page, 'Hoy').click();
  await expect(racha(fila(page, 'Meditar'))).toHaveText('2');
  let ficha = await abrirFicha(page, 'Meditar');
  await expect(ficha.locator('.cifra-caja.actual b')).toHaveText('2');
  await expect(ficha.locator('.cifra-caja:not(.actual) b')).toHaveText('2');
  await expect(diaHecho(ficha, ayer)).toHaveClass(/\bsi\b/);
  await cerrarFicha(page);

  // Desmarcarlo en Ayer: Hoy lo refleja.
  await botonDia(page, 'Ayer').click();
  await marcar(page, 'Meditar').click();
  await expect(racha(filaAyer(page, 'Meditar'))).toHaveText('1');
  await botonDia(page, 'Hoy').click();
  await expect(racha(fila(page, 'Meditar'))).toHaveText('0');
  ficha = await abrirFicha(page, 'Meditar');
  await expect(diaHecho(ficha, ayer)).not.toHaveClass(/\bsi\b/);
  await cerrarFicha(page);

  // Marcar hoy en Hoy, entrar en Ayer y volver: sigue marcado.
  await marcar(page, 'Meditar').click();
  await expect(racha(fila(page, 'Meditar'))).toHaveText('1');
  await botonDia(page, 'Ayer').click();
  await expect(racha(filaAyer(page, 'Meditar'))).toHaveText('1');
  await botonDia(page, 'Hoy').click();
  expect(await hecho(page, 'Meditar')).toBe(true);
  await expect(racha(fila(page, 'Meditar'))).toHaveText('1');
}

for (const t of [TAMANOS[0]!, TAMANOS[1]!]) {
  test.describe(`Estado único · ${t.nombre}`, () => {
    test.use({ viewport: t.viewport });

    test('con conexión: lo marcado en Ayer se ve en la fila y en la ficha de Hoy, y al revés, sin recargar', async ({ page }) => {
      await recorridoEstadoUnico(page, null);
    });

    test('sin conexión: lo mismo, y al volver la conexión la marca llega al servidor con el día H−1', async ({ page, context, request }) => {
      await recorridoEstadoUnico(page, () => context.setOffline(true));
      // Estado final: ayer sin marcar y hoy marcado. Se deja Meditar con H−1 marcado y se comprueba la cola.
      const ayer = addDays(hoy(), -1);
      await botonDia(page, 'Ayer').click();
      await marcar(page, 'Meditar').click();
      await expect(racha(filaAyer(page, 'Meditar'))).toHaveText('2');
      await context.setOffline(false);
      await expect
        .poll(async () => {
          const r = await pedir(() => request.get(`/api/v1/habits?from=${ayer}&to=${ayer}`));
          const hs = ((await r.json()) as { data: { name: string; days: string[] }[] }).data;
          return hs.find((h) => h.name.endsWith('Meditar'))?.days ?? [];
        }, { timeout: 60_000, intervals: [1000, 2000, 3000] })
        .toContain(ayer);
      // Recargada la página, el estado del servidor es el mismo: H−2, H−1 y hoy → racha 3.
      await page.reload();
      await expect(racha(fila(page, 'Meditar'))).toHaveText('3');
    });
  });
}

// ===== Historia 7: «Otro día» abre un calendario en el ordenador (FR-032 a FR-037) =====

/** El primer domingo posterior a mañana: ni «Hoy» ni «Mañana» lo cubren, así que cuenta como «otro día». */
function proximoDomingo(desde: string): string {
  const pasadoManana = addDays(desde, 2);
  const d = new Date(`${pasadoManana}T00:00:00Z`);
  return addDays(pasadoManana, (7 - d.getUTCDay()) % 7);
}

const espiarShowPicker = (page: Page) =>
  page.addInitScript(() => {
    (window as unknown as { __showPicker: number }).__showPicker = 0;
    HTMLInputElement.prototype.showPicker = function () {
      (window as unknown as { __showPicker: number }).__showPicker++;
    };
  });
const vecesShowPicker = (page: Page) => page.evaluate(() => (window as unknown as { __showPicker: number }).__showPicker);
const campoOtroDia = (ambito: Page | Locator) => ambito.locator('input[type="date"][aria-label="Otro día"]');

test.describe('Otro día · escritorio 1280×800', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  test.afterEach(async ({ request }) => {
    await limpiarTareas(request);
  });

  async function nuevaTareaEnHoy(page: Page, titulo: string) {
    await suprimirVencidas(page, cuenta);
    await page.goto('/today');
    await page.getByRole('button', { name: 'Añadir tarea' }).first().click();
    const dialogo = page.locator('dialog[open]');
    await expect(dialogo.getByRole('heading', { name: 'Nueva tarea' })).toBeVisible();
    await dialogo.getByLabel('Título').fill(`e2e-008 ${titulo}`);
    return dialogo;
  }

  test('Nueva tarea → «Otro día» llama a showPicker; la fecha elegida se ve en el botón y se guarda', async ({ page, request }) => {
    await espiarShowPicker(page);
    const dialogo = await nuevaTareaEnHoy(page, 'otro dia');
    const domingo = proximoDomingo(hoy());
    await campoOtroDia(dialogo).click();
    expect(await vecesShowPicker(page)).toBe(1);

    await campoOtroDia(dialogo).fill(domingo);
    const chip = dialogo.locator('label.chip:has(input[type="date"])');
    await expect(chip).toHaveText(new RegExp(`dom ${Number(domingo.slice(8))} `, 'i'));
    await expect(chip).toHaveAttribute('data-activo', 'true');

    await dialogo.getByRole('button', { name: 'Añadir tarea' }).click();
    await expect(dialogo).toHaveCount(0);
    const [tarea] = await tareasConPrefijo(request);
    expect(tarea?.due_date).toBe(domingo);
    await page.goto(`/calendar?d=${domingo}`);
    await expect(page.getByText('e2e-008 otro dia').first()).toBeVisible();
  });

  test('con el teclado: Tab hasta «Otro día» y Intro, y luego Espacio, abren el selector', async ({ page }) => {
    await espiarShowPicker(page);
    const dialogo = await nuevaTareaEnHoy(page, 'teclado');
    const campo = campoOtroDia(dialogo);
    await campo.focus();
    await page.keyboard.press('Enter');
    expect(await vecesShowPicker(page)).toBe(1);
    await expect(dialogo).toHaveCount(1); // Intro no ha enviado el formulario
    await page.keyboard.press('Space');
    expect(await vecesShowPicker(page)).toBe(2);
  });

  test('sin showPicker: aparece un campo de fecha visible con el foco; se elige con el teclado y se guarda', async ({ page, request }) => {
    await page.addInitScript(() => {
      // @ts-expect-error: se borra a propósito para simular un navegador sin showPicker
      delete HTMLInputElement.prototype.showPicker;
    });
    const dialogo = await nuevaTareaEnHoy(page, 'respaldo');
    const domingo = proximoDomingo(hoy());
    await campoOtroDia(dialogo).click();
    const visible = dialogo.locator('input[type="date"]:visible[aria-label="Otro día"]');
    await expect(visible).toBeFocused();
    expect((await visible.boundingBox())!.width).toBeGreaterThan(80);
    await visible.fill(domingo);
    await page.keyboard.press('Enter'); // cierra el respaldo sin enviar el formulario
    await expect(dialogo).toHaveCount(1);
    await expect(dialogo.locator('label.chip:has(input[type="date"])')).toHaveText(new RegExp(`dom ${Number(domingo.slice(8))} `, 'i'));
    await dialogo.getByRole('button', { name: 'Añadir tarea' }).click();
    await expect(dialogo).toHaveCount(0);
    expect((await tareasConPrefijo(request))[0]?.due_date).toBe(domingo);
  });

  test('Editar tarea también llama a showPicker', async ({ page, request }) => {
    await espiarShowPicker(page);
    const id = await crearTarea(request, 'editar', hoy());
    await suprimirVencidas(page, cuenta);
    await page.goto('/tasks');
    await page.getByRole('button', { name: /^Editar e2e-008 editar/ }).click();
    await campoOtroDia(page.locator('dialog[open], main')).first().click();
    expect(await vecesShowPicker(page)).toBe(1);
    expect(await tareaPorId(request, id)).toBeTruthy();
  });

  test('Vencidas → «Todavía no» → «Otro día» llama a showPicker; una fecha a medio teclear no reprograma', async ({ page, request }) => {
    await espiarShowPicker(page);
    const id = await crearTarea(request, 'vencida', addDays(hoy(), -2));
    await page.goto('/today');
    await page.getByRole('button', { name: /Todavía no/ }).click();
    await campoOtroDia(page.locator('dialog[open]')).click();
    expect(await vecesShowPicker(page)).toBe(1);
    await campoOtroDia(page.locator('dialog[open]')).fill('0002-12-20'); // año a medio teclear
    await page.waitForTimeout(800);
    expect((await tareaPorId(request, id))?.due_date).toBe(addDays(hoy(), -2));
    const futuro = addDays(hoy(), 3);
    await campoOtroDia(page.locator('dialog[open]')).fill(futuro);
    await expect.poll(async () => (await tareaPorId(request, id))?.due_date, { timeout: 15_000 }).toBe(futuro);
  });
});

test.describe('Otro día · móvil 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test.afterEach(async ({ request }) => {
    await limpiarTareas(request);
  });

  test('no llama a showPicker y el marcado es el de siempre: label.chip con el input de fecha invisible dentro', async ({ page, request }) => {
    await espiarShowPicker(page);
    await crearTarea(request, 'movil', hoy());
    await suprimirVencidas(page, cuenta);
    await page.goto('/tasks');
    await page.getByRole('button', { name: /^Editar e2e-008 movil/ }).click();
    const campo = campoOtroDia(page.locator('main'));
    await campo.click({ force: true });
    expect(await vecesShowPicker(page)).toBe(0);
    const marcado = await campo.evaluate((i) => {
      const chip = i.closest('label.chip')!;
      return { hijos: [...chip.children].map((c) => c.tagName), opacidad: getComputedStyle(i).opacity, visibles: chip.querySelectorAll('input[type="date"]').length };
    });
    expect(marcado).toEqual({ hijos: ['INPUT'], opacidad: '0', visibles: 1 });
  });
});

// ===== Historia 4: medianoche con Ayer abierto (FR-020, FR-038, research D7) =====

const AVISO_DIA = 'Ha empezado un nuevo día. Estás en Hoy.';

/** Lo que guarda el servidor como días hechos de «Meditar» en `dia`. */
async function meditarHechoEn(request: APIRequestContext, dia: string): Promise<boolean> {
  const r = await pedir(() => request.get(`/api/v1/habits?from=${dia}&to=${dia}`));
  const hs = ((await r.json()) as { data: { name: string; days: string[] }[] }).data;
  return hs.find((h) => h.name.endsWith('Meditar'))?.days.includes(dia) ?? false;
}

async function enHoyConAviso(page: Page) {
  await expect(page.getByText(AVISO_DIA)).toBeVisible();
  await expect(listaAyer(page)).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 }).first()).not.toContainText(/^Ayer/);
  await expect(botonDia(page, 'Hoy')).toHaveAttribute('aria-pressed', 'true');
}

test.describe('Medianoche con Ayer abierto · 390×844', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test.describe.configure({ timeout: 150_000 });

  test('FR-038 (temporizador): marcar a las 23:59 y dejar pasar la medianoche → vuelve a Hoy con el aviso y la marca está en H−1', async ({ page, request }) => {
    const ayer = addDays(hoy(), -1);
    await page.clock.install({ time: instante(hoy(), '23:59', cuenta.timezone) });
    await abrirAyer(page);
    await marcar(page, 'Meditar').click();
    await expect(racha(filaAyer(page, 'Meditar'))).toHaveText('2'); // H−2 ya estaba marcado
    // Salta la comprobación de 60 s una sola vez (con `runFor` el aviso de 6 s también vencería).
    await page.clock.fastForward('01:30');
    await enHoyConAviso(page);
    await expect.poll(() => meditarHechoEn(request, ayer), { timeout: 30_000 }).toBe(true);
    // El aviso sale una sola vez.
    await expect(page.getByText(AVISO_DIA)).toHaveCount(1);
  });

  test('FR-038 (visibilitychange): ocultar la página antes de las 00:00 y mostrarla después → vuelve a Hoy con el aviso', async ({ page }) => {
    await page.clock.install({ time: instante(hoy(), '23:59', cuenta.timezone) });
    await abrirAyer(page);
    const visibilidad = (estado: 'hidden' | 'visible') =>
      page.evaluate((e) => {
        Object.defineProperty(document, 'visibilityState', { value: e, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
      }, estado);
    await visibilidad('hidden');
    await page.clock.setSystemTime(instante(addDays(hoy(), 1), '00:01', cuenta.timezone)); // no dispara temporizadores
    await expect(listaAyer(page)).toBeVisible();
    await visibilidad('visible');
    await enHoyConAviso(page);
  });

  test('D7: a las 00:00:30, antes de la comprobación de 60 s, marcar guarda H−1 y justo después vuelve a Hoy con el aviso', async ({ page, request }) => {
    const ayer = addDays(hoy(), -1);
    await page.clock.install({ time: instante(hoy(), '23:59', cuenta.timezone) });
    await abrirAyer(page);
    await page.clock.setSystemTime(instante(addDays(hoy(), 1), '00:00', cuenta.timezone).getTime() + 30_000);
    await expect(listaAyer(page)).toBeVisible(); // aún no ha saltado ninguna comprobación
    await marcar(page, 'Meditar').click();
    await enHoyConAviso(page);
    await expect.poll(() => meditarHechoEn(request, ayer), { timeout: 30_000 }).toBe(true);
  });

  test('D7 sin conexión: la operación de la cola lleva el día que se veía (H−1) y llega al volver la conexión', async ({ page, context, request }) => {
    const ayer = addDays(hoy(), -1);
    await page.clock.install({ time: instante(hoy(), '23:59', cuenta.timezone) });
    await abrirAyer(page);
    await context.setOffline(true);
    await page.clock.setSystemTime(instante(addDays(hoy(), 1), '00:00', cuenta.timezone).getTime() + 30_000);
    await marcar(page, 'Meditar').click();
    await enHoyConAviso(page);
    expect(await meditarHechoEn(request, ayer)).toBe(false); // todavía solo en la cola
    await context.setOffline(false);
    await expect.poll(() => meditarHechoEn(request, ayer), { timeout: 60_000, intervals: [1000, 2000, 3000] }).toBe(true);
  });
});

// ===== Historia 5: hábitos del día elegido en el Calendario, de solo lectura (FR-022, research D9) =====

const bloqueHabitos = (page: Page) => page.locator('.habitos-dia');
const listaHabitosDia = (page: Page) => page.getByRole('list', { name: 'Hábitos de este día, solo lectura' });
const itemDia = (page: Page, nombre: string) => listaHabitosDia(page).locator('li').filter({ hasText: nombre });

async function abrirCalendario(page: Page, dia: string) {
  await suprimirVencidas(page, cuenta);
  await page.goto(`/calendar?d=${dia}`);
  await expect(page.locator('.dia-lista')).toBeVisible();
}

for (const t of TAMANOS) {
  test.describe(`Calendario · hábitos del día · ${t.nombre}`, () => {
    test.use({ viewport: t.viewport });
    test.describe.configure({ timeout: 150_000 });

    test('un día pasado: hechos con «Archivado», sin hacer, resumen «x de y hechos» y nada que tocar', async ({ page }) => {
      await abrirCalendario(page, addDays(hoy(), -3));
      await expect(bloqueHabitos(page).getByRole('heading', { name: 'Hábitos' })).toBeVisible();
      await expect(itemDia(page, 'Menjar')).toHaveClass(/\bsi\b/);
      await expect(itemDia(page, 'Menjar').getByText('Archivado')).toHaveCount(0);
      const flexiones = itemDia(page, '20 flexiones');
      await expect(flexiones).toHaveClass(/\bsi\b/);
      await expect(flexiones.getByText('Archivado', { exact: true })).toBeVisible();

      // Los que no se hicieron ese día dicen «Sin hacer»; un hábito creado después no sale (alta <= día).
      const sinHacer = listaHabitosDia(page).locator('li.no');
      for (const li of await sinHacer.all()) await expect(li.getByText('Sin hacer', { exact: true })).toBeVisible();
      await expect(itemDia(page, 'Meditar')).toHaveCount(0); // creado hoy: ese día aún no existía
      const hechos = await listaHabitosDia(page).locator('li.si').count();
      const total = await listaHabitosDia(page).locator('li').count();
      await expect(bloqueHabitos(page)).toContainText(`${hechos} de ${total} hechos`);

      // Solo lectura: ni botones, ni enlaces, ni campos dentro de la lista; y sin «Marcar en Hoy» tan atrás.
      await expect(listaHabitosDia(page).locator('button, a, input')).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Marcar en Hoy' })).toHaveCount(0);
    });

    test('ayer: «Marcar en Hoy» lleva a Hoy', async ({ page }) => {
      await abrirCalendario(page, addDays(hoy(), -1));
      await expect(bloqueHabitos(page)).toBeVisible();
      await expect(listaHabitosDia(page).locator('button, a, input')).toHaveCount(0);
      await page.getByRole('link', { name: 'Marcar en Hoy' }).click();
      await expect(page).toHaveURL(/\/today$/);
    });

    test('hoy: los no hechos dicen «Pendiente» y hay «Marcar en Hoy»', async ({ page }) => {
      await abrirCalendario(page, hoy());
      await expect(itemDia(page, 'Meditar')).toHaveClass(/\bno\b/);
      await expect(itemDia(page, 'Meditar').getByText('Pendiente', { exact: true })).toBeVisible();
      await expect(itemDia(page, 'Meditar').getByText('Sin hacer')).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Marcar en Hoy' })).toBeVisible();
    });

    test('un día futuro: sin bloque de hábitos', async ({ page }) => {
      await abrirCalendario(page, addDays(hoy(), 3));
      await expect(bloqueHabitos(page)).toHaveCount(0);
      await expect(page.getByRole('link', { name: 'Marcar en Hoy' })).toHaveCount(0);
    });

    test('sin conexión: el Calendario sigue bloqueado como ahora, también el bloque de hábitos', async ({ page, context }) => {
      await abrirCalendario(page, addDays(hoy(), -1));
      await expect(bloqueHabitos(page)).toBeVisible();
      await context.setOffline(true);
      await expect(page.locator('.bloqueo').first()).toBeVisible();
      await expect(bloqueHabitos(page)).toHaveCount(0);
      await context.setOffline(false);
    });
  });
}
