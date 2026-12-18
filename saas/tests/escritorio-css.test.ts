// Guarda del principio VI (007, research D2): el CSS de escritorio solo actúa desde 1024 px.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Bloque = { preludio: string; cuerpo: string };

const sinComentarios = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Parte el CSS en bloques `preludio { cuerpo }` del primer nivel (el cuerpo conserva sus llaves). */
function bloques(css: string): Bloque[] {
  const salida: Bloque[] = [];
  let profundidad = 0;
  let inicio = 0;
  let preludio = '';
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '{') {
      if (profundidad === 0) {
        preludio = css.slice(inicio, i).trim();
        inicio = i + 1;
      }
      profundidad++;
    } else if (c === '}') {
      profundidad--;
      if (profundidad === 0) {
        salida.push({ preludio, cuerpo: css.slice(inicio, i) });
        inicio = i + 1;
      }
    }
  }
  return salida;
}

const MEDIA_ESCRITORIO = /^@media\s*\(\s*min-width:\s*(1024|1280)px\s*\)$/;
const MEDIA_ANIDADA = /^@media\s*\(\s*(hover:\s*hover|min-width:\s*(1024|1280)px)\s*\)$/;
const SOLO_OCULTAR = /^display:\s*(none|contents)$/;

function anidados(cuerpo: string, ruta: string): string[] {
  const fallos: string[] = [];
  for (const b of bloques(cuerpo)) {
    if (b.preludio.startsWith('@media') && !MEDIA_ANIDADA.test(b.preludio)) {
      fallos.push(`${ruta}: media anidada no permitida «${b.preludio}»`);
    }
    if (/^@(media|container|supports|layer)/.test(b.preludio)) fallos.push(...anidados(b.cuerpo, `${ruta} > ${b.preludio}`));
  }
  return fallos;
}

/** Devuelve cada regla que actúa por debajo de 1024 px y no es `display: none|contents`. */
export function reglasFueraDeEscritorio(css: string): string[] {
  const fallos: string[] = [];
  for (const b of bloques(sinComentarios(css))) {
    if (MEDIA_ESCRITORIO.test(b.preludio)) {
      fallos.push(...anidados(b.cuerpo, b.preludio));
      continue;
    }
    if (b.preludio.startsWith('@')) {
      fallos.push(`at-regla fuera de las media queries de escritorio: «${b.preludio}»`);
      continue;
    }
    const declaraciones = b.cuerpo.split(';').map((d) => d.trim()).filter(Boolean);
    if (declaraciones.length !== 1 || !SOLO_OCULTAR.test(declaraciones[0] ?? '')) {
      fallos.push(`regla fuera de las media queries de escritorio: «${b.preludio}»`);
    }
  }
  return fallos;
}

describe('escritorio.css (principio VI)', () => {
  it('el archivo real solo tiene reglas de escritorio o display none/contents', () => {
    const css = readFileSync('src/app/escritorio.css', 'utf8');
    expect(reglasFueraDeEscritorio(css)).toEqual([]);
  });

  it('la guarda falla con CSS de ejemplo inválido', () => {
    const malo = `
      /* comentario */
      .lateral { display: flex }
      .bloque-resumen { display: contents }
      .barra { display: none }
      @media (min-width: 600px) { .x { color: red } }
      @media (min-width: 1024px) { .ok { color: red } @media (max-width: 800px) { .y { color: blue } } }
      @container habitos (min-width: 600px) { .z { color: red } }
    `;
    const fallos = reglasFueraDeEscritorio(malo);
    expect(fallos).toHaveLength(4);
    expect(fallos.join('\n')).toContain('.lateral');
    expect(fallos.join('\n')).toContain('600px');
    expect(fallos.join('\n')).toContain('max-width');
    expect(fallos.join('\n')).toContain('@container');
  });

  it('acepta display none/contents y reglas dentro de las media queries, también anidadas', () => {
    const bueno = `
      .oculto { display: none; }
      .envoltorio { display: contents }
      @media (min-width: 1024px) {
        .a { color: red }
        @media (hover: hover) { .a:hover { background: blue } }
        @container habitos (min-width: 600px) { .b { color: red } }
      }
      @media (min-width: 1280px) { .c { width: 290px } }
    `;
    expect(reglasFueraDeEscritorio(bueno)).toEqual([]);
  });

  it('globals.css importa escritorio.css después de tablero.css y define los puntos de corte en px', () => {
    const css = readFileSync('src/app/globals.css', 'utf8');
    const tablero = css.indexOf("@import './tablero.css'");
    const escritorio = css.indexOf("@import './escritorio.css'");
    expect(tablero).toBeGreaterThan(-1);
    expect(escritorio).toBeGreaterThan(tablero);
    expect(css).toMatch(/--breakpoint-lg:\s*1024px/);
    expect(css).toMatch(/--breakpoint-xl:\s*1280px/);
  });
});
