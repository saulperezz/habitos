// Capturas y comprobaciones de la ronda 1 de escritorio (Playwright MCP: browser_run_code con filename).
// Para cada dirección, los tamaños de TAM; además, hover sobre una fila y foco sobre un hábito a
// 1280×800 (claro). A 390×844 compara píxel a píxel con el prototipo aprobado de la 006
// (mockups/app/#hoy). En todos: desplazamiento horizontal y zonas interactivas de menos de 44×44.
// En C (elegida), además: nombres en dos líneas como máximo, sin cortar palabras ni chocar con la
// racha; hábitos rellenando por columnas; orden del Tab igual al visual (hábitos → «Nuevo hábito» y
// «Archivados» → tareas en escritorio; el del móvil a 390 px, sin pasar nunca por la copia de
// escritorio); title y nombre accesible completos; número impar de hábitos; carril de 290 frente a 320.
async (page) => {
  const SOLO = ['c']; // A y B se quedan como referencia con sus capturas de la primera ronda
  const RAIZ = 'file:///C:/Users/Saul%20Perez/Desktop/HABITOS/mockups/';
  const OUT = 'C:/Users/Saul Perez/Desktop/HABITOS/mockups/escritorio/ronda1/';
  const MOVIL = [390, 844, ['claro', 'oscuro']];
  const TAM = {
    a: [[1024, 768, ['claro']], [1280, 800, ['claro', 'oscuro']], [1440, 900, ['claro', 'oscuro']], MOVIL],
    b: [[1024, 768, ['claro']], [1280, 800, ['claro', 'oscuro']], [1440, 900, ['claro', 'oscuro']], MOVIL],
    c: [[1024, 768, ['claro']], [1280, 800, ['claro', 'oscuro']], [1366, 768, ['claro']], [1440, 900, ['claro', 'oscuro']], [1536, 864, ['claro']], MOVIL],
  };
  const informe = [];

  const ir = async (url, w, h) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(url);
    await page.reload(); // sin caché: los mockups cambian entre pasadas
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
  // Nombres: ≤ 2 líneas, sin desbordar (no se cortan palabras) y sin tocar la racha.
  const revisarNombres = () => page.evaluate(() => {
    const p = [];
    for (const n of document.querySelectorAll('.filas .nombre, .bloque-tareas .tarea-abrir strong')) {
      const cs = getComputedStyle(n), alto = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2;
      const lineas = Math.round(n.getBoundingClientRect().height / alto);
      if (lineas > 2) p.push(`${lineas} líneas «${n.textContent.slice(0, 20)}»`);
      if (n.scrollWidth > n.clientWidth + 1) p.push(`palabra cortada o desbordada «${n.textContent.slice(0, 20)}»`);
      const r = n.parentElement.querySelector('.racha');
      if (r && n.getBoundingClientRect().right > r.getBoundingClientRect().left) p.push(`choca con la racha «${n.textContent.slice(0, 20)}»`);
    }
    return p;
  });
  // Orden: columnas visuales de los hábitos y orden del Tab.
  const revisarOrden = async () => {
    const vis = await page.evaluate(() => {
      const li = [...document.querySelectorAll('.filas > li')];
      const xs = [...new Set(li.map((e) => Math.round(e.getBoundingClientRect().left)))].sort((a, b) => a - b);
      const cols = xs.map((x) => li.filter((e) => Math.round(e.getBoundingClientRect().left) === x).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((e) => e.querySelector('.nombre').textContent));
      return { cols, dom: li.map((e) => e.querySelector('.nombre').textContent) };
    });
    const visual = vis.cols.flat();
    await page.focus('.filas > li:first-child .marcar');
    const tab = [];
    for (let i = 0; i < vis.dom.length * 2; i++) {
      const t = await page.evaluate(() => document.activeElement.closest('.filas > li')?.querySelector('.nombre').textContent);
      if (t && tab[tab.length - 1] !== t) tab.push(t);
      await page.keyboard.press('Tab');
    }
    const p = [`columnas ${vis.cols.map((c) => c.length).join('+')}`];
    if (visual.join('|') !== vis.dom.join('|')) p.push('ORDEN VISUAL ≠ DOM');
    if (tab.join('|') !== visual.join('|')) p.push('ORDEN DEL TAB ≠ VISUAL');
    return p;
  };

  // Bloques que recorre el Tab desde el primer hábito hasta salir de la pantalla.
  const revisarBloques = async (esperado) => {
    await page.focus('.filas > li:first-child .marcar');
    const vistos = [];
    let copiaEnMovil = false;
    for (let i = 0; i < 40; i++) {
      const b = await page.evaluate(() => {
        const a = document.activeElement;
        if (!a.closest('main')) return null;
        return { b: a.closest('.filas') ? 'hábitos' : a.closest('.gestionar') ? 'gestionar' : a.closest('.bloque-tareas') ? 'tareas' : 'otro', copia: !!a.closest('.gestionar-escritorio'), ancho: innerWidth };
      });
      if (!b) break;
      if (b.ancho < 1024 && b.copia) copiaEnMovil = true;
      if (b.ancho >= 1024 && b.b === 'gestionar' && !b.copia) vistos.push('GESTIONAR DEL MÓVIL');
      if (vistos[vistos.length - 1] !== b.b) vistos.push(b.b);
      await page.keyboard.press('Tab');
    }
    const p = [`Tab: ${vistos.join(' → ')}`];
    if (vistos.join('|') !== esperado.join('|')) p.push('ORDEN DE BLOQUES INESPERADO');
    if (copiaEnMovil) p.push('LA COPIA DE ESCRITORIO RECIBE FOCO EN EL MÓVIL');
    return p;
  };
  // title y nombre accesible completos.
  const revisarTitulos = async () => {
    const p = [];
    const nombres = await page.evaluate(() => [...document.querySelectorAll('.filas .nombre, .bloque-tareas .tarea-abrir strong')].map((n) => ({ t: n.textContent, title: n.title })));
    for (const { t, title } of nombres) {
      if (title !== t) p.push(`title distinto «${t.slice(0, 20)}»`);
      if (!(await page.getByRole('button', { name: t }).count())) p.push(`nombre accesible sin el texto completo «${t.slice(0, 20)}»`);
    }
    return p;
  };

  // Referencia móvil: el prototipo aprobado de la 006.
  const ref = {};
  for (const tema of ['claro', 'oscuro']) {
    await ir(`${RAIZ}app/index.html?tema=${tema}#hoy`, 390, 844);
    ref[tema] = await page.screenshot({ fullPage: true });
  }

  for (const d of ['a', 'b', 'c'].filter((x) => !SOLO || SOLO.includes(x))) {
    const base = `${RAIZ}escritorio/ronda1/${d}/index.html`;
    for (const [w, h, temas] of TAM[d]) for (const tema of temas) {
      await ir(`${base}?tema=${tema}#hoy`, w, h);
      await page.screenshot({ path: `${OUT}${d}/capturas/hoy-${tema}-${w}.png` });
      const problemas = await revisar();
      if (w === 390) {
        const igual = (await page.screenshot({ fullPage: true })).equals(ref[tema]);
        problemas.push(igual ? 'idéntico al prototipo de la 006' : 'DISTINTO del prototipo de la 006');
        if (d === 'c' && tema === 'claro') {
          problemas.push(...await revisarBloques(['hábitos', 'tareas', 'gestionar']));
          problemas.push(await page.evaluate(() => getComputedStyle(document.querySelector('.gestionar-escritorio')).display === 'none' ? 'copia de escritorio con display: none' : 'COPIA DE ESCRITORIO VISIBLE'));
        }
      } else if (d === 'c') {
        problemas.push(...await revisarNombres());
        if (tema === 'claro') problemas.push(...await revisarOrden(), ...await revisarBloques(['hábitos', 'gestionar', 'tareas']));
      }
      informe.push(`${d} ${w}×${h} ${tema}: ${problemas.join('; ') || 'sin problemas'}`);
    }
    // Hover sobre una fila sin hacer; foco con teclado sobre un hábito.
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

    if (d === 'c') {
      // Número impar: 5 hábitos (sin «Sin pantallas tras las 23:00») → la izquierda lleva uno más.
      for (const [w, h] of [[1024, 768], [1280, 800]]) {
        await ir(`${base}?tema=claro#hoy`, w, h);
        await page.evaluate(() => { S.habitos.pop(); render(); });
        await page.waitForTimeout(100);
        await page.screenshot({ path: `${OUT}c/capturas/hoy-impar-claro-${w}.png` });
        informe.push(`c ${w}×${h} 5 hábitos: ${[...await revisarNombres(), ...await revisarOrden()].join('; ')}`);
      }
      // Nombres largos: dos líneas como máximo, sin cortar palabras ni chocar con la racha.
      for (const [w, h] of [[1024, 768], [1280, 800]]) {
        await ir(`${base}?tema=claro#hoy`, w, h);
        await page.evaluate(() => {
          const largo = { pantallas: 'Sin pantallas ni redes sociales después de las once de la noche, también los fines de semana', ingles: 'Practicar inglés con la aplicación y escuchar un pódcast completo', caminar: 'Caminar 8.000 pasos' };
          for (const h of S.habitos) if (largo[h.id]) h.nombre = largo[h.id];
          S.habitos.find((h) => h.id === 'agua').racha = 999;
          S.tareas.find((t) => t.id === 'mochila').titulo = 'Preparar la mochila del gimnasio con la toalla, las zapatillas nuevas y el candado de la taquilla';
          render();
        });
        await page.waitForTimeout(100);
        await page.screenshot({ path: `${OUT}c/capturas/hoy-nombres-largos-claro-${w}.png` });
        informe.push(`c ${w}×${h} nombres largos: ${[...await revisarNombres(), ...await revisarTitulos()].join('; ') || 'sin problemas, title y nombre accesible completos'}`);
      }
      // Racha de cuatro cifras: crece como en el móvil y no choca con el nombre.
      await ir(`${base}?tema=claro#hoy`, 1280, 800);
      await page.evaluate(() => { S.habitos.find((h) => h.id === 'pantallas').racha = 1234; render(); });
      await page.waitForTimeout(100);
      await page.screenshot({ path: `${OUT}c/capturas/hoy-racha-1234-claro-1280.png` });
      informe.push(`c 1280×800 racha 1234: ${(await revisarNombres()).join('; ') || 'sin problemas'}`);
      // Carril de tareas: 290 frente a 320 px a 1280×800. Líneas de cada nombre y título.
      for (const carril of [320, 290]) {
        await ir(`${base}?tema=claro#hoy`, 1280, 800);
        await page.evaluate((c) => document.documentElement.style.setProperty('--ancho-carril', `${c}px`), carril);
        await page.waitForTimeout(100);
        await page.screenshot({ path: `${OUT}c/capturas/hoy-carril-${carril}-claro-1280.png` });
        const lineas = await page.evaluate(() => [...document.querySelectorAll('.filas .nombre, .bloque-tareas .tarea-abrir strong')].map((n) => {
          const cs = getComputedStyle(n); return `${n.textContent} ${Math.round(n.getBoundingClientRect().height / parseFloat(cs.lineHeight))}`;
        }));
        informe.push(`c carril ${carril}: ${lineas.join(', ')}; ${(await revisarNombres()).join('; ') || 'nombres bien'}`);
      }
    }
  }
  return informe.join('\n');
}
