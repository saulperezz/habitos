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
