async (page) => {
  const BASE = 'file:///C:/Users/Saul%20Perez/Desktop/HABITOS/mockups/';
  const OUT = 'C:/Users/Saul Perez/Desktop/HABITOS/mockups/capturas/';
  const DIRS = ['cuaderno', 'tablero', 'orbita'];
  const TAM = [[390, 844], [360, 780]];
  const informe = [];
  for (const d of DIRS) for (const [w, h] of TAM) for (const tema of ['claro', 'oscuro']) for (const estado of ['hoy', 'ficha']) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${BASE}direccion-${d}.html?tema=${tema}&estado=${estado}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${OUT}${d}-${estado}-${tema}-${w}.png` });
    const r = await page.evaluate(() => {
      const sat = 47, sab = 34, H = innerHeight;
      const problemas = [];
      if (document.documentElement.scrollWidth > innerWidth) problemas.push(`scroll horizontal ${document.documentElement.scrollWidth}`);
      const ficha = document.body.classList.contains('abierta');
      for (const el of document.querySelectorAll('button, a, [role=button]')) {
        if (el.closest('.sim-estado,.sim-inicio')) continue;
        if (ficha && !el.closest('[role=dialog]')) continue;
        const b = el.getBoundingClientRect();
        if (b.width === 0) continue;
        if (b.width < 44 || b.height < 44) problemas.push(`pequeño ${Math.round(b.width)}x${Math.round(b.height)} «${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 30)}»`);
        if (b.top < sat && b.bottom > 0 && getComputedStyle(el).position !== 'fixed') problemas.push(`bajo la muesca «${el.textContent.trim().slice(0, 20)}» top ${Math.round(b.top)}`);
        if (el.closest('nav,[role=dialog]') && b.bottom > H - sab && b.top < H) problemas.push(`sobre barra de inicio «${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 20)}» bottom ${Math.round(b.bottom)}`);
      }
      return problemas;
    });
    informe.push(`${d} ${estado} ${tema} ${w}: ${r.length ? r.join(' | ') : 'ok'}`);
  }
  return informe.join('\n');
}
