'use client';
import { useEffect } from 'react';
import { hayTeclado } from '@/lib/escritorio';
import { contenedorDesplazable, modoEscritura, sigueEscribiendo } from '@/lib/teclado';

const CAMPO = '[data-diario-campo]';
/** Respaldo por si el navegador no avisa de que el teclado se ha cerrado. */
const ESPERA_CIERRE_MS = 600;
/** Margen entre la cabecera fija del día y la línea del cursor. */
const MARGEN_CABECERA = 14;

const esCampo = (el: EventTarget | null): el is HTMLTextAreaElement => el instanceof HTMLTextAreaElement && el.matches(CAMPO);
/** Un campo de texto cualquiera de la app (Diario incluido): `textarea`, `[contenteditable]` o `input` de texto. */
const esTexto = (el: EventTarget | null): el is HTMLElement => el instanceof HTMLElement && modoEscritura(el) !== null;
/** Margen entre el borde inferior del campo y lo alto del teclado. */
const MARGEN_TECLADO = 16;

/** Posición del cursor en la ventana, medida con una copia invisible del texto hasta él. */
function rectCursor(campo: HTMLTextAreaElement) {
  const estilo = getComputedStyle(campo);
  const copia = document.createElement('div');
  for (const p of [
    'fontFamily', 'fontSize', 'fontWeight', 'fontStretch', 'fontStyle', 'lineHeight', 'letterSpacing', 'wordSpacing',
    'textIndent', 'textTransform', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
    'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'boxSizing',
  ] as const) {
    copia.style[p] = estilo[p];
  }
  Object.assign(copia.style, {
    position: 'absolute', top: '0', left: '-9999px', visibility: 'hidden', whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word', width: `${campo.offsetWidth}px`,
  });
  copia.textContent = campo.value.slice(0, campo.selectionEnd);
  const marca = document.createElement('span');
  marca.textContent = '​';
  copia.appendChild(marca);
  document.body.appendChild(copia);
  const alto = parseFloat(estilo.lineHeight) || 28;
  const top = campo.getBoundingClientRect().top + marca.offsetTop - campo.scrollTop;
  copia.remove();
  return { top, bottom: top + alto, alto };
}

/** Deja la línea del cursor bajo la cabecera y unas 2 líneas por encima del teclado. */
export function mantenerCursor(campo: HTMLTextAreaElement) {
  const vv = window.visualViewport;
  if (!vv || document.activeElement !== campo) return;
  const cursor = rectCursor(campo);
  const cabecera = document.querySelector('.dia-cabeza');
  const arriba = Math.max(vv.offsetTop, cabecera?.getBoundingClientRect().bottom ?? 0) + MARGEN_CABECERA;
  const abajo = vv.offsetTop + vv.height - 2 * cursor.alto;
  if (cursor.bottom > abajo) window.scrollBy(0, cursor.bottom - abajo);
  else if (cursor.top < arriba) window.scrollBy(0, cursor.top - arriba);
}

/**
 * Deja a la vista un campo que no es del Diario (spec 008, research D10): su borde inferior (en un
 * `textarea`, la línea del cursor) por encima del teclado y por debajo de la parte alta del
 * contenedor, desplazando la hoja o la ventana lo justo.
 */
export function mantenerCampo(campo: HTMLElement) {
  const vv = window.visualViewport;
  if (!vv || document.activeElement !== campo) return;
  const caja = campo instanceof HTMLTextAreaElement ? rectCursor(campo) : campo.getBoundingClientRect();
  const contenedor = contenedorDesplazable<HTMLElement, Window>(campo, window);
  const abajo = vv.offsetTop + vv.height - MARGEN_TECLADO;
  const arriba = Math.max(vv.offsetTop, contenedor === window ? 0 : (contenedor as HTMLElement).getBoundingClientRect().top) + MARGEN_CABECERA;
  const mover = caja.bottom > abajo ? caja.bottom - abajo : caja.top < arriba ? caja.top - arriba : 0;
  if (mover === 0) return;
  if (contenedor === window) window.scrollBy(0, mover);
  else (contenedor as HTMLElement).scrollTop += mover;
}

/**
 * Escribir con el teclado del móvil, en cualquier campo de texto de la app (spec 006 para el Diario,
 * ampliada en la 008, research D10): mientras un campo tiene el foco se oculta la barra inferior
 * (`html[data-escribiendo]`: `"diario"` en el Diario y `"campo"` en el resto) y el campo se mantiene
 * a la vista. Si el campo desaparece con el foco, la barra vuelve.
 */
export function Teclado() {
  useEffect(() => {
    const raiz = document.documentElement;
    const vv = window.visualViewport;
    let cuadro = 0;
    let respaldo: ReturnType<typeof setTimeout> | undefined;
    let alCerrar: (() => void) | undefined;
    // Si la persona arrastra para releer, no se la devuelve al cursor hasta que escriba o lo mueva.
    let releyendo = false;

    const recolocar = () => {
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(() => {
        const activo = document.activeElement;
        if (esCampo(activo)) mantenerCursor(activo);
        else if (esTexto(activo)) mantenerCampo(activo);
      });
    };
    const medirTeclado = () => {
      if (!vv) return;
      raiz.style.setProperty('--teclado', `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`);
      // Para el escritorio (007, research D13): solo con un teclado en pantalla se ocultan los avisos.
      const teclado = hayTeclado({ alto: window.innerHeight, altoVisible: vv.height, desplazamiento: vv.offsetTop, escala: vv.scale });
      if (teclado) raiz.dataset.teclado = '';
      else delete raiz.dataset.teclado;
    };
    const dejarDeEsperar = () => {
      clearTimeout(respaldo);
      if (alCerrar) vv?.removeEventListener('resize', alCerrar);
      alCerrar = undefined;
    };
    const mostrarBarra = () => {
      dejarDeEsperar();
      delete raiz.dataset.escribiendo;
      delete raiz.dataset.teclado;
      raiz.style.removeProperty('--teclado');
    };

    const alEntrar = (e: FocusEvent) => {
      if (!esTexto(e.target)) return;
      dejarDeEsperar();
      releyendo = false;
      raiz.dataset.escribiendo = modoEscritura(e.target) ?? 'campo';
      medirTeclado();
      recolocar();
    };
    const alSalir = (e: FocusEvent) => {
      if (!esTexto(e.target)) return;
      dejarDeEsperar();
      // Pasar de un campo de texto a otro (Título → Nota): la barra no vuelve ni un instante.
      if (esTexto(e.relatedTarget)) return;
      // La barra vuelve cuando el teclado ya se ha cerrado, no mientras baja.
      if (!vv || vv.height >= window.innerHeight - 1) return mostrarBarra();
      alCerrar = () => {
        if (vv.height >= window.innerHeight - 1) mostrarBarra();
      };
      vv.addEventListener('resize', alCerrar);
      respaldo = setTimeout(mostrarBarra, ESPERA_CIERRE_MS);
    };
    const alEscribir = (e: Event) => {
      if (!esCampo(e.target)) return;
      releyendo = false;
      recolocar();
    };
    const alMoverCursor = () => {
      const campo = document.activeElement;
      if (!esCampo(campo) || campo.selectionStart !== campo.selectionEnd) return;
      releyendo = false;
      recolocar();
    };
    const alArrastrar = () => {
      releyendo = true;
    };
    /** El campo ha desaparecido con el foco (se guardó el formulario): la barra vuelve. */
    const comprobarCampo = () => {
      if ('escribiendo' in raiz.dataset && !sigueEscribiendo(document.activeElement as HTMLElement | null)) mostrarBarra();
    };
    const alCambiarVista = () => {
      if (!('escribiendo' in raiz.dataset)) return;
      comprobarCampo();
      if (!('escribiendo' in raiz.dataset)) return;
      medirTeclado();
      if (!releyendo) recolocar();
    };
    const observador = new MutationObserver(comprobarCampo);
    observador.observe(document.body, { childList: true, subtree: true });

    document.addEventListener('focusin', alEntrar);
    document.addEventListener('focusout', alSalir);
    document.addEventListener('input', alEscribir);
    document.addEventListener('selectionchange', alMoverCursor);
    document.addEventListener('touchmove', alArrastrar, { passive: true });
    vv?.addEventListener('resize', alCambiarVista);
    vv?.addEventListener('scroll', alCambiarVista);
    return () => {
      cancelAnimationFrame(cuadro);
      observador.disconnect();
      mostrarBarra();
      document.removeEventListener('focusin', alEntrar);
      document.removeEventListener('focusout', alSalir);
      document.removeEventListener('input', alEscribir);
      document.removeEventListener('selectionchange', alMoverCursor);
      document.removeEventListener('touchmove', alArrastrar);
      vv?.removeEventListener('resize', alCambiarVista);
      vv?.removeEventListener('scroll', alCambiarVista);
    };
  }, []);

  return null;
}
