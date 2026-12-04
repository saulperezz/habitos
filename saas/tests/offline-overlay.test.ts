import { describe, expect, it } from 'vitest';
import { elegirCopia } from '@/lib/offline/overlay';

// Una copia de otra cuenta no llega aquí: la clave del almacén `copias` es [userId, vista].
describe('elegirCopia(props, copia)', () => {
  const props = { datos: 'props', generadoEn: '2026-11-01T10:00:00.000Z' };
  const copia = (generadoEn: string) => ({ datos: 'copia', generadoEn });

  it('gana el generadoEn más reciente', () => {
    expect(elegirCopia(props, copia('2026-11-01T12:00:00.000Z')).datos).toBe('copia');
    expect(elegirCopia(props, copia('2026-11-01T08:00:00.000Z')).datos).toBe('props');
  });

  it('sin copia → props', () => {
    expect(elegirCopia(props, null)).toBe(props);
  });

  it('con la misma hora → props', () => {
    expect(elegirCopia(props, copia(props.generadoEn))).toBe(props);
  });
});
