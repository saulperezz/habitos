// Capturas y comprobaciones automáticas de los mockups (Playwright MCP: browser_run_code con filename).
// Cambia RONDA para elegir qué capturar. Comprueba: scroll horizontal, objetivos táctiles < 44 px,
// choques con la muesca y la barra de inicio, contraste AA del texto y que el teclado no tape el cursor.
async (page) => {
  const RONDA = 2;
  const SOLO = null; // p. ej. ['hoy', 'diario-teclado'] para repetir solo algunas
  const RAIZ = 'file:///C:/Users/Saul%20Perez/Desktop/HABITOS/mockups/';
  const OUT = 'C:/Users/Saul Perez/Desktop/HABITOS/mockups/capturas/';
  const TAM = [[390, 844], [360, 780]];

  const R1 = ['cuaderno', 'tablero', 'orbita'].flatMap((d) => ['hoy', 'ficha'].map((e) => [`${d}-${e}`, `direccion-${d}.html?estado=${e}`, '']));
  const R2 = [
    ['01-abrir-vencidas-1', 'abrir/vencidas-1'], ['02-abrir-vencidas-3', 'abrir/vencidas-3'], ['03-abrir-vencidas-3-reprogramar', 'abrir/vencidas-3-reprogramar'],
    ['10-hoy', 'hoy'], ['11-hoy-b-baldosas', 'hoy-b'], ['12-hoy-completo', 'hoy/completo'], ['13-hoy-vacio', 'hoy/vacio'],
    ['14-hoy-sin-conexion', 'hoy/sin-conexion'], ['15-hoy-sincronizando', 'hoy/sincronizando'], ['16-hoy-descartado', 'hoy/descartado'], ['17-hoy-archivados', 'hoy/archivados'],
    ['20-ficha', 'ficha'], ['21-ficha-editar', 'ficha/editar'], ['22-ficha-borrar', 'ficha/borrar'], ['23-ficha-archivado', 'ficha/archivado'], ['24-nuevo-habito', 'nuevo-habito'],
    ['30-repaso', 'repaso'], ['31-repaso-pregunta', 'repaso/pregunta'], ['32-repaso-fin', 'repaso/fin'],
    ['40-tareas', 'tareas'], ['41-tareas-crear', 'tareas/crear'], ['42-tareas-editar', 'tareas/editar'], ['43-tareas-plegables', 'tareas/plegables'], ['44-tareas-vacia', 'tareas/vacia'],
    ['50-calendario', 'calendario'], ['51-calendario-dia', 'calendario/dia'], ['52-calendario-sin-conexion', 'calendario/sin-conexion'],
    ['60-diario-hoy', 'diario'], ['61-diario-semana', 'diario/semana'], ['62-diario-teclado', 'diario/teclado'], ['63-diario-nota-larga', 'diario/larga'],
    ['64-diario-futuro', 'diario/dia-2026-12-12'], ['65-diario-semana-pasada', 'diario/semana-2026-11-30'], ['66-diario-anteriores', 'diario/anteriores'],
    ['70-ajustes', 'ajustes'], ['71-ajustes-avisos', 'ajustes/avisos'], ['72-ajustes-sin-conexion', 'ajustes/sin-conexion'], ['73-ajustes-cerrar-sesion', 'ajustes/cerrar-sesion'],
    ['80-entrar', 'entrar'], ['81-entrar-error', 'entrar/error'], ['82-error', 'error'],
  ].map(([n, r]) => [n, `app/index.html`, r]);

  const LISTA = (RONDA === 1 ? R1 : R2).filter(([n]) => !SOLO || SOLO.some((s) => n.includes(s)));
  const DIR = RONDA === 1 ? OUT : `${OUT}ronda2/`;
  const informe = [];

  for (const [nombre, archivo, hash] of LISTA) for (const [w, h] of TAM) for (const tema of ['claro', 'oscuro']) {
    await page.setViewportSize({ width: w, height: h });
    const sep = archivo.includes('?') ? '&' : '?';
    await page.goto(`${RAIZ}${archivo}${sep}tema=${tema}${hash ? `#${hash}` : ''}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(450); // animaciones de entrada (hojas, avisos)
    await page.screenshot({ path: `${DIR}${nombre}-${tema}-${w}.png` });
    const r = await page.evaluate(() => {
      const sat = 47, sab = 34, H = innerHeight, p = [];
      if (document.documentElement.scrollWidth > innerWidth) p.push(`scroll-x ${document.documentElement.scrollWidth}`);
      const dialogo = document.querySelector('[role=dialog]');
      const visible = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.bottom > 0 && b.top < H && getComputedStyle(el).visibility !== 'hidden'; };
      const flotante = (el) => !!el.closest('nav,[role=dialog],.avisos,.barra-teclado');
      // Objetivos táctiles
      for (const el of document.querySelectorAll('button, a, [role=button], [role=switch], input, textarea')) {
        if (el.closest('.sim-estado,.sim-inicio,.teclado-sim,.oculto') || !visible(el)) continue;
        if (dialogo && !dialogo.contains(el)) continue;
        if (el.closest('.vacio-linea')) continue; // enlace dentro de una frase
        const b = el.getBoundingClientRect();
        const etiqueta = (el.getAttribute('aria-label') || el.textContent || el.placeholder || '').trim().slice(0, 26);
        if (b.width < 44 || b.height < 40 || (b.height < 44 && !el.classList.contains('chip'))) p.push(`pequeño ${Math.round(b.width)}x${Math.round(b.height)} «${etiqueta}»`);
        const tapado = document.querySelector('.franja-sup') && b.bottom <= sat + 4;
        if (b.top < sat && !flotante(el) && !tapado && !document.querySelector('.franja-sup')) p.push(`muesca «${etiqueta}»`);
        if (flotante(el) && b.bottom > H - sab) p.push(`barra-inicio «${etiqueta}»`);
      }
      // Contraste AA
      const rgb = (c) => { const m = c.match(/[\d.]+/g); if (!m) return [0, 0, 0, 0]; const n = m.map(Number); return c.startsWith('color(') ? [n[0] * 255, n[1] * 255, n[2] * 255, n[3] ?? 1] : n; };
      const lum = ([r, g, b]) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
      const fondo = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if ((c[3] ?? 1) >= 0.6) return c; } return rgb(getComputedStyle(document.body).backgroundColor); };
      const vistos = new Set();
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('.sim-estado,.sim-inicio,.teclado-sim,.oculto,[aria-disabled=true],svg')) continue;
        if (dialogo && !dialogo.contains(el)) continue;
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
        if (!visible(el)) continue;
        const cs = getComputedStyle(el); if (parseFloat(cs.opacity) < 1) continue;
        const fg = rgb(cs.color), bg = fondo(el);
        const a = lum(fg), b = lum(bg), cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const grande = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && +cs.fontWeight >= 700);
        if (cr < (grande ? 3 : 4.5)) { const k = `${el.textContent.trim().slice(0, 22)} ${cr.toFixed(2)}`; if (!vistos.has(k)) { vistos.add(k); p.push(`contraste «${k}»`); } }
      }
      // Teclado del Diario: el cursor queda 2 líneas por encima del teclado y la barra inferior no se ve
      const ta = document.querySelector('.dia-campo');
      if (ta && document.body.classList.contains('teclado-abierto')) {
        const c = window.__rectCursor(ta), tope = window.__altoVisible(), cab = document.querySelector('.dia-cabeza').getBoundingClientRect().bottom;
        if (c.bottom > tope - 2 * c.lh + 1 || c.top < cab) p.push(`cursor fuera de la franja visible (${Math.round(c.top)}-${Math.round(c.bottom)}, teclado en ${tope})`);
        const nav = document.querySelector('nav.barra');
        if (nav && getComputedStyle(nav).visibility !== 'hidden') { const b = nav.getBoundingClientRect(); if (b.top < tope) p.push('barra inferior visible sobre el teclado'); }
      }
      return p;
    });
    informe.push(`${nombre} ${tema} ${w}: ${r.length ? r.join(' | ') : 'ok'}`);
  }
  const malos = informe.filter((l) => !l.endsWith(': ok'));
  return `${informe.length - malos.length}/${informe.length} sin problemas\n${malos.join('\n')}`;
}
