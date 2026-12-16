// Capturas y comprobaciones de la ronda 1 de escritorio (Playwright MCP: browser_run_code con filename).
// Para cada dirección: 1024×768 (claro), 1280×800 y 1440×900 (claro y oscuro), 390×844 (claro y
// oscuro), hover sobre una fila y foco sobre un hábito a 1280×800 (claro).
// A 390×844 compara píxel a píxel con el prototipo aprobado de la 006 (mockups/app/#hoy).
// Comprueba además: desplazamiento horizontal y zonas interactivas de menos de 44×44.
async (page) => {
  const SOLO = null; // p. ej. ['a'] para repetir una dirección
  const RAIZ = 'file:///C:/Users/Saul%20Perez/Desktop/HABITOS/mockups/';
  const OUT = 'C:/Users/Saul Perez/Desktop/HABITOS/mockups/escritorio/ronda1/';
  const TAM = [[1024, 768, ['claro']], [1280, 800, ['claro', 'oscuro']], [1440, 900, ['claro', 'oscuro']], [390, 844, ['claro', 'oscuro']]];
  const informe = [];

  const ir = async (url, w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
  };
  const revisar = () => page.evaluate(() => {
    const p = [];
    if (document.documentElement.scrollWidth > innerWidth) p.push(`scroll-x ${document.documentElement.scrollWidth}`);
    for (const el of document.querySelectorAll('button, a, input, textarea')) {
      const b = el.getBoundingClientRect();
      if (!b.width || el.closest('.oculto,.sim-estado,.sim-inicio,.vacio-linea') || getComputedStyle(el).visibility === 'hidden') continue;
      if (b.width < 44 || b.height < 44) p.push(`pequeño ${Math.round(b.width)}x${Math.round(b.height)} «${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 24)}»`);
    }
    return p;
  });

  // Referencia móvil: el prototipo aprobado de la 006.
  const ref = {};
  for (const tema of ['claro', 'oscuro']) {
    await ir(`${RAIZ}app/index.html?tema=${tema}#hoy`, 390, 844);
    ref[tema] = await page.screenshot({ fullPage: true });
  }

  for (const d of ['a', 'b', 'c'].filter((x) => !SOLO || SOLO.includes(x))) {
    const base = `${RAIZ}escritorio/ronda1/${d}/index.html`;
    for (const [w, h, temas] of TAM) for (const tema of temas) {
      await ir(`${base}?tema=${tema}#hoy`, w, h);
      await page.screenshot({ path: `${OUT}${d}/capturas/hoy-${tema}-${w}.png` });
      const problemas = await revisar();
      if (w === 390) {
        const igual = (await page.screenshot({ fullPage: true })).equals(ref[tema]);
        problemas.push(igual ? 'idéntico al prototipo de la 006' : 'DISTINTO del prototipo de la 006');
      }
      informe.push(`${d} ${w}×${h} ${tema}: ${problemas.join('; ') || 'sin problemas'}`);
    }
    // Hover sobre una fila sin hacer y sobre una tarea; foco con teclado sobre un hábito.
    await ir(`${base}?tema=claro#hoy`, 1280, 800);
    await page.hover('.fila:not(.si) .abrir');
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${OUT}${d}/capturas/hoy-hover-claro-1280.png` });
    await ir(`${base}?tema=claro#hoy`, 1280, 800);
    await page.mouse.move(0, 799);
    await page.focus('.fila:not(.si) .marcar');
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    await page.waitForTimeout(100);
    await page.screenshot({ path: `${OUT}${d}/capturas/hoy-foco-claro-1280.png` });
  }
  return informe.join('\n');
}
