import { describe, expect, it } from 'vitest';
import { filasPorColumna } from '@/lib/escritorio';

describe('filasPorColumna (007, research D10)', () => {
  it.each([
    [0, 1],
    [1, 1],
    [2, 1],
    [5, 3],
    [6, 3],
    [7, 4],
    [20, 10],
  ])('%i hábitos → %i filas por columna', (n, filas) => {
    expect(filasPorColumna(n)).toBe(filas);
  });
});
