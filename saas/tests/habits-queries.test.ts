import { describe, expect, it } from 'vitest';
import { listHabitsConHechos, listHabitsDelDia } from '@/features/habits/queries';
import type { DB } from '@/lib/supabase/server';

type Fila = Record<string, unknown>;
type Llamada = { tabla: string; rango?: [number, number]; lte?: [string, string]; ordenes: string[]; in?: [string, unknown[]]; eq?: [string, unknown] };

/**
 * Doble de `db` con la cadena de supabase-js que usa la consulta: `from().select().is().lte().in()
 * .order().range()`. Aplica filtros, orden y rango como PostgREST, y **corta a 1000 filas** una
 * consulta sin `.range()` (`max_rows` de Supabase, research D2).
 */
function dobleDb(tablas: { habits: Fila[]; habit_logs: Fila[] }) {
  const llamadas: Llamada[] = [];
  const db = {
    from(tabla: 'habits' | 'habit_logs') {
      const ll: Llamada = { tabla, ordenes: [] };
      llamadas.push(ll);
      let isNull: string | null = null;
      const b = {
        select: () => b,
        is: (col: string) => ((isNull = col), b),
        lte: (col: string, v: string) => ((ll.lte = [col, v]), b),
        in: (col: string, v: unknown[]) => ((ll.in = [col, v]), b),
        eq: (col: string, v: unknown) => ((ll.eq = [col, v]), b),
        order: (col: string) => (ll.ordenes.push(col), b),
        range: (a: number, z: number) => ((ll.rango = [a, z]), b),
        then(ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) {
          let filas = [...tablas[tabla]];
          if (isNull) filas = filas.filter((f) => f[isNull!] === null || f[isNull!] === undefined);
          if (ll.lte) filas = filas.filter((f) => String(f[ll.lte![0]]) <= ll.lte![1]);
          if (ll.in) filas = filas.filter((f) => ll.in![1].includes(f[ll.in![0]]));
          if (ll.eq) filas = filas.filter((f) => f[ll.eq![0]] === ll.eq![1]);
          for (const col of [...ll.ordenes].reverse()) filas.sort((x, y) => (String(x[col]) < String(y[col]) ? -1 : String(x[col]) > String(y[col]) ? 1 : 0));
          filas = ll.rango ? filas.slice(ll.rango[0], ll.rango[1] + 1) : filas.slice(0, 1000);
          return Promise.resolve({ data: filas, error: null }).then(ok, ko);
        },
      };
      return b;
    },
  };
  return { db: db as unknown as DB, llamadas };
}

const habito = (id: string, position: number, extra: Fila = {}): Fila => ({
  id,
  user_id: 'u',
  name: id,
  description: null,
  position,
  created_at: `2026-01-0${position + 1}T00:00:00Z`,
  archived_at: null,
  ...extra,
});

/** `n` fechas distintas desde 2020-01-01, para el hábito dado. */
const fechas = (id: string, n: number, desde = Date.UTC(2020, 0, 1)): Fila[] =>
  Array.from({ length: n }, (_, i) => ({ habit_id: id, day: new Date(desde + i * 86_400_000).toISOString().slice(0, 10) }));

const logs = (llamadas: Llamada[]) => llamadas.filter((l) => l.tabla === 'habit_logs');

describe('listHabitsConHechos(db, hasta): todas las fechas, paginadas (research D2)', () => {
  it('2003 fechas en tres páginas (1000, 1000 y 3): todas llegan, ordenadas, y 3 llamadas a .range', async () => {
    const { db, llamadas } = dobleDb({ habits: [habito('a', 0), habito('b', 1)], habit_logs: [...fechas('a', 1500), ...fechas('b', 503)] });
    const r = await listHabitsConHechos(db, '2099-12-31');
    expect(r.map((h) => h.days.length)).toEqual([1500, 503]);
    for (const h of r) expect([...h.days]).toEqual([...h.days].sort());
    expect(logs(llamadas).map((l) => l.rango)).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('999 filas → una sola llamada', async () => {
    const { db, llamadas } = dobleDb({ habits: [habito('a', 0)], habit_logs: fechas('a', 999) });
    const [h] = await listHabitsConHechos(db, '2099-12-31');
    expect(h!.days).toHaveLength(999);
    expect(logs(llamadas)).toHaveLength(1);
  });

  it('exactamente 1000 filas → 2 llamadas (la segunda, vacía)', async () => {
    const { db, llamadas } = dobleDb({ habits: [habito('a', 0)], habit_logs: fechas('a', 1000) });
    const [h] = await listHabitsConHechos(db, '2099-12-31');
    expect(h!.days).toHaveLength(1000);
    expect(logs(llamadas).map((l) => l.rango)).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
  });

  it('sin hábitos → ninguna consulta a habit_logs', async () => {
    const { db, llamadas } = dobleDb({ habits: [], habit_logs: fechas('a', 5) });
    expect(await listHabitsConHechos(db, '2099-12-31')).toEqual([]);
    expect(logs(llamadas)).toHaveLength(0);
  });

  it('solo day <= hasta, y orden (habit_id, day)', async () => {
    const { db, llamadas } = dobleDb({ habits: [habito('a', 0)], habit_logs: [...fechas('a', 10, Date.UTC(2026, 11, 10))] });
    const [h] = await listHabitsConHechos(db, '2026-12-14');
    expect(h!.days).toEqual(['2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14']);
    const l = logs(llamadas)[0]!;
    expect(l.lte).toEqual(['day', '2026-12-14']);
    expect(l.ordenes).toEqual(['habit_id', 'day']);
  });

  it('por defecto solo los activos; el orden es el de listHabits (position, created_at)', async () => {
    const { db } = dobleDb({
      habits: [habito('b', 1), habito('a', 0), habito('z', 2, { archived_at: '2026-02-01T00:00:00Z' })],
      habit_logs: [...fechas('a', 2), ...fechas('z', 3)],
    });
    const r = await listHabitsConHechos(db, '2099-12-31');
    expect(r.map((h) => h.id)).toEqual(['a', 'b']);
  });

  it('M6: con { incluirArchivados: true } también los archivados, con sus fechas, paginadas igual', async () => {
    const { db, llamadas } = dobleDb({
      habits: [habito('a', 0), habito('z', 1, { archived_at: '2026-02-01T00:00:00Z' })],
      habit_logs: [...fechas('a', 600), ...fechas('z', 450)],
    });
    const r = await listHabitsConHechos(db, '2099-12-31', { incluirArchivados: true });
    expect(r.map((h) => [h.id, h.days.length, h.archived_at !== null])).toEqual([
      ['a', 600, false],
      ['z', 450, true],
    ]);
    expect(logs(llamadas)).toHaveLength(2); // 1050 filas: 1000 + 50
    expect(llamadas.find((l) => l.tabla === 'habit_logs')!.in?.[1]).toEqual(['a', 'z']);
  });
});


describe('008: listHabitsDelDia(db, dia, timezone) (research D9)', () => {
  const MADRID = 'Europe/Madrid';
  const h = (id: string, position: number, creado: string, extra: Fila = {}) => habito(id, position, { created_at: creado, ...extra });

  it('hechos: los que tienen marca ese día, archivados incluidos y marcados como archivado', async () => {
    const { db } = dobleDb({
      habits: [h('a', 0, '2026-01-01T10:00:00Z'), h('b', 1, '2026-01-01T10:00:00Z'), h('z', 2, '2026-01-01T10:00:00Z', { archived_at: '2026-12-10T10:00:00Z' })],
      habit_logs: [
        { habit_id: 'a', day: '2026-12-16' },
        { habit_id: 'z', day: '2026-12-16' },
        { habit_id: 'b', day: '2026-12-15' }, // otro día: no cuenta
      ],
    });
    const r = await listHabitsDelDia(db, '2026-12-16', MADRID);
    expect(r.hechos).toEqual([
      { id: 'a', name: 'a', archivado: false },
      { id: 'z', name: 'z', archivado: true },
    ]);
    expect(r.sinHacer).toEqual([{ id: 'b', name: 'b' }]);
  });

  it('sin hacer: solo los activos con alta anterior o igual a ese día; los archivados sin marca no salen', async () => {
    const { db } = dobleDb({
      habits: [
        h('antiguo', 0, '2026-01-01T10:00:00Z'),
        h('creado-ese-dia', 1, '2026-12-16T09:00:00Z'),
        h('creado-despues', 2, '2026-12-17T09:00:00Z'),
        h('archivado', 3, '2026-01-01T10:00:00Z', { archived_at: '2026-12-10T10:00:00Z' }),
      ],
      habit_logs: [],
    });
    const r = await listHabitsDelDia(db, '2026-12-16', MADRID);
    expect(r.hechos).toEqual([]);
    expect(r.sinHacer.map((x) => x.id)).toEqual(['antiguo', 'creado-ese-dia']);
  });

  it('el alta se pasa a la zona del perfil: creado a las 23:30 UTC del día anterior en Madrid es del día siguiente', async () => {
    const { db } = dobleDb({ habits: [h('noche', 0, '2026-12-15T23:30:00Z')], habit_logs: [] }); // 00:30 del 16 en Madrid
    expect((await listHabitsDelDia(db, '2026-12-15', MADRID)).sinHacer).toEqual([]);
    expect((await listHabitsDelDia(db, '2026-12-16', MADRID)).sinHacer.map((x) => x.id)).toEqual(['noche']);
    // Con otra zona (UTC) el mismo hábito es del día 15.
    expect((await listHabitsDelDia(db, '2026-12-15', 'UTC')).sinHacer.map((x) => x.id)).toEqual(['noche']);
  });

  it('orden por position y luego por created_at, en hechos y en sin hacer', async () => {
    const { db } = dobleDb({
      habits: [
        h('c', 1, '2026-01-03T10:00:00Z'),
        h('b', 1, '2026-01-02T10:00:00Z'),
        h('a', 0, '2026-01-05T10:00:00Z'),
        h('d', 2, '2026-01-01T10:00:00Z'),
      ],
      habit_logs: [
        { habit_id: 'd', day: '2026-12-16' },
        { habit_id: 'c', day: '2026-12-16' },
      ],
    });
    const r = await listHabitsDelDia(db, '2026-12-16', MADRID);
    expect(r.hechos.map((x) => x.id)).toEqual(['c', 'd']);
    expect(r.sinHacer.map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('lista: hechos y sin hacer juntos, en el orden de Hoy', async () => {
    const { db } = dobleDb({
      habits: [h('a', 0, '2026-01-01T10:00:00Z'), h('b', 1, '2026-01-01T10:00:00Z'), h('z', 2, '2026-01-01T10:00:00Z', { archived_at: '2026-12-10T10:00:00Z' })],
      habit_logs: [
        { habit_id: 'b', day: '2026-12-16' },
        { habit_id: 'z', day: '2026-12-16' },
      ],
    });
    const { lista } = await listHabitsDelDia(db, '2026-12-16', MADRID);
    expect(lista).toEqual([
      { id: 'a', name: 'a', archivado: false, hecho: false },
      { id: 'b', name: 'b', archivado: false, hecho: true },
      { id: 'z', name: 'z', archivado: true, hecho: true },
    ]);
  });

  it('dos lecturas, una por tabla, y los logs se piden solo de ese día', async () => {
    const { db, llamadas } = dobleDb({ habits: [h('a', 0, '2026-01-01T10:00:00Z')], habit_logs: [] });
    await listHabitsDelDia(db, '2026-12-16', MADRID);
    expect(llamadas.map((l) => l.tabla).sort()).toEqual(['habit_logs', 'habits']);
    expect(llamadas.find((l) => l.tabla === 'habit_logs')!.eq).toEqual(['day', '2026-12-16']);
  });
});
