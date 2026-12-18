// Cada fila de specs/007-vista-escritorio/contracts/rutas-diario.md es un caso de esta prueba.
import { describe, expect, it } from 'vitest';
import {
  hrefAnteriores,
  hrefDia,
  hrefEstaSemana,
  hrefSemana,
  resolverDiario,
} from '@/features/notes/rutas';

const HOY = '2026-12-16'; // miércoles
const LUNES = '2026-12-14';
const LUNES_PASADO = '2026-12-07';
const AYER = '2026-12-15';
const SEMANA_PASADA_DIA = '2026-12-09';
const MANANA = '2026-12-17';

describe('§1 normalización', () => {
  it('d inválido se ignora: la derecha es hoy', () => {
    const r = resolverDiario({ d: 'mañana' }, HOY);
    expect(r.escritorio.der).toBe(HOY);
    expect(r.movil).toEqual({ tipo: 'hoy' });
  });
  it('w inválido se ignora: la semana de la derecha', () => {
    const r = resolverDiario({ w: '2026-13-45', d: SEMANA_PASADA_DIA }, HOY);
    expect(r.escritorio.izq).toEqual({ tipo: 'semana', monday: LUNES_PASADO });
  });
  it('vista inválida se ignora', () => {
    expect(resolverDiario({ vista: 'otra' }, HOY).movil).toEqual({ tipo: 'hoy' });
  });
  it('una semana posterior a la actual se muestra como la actual', () => {
    const r = resolverDiario({ w: '2027-01-20' }, HOY);
    expect(r.escritorio.izq).toEqual({ tipo: 'semana', monday: LUNES });
    const f = resolverDiario({ d: '2027-01-20' }, HOY);
    expect(f.escritorio.izq).toEqual({ tipo: 'semana', monday: LUNES });
  });
});

describe('§2 vista del móvil, en orden', () => {
  it('1. vista=anteriores → lista (aunque haya d)', () => {
    expect(resolverDiario({ vista: 'anteriores' }, HOY).movil).toEqual({ tipo: 'anteriores' });
    expect(resolverDiario({ vista: 'anteriores', d: AYER }, HOY).movil).toEqual({ tipo: 'anteriores' });
  });
  it('2. d futuro → «Aún no ha llegado»', () => {
    expect(resolverDiario({ d: MANANA }, HOY).movil).toEqual({ tipo: 'futuro', day: MANANA });
  });
  it('3. d de una semana pasada → día fijo', () => {
    expect(resolverDiario({ d: SEMANA_PASADA_DIA }, HOY).movil).toEqual({ tipo: 'fijo', day: SEMANA_PASADA_DIA });
  });
  it('4. d de la semana en curso → día de la semana', () => {
    expect(resolverDiario({ d: AYER }, HOY).movil).toEqual({ tipo: 'dia-semana', day: AYER });
    expect(resolverDiario({ d: HOY }, HOY).movil).toEqual({ tipo: 'dia-semana', day: HOY });
  });
  it('5. w de una semana pasada → semana pasada', () => {
    expect(resolverDiario({ w: SEMANA_PASADA_DIA }, HOY).movil).toEqual({ tipo: 'semana-pasada', monday: LUNES_PASADO });
  });
  it('5/4. w pasado y d a la vez: manda el día (URL combinada del escritorio)', () => {
    expect(resolverDiario({ w: LUNES_PASADO, d: HOY }, HOY).movil).toEqual({ tipo: 'dia-semana', day: HOY });
    expect(resolverDiario({ w: LUNES_PASADO, d: SEMANA_PASADA_DIA }, HOY).movil).toEqual({ tipo: 'fijo', day: SEMANA_PASADA_DIA });
  });
  it('6. vista=semana, o w de la semana en curso o posterior → semana en curso', () => {
    expect(resolverDiario({ vista: 'semana' }, HOY).movil).toEqual({ tipo: 'semana-actual' });
    expect(resolverDiario({ w: LUNES }, HOY).movil).toEqual({ tipo: 'semana-actual' });
    expect(resolverDiario({ w: '2027-02-01' }, HOY).movil).toEqual({ tipo: 'semana-actual' });
  });
  it('7. nada → hoy', () => {
    expect(resolverDiario({}, HOY).movil).toEqual({ tipo: 'hoy' });
  });
});

describe('§3 vista de escritorio, las siete URL', () => {
  it('/notes', () => {
    expect(resolverDiario({}, HOY).escritorio).toEqual({ der: HOY, izq: { tipo: 'semana', monday: LUNES }, marcado: HOY });
  });
  it('/notes?d=<día>', () => {
    expect(resolverDiario({ d: AYER }, HOY).escritorio).toEqual({ der: AYER, izq: { tipo: 'semana', monday: LUNES }, marcado: AYER });
    expect(resolverDiario({ d: SEMANA_PASADA_DIA }, HOY).escritorio).toEqual({
      der: SEMANA_PASADA_DIA,
      izq: { tipo: 'semana', monday: LUNES_PASADO },
      marcado: SEMANA_PASADA_DIA,
    });
  });
  it('/notes?d=<día futuro>: la derecha es el futuro y no hay día marcado (los futuros no se listan)', () => {
    const e = resolverDiario({ d: MANANA }, HOY).escritorio;
    expect(e.der).toBe(MANANA);
    expect(e.izq).toEqual({ tipo: 'semana', monday: LUNES });
    expect(e.marcado).toBeNull();
  });
  it('/notes?vista=semana', () => {
    expect(resolverDiario({ vista: 'semana' }, HOY).escritorio).toEqual({ der: HOY, izq: { tipo: 'semana', monday: LUNES }, marcado: HOY });
  });
  it('/notes?w=<lunes>: hoy a la derecha; marcado solo si hoy está en esa semana', () => {
    expect(resolverDiario({ w: LUNES_PASADO }, HOY).escritorio).toEqual({
      der: HOY,
      izq: { tipo: 'semana', monday: LUNES_PASADO },
      marcado: null,
    });
    expect(resolverDiario({ w: LUNES }, HOY).escritorio.marcado).toBe(HOY);
  });
  it('/notes?vista=anteriores', () => {
    expect(resolverDiario({ vista: 'anteriores' }, HOY).escritorio).toEqual({ der: HOY, izq: { tipo: 'anteriores' }, marcado: null });
  });
  it('/notes?w=<lunes>&d=<día>: marcado solo si el día está en esa semana', () => {
    expect(resolverDiario({ w: LUNES_PASADO, d: SEMANA_PASADA_DIA }, HOY).escritorio).toEqual({
      der: SEMANA_PASADA_DIA,
      izq: { tipo: 'semana', monday: LUNES_PASADO },
      marcado: SEMANA_PASADA_DIA,
    });
    expect(resolverDiario({ w: LUNES_PASADO, d: HOY }, HOY).escritorio).toEqual({
      der: HOY,
      izq: { tipo: 'semana', monday: LUNES_PASADO },
      marcado: null,
    });
  });
  it('/notes?vista=anteriores&d=<día>', () => {
    expect(resolverDiario({ vista: 'anteriores', d: AYER }, HOY).escritorio).toEqual({ der: AYER, izq: { tipo: 'anteriores' }, marcado: null });
  });
});

describe('§4 enlaces del escritorio', () => {
  it('un día', () => expect(hrefDia(AYER)).toBe(`/notes?d=${AYER}`));
  it('una semana conserva el día de la derecha', () => expect(hrefSemana(LUNES_PASADO, HOY)).toBe(`/notes?w=${LUNES_PASADO}&d=${HOY}`));
  it('«Ver notas anteriores» conserva el día', () => expect(hrefAnteriores(AYER)).toBe(`/notes?vista=anteriores&d=${AYER}`));
  it('«‹ Esta semana» va a la semana actual conservando el día', () => {
    expect(hrefEstaSemana(SEMANA_PASADA_DIA, HOY)).toBe(`/notes?w=${LUNES}&d=${SEMANA_PASADA_DIA}`);
    expect(hrefEstaSemana(HOY, HOY)).toBe(`/notes?w=${LUNES}&d=${HOY}`);
  });
  it('los enlaces dan lo que se espera al resolverlos', () => {
    const r = resolverDiario({ w: LUNES, d: SEMANA_PASADA_DIA }, HOY);
    expect(r.escritorio).toEqual({ der: SEMANA_PASADA_DIA, izq: { tipo: 'semana', monday: LUNES }, marcado: null });
  });
});
