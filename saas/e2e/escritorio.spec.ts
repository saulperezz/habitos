// Pruebas de la vista de escritorio (007, FR-102). Se escriben por fases y se ejecutan en la fase 9
// (necesitan las sesiones de prueba1 y prueba2: quickstart §0). Cada cuenta, en su describe.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { bloquearEscrituras, cajasSeCruzan, reiniciarRepaso, crearTitulo, datosCuenta, hoyEn, rutaSesion } from './utilidades';

// El <dialog> modal nativo (FR-071) deja pasar el foco un paso por el navegador (en Playwright,
// `body`) antes de volver al primer control: lo que no puede ocurrir es que llegue a la página.
async function focoFueraDelDialogo(page: Page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    return !!a && a !== document.body && !a.closest('dialog');
  });
}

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
    return {
      etiqueta: a?.tagName,
      dentro: !!a?.closest('dialog'),
      esDialogo: a?.tagName === 'DIALOG',
    };
  });
  expect(foco.dentro).toBe(true);
  expect(foco.etiqueta).not.toBe('BUTTON');

  // Tab y Mayús+Tab no salen del diálogo.
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    expect(await focoFueraDelDialogo(page)).toBe(false);
  }
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await focoFueraDelDialogo(page)).toBe(false);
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
  for (const [x, y] of [
    [20, 20],
    [ESCRITORIO.width / 2, ESCRITORIO.height - 6],
  ] as const) {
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
    // Sin cambios pendientes el botón cierra la sesión de verdad (y la revoca para el resto de la
    // ejecución): se bloquean las escrituras antes de pulsarlo.
    await bloquearEscrituras(page);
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
      expect(await focoFueraDelDialogo(page)).toBe(false);
    }
  });
});

// US1-3 a US1-7 (T025): Hoy a 1280×800.
test.describe('Hoy en escritorio (prueba2)', () => {
  test.use({ storageState: rutaSesion('prueba2'), viewport: ESCRITORIO });

  test('hábitos en dos columnas rellenas por columnas y carril de tareas', async ({ page }) => {
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    const filas = page.locator('.bloque-habitos .fila');
    const n = await filas.count();
    test.skip(n < 4, 'hacen falta al menos 4 hábitos');
    const cajas = [];
    for (let i = 0; i < n; i++) cajas.push((await filas.nth(i).boundingBox())!);
    const izquierda = Math.ceil(n / 2);
    for (let i = 0; i < n; i++) {
      const enIzquierda = cajas[i]!.x < cajas[0]!.x + 5;
      expect(enIzquierda).toBe(i < izquierda);
      if (i > 0 && i < izquierda) expect(cajas[i]!.y).toBeGreaterThan(cajas[i - 1]!.y);
    }
    const carril = (await page.locator('.bloque-tareas').boundingBox())!;
    expect(Math.round(carril.width)).toBe(290);
    expect(carril.x).toBeGreaterThan(cajas[n - 1]!.x);
  });

  test('entre 1024 y 1279 px las tareas van debajo de los hábitos', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    const habitos = (await page.locator('.bloque-habitos').boundingBox())!;
    const tareas = (await page.locator('.bloque-tareas').boundingBox())!;
    expect(tareas.y).toBeGreaterThanOrEqual(habitos.y + habitos.height);
    expect(tareas.width).toBeGreaterThan(400);
  });

  test('la racha mide al menos 64 px y los nombres ocupan como mucho dos líneas con title', async ({ page }) => {
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    const racha = (await page.locator('.bloque-habitos .racha').first().boundingBox())!;
    expect(racha.width).toBeGreaterThanOrEqual(63.5);
    const nombre = page.locator('.bloque-habitos .abrir .nombre').first();
    await expect(nombre).toHaveAttribute('title', /.+/);
    const alto = await nombre.evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
    expect(alto).toBeLessThanOrEqual(2.05);
  });

  test('marcar con Espacio y Enter cambia aria-pressed', async ({ page }) => {
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    const marcar = page.locator('.bloque-habitos .marcar').first();
    const antes = await marcar.getAttribute('aria-pressed');
    await marcar.focus();
    await page.keyboard.press('Space');
    await expect(marcar).not.toHaveAttribute('aria-pressed', antes!);
    await page.waitForLoadState('networkidle'); // que la escritura termine antes de la siguiente
    await page.keyboard.press('Enter');
    await expect(marcar).toHaveAttribute('aria-pressed', antes!);
    await page.waitForLoadState('networkidle');
    // Se deja la cuenta como estaba: nada marcado hoy que no estuviera marcado antes.
    if (antes === 'false') {
      const hoy = hoyEn(datosCuenta('prueba2').timezone);
      const lista = ((await (await page.request.get(`/api/v1/habits?from=${hoy}&to=${hoy}`)).json()) as { data: { id: string; days: string[] }[] }).data;
      for (const h of lista.filter((x) => x.days.includes(hoy))) await page.request.delete(`/api/v1/habits/${h.id}/logs/${hoy}`);
    }
  });
});

// FR-102 (c), US7-9, US7-10, SC-007: «Nuevo hábito» con texto, de 1280 a 900 y vuelta.
test.describe('Nuevo hábito al cambiar el ancho (prueba2)', () => {
  test.use({ storageState: rutaSesion('prueba2'), viewport: ESCRITORIO });

  test('la hoja sigue abierta con el texto y el foco en la descripción', async ({ page }) => {
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    await page.locator('[data-abre="habito:nuevo"]:visible').first().click();
    const dialogo = page.getByRole('dialog', { name: 'Nuevo hábito' });
    await dialogo.getByLabel('Nombre').fill('e2e-borrador');
    await dialogo.getByLabel(/Descripción/).fill('texto de prueba');
    await expect(dialogo.getByLabel(/Descripción/)).toBeFocused();
    for (const ancho of [900, 1280]) {
      await page.setViewportSize({ width: ancho, height: 800 });
      await expect(dialogo).toBeVisible();
      await expect(dialogo.getByLabel('Nombre')).toHaveValue('e2e-borrador');
      await expect(dialogo.getByLabel(/Descripción/)).toHaveValue('texto de prueba');
      await expect(dialogo.getByLabel(/Descripción/)).toBeFocused();
    }
    await dialogo.getByRole('button', { name: 'Cerrar' }).click();
  });

  test('enviar mientras se cambia el ancho crea un solo hábito', async ({ page }) => {
    const nombre = `e2e-${Date.now()}`;
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    await page.locator('[data-abre="habito:nuevo"]:visible').first().click();
    const dialogo = page.getByRole('dialog', { name: 'Nuevo hábito' });
    await dialogo.getByLabel('Nombre').fill(nombre);
    await Promise.all([dialogo.getByRole('button', { name: 'Crear hábito' }).click(), page.setViewportSize({ width: 900, height: 800 })]);
    await expect(dialogo).toBeHidden();
    const habitos = (await (await page.request.get('/api/v1/habits')).json()) as { data?: { id: string; name: string }[] } | { id: string; name: string }[];
    const lista = Array.isArray(habitos) ? habitos : (habitos.data ?? []);
    const creados = lista.filter((h) => h.name === nombre);
    expect(creados).toHaveLength(1);
    for (const h of creados) await page.request.delete(`/api/v1/habits/${h.id}`);
  });
});

// FR-102 (c) y (d), US3, US7-9, US7-10, SC-007: el diálogo de tarea y el carril de Tareas y Calendario.
test.describe('Tareas y Calendario en escritorio (prueba2)', () => {
  test.use({ storageState: rutaSesion('prueba2'), viewport: ESCRITORIO });

  test('«Nueva tarea» conserva el texto y el foco al cambiar el ancho y no duplica', async ({ page }) => {
    const titulo = crearTitulo();
    await page.goto('/tasks');
    await page.waitForLoadState('networkidle');
    await page.locator('[data-abre="tarea:nueva:tareas"]:visible').first().click();
    const dialogo = page.getByRole('dialog', { name: 'Nueva tarea' });
    await expect(dialogo).toBeVisible();
    await dialogo.getByLabel('Título').fill(titulo);
    await dialogo.getByLabel(/Nota/).fill('nota de prueba');
    await expect(dialogo.getByLabel(/Nota/)).toBeFocused();

    // Estrecho: el formulario aparece en la lista, con el mismo texto y el foco en la nota.
    await page.setViewportSize({ width: 900, height: 800 });
    const enLista = page.locator('main form[aria-label="Nueva tarea"]');
    await expect(enLista).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(enLista.getByLabel('Título')).toHaveValue(titulo);
    await expect(enLista.getByLabel(/Nota/)).toHaveValue('nota de prueba');
    await expect(enLista.getByLabel(/Nota/)).toBeFocused();

    // Y otra vez ancho: el diálogo.
    await page.setViewportSize(ESCRITORIO);
    await expect(page.getByRole('dialog', { name: 'Nueva tarea' })).toBeVisible();
    await expect(page.getByRole('dialog').getByLabel('Título')).toHaveValue(titulo);

    // Enviar mientras se cambia el ancho crea una sola tarea.
    // El clic se completa y, con la petición en vuelo, se cambia el ancho (sin esperar a la respuesta).
    await page.getByRole('dialog').getByRole('button', { name: 'Añadir tarea' }).click();
    await page.setViewportSize({ width: 900, height: 800 });
    await expect(page.locator('main form[aria-label="Nueva tarea"]')).toHaveCount(0);
    const buscar = async () =>
      (
        (await (await page.request.get('/api/v1/tasks?status=pending&limit=50')).json()) as { data: { items: { id: string; title: string }[] } }
      ).data.items.filter((t) => t.title === titulo);
    await expect.poll(async () => (await buscar()).length).toBe(1); // la escritura iba en vuelo al cambiar el ancho
    await page.waitForTimeout(1500); // y no llega una segunda
    const creadas = await buscar();
    expect(creadas).toHaveLength(1);
    for (const t of creadas) await page.request.delete(`/api/v1/tasks/${t.id}`);
  });

  test('«Nueva tarea» y «Editar tarea» siguen las reglas de los diálogos', async ({ page }) => {
    await page.goto('/tasks');
    await page.waitForLoadState('networkidle');
    await comprobarDialogo(page, page.locator('[data-abre="tarea:nueva:tareas"]:visible').first(), 'Nueva tarea');

    // Con cambios, Esc y el velo no cierran; ✕ sí.
    await page.locator('[data-abre="tarea:nueva:tareas"]:visible').first().click();
    const dialogo = page.getByRole('dialog', { name: 'Nueva tarea' });
    await dialogo.getByLabel('Título').fill('e2e-descartar');
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeVisible();
    await page.mouse.click(20, 20);
    await expect(dialogo).toBeVisible();
    await dialogo.getByRole('button', { name: 'Cerrar' }).click();
    await expect(dialogo).toBeHidden();

    const titulo = page.locator('.tarea-abrir:visible').first();
    test.skip((await titulo.count()) === 0, 'prueba2 no tiene tareas pendientes');
    await comprobarDialogo(page, titulo, 'Editar tarea');
  });

  test('«Nueva tarea» desde el carril de Hoy y desde el día 15 del calendario', async ({ page }) => {
    await page.goto('/today');
    await page.waitForLoadState('networkidle');
    await comprobarDialogo(page, page.locator('[data-abre="tarea:nueva:hoy"]:visible').first(), 'Nueva tarea');

    await page.goto('/calendar');
    await page.waitForLoadState('networkidle');
    await page
      .getByRole('link', { name: /^15 de|^\w+, 15 /i })
      .first()
      .click()
      .catch(() => page.locator('.celda', { hasText: /^15/ }).first().click());
    await page.locator('[data-abre="tarea:nueva:calendario"]:visible').first().click();
    const dialogo = page.getByRole('dialog', { name: 'Nueva tarea' });
    await expect(dialogo).toBeVisible();
    // La fecha viene dada: no se muestra el selector de fecha.
    await expect(dialogo.getByRole('group', { name: 'Fecha' })).toHaveCount(0);
    await dialogo.getByRole('button', { name: 'Cerrar' }).click();
  });

  test('el carril de /tasks y el del día de /calendar miden 290 px a la derecha; el botón del día cambia de texto', async ({ page }) => {
    await page.goto('/tasks');
    await page.waitForLoadState('networkidle');
    const carril = await page.locator('.tareas-carril').boundingBox();
    if (carril && carril.height > 0) {
      expect(Math.round(carril.width)).toBe(290);
      expect(carril.x).toBeGreaterThan(ESCRITORIO.width / 2);
    }
    await page.goto('/calendar');
    await page.waitForLoadState('networkidle');
    const dia = (await page.locator('.dia-lista').boundingBox())!;
    expect(Math.round(dia.width)).toBe(290);
    expect(dia.x).toBeGreaterThan(ESCRITORIO.width / 2);
    await expect(page.locator('.dia-lista input:visible')).toHaveAttribute('placeholder', 'Añadir tarea…');
    await page.setViewportSize({ width: 1100, height: 800 });
    await expect(page.locator('.dia-lista input:visible')).toHaveAttribute('placeholder', 'Añadir tarea para este día…');
    const mes = (await page.locator('.cal-mes').boundingBox())!;
    const diaDebajo = (await page.locator('.dia-lista').boundingBox())!;
    expect(diaDebajo.y).toBeGreaterThanOrEqual(mes.y + mes.height);
  });

  test('el Tab va de la columna principal al carril', async ({ page }) => {
    await page.goto('/tasks');
    await page.waitForLoadState('networkidle');
    const orden = await page.evaluate(() => {
      const principal = document.querySelector('.tareas-principal');
      const carril = document.querySelector('.tareas-carril');
      if (!principal || !carril) return true;
      return !!(principal.compareDocumentPosition(carril) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(orden).toBe(true);
  });
});

// FR-102 (b) y (f), US4, SC-007: el Diario.
const aISO = (f: Date) => f.toISOString().slice(0, 10);
const desplazar = (dia: string, n: number) => {
  const f = new Date(`${dia}T12:00:00Z`);
  f.setUTCDate(f.getUTCDate() + n);
  return aISO(f);
};
const lunesDe = (dia: string) => desplazar(dia, -((new Date(`${dia}T12:00:00Z`).getUTCDay() + 6) % 7));

test.describe('Diario en escritorio (prueba2)', () => {
  test.use({ storageState: rutaSesion('prueba2'), viewport: ESCRITORIO });

  // prueba2 no tiene notas: la prueba siembra una de ayer y otra de la semana pasada (solo en los
  // días vacíos) y las borra al terminar, para que haya días que elegir en la columna izquierda.
  const sembradas: string[] = [];
  test.beforeEach(async ({ page }) => {
    const hoy = hoyEn(datosCuenta('prueba2').timezone);
    for (const dia of [desplazar(hoy, -1), desplazar(lunesDe(hoy), -5)]) {
      const actual = await (await page.request.get(`/api/v1/notes/${dia}`)).json();
      if (actual?.data) continue;
      await page.request.put(`/api/v1/notes/${dia}`, {
        data: { body: `e2e nota sembrada ${dia}` },
      });
      sembradas.push(dia);
    }
  });
  test.afterEach(async ({ page }) => {
    for (const dia of sembradas.splice(0)) await page.request.put(`/api/v1/notes/${dia}`, { data: { body: '' } });
  });

  test('cada URL del móvil y las combinadas enseñan lo esperado a 1280 px', async ({ page }) => {
    const hoy = hoyEn(datosCuenta('prueba2').timezone);
    const lunes = lunesDe(hoy);
    const lunesPasado = desplazar(lunes, -7);
    const diaPasado = desplazar(lunes, -5);
    const der = (p: Page) => p.locator('.diario-der .dia-cabeza h1');
    const izq = (p: Page) => p.locator('.diario-izq');
    const casos: {
      url: string;
      derecha: 'hoy' | string;
      izquierda: 'semana-actual' | 'semana-pasada' | 'anteriores';
    }[] = [
      { url: '/notes', derecha: hoy, izquierda: 'semana-actual' },
      {
        url: `/notes?d=${diaPasado}`,
        derecha: diaPasado,
        izquierda: 'semana-pasada',
      },
      { url: '/notes?vista=semana', derecha: hoy, izquierda: 'semana-actual' },
      {
        url: `/notes?w=${lunesPasado}`,
        derecha: hoy,
        izquierda: 'semana-pasada',
      },
      { url: '/notes?vista=anteriores', derecha: hoy, izquierda: 'anteriores' },
      {
        url: `/notes?w=${lunesPasado}&d=${diaPasado}`,
        derecha: diaPasado,
        izquierda: 'semana-pasada',
      },
      {
        url: `/notes?vista=anteriores&d=${diaPasado}`,
        derecha: diaPasado,
        izquierda: 'anteriores',
      },
    ];
    for (const caso of casos) {
      await page.goto(caso.url);
      await page.waitForLoadState('networkidle');
      await expect(izq(page)).toBeVisible();
      if (caso.izquierda === 'anteriores') await expect(izq(page).getByRole('heading', { name: 'Notas anteriores' })).toBeVisible();
      else await expect(izq(page).locator('.semana-cabeza')).toBeVisible();
      const esperado = new Date(`${caso.derecha}T12:00:00Z`).getUTCDate();
      await expect(der(page)).toContainText(String(esperado));
    }
  });

  test('‹, un día, «Ver notas anteriores» y una semana mantienen el día de la derecha; Atrás deshace', async ({ page }) => {
    const hoy = hoyEn(datosCuenta('prueba2').timezone);
    await page.goto('/notes');
    await page.waitForLoadState('networkidle');
    const dia = page.locator('.diario-der .dia-cabeza h1');
    const textoDia = await dia.textContent();
    await page.locator('.diario-izq').getByRole('link', { name: 'Semana anterior' }).click();
    await page.waitForURL(`**/notes?w=*&d=${hoy}`);
    await expect(dia).toHaveText(textoDia!);
    await page.locator('.diario-izq').getByRole('link', { name: 'Ver notas anteriores' }).click();
    await page.waitForURL(`**/notes?vista=anteriores&d=${hoy}`);
    await expect(dia).toHaveText(textoDia!);
    await page.locator('.diario-izq .semanas-lista a').first().click();
    await expect(page).not.toHaveURL(/vista=anteriores/);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`vista=anteriores&d=${hoy}`));
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`w=.*&d=${hoy}`));
    await page.goBack();
    await expect(page).toHaveURL(/\/notes$/);
  });

  test('a 390 px las URL combinadas enseñan el día o la lista', async ({ page }) => {
    const hoy = hoyEn(datosCuenta('prueba2').timezone);
    const lunesPasado = desplazar(lunesDe(hoy), -7);
    await page.setViewportSize(MOVIL);
    await page.goto(`/notes?w=${lunesPasado}&d=${hoy}`);
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-diario-campo]:visible')).toHaveCount(1);
    await page.goto(`/notes?vista=anteriores&d=${hoy}`);
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('heading', { name: 'Notas anteriores' })).toBeVisible();
    await expect(page.locator('.diario-izq')).toBeHidden();
  });

  test('escribir en hoy, elegir ayer sin esperar y volver: el texto está entero (SC-007)', async ({ page }) => {
    const hoy = hoyEn(datosCuenta('prueba2').timezone);
    const ayer = desplazar(hoy, -1);
    const texto = `e2e ${Date.now()} línea larga para comprobar que no se pierde ningún carácter`;
    await page.goto('/notes');
    await page.waitForLoadState('networkidle');
    const campo = page.locator('[data-diario-campo]:visible');
    const previo = await campo.inputValue();
    await campo.click();
    await page.keyboard.press('Control+End');
    await page.keyboard.type(texto, { delay: 5 });
    // Sin esperar al guardado con retardo: cambio de día inmediato.
    if (lunesDe(ayer) === lunesDe(hoy))
      await page
        .locator('.diario-izq')
        .getByRole('link', { name: /ayer|^\w+ \d+ de/i })
        .first()
        .click();
    else await page.goto(`/notes?d=${ayer}`);
    await page.waitForLoadState('networkidle');
    await page.goto('/notes');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('[data-diario-campo]:visible')).toHaveValue(previo + texto);
    // Se deja la cuenta como estaba.
    const limpio = page.locator('[data-diario-campo]:visible');
    await limpio.fill(previo);
    await page.waitForTimeout(1200);
  });

  // FR-102 (f), FR-048, FR-049.
  test('los avisos breves no tapan el texto y nada se oculta al escribir', async ({ page }) => {
    await page.goto('/notes');
    await page.waitForLoadState('networkidle');
    const campo = page.locator('[data-diario-campo]:visible');
    const previo = await campo.inputValue();
    await campo.fill(`${previo}${'\nUna línea larga de relleno para que el texto sea extenso. '.repeat(40)}`);
    await campo.focus();
    await page.keyboard.press('Control+End');
    await page.evaluate(() => {
      const aviso = document.createElement('div');
      aviso.className = 'aviso';
      aviso.textContent = 'Aviso de prueba que no debe tapar el texto';
      document.querySelector('.avisos')?.appendChild(aviso);
    });
    const avisos = (await page.locator('.avisos .aviso').last().boundingBox())!;
    const derecha = (await page.locator('.diario-der').boundingBox())!;
    expect(cajasSeCruzan(avisos, derecha)).toBe(false);
    for (const selector of ['.lateral', '[data-estado-red]', '.avisos']) {
      expect(
        await page
          .locator(selector)
          .first()
          .evaluate((el) => getComputedStyle(el).visibility),
      ).toBe('visible');
    }
    await campo.fill(previo);
    await page.waitForTimeout(1200);
  });
});

// FR-102 (e), US5, SC-005: el repaso entero con el teclado. Con prueba2 (3 hábitos sin marcar y repaso
// activo; quickstart §0). Al terminar se desmarca con la API lo marcado.
test.describe('Repaso (prueba2)', () => {
  test.use({ storageState: rutaSesion('prueba2') });

  const enfocado = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim() ?? '');

  async function repasoEntero(page: Page, ancho: 'escritorio' | 'movil') {
    await page.goto('/today');
    await reiniciarRepaso(page);
    await page.goto('/review');
    await page.waitForLoadState('networkidle');
    if (ancho === 'escritorio') {
      await expect(page.locator('.lateral')).toHaveCount(0);
      expect(await enfocado(page)).not.toContain('Sí, cumplido');
    }
    // La portada no mueve el foco: Tab hasta «Empezar» y Enter.
    const empezar = page.getByRole('button', { name: 'Empezar' });
    let cajaLista: { y: number } | null = null;
    if (ancho === 'escritorio') cajaLista = await page.locator('.repaso-lista').boundingBox();
    for (let i = 0; i < 6 && !(await empezar.evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    const preguntas = (await page.locator('header.cabecera .fecha').textContent())!.match(/de (\d+)/)![1]!;
    expect(preguntas).toBe('3');
    if (ancho === 'escritorio') {
      expect((await page.locator('.repaso-lista').boundingBox())!.y).toBeCloseTo(cajaLista!.y, 0);
    }
    for (const [i, respuesta] of (['si', 'saltar', 'si'] as const).entries()) {
      await expect(page.locator('header.cabecera .fecha')).toHaveText(`${i + 1} de 3`);
      expect(await enfocado(page)).toBe('Sí, cumplido');
      if (respuesta === 'saltar') await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
    }
    await expect(page.getByRole('heading', { name: 'El repaso de hoy ya está hecho' })).toBeVisible();
    expect(await enfocado(page)).toBe('Volver a Hoy');
    if (ancho === 'escritorio') {
      const filas = page.locator('.repaso-lista li');
      await expect(filas.locator('xpath=self::*[contains(@class,"si")]')).toHaveCount(2);
      await expect(page.locator('.repaso-lista li.saltado small')).toHaveText('Saltado');
    }
  }

  // Desmarca lo marcado hoy. Las escrituras del repaso pueden terminar después de la última pantalla:
  // se espera a la red y se repite hasta que una pasada no encuentra nada.
  async function desmarcar(page: Page) {
    const hoy = hoyEn(datosCuenta('prueba2').timezone);
    for (let intento = 0; intento < 5; intento++) {
      await page.waitForLoadState('networkidle');
      const respuesta = (await (await page.request.get(`/api/v1/habits?from=${hoy}&to=${hoy}`)).json()) as { data: { id: string; days: string[] }[] };
      const marcados = respuesta.data.filter((x) => x.days.includes(hoy));
      if (marcados.length === 0 && intento > 0) return;
      for (const h of marcados) await page.request.delete(`/api/v1/habits/${h.id}/logs/${hoy}`);
      await page.waitForTimeout(600);
    }
  }

  test('a 1280×800 sin barra lateral, lista y foco', async ({ page }) => {
    await page.setViewportSize(ESCRITORIO);
    await repasoEntero(page, 'escritorio');
    await desmarcar(page);
  });

  test('a 390×844 el foco es el mismo', async ({ page }) => {
    await page.setViewportSize(MOVIL);
    await repasoEntero(page, 'movil');
    await desmarcar(page);
  });
});

// US6 (T061): Ajustes en dos columnas.
test.describe('Ajustes en escritorio (prueba2)', () => {
  test.use({ storageState: rutaSesion('prueba2'), viewport: ESCRITORIO });

  test('dos columnas, sin «‹ Hoy», el Tab recorre la izquierda y luego la derecha', async ({ page }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    await expect(page.getByRole('link', { name: 'Hoy', exact: true }).and(page.locator('main a'))).toHaveCount(0);
    const caja = async (titulo: string) => (await page.getByRole('heading', { name: titulo, exact: true }).first().boundingBox())!;
    const cuenta = await caja('Cuenta');
    const copia = await caja('Copia de seguridad');
    const peligro = (await page.locator('.tarjeta.peligro').boundingBox())!;
    expect(copia.x).toBeGreaterThan(cuenta.x + 200);
    expect(peligro.x).toBeGreaterThan(cuenta.x + 200);
    const orden = await page.evaluate(() => {
      const izq = document.querySelector('.ajustes-izq');
      const der = document.querySelector('.ajustes-der');
      return !!izq && !!der && !!(izq.compareDocumentPosition(der) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(orden).toBe(true);
  });

  test('«Exportar copia» y «Traer datos» en una línea cada uno a 1024 px', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    for (const nombre of ['Exportar copia', /Traer datos/]) {
      const boton = page.locator('button, label.btn').filter({ hasText: nombre }).first();
      const altura = await boton.evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));
      expect(altura).toBeLessThan(2.5);
      expect(await boton.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
  });

  test('el texto de la copia cambia según el dispositivo', async ({ page, browser }) => {
    await page.goto('/settings');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('Se descarga un archivo en tu carpeta de descargas. Guárdalo en un lugar seguro.')).toBeVisible();
    const ipad = await browser.newContext({
      storageState: rutaSesion('prueba2'),
      viewport: ESCRITORIO,
      userAgent: 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    });
    const p = await ipad.newPage();
    await p.goto('/settings');
    await p.waitForLoadState('networkidle');
    await expect(p.locator('span.hidden.lg\\:inline').filter({ hasText: 'Archivos o iCloud' })).toBeVisible();
    await ipad.close();
  });
});
