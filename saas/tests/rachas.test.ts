import { describe, expect, it } from 'vitest';
import { mejorRacha, rachaActual } from '@/lib/rachas';

// «Menjar» del caso real (diciembre de 2026): hecho el 5, 6, 9, 10, 11, 14, 15 y 16.
const dic = (...dias: number[]) => new Set(dias.map((d) => `2026-12-${String(d).padStart(2, '0')}`));
const D = (n: number) => `2026-12-${String(n).padStart(2, '0')}`;
const MENJAR = [5, 6, 9, 10, 11, 14, 15, 16];

describe('rachaActual(hechos, dia) y mejorRacha(hechos): tabla de contracts/README.md', () => {
  it('{14, 15, 16, 18} → racha 1 el 18 y mejor 3 (el 17 sin hacer corta la racha)', () => {
    const h = dic(14, 15, 16, 18);
    expect(rachaActual(h, D(18))).toBe(1);
    expect(mejorRacha(h)).toBe(3);
  });

  it('Menjar sin marcar hoy (18): racha 0 y mejor 3', () => {
    const h = dic(...MENJAR);
    expect(rachaActual(h, D(18))).toBe(0);
    expect(mejorRacha(h)).toBe(3);
  });

  it('Menjar visto desde Ayer (17), pendiente: el día de referencia pendiente no corta → 3', () => {
    expect(rachaActual(dic(...MENJAR), D(17))).toBe(3);
  });

  it('Menjar ∪ {17}: 4 en el 17 y 4 en el 18 (el 18 pendiente no corta)', () => {
    const h = dic(...MENJAR, 17);
    expect(rachaActual(h, D(17))).toBe(4);
    expect(rachaActual(h, D(18))).toBe(4);
  });

  it('Menjar ∪ {18} (el 17 sin hacer): 1 el 18 y mejor 3', () => {
    const h = dic(...MENJAR, 18);
    expect(rachaActual(h, D(18))).toBe(1);
    expect(mejorRacha(h)).toBe(3);
  });

  it('Menjar ∪ {17, 18}: 5 y 5', () => {
    const h = dic(...MENJAR, 17, 18);
    expect(rachaActual(h, D(18))).toBe(5);
    expect(mejorRacha(h)).toBe(5);
  });

  it('quitar el 17 de Menjar ∪ {17, 18}: la mejor racha baja a 3', () => {
    const h = dic(...MENJAR, 17, 18);
    expect(mejorRacha(h)).toBe(5);
    h.delete(D(17));
    expect(mejorRacha(h)).toBe(3);
    expect(rachaActual(h, D(18))).toBe(1);
  });

  it('conjunto vacío → 0 y 0', () => {
    expect(rachaActual(new Set(), D(18))).toBe(0);
    expect(mejorRacha(new Set())).toBe(0);
  });
});

describe('rachas: casos límite', () => {
  it('una racha de hace más de un año, la más larga, cuenta para la mejor (no hay ventana)', () => {
    const vieja = Array.from({ length: 30 }, (_, i) => {
      const d = new Date(Date.UTC(2025, 5, 1 + i));
      return d.toISOString().slice(0, 10);
    });
    const h = new Set([...vieja, '2026-12-17', '2026-12-18']);
    expect(mejorRacha(h)).toBe(30);
    expect(rachaActual(h, '2026-12-18')).toBe(2);
  });

  it('cambio de mes y de año: 31/12 → 01/01', () => {
    const h = new Set(['2026-12-30', '2026-12-31', '2027-01-01']);
    expect(rachaActual(h, '2027-01-01')).toBe(3);
    expect(rachaActual(h, '2027-01-02')).toBe(3);
    expect(rachaActual(h, '2027-01-03')).toBe(0);
    expect(mejorRacha(h)).toBe(3);
  });

  it('un día suelto hecho hoy cuenta 1; hecho ayer y hoy pendiente cuenta 1', () => {
    expect(rachaActual(new Set(['2026-12-18']), '2026-12-18')).toBe(1);
    expect(rachaActual(new Set(['2026-12-17']), '2026-12-18')).toBe(1);
  });

  it('M5 (FR-004): desarchivar con hueco → la racha empieza de nuevo y la mejor conserva lo anterior', () => {
    // Hecho 10–13 (4 días), archivado del 14 al 19 (sin marcar), desarchivado el 20 y marcado 20 y 21.
    const h = new Set(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-20', '2026-12-21']);
    expect(rachaActual(h, '2026-12-21')).toBe(2);
    expect(rachaActual(h, '2026-12-19')).toBe(0);
    expect(mejorRacha(h)).toBe(4);
  });
});

// Casos que estaban en tests/dates.test.ts (currentStreak y longestStreak) y se mudan aquí (T007).
describe('casos heredados de dates.test.ts', () => {
  it('racha: cuenta hasta hoy o, si hoy falta, hasta ayer', () => {
    const done = new Set(['2026-11-04', '2026-11-05', '2026-11-06']);
    expect(rachaActual(done, '2026-11-07')).toBe(3);
    expect(rachaActual(new Set([...done, '2026-11-07']), '2026-11-07')).toBe(4);
    expect(rachaActual(done, '2026-11-08')).toBe(0);
  });

  it('mejorRacha devuelve la racha más larga de días seguidos', () => {
    expect(mejorRacha(new Set())).toBe(0);
    expect(mejorRacha(new Set(['2026-11-05']))).toBe(1);
    expect(mejorRacha(new Set(['2026-10-31', '2026-11-01', '2026-11-02', '2026-11-04', '2026-11-05']))).toBe(3);
  });
});
