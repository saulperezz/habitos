import { describe, expect, it } from 'vitest';
import { hayTeclado } from '@/lib/escritorio';

describe('hayTeclado (007, research D13)', () => {
  it('sin teclado: el área visible es la ventana', () => {
    expect(hayTeclado({ alto: 800, altoVisible: 800, desplazamiento: 0, escala: 1 })).toBe(false);
  });
  it('teclado de iPad: el área visible baja más de 120 px', () => {
    expect(hayTeclado({ alto: 834, altoVisible: 520, desplazamiento: 0, escala: 1 })).toBe(true);
  });
  it('el desplazamiento del área visible cuenta como parte de lo que no tapa el teclado', () => {
    expect(hayTeclado({ alto: 834, altoVisible: 520, desplazamiento: 300, escala: 1 })).toBe(false);
    expect(hayTeclado({ alto: 834, altoVisible: 520, desplazamiento: 100, escala: 1 })).toBe(true);
  });
  it('el límite es de más de 120 px', () => {
    expect(hayTeclado({ alto: 800, altoVisible: 680, desplazamiento: 0, escala: 1 })).toBe(false);
    expect(hayTeclado({ alto: 800, altoVisible: 679, desplazamiento: 0, escala: 1 })).toBe(true);
  });
  it('zoom con los dedos: no es un teclado', () => {
    expect(hayTeclado({ alto: 834, altoVisible: 417, desplazamiento: 0, escala: 2 })).toBe(false);
    expect(hayTeclado({ alto: 834, altoVisible: 417, desplazamiento: 0, escala: 0.5 })).toBe(false);
  });
  it('tolera una escala casi 1', () => {
    expect(hayTeclado({ alto: 834, altoVisible: 500, desplazamiento: 0, escala: 0.995 })).toBe(true);
    expect(hayTeclado({ alto: 834, altoVisible: 500, desplazamiento: 0, escala: 1.02 })).toBe(false);
  });
  it('ventana redimensionada (sin teclado): el alto de la ventana y el visible coinciden', () => {
    expect(hayTeclado({ alto: 600, altoVisible: 600, desplazamiento: 0, escala: 1 })).toBe(false);
  });
});

// ===== 008: una sola pieza del teclado para todos los campos de texto (research D10) =====
import { vi } from 'vitest';
import { cerrarAvisoCuandoToque } from '@/lib/avisos';
import { contenedorDesplazable, esCampoDeTexto, modoEscritura, sigueEscribiendo, type ElementoCampo } from '@/lib/teclado';

// Sin librería de DOM en Vitest (entorno `node`): se prueban elementos mínimos con la misma forma que
// los reales. El comportamiento con elementos de verdad lo comprueba Playwright (T032).
const el = (tagName: string, extra: Partial<ElementoCampo> = {}): ElementoCampo => ({
  tagName,
  isConnected: true,
  hasAttribute: () => false,
  ...extra,
});
const input = (type?: string, extra: Partial<ElementoCampo> = {}) => el('INPUT', { type, ...extra });

describe('008: esCampoDeTexto(el)', () => {
  it('verdadero para textarea, contenteditable e input de texto', () => {
    expect(esCampoDeTexto(el('TEXTAREA'))).toBe(true);
    expect(esCampoDeTexto(el('DIV', { isContentEditable: true }))).toBe(true);
    for (const tipo of ['text', 'search', 'email', 'url', 'tel', 'password', 'number', undefined, '']) {
      expect(esCampoDeTexto(input(tipo)), `type=${tipo}`).toBe(true);
    }
  });

  it('el tipo se lee sin distinguir mayúsculas', () => {
    expect(esCampoDeTexto(input('TEXT'))).toBe(true);
    expect(esCampoDeTexto(input('Date'))).toBe(false);
  });

  it('falso para date, time, checkbox, radio, file, select y botones', () => {
    for (const tipo of ['date', 'time', 'checkbox', 'radio', 'file', 'button', 'submit', 'range', 'color', 'datetime-local']) {
      expect(esCampoDeTexto(input(tipo)), `type=${tipo}`).toBe(false);
    }
    expect(esCampoDeTexto(el('SELECT'))).toBe(false);
    expect(esCampoDeTexto(el('BUTTON'))).toBe(false);
    expect(esCampoDeTexto(el('DIV'))).toBe(false);
  });

  it('falso para cualquier input con readOnly (las barras de task-form.tsx)', () => {
    expect(esCampoDeTexto(input('text', { readOnly: true }))).toBe(false);
    expect(esCampoDeTexto(input(undefined, { readOnly: true }))).toBe(false);
    expect(esCampoDeTexto(el('TEXTAREA', { readOnly: true }))).toBe(false);
  });

  it('null no es un campo', () => {
    expect(esCampoDeTexto(null)).toBe(false);
  });
});

describe('008: modoEscritura(el)', () => {
  it("'diario' para [data-diario-campo], 'campo' para el resto de campos de texto y null para los demás", () => {
    const diario = el('TEXTAREA', { hasAttribute: (n) => n === 'data-diario-campo' });
    expect(modoEscritura(diario)).toBe('diario');
    expect(modoEscritura(el('TEXTAREA'))).toBe('campo');
    expect(modoEscritura(input('text'))).toBe('campo');
    expect(modoEscritura(input('date'))).toBeNull();
    expect(modoEscritura(el('SELECT'))).toBeNull();
    expect(modoEscritura(null)).toBeNull();
  });
});

describe('008: sigueEscribiendo(activo) — el campo desaparece con el foco', () => {
  it('falso si no hay elemento activo, si ya no está conectado o si no es un campo de texto', () => {
    expect(sigueEscribiendo(null)).toBe(false);
    expect(sigueEscribiendo(el('TEXTAREA', { isConnected: false }))).toBe(false);
    expect(sigueEscribiendo(el('BODY'))).toBe(false);
    expect(sigueEscribiendo(input('date'))).toBe(false);
  });
  it('verdadero con un campo de texto conectado', () => {
    expect(sigueEscribiendo(el('TEXTAREA'))).toBe(true);
    expect(sigueEscribiendo(input('text'))).toBe(true);
  });
});

describe('008: contenedorDesplazable(el)', () => {
  const ventana = { esVentana: true };
  const hoja = { esHoja: true };
  const conHoja = (cerca: unknown) => ({ ...el('TEXTAREA'), closest: (sel: string) => (sel === 'dialog.hoja' ? cerca : null) });

  it('la dialog.hoja más cercana si desplaza en vertical (overflow-y: auto)', () => {
    expect(contenedorDesplazable(conHoja(hoja), ventana, () => 'auto')).toBe(hoja);
    expect(contenedorDesplazable(conHoja(hoja), ventana, () => 'scroll')).toBe(hoja);
  });
  it('la ventana si no hay hoja o la hoja no desplaza', () => {
    expect(contenedorDesplazable(conHoja(null), ventana, () => 'auto')).toBe(ventana);
    expect(contenedorDesplazable(conHoja(hoja), ventana, () => 'visible')).toBe(ventana);
  });
});

describe('008: un aviso no se cierra mientras se escribe en un campo (data-escribiendo="campo")', () => {
  // Doble de `<html>`: el atributo y sus observadores.
  function raiz() {
    const oyentes = new Set<() => void>();
    let modo: string | undefined;
    return {
      escribiendoEnCampo: () => modo === 'campo',
      alCambiar: (cb: () => void) => {
        oyentes.add(cb);
        return () => oyentes.delete(cb);
      },
      poner: (valor: string | undefined) => {
        modo = valor;
        for (const cb of [...oyentes]) cb();
      },
    };
  }
  const AVISO_MS = 6000;

  it('con "campo": sigue en la lista pasados 6 s y se cierra 6 s después de quitar el atributo', () => {
    vi.useFakeTimers();
    try {
      const r = raiz();
      r.poner('campo');
      const cerrar = vi.fn();
      cerrarAvisoCuandoToque(cerrar, { ms: AVISO_MS, ...r });
      vi.advanceTimersByTime(AVISO_MS * 3);
      expect(cerrar).not.toHaveBeenCalled();
      r.poner(undefined); // se cierra el teclado
      vi.advanceTimersByTime(AVISO_MS - 1);
      expect(cerrar).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(cerrar).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('con "diario": se cierra a los 6 s como hasta ahora', () => {
    vi.useFakeTimers();
    try {
      const r = raiz();
      r.poner('diario');
      const cerrar = vi.fn();
      cerrarAvisoCuandoToque(cerrar, { ms: AVISO_MS, ...r });
      vi.advanceTimersByTime(AVISO_MS);
      expect(cerrar).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('sin escribir: a los 6 s, y una sola vez aunque el atributo cambie después', () => {
    vi.useFakeTimers();
    try {
      const r = raiz();
      const cerrar = vi.fn();
      cerrarAvisoCuandoToque(cerrar, { ms: AVISO_MS, ...r });
      vi.advanceTimersByTime(AVISO_MS);
      r.poner('campo');
      r.poner(undefined);
      vi.advanceTimersByTime(AVISO_MS * 2);
      expect(cerrar).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('si se vuelve a escribir antes de que venza, la cuenta se reinicia al cerrar el teclado', () => {
    vi.useFakeTimers();
    try {
      const r = raiz();
      r.poner('campo');
      const cerrar = vi.fn();
      cerrarAvisoCuandoToque(cerrar, { ms: AVISO_MS, ...r });
      r.poner(undefined);
      vi.advanceTimersByTime(AVISO_MS - 100);
      r.poner('campo'); // vuelve a escribir
      vi.advanceTimersByTime(AVISO_MS * 2);
      expect(cerrar).not.toHaveBeenCalled();
      r.poner(undefined);
      vi.advanceTimersByTime(AVISO_MS);
      expect(cerrar).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
