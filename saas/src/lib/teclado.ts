/**
 * Qué es un campo de texto y dónde se desplaza para verlo con el teclado en pantalla (spec 008,
 * research D10). Funciones puras sobre la forma mínima de un elemento, para poder probarlas en
 * Vitest sin DOM; los elementos reales del navegador la cumplen.
 */

export type ElementoCampo = {
  tagName: string;
  type?: string;
  readOnly?: boolean;
  isContentEditable?: boolean;
  isConnected?: boolean;
  hasAttribute?: (nombre: string) => boolean;
  closest?: (selector: string) => unknown;
};

/** Tipos de `input` que abren el teclado de texto. `''` es el input sin `type`. */
const TIPOS_DE_TEXTO = new Set(['', 'text', 'search', 'email', 'url', 'tel', 'password', 'number']);

/**
 * `textarea`, `[contenteditable]` e `input` de texto, sin `readOnly`. Quedan fuera `date`, `time`,
 * `checkbox`, `radio`, `file`, `select` y las barras de solo lectura (las de `task-form.tsx`).
 */
export function esCampoDeTexto(el: ElementoCampo | null | undefined): boolean {
  if (!el) return false;
  const etiqueta = el.tagName.toUpperCase();
  if (etiqueta === 'TEXTAREA') return !el.readOnly;
  if (etiqueta === 'INPUT') return !el.readOnly && TIPOS_DE_TEXTO.has((el.type ?? '').toLowerCase());
  return el.isContentEditable === true;
}

/** `'diario'` en los campos del Diario (siguen su propio cursor), `'campo'` en el resto de textos. */
export function modoEscritura(el: ElementoCampo | null | undefined): 'diario' | 'campo' | null {
  if (!el || !esCampoDeTexto(el)) return null;
  return el.hasAttribute?.('data-diario-campo') ? 'diario' : 'campo';
}

/**
 * ¿Sigue habiendo un campo de texto enfocado? Al guardar, el formulario se desmonta con el campo
 * enfocado y el navegador no avisa con `focusout`: `activeElement` pasa a `body` o a nada.
 */
export function sigueEscribiendo(activo: ElementoCampo | null | undefined): boolean {
  return !!activo && activo.isConnected !== false && esCampoDeTexto(activo);
}

/**
 * Lo que hay que desplazar para ver el campo: la `dialog.hoja` más cercana si desplaza en vertical
 * (`overflow-y: auto`), o la ventana.
 */
export function contenedorDesplazable<T, V>(
  el: ElementoCampo,
  ventana: V,
  overflowDe: (hoja: T) => string = (hoja) => getComputedStyle(hoja as unknown as Element).overflowY,
): T | V {
  const hoja = el.closest?.('dialog.hoja') as T | null | undefined;
  if (!hoja) return ventana;
  const overflow = overflowDe(hoja);
  return overflow === 'auto' || overflow === 'scroll' ? hoja : ventana;
}
