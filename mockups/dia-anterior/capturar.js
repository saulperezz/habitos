// Capturas y comprobaciones de los mockups de la 008 (Playwright MCP: browser_run_code con filename).
// - Cada vista en claro y oscuro a 360×780, 390×844 y 1280×800.
// - Comprueba desplazamiento horizontal y zonas interactivas de menos de 44×44.
// - Mide a 360 px cuánto baja la primera fila de hábitos de Hoy con cada opción respecto a la 006.
async (page) => {
  const RAIZ = 'file:///C:/Users/Saul%20Perez/Desktop/HABITOS/mockups/dia-anterior/index.html';
  const OUT = 'C:/Users/Saul Perez/Desktop/HABITOS/mockups/dia-anterior/capturas/';
  const TAM = [[360, 780], [390, 844], [1280, 800]];
  const VISTAS = [
    ['00-hoy-006', 'hoy/base'],
    ...['A', 'B', 'C'].flatMap((o) => [
      [`${o}-1-hoy`, `hoy/${o}-hoy`],
      [`${o}-2-ayer`, `hoy/${o}-ayer`],
      [`${o}-3-ayer-marcado`, `hoy/${o}-ayer-marcado`],
      [`${o}-4-hoy-despues`, `hoy/${o}-hoy-despues`],
    ]),
    ['A-2-ayer-carril-atenuado', 'hoy/A-ayer', 'carril=atenuado', [1280]],
    ['F-1-ficha-antes', 'ficha/antes'], ['F-2-ficha-hoy-marcado', 'ficha/hoy-marcado'], ['F-3-ficha-despues', 'ficha/despues'],
    ['K-1-calendario-pasado', 'calendario/pasado'], ['K-2-calendario-ayer', 'calendario/ayer'],
    ['K-3-calendario-hoy', 'calendario/hoy'], ['K-4-calendario-futuro', 'calendario/futuro'],
  ];
  const informe = [], errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  const ir = async (hash, w, h, tema, extra = '') => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${RAIZ}?tema=${tema}${extra ? `&${extra}` : ''}#${hash}`);
    await page.reload();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
  };
  for (const [nombre, hash, extra, solo] of VISTAS) for (const [w, h] of TAM) {
    if (solo && !solo.includes(w)) continue;
    for (const tema of ['claro', 'oscuro']) {
      await ir(hash, w, h, tema, extra);
      await page.screenshot({ path: `${OUT}${nombre}-${tema}-${w}.png` });
      const p = await page.evaluate(() => {
        const r = [];
        if (document.documentElement.scrollWidth > innerWidth) r.push(`scroll-x ${document.documentElement.scrollWidth}`);
        const dlg = document.querySelector('[role=dialog]');
        for (const el of document.querySelectorAll('button, a, input')) {
          if (el.closest('.oculto,.sim-estado,.sim-inicio,[inert]') || (dlg && !dlg.contains(el))) continue;
          const b = el.getBoundingClientRect();
          if (!b.width || getComputedStyle(el).visibility === 'hidden' || b.bottom < 0 || b.top > innerHeight) continue;
          if (b.width < 44 || b.height < 44) r.push(`pequeño ${Math.round(b.width)}x${Math.round(b.height)} «${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 24)}»`);
        }
        return r;
      });
      if (p.length) informe.push(`${nombre}-${tema}-${w}: ${[...new Set(p)].join('; ')}`);
    }
  }
  // Espacio que quita cada opción en Hoy a 360 px (primera fila de hábitos respecto a la 006).
  const medidas = {};
  for (const [o, hash] of [['006', 'hoy/base'], ['A', 'hoy/A-hoy'], ['B', 'hoy/B-hoy'], ['C', 'hoy/C-hoy']]) {
    await ir(hash, 360, 780, 'claro');
    medidas[o] = await page.evaluate(() => Math.round(document.querySelector('.filas .fila').getBoundingClientRect().top));
  }
  for (const o of ['A', 'B', 'C']) {
    await ir(`hoy/${o}-hoy`, 360, 780, 'claro', 'medir=1');
    await page.screenshot({ path: `${OUT}medir-${o}-360.png` });
  }
  const espacio = Object.fromEntries(['A', 'B', 'C'].map((o) => [o, medidas[o] - medidas['006']]));
  return { informe, errores: [...new Set(errores)], medidas, espacio };
}
