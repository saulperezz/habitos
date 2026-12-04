import { describe, expect, it } from 'vitest';
import { avanzarDia, elegirCopia, type DatosHoy } from '@/lib/offline/overlay';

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

const datosHoy = (): DatosHoy => ({
  today: '2026-11-01',
  timezone: 'Europe/Madrid',
  habits: [
    { id: 'a', name: 'Leer', description: null, position: 0, done: true, streakBefore: 3 },
    { id: 'b', name: 'Correr', description: null, position: 1, done: false, streakBefore: 5 },
  ],
  archived: [],
  reviewDue: true,
  reviewCompleted: true,
});

describe('avanzarDia(datosHoy, diaCalculado)', () => {
  it('día posterior: hábitos sin marcar y racha = streakBefore + (hechoAyer ? 1 : 0)', () => {
    const nuevo = avanzarDia(datosHoy(), '2026-11-02');
    expect(nuevo.today).toBe('2026-11-02');
    expect(nuevo.habits.map((h) => [h.done, h.streakBefore])).toEqual([
      [false, 4],
      [false, 0],
    ]);
    expect(nuevo.reviewDue).toBe(false);
    expect(nuevo.reviewCompleted).toBe(false);
  });

  it('si pasan varios días, la racha conocida se corta', () => {
    expect(avanzarDia(datosHoy(), '2026-11-04').habits.map((h) => h.streakBefore)).toEqual([0, 0]);
  });

  it('mismo día o anterior: sin cambios', () => {
    const datos = datosHoy();
    expect(avanzarDia(datos, '2026-11-01')).toBe(datos);
    expect(avanzarDia(datos, '2026-10-31')).toBe(datos);
  });
});
