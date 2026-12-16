// Capturas y comprobaciones de la ronda 2 de escritorio (Playwright MCP: browser_run_code con filename).
// - Estado principal de cada pantalla y de cada diálogo: 1024, 1280, 1366, 1440 y 1536 en claro;
//   1280 y 1440 en oscuro.
// - Estados extra: 1024 y 1280 en claro; 1280 en oscuro.
// - En todas: desplazamiento horizontal y zonas interactivas de menos de 44×44.
// - 390×844 (claro y oscuro), página entera: idéntica píxel a píxel al prototipo de la 006
//   (mockups/app/) en cada ruta, con las animaciones detenidas (la de «repaso/fin» hace que la propia
//   006 no salga igual dos veces). Se guarda la captura en claro de las pantallas principales.
// - Comprobaciones de teclado a 1280: foco dentro del diálogo, Tab atrapado, Esc cierra y el foco
//   vuelve al botón que lo abrió; orden del Tab = orden visual en Tareas, Calendario y Diario.
// FASES permite repartir la pasada en varias llamadas si hace falta. SOLO limita las capturas de
// escritorio a esas vistas (null = todas); la comparación a 390 se hace siempre con todas.
// Ronda 2b: solo cambian el Repaso (sus tres pasos), Ajustes (y su diálogo de cerrar sesión, por el
// texto) y el carril del Calendario.
async (page) => {
  const FASES = ['principal', 'extra', 'movil', 'teclado'];
  const SOLO = ['repaso', 'repaso-pregunta', 'repaso-fin', 'ajustes', 'ajustes-avisos', 'dlg-cerrar-sesion', 'calendario', 'dlg-tarea-dia'];
  const toca = (n) => !SOLO || SOLO.includes(n);
  const RAIZ = 'file:///C:/Users/Saul%20Perez/Desktop/HABITOS/mockups/';
  const BASE = `${RAIZ}escritorio/ronda2/index.html`;
  const OUT = 'C:/Users/Saul Perez/Desktop/HABITOS/mockups/escritorio/ronda2/capturas/';
  const ALTO = { 1024: 768, 1280: 800, 1366: 768, 1440: 900, 1536: 864, 390: 844 };
  const MATRIZ = [[1024, 'claro'], [1280, 'claro'], [1366, 'claro'], [1440, 'claro'], [1536, 'claro'], [1280, 'oscuro'], [1440, 'oscuro']];
  const MATRIZ_EXTRA = [[1024, 'claro'], [1280, 'claro'], [1280, 'oscuro']];
  // Día del calendario elegido y «Añadir tarea para este día» → diálogo con esa fecha.
  const tareaDia = async () => { await page.click('.celda[data-f="2026-12-15"]'); await page.click('.dia-lista .nueva-tarea button'); };
  const PRINCIPAL = [
    ['hoy', 'hoy'], ['tareas', 'tareas'], ['calendario', 'calendario'], ['diario', 'diario'],
    ['ajustes', 'ajustes'], ['repaso', 'repaso'], ['entrar', 'entrar'], ['error', 'error'],
    ['dlg-ficha', 'ficha'], ['dlg-nuevo-habito', 'nuevo-habito'], ['dlg-tarea-nueva', 'tareas/crear'],
    ['dlg-tarea-editar', 'tareas/editar'], ['dlg-vencidas', 'abrir/vencidas-3'], ['dlg-cerrar-sesion', 'ajustes/cerrar-sesion'],
  ];
  const EXTRA = [
    ['hoy-vacio', 'hoy/vacio'], ['tareas-vacia', 'tareas/vacia'], ['tareas-plegables', 'tareas/plegables'],
    ['calendario-sin-conexion', 'calendario/sin-conexion'], ['diario-larga', 'diario/larga'], ['diario-anteriores', 'diario/anteriores'],
    ['repaso-pregunta', 'repaso/pregunta'], ['repaso-fin', 'repaso/fin'],
    ['dlg-ficha-editar', 'ficha/editar'], ['dlg-ficha-borrar', 'ficha/borrar'], ['dlg-vencidas-1', 'abrir/vencidas-1'],
    ['dlg-vencidas-reprogramar', 'abrir/vencidas-3-reprogramar'], ['dlg-tarea-dia', 'calendario', tareaDia],
    ['ajustes-avisos', 'ajustes/avisos'],
  ];
  const informe = [];
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));

  const ir = async (url, w) => {
    await page.setViewportSize({ width: w, height: ALTO[w] });
    await page.goto(url);
    await page.reload(); // sin caché
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
  };
  const revisar = () => page.evaluate(() => {
    const p = [];
    if (document.documentElement.scrollWidth > innerWidth) p.push(`scroll-x ${document.documentElement.scrollWidth}`);
    for (const el of document.querySelectorAll('button, a, input, textarea, [role="link"]')) {
      const b = el.getBoundingClientRect();
      if (!b.width || el.closest('.oculto,.sim-estado,.sim-inicio,.vacio-linea,.teclado-sim') || getComputedStyle(el).visibility === 'hidden') continue;
      // Las chips miden 40 px a la vista y su ::after amplía la zona táctil a 44 px (006 y app real).
      const alto = b.height + (el.matches('.chip') && getComputedStyle(el, '::after').content !== 'none' ? 4 : 0);
      if (b.width < 44 || alto < 44) p.push(`pequeño ${Math.round(b.width)}x${Math.round(b.height)} «${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 24)}»`);
    }
    const d = innerWidth >= 1024 && document.querySelector('.hoja');
    if (d) {
      const r = d.getBoundingClientRect();
      const cx = Math.round(r.left + r.width / 2 - innerWidth / 2), cy = Math.round(r.top + r.height / 2 - innerHeight / 2);
      if (Math.abs(cx) > 1 || (Math.abs(cy) > 1 && r.height < innerHeight - 64)) p.push(`diálogo descentrado ${cx},${cy}`);
      if (Math.round(r.width) !== 430) p.push(`diálogo de ${Math.round(r.width)} px`);
      if (r.top < 31 || r.bottom > innerHeight - 31) p.push('diálogo sin 32 px de margen');
    }
    return p;
  });
  const linea = (n, w, tema, p) => informe.push(`${n} ${w} ${tema}: ${p.join('; ') || 'bien'}`);

  if (FASES.includes('principal')) for (const [n, ruta, accion] of PRINCIPAL.filter((x) => toca(x[0]))) for (const [w, tema] of MATRIZ) {
    await ir(`${BASE}?tema=${tema}#${ruta}`, w);
    if (accion) await accion();
    await page.mouse.move(0, ALTO[w] - 1);
    await page.screenshot({ path: `${OUT}${n}-${tema}-${w}.png` });
    linea(n, w, tema, await revisar());
  }
  if (FASES.includes('extra')) for (const [n, ruta, accion] of EXTRA.filter((x) => toca(x[0]))) for (const [w, tema] of MATRIZ_EXTRA) {
    await ir(`${BASE}?tema=${tema}#${ruta}`, w);
    if (accion) { await accion(); await page.waitForTimeout(150); }
    await page.mouse.move(0, ALTO[w] - 1);
    await page.screenshot({ path: `${OUT}${n}-${tema}-${w}.png` });
    linea(n, w, tema, await revisar());
  }
  if (FASES.includes('movil')) {
    const distintas = [];
    let n390 = 0;
    for (const [n, ruta, accion] of [...PRINCIPAL, ...EXTRA]) {
      if (accion) continue; // a 390 «Añadir tarea para este día» no abre nada (igual que en la 006)
      for (const tema of ['claro', 'oscuro']) {
        await ir(`${RAIZ}app/index.html?tema=${tema}#${ruta}`, 390);
        const ref = await page.screenshot({ fullPage: true, animations: 'disabled' });
        await ir(`${BASE}?tema=${tema}#${ruta}`, 390);
        const mia = await page.screenshot({ fullPage: true, animations: 'disabled' });
        if (!mia.equals(ref)) distintas.push(`${n} ${tema}`);
        const p = await revisar();
        if (p.length) informe.push(`${n} 390 ${tema}: ${p.join('; ')}`);
        if (tema === 'claro' && PRINCIPAL.some((x) => x[0] === n)) await page.screenshot({ path: `${OUT}${n}-claro-390.png` });
        n390++;
      }
    }
    informe.push(`390×844: ${n390 - distintas.length} de ${n390} idénticas píxel a píxel a la 006${distintas.length ? `; DISTINTAS: ${distintas.join(', ')}` : ''}`);
  }
  if (FASES.includes('teclado')) {
    const activo = () => page.evaluate(() => {
      const a = document.activeElement;
      return { dentro: !!a.closest('.hoja'), hoja: !!document.querySelector('.hoja'), txt: (a.getAttribute('aria-label') || a.textContent || a.tagName).trim().slice(0, 40), tag: a.tagName };
    });
    const ciclo = async (nombre, abrir, esperado) => {
      const p = [];
      await abrir();
      await page.waitForTimeout(100);
      const a0 = await activo();
      if (!a0.hoja) { informe.push(`teclado ${nombre}: NO SE ABRE`); return; }
      if (!a0.dentro) p.push('el foco no entra en el diálogo');
      for (let i = 0; i < 20; i++) { await page.keyboard.press(i % 3 ? 'Tab' : 'Shift+Tab'); if (!(await activo()).dentro) { p.push('EL TAB SALE DEL DIÁLOGO'); break; } }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      const a1 = await activo();
      if (a1.hoja) p.push('ESC NO CIERRA');
      if (!a1.txt.includes(esperado)) p.push(`foco al cerrar en «${a1.txt}», no en «${esperado}»`);
      informe.push(`teclado ${nombre}: ${p.join('; ') || `foco inicial «${a0.txt}», Tab atrapado, Esc cierra y el foco vuelve a «${esperado}»`}`);
    };
    await ir(`${BASE}?tema=claro#tareas`, 1280);
    await ciclo('editar tarea', () => page.click('.tarea-abrir[data-id="regalo"]'), 'Comprar el regalo de Marta');
    await ir(`${BASE}?tema=claro#tareas`, 1280);
    await ciclo('nueva tarea', () => page.click('.nueva-tarea button'), 'Añadir');
    await ir(`${BASE}?tema=claro#hoy`, 1280);
    await page.focus('.abrir[data-id="meditar"]');
    await ciclo('ficha (teclado)', () => page.keyboard.press('Enter'), 'Meditar');
    await ir(`${BASE}?tema=claro#hoy`, 1280);
    await ciclo('nuevo hábito', () => page.click('.gestionar-escritorio .fila-nueva'), 'Nuevo hábito');
    await ir(`${BASE}?tema=claro#hoy`, 1280);
    await ciclo('tarea desde Hoy', () => page.click('.bloque-tareas .tarea-abrir[data-id="mama"]'), 'Llamar a mamá');
    await ir(`${BASE}?tema=claro#calendario`, 1280);
    await ciclo('tarea del día', tareaDia, 'Añadir');
    await ir(`${BASE}?tema=claro#ajustes`, 1280);
    await ciclo('cerrar sesión', () => page.click('[data-acc="sesion"]'), 'Cerrar sesión');
    // Fecha del diálogo abierto desde el día 15 del calendario.
    await ir(`${BASE}?tema=claro#calendario`, 1280);
    await tareaDia();
    informe.push(`tarea del día 15: chip marcado «${await page.evaluate(() => document.querySelector('.hoja .chip[aria-pressed="true"]')?.textContent)}», botón «${await page.evaluate(() => document.querySelector('.hoja [data-acc="guardar-tarea"]').textContent)}»`);

    // Repaso (ronda 2b): foco en «Sí, cumplido» en cada pregunta; Enter responde sí; la lista no cambia.
    await ir(`${BASE}?tema=claro#repaso`, 1280);
    const lista = () => page.evaluate(() => [...document.querySelectorAll('.repaso-lista li')].map((li) => `${li.querySelector('.nombre').textContent}:${li.className}`).join(', '));
    const listaPortada = await lista();
    const caja = () => page.evaluate(() => { const b = document.querySelector('.repaso-lista').getBoundingClientRect(); return `${Math.round(b.left)},${Math.round(b.top)}`; });
    const cajaPortada = await caja();
    await page.click('.repaso-botones a[data-acc="empezar-repaso"]');
    await page.waitForTimeout(150);
    const pasos = [];
    let quieta = (await caja()) === cajaPortada;
    for (let k = 0; k < 3; k++) {
      pasos.push(await page.evaluate(() => `${document.querySelector('.cabecera .fecha')?.textContent} «${document.querySelector('h1').textContent}», foco en «${document.activeElement.textContent.trim()}»`));
      await page.keyboard.press(k === 1 ? 'Tab' : 'Shift+Tab'); await page.keyboard.press(k === 1 ? 'Enter' : 'Tab'); // la 2.ª, Tab + Enter = saltar
      if (k !== 1) await page.keyboard.press('Enter');
      await page.waitForTimeout(150);
    }
    informe.push(`repaso portada: ${listaPortada}`);
    informe.push(`repaso preguntas: ${pasos.join(' | ')}; lista ${quieta ? 'quieta' : 'SE MUEVE'} al empezar`);
    informe.push(`repaso final: ${await page.evaluate(() => document.querySelector('.desc').textContent.trim())}; ${await lista()}`);
    // Ajustes: dos columnas, Tab toda la izquierda y luego la derecha.
    for (const w of [1024, 1280]) {
      await ir(`${BASE}?tema=claro#ajustes`, w);
      await page.evaluate(() => { const h = document.querySelector('main .titulo-pantalla'); h.tabIndex = -1; h.focus(); });
      const orden = [];
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab');
        const z = await page.evaluate(() => { const a = document.activeElement; if (!a.closest('main')) return null; return `${a.closest('.ajustes-izq') ? 'izq' : a.closest('.ajustes-der') ? 'der' : 'otro'}:${a.closest('.tarjeta')?.querySelector('h2').textContent}`; });
        if (!z) break;
        if (orden[orden.length - 1] !== z) orden.push(z);
      }
      informe.push(`Tab ajustes ${w}: ${orden.join(' → ')}`);
    }
    // Calendario: «Añadir tarea…» solo en el carril (≥ 1280); a 1024 el texto completo.
    for (const w of [1024, 1280, 1440]) {
      await ir(`${BASE}?tema=claro#calendario`, w);
      informe.push(`calendario ${w}: ${await page.evaluate(() => { const i = document.querySelector('.dia-lista .nueva-tarea input'); const cs = getComputedStyle(i), c = document.createElement('canvas').getContext('2d');
        c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const ancho = c.measureText(i.placeholder).width, sitio = i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        return `«${i.placeholder}» ${Math.round(ancho)} px en ${Math.round(sitio)} px: ${ancho > sitio ? 'SE CORTA' : 'cabe'}`; })}`);
    }

    // Orden del Tab = orden visual (de arriba abajo y de la columna principal al carril).
    for (const [ruta, w] of [['tareas/plegables', 1280], ['tareas/plegables', 1024], ['calendario', 1280], ['calendario', 1024], ['diario', 1280], ['diario', 1024]]) {
      await ir(`${BASE}?tema=claro#${ruta}`, w);
      await page.focus('main .titulo-pantalla');
      await page.evaluate(() => { document.querySelector('main .titulo-pantalla').tabIndex = -1; document.querySelector('main .titulo-pantalla').focus(); });
      const orden = [];
      for (let i = 0; i < 80; i++) {
        await page.keyboard.press('Tab');
        const z = await page.evaluate(() => {
          const a = document.activeElement;
          if (!a.closest('main')) return null;
          return a.closest('.tareas-carril') ? 'carril' : a.closest('.tareas-principal') ? 'principal' : a.closest('.dia-lista') ? 'día' : a.closest('.cal-mes') ? 'mes' : a.closest('.diario-izq') ? 'días' : a.closest('.diario-der') ? 'texto' : 'otro';
        });
        if (!z) break;
        if (orden[orden.length - 1] !== z) orden.push(z);
      }
      informe.push(`Tab ${ruta} ${w}: ${orden.join(' → ')}`);
    }
  }
  if (errores.length) informe.push(`ERRORES JS: ${[...new Set(errores)].join(' | ')}`);
  return informe.join('\n');
}
