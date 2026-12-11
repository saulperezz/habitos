/**
 * Prueba la migración real contra Postgres (PGlite, en memoria) con un stub mínimo de Supabase
 * (esquema auth, auth.uid() y roles). Verifica restricciones, RLS entre usuarios e importación.
 */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { DB } from '@/lib/supabase/server';
import { createTask, deleteTask } from '@/features/tasks/queries';
import { createHabit, deleteHabit, listArchivedHabits } from '@/features/habits/queries';

const ALICE = '00000000-0000-4000-8000-00000000000a';
const BOB = '00000000-0000-4000-8000-00000000000b';

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}'::jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`;

let db: PGlite;

async function as<T>(uid: string | null, fn: () => Promise<T>): Promise<T> {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}`);
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? '']);
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STUB);
  const dir = join(__dirname, '..', 'supabase', 'migrations');
  for (const file of readdirSync(dir).sort()) {
    await db.exec(readFileSync(join(dir, file), 'utf8'));
  }
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values
    ($1, 'alice@example.com', '{"timezone":"America/Mexico_City"}'),
    ($2, 'bob@example.com', '{"timezone":"No/Existe"}')`, [ALICE, BOB]);
});

afterAll(async () => {
  await db?.close();
});

describe('perfiles', () => {
  it('se crean al registrarse, con zona horaria válida o la de por defecto', async () => {
    const { rows } = await db.query<{ id: string; timezone: string }>(
      'select id, timezone from public.profiles order by id');
    expect(rows).toEqual([
      { id: ALICE, timezone: 'America/Mexico_City' },
      { id: BOB, timezone: 'Europe/Madrid' },
    ]);
  });

  it('rechaza zonas horarias inválidas', async () => {
    await expect(as(ALICE, () => db.query(
      `update public.profiles set timezone = 'Marte/Olympus' where id = $1`, [ALICE])))
      .rejects.toThrow(/check constraint/);
  });
});

describe('RLS', () => {
  it('cada usuario solo ve y modifica lo suyo', async () => {
    const habitId = await as(ALICE, async () => {
      const r = await db.query<{ id: string }>(
        `insert into public.habits (name) values ('Leer') returning id`);
      return r.rows[0]!.id;
    });

    const bobSees = await as(BOB, () => db.query('select * from public.habits'));
    expect(bobSees.rows).toHaveLength(0);

    const bobUpdate = await as(BOB, () => db.query(
      `update public.habits set name = 'hackeado' where id = $1`, [habitId]));
    expect(bobUpdate.affectedRows).toBe(0);

    // Bob no puede crear filas a nombre de Alice…
    await expect(as(BOB, () => db.query(
      `insert into public.habits (user_id, name) values ($1, 'x')`, [ALICE])))
      .rejects.toThrow(/row-level security/);
    // …ni marcar el hábito de Alice como suyo (FK compuesta hábito+usuario).
    await expect(as(BOB, () => db.query(
      `insert into public.habit_logs (habit_id, day) values ($1, '2026-11-07')`, [habitId])))
      .rejects.toThrow();

    const aliceLog = await as(ALICE, () => db.query(
      `insert into public.habit_logs (habit_id, day) values ($1, '2026-11-07') returning user_id`, [habitId]));
    expect(aliceLog.rows).toEqual([{ user_id: ALICE }]);
  });

  it('los anónimos no leen nada', async () => {
    await expect(as(null, () => db.query('select * from public.habits'))).rejects.toThrow(/permission denied/);
  });
});

describe('restricciones', () => {
  it('valida longitudes y coherencia de tareas', async () => {
    await expect(as(ALICE, () => db.query(`insert into public.habits (name) values ('   ')`)))
      .rejects.toThrow(/check constraint/);
    await expect(as(ALICE, () => db.query(
      `insert into public.tasks (title, due_time) values ('Sin fecha', '10:00')`)))
      .rejects.toThrow(/tasks_time_needs_date/);
  });

  it('limita el número de hábitos por usuario', async () => {
    await as(BOB, async () => {
      for (let i = 0; i < 100; i++) await db.query(`insert into public.habits (name) values ($1)`, [`h${i}`]);
      await expect(db.query(`insert into public.habits (name) values ('101')`)).rejects.toThrow(/limit_exceeded/);
      await db.query('delete from public.habits');
    });
  });
});

/** Copia de la app original (sin `uuid`), con datos válidos e inválidos. */
const LEGACY_BACKUP = {
  app: 'mis-habitos',
  version: 2,
  exportado: '2026-11-01T10:00:00.000Z',
  datos: {
    habits: [
      { id: 1, name: 'Meditar', description: '10 min', history: { '2026-10-30': true, '2026-10-31': true, '2026-02-31': true, basura: true } },
      { id: 2, name: '  ', history: {} },
      { id: 3, name: 'Correr' },
    ],
    habitos_tareas: [
      { id: 1, titulo: 'Comprar pan', nota: '', fecha: '2026-11-02', hora: '09:30', hecha: false, creadaEn: 1761990000000 },
      { id: 2, titulo: 'Llamar', fecha: null, hora: '10:00', hecha: true, creadaEn: 1761990000000, hechaEn: 1761993600000 },
      { id: 3, titulo: '' },
    ],
    habitos_notas: { '2026-10-31': { texto: 'Buen día', editado: null }, mal: { texto: 'x' } },
  },
};

describe('import_legacy_backup', () => {
  const backup = LEGACY_BACKUP;

  it('importa hábitos, historial, tareas y notas ignorando lo inválido', async () => {
    const result = await as(BOB, () => db.query<{ r: Record<string, number> }>(
      'select public.import_legacy_backup($1::jsonb) as r', [JSON.stringify(backup)]));
    expect(result.rows[0]!.r).toEqual({ habits: 2, logs: 2, tasks: 2, notes: 1, notes_merged: 0, notes_too_long: 0, reviews: 0 });

    const tasks = await as(BOB, () => db.query<{ title: string; due_time: string | null; done: boolean }>(
      'select title, due_time, done_at is not null as done from public.tasks order by title'));
    expect(tasks.rows).toEqual([
      { title: 'Comprar pan', due_time: '09:30:00', done: false },
      { title: 'Llamar', due_time: null, done: true },
    ]);
  });

  it('rechaza archivos que no son copias', async () => {
    await expect(as(BOB, () => db.query('select public.import_legacy_backup($1::jsonb)', ['{"app":"otra"}'])))
      .rejects.toThrow(/invalid_backup/);
  });
});

describe('delete_account', () => {
  it('borra el usuario y todos sus datos en cascada', async () => {
    await as(BOB, () => db.query('select public.delete_account()'));
    const users = await db.query('select id from auth.users');
    expect(users.rows).toEqual([{ id: ALICE }]);
    const left = await db.query(`select count(*)::int as c from public.tasks where user_id = $1`, [BOB]);
    expect(left.rows).toEqual([{ c: 0 }]);
  });
});

describe('record_review_answer', () => {
  it('marca el hábito y fusiona respuestas de forma atómica', async () => {
    const r = await as(ALICE, async () => {
      const h = await db.query<{ id: string }>(`insert into public.habits (name) values ('Agua') returning id`);
      const id = h.rows[0]!.id;
      await db.query(`select public.record_review_answer('2026-11-06', $1, 'yes')`, [id]);
      const other = await db.query<{ id: string }>(`insert into public.habits (name) values ('Dormir') returning id`);
      await db.query(`select public.record_review_answer('2026-11-06', $1, 'no')`, [other.rows[0]!.id]);
      const logs = await db.query(`select 1 from public.habit_logs where habit_id = $1 and day = '2026-11-06'`, [id]);
      const s = await db.query<{ answers: Record<string, string> }>(`select answers from public.review_sessions where day = '2026-11-06'`);
      return { logs: logs.rows.length, answers: Object.values(s.rows[0]!.answers).sort() };
    });
    expect(r).toEqual({ logs: 1, answers: ['no', 'yes'] });
  });
});

describe('save_note', () => {
  const DEV_X = '00000000-0000-4000-8000-0000000000d1';
  const DEV_Y = '00000000-0000-4000-8000-0000000000d2';
  const OLD = '2000-01-01T00:00:00+00:00';
  const SEP = '\n\n— — —\n\n';
  type Saved = { outcome: string; note: { body: string; updated_at: string; last_device: string | null } | null };

  const save = (day: string, body: string, base: string | null, device: string | null) =>
    as(ALICE, async () => {
      const r = await db.query<{ r: Saved }>(
        'select public.save_note($1::date, $2, $3::timestamptz, $4::uuid) as r', [day, body, base, device]);
      return r.rows[0]!.r;
    });
  const row = (day: string) =>
    as(ALICE, async () => {
      const r = await db.query<{ body: string; last_device: string | null }>(
        'select body, last_device from public.notes where day = $1', [day]);
      return r.rows[0] ?? null;
    });

  it('inserta, actualiza y borra sin conflicto', async () => {
    const a = await save('2026-10-01', 'Hola', null, DEV_X);
    expect(a.outcome).toBe('saved');
    expect(a.note).toMatchObject({ body: 'Hola', last_device: DEV_X });

    const b = await save('2026-10-01', 'Hola mundo', a.note!.updated_at, DEV_Y);
    expect(b.outcome).toBe('saved');
    expect(await row('2026-10-01')).toEqual({ body: 'Hola mundo', last_device: DEV_Y });

    const c = await save('2026-10-01', '  \n ', b.note!.updated_at, DEV_Y);
    expect(c).toEqual({ outcome: 'deleted', note: null });
    expect(await row('2026-10-01')).toBeNull();

    expect(await save('2026-10-01', '', null, DEV_Y)).toEqual({ outcome: 'deleted', note: null });
  });

  it('el mismo dispositivo con base antigua no es conflicto', async () => {
    await save('2026-10-02', 'uno', null, DEV_X);
    const r = await save('2026-10-02', 'uno dos', OLD, DEV_X);
    expect(r.outcome).toBe('saved');
    expect((await row('2026-10-02'))!.body).toBe('uno dos');
  });

  it('une los textos si cambió en otro dispositivo', async () => {
    await save('2026-10-03', 'B', null, DEV_Y);
    const r = await save('2026-10-03', 'A', OLD, DEV_X);
    expect(r.outcome).toBe('merged');
    expect(await row('2026-10-03')).toEqual({ body: `B${SEP}A`, last_device: null });
  });

  it('un reintento de la misma unión no la sobrescribe ni la duplica', async () => {
    // X une su texto, pero la respuesta se pierde y X reintenta con su versión antigua.
    await save('2026-10-10', 'B', null, DEV_Y);
    expect((await save('2026-10-10', 'A', OLD, DEV_X)).outcome).toBe('merged');
    const retry = await save('2026-10-10', 'A', OLD, DEV_X);
    expect(retry.outcome).toBe('kept');
    expect((await row('2026-10-10'))!.body).toBe(`B${SEP}A`);
    // Con la versión nueva, X sigue escribiendo con normalidad.
    const next = await save('2026-10-10', `B${SEP}A y más`, retry.note!.updated_at, DEV_X);
    expect(next.outcome).toBe('saved');
  });

  it('conserva la versión del servidor si el texto es vacío o idéntico', async () => {
    await save('2026-10-04', 'B', null, DEV_Y);
    expect((await save('2026-10-04', '', OLD, DEV_X)).outcome).toBe('kept');
    expect((await save('2026-10-04', 'B', OLD, DEV_X)).outcome).toBe('kept');
    expect(await row('2026-10-04')).toEqual({ body: 'B', last_device: DEV_Y });
  });

  it('no escribe si la unión supera 10 000 caracteres', async () => {
    await save('2026-10-05', 'x'.repeat(6000), null, DEV_Y);
    const r = await save('2026-10-05', 'y'.repeat(6000), OLD, DEV_X);
    expect(r.outcome).toBe('too_long');
    expect((await row('2026-10-05'))!.body).toBe('x'.repeat(6000));
  });

  it('sin dispositivo deja last_device nulo y siempre detecta conflicto', async () => {
    const a = await save('2026-10-06', 'api', null, null);
    expect(a.note!.last_device).toBeNull();
    expect((await save('2026-10-06', 'otra api', OLD, null)).outcome).toBe('merged');
  });

  it('una escritura directa (saveNote) borra la marca de dispositivo', async () => {
    await save('2026-10-07', 'de X', null, DEV_X);
    await as(ALICE, () => db.query(
      `insert into public.notes (day, body, last_device) values ('2026-10-07', 'externa', null)
       on conflict (user_id, day) do update set body = excluded.body, last_device = null`));
    expect(await row('2026-10-07')).toEqual({ body: 'externa', last_device: null });
    const r = await save('2026-10-07', 'reintento de X', OLD, DEV_X);
    expect(r.outcome).toBe('merged');
  });

  it('la importación une la nota y borra la marca de dispositivo', async () => {
    await save('2026-10-08', 'de X', null, DEV_X);
    const backup = { app: 'mis-habitos', datos: { habits: [], habitos_notas: { '2026-10-08': { texto: 'importada' } } } };
    const imp = await as(ALICE, () => db.query<{ r: Record<string, number> }>(
      'select public.import_legacy_backup($1::jsonb) as r', [JSON.stringify(backup)]));
    expect(imp.rows[0]!.r).toMatchObject({ habits: 0, logs: 0, tasks: 0, notes: 0, notes_merged: 1 });
    expect(await row('2026-10-08')).toEqual({ body: `de X${SEP}importada`, last_device: null });
    expect((await save('2026-10-08', 'reintento de X', OLD, DEV_X)).outcome).toBe('merged');
  });

  it('respeta RLS y no la pueden ejecutar los anónimos', async () => {
    await save('2026-10-09', 'privada', null, DEV_X);
    const otherId = '00000000-0000-4000-8000-00000000000c';
    await db.query(`insert into auth.users (id, email) values ($1, 'carol@example.com')`, [otherId]);
    const r = await as(otherId, () => db.query<{ r: Saved }>(
      `select public.save_note('2026-10-09', 'mía', null, null) as r`));
    expect(r.rows[0]!.r.outcome).toBe('saved');
    expect((await row('2026-10-09'))!.body).toBe('privada');
    await expect(as(null, () => db.query(`select public.save_note('2026-10-09', 'x', null, null)`)))
      .rejects.toThrow(/permission denied/);
  });
});

// ---------------------------------------------------------------------------------------------
// Copia de seguridad (003): exportar, reimportar sin duplicar e ida y vuelta entre cuentas.
// Usuarios propios para no depender de lo que han dejado las pruebas anteriores.
// ---------------------------------------------------------------------------------------------

const ANA = '00000000-0000-4000-8000-0000000000a1'; // cuenta con datos (la «ALICE» de las tareas)
const BEA = '00000000-0000-4000-8000-0000000000b1'; // otra cuenta para comprobar RLS
const CAROL = '00000000-0000-4000-8000-0000000000c1'; // cuenta vacía para la ida y vuelta
const DAVE = '00000000-0000-4000-8000-0000000000d4'; // usuario B de la prueba entre cuentas
const EVA = '00000000-0000-4000-8000-0000000000e1'; // copia de la app original importada dos veces
const FRAN = '00000000-0000-4000-8000-0000000000f1'; // nombres, uuid inválido y configuración
const GIL = '00000000-0000-4000-8000-0000000000f2'; // límite de hábitos

const SEPARATOR = '\n\n— — —\n\n';
const STRANGER = '00000000-0000-4000-8000-00000000ffff';

type CopyHabit = {
  id: number;
  uuid: string;
  name: string;
  description: string;
  history: Record<string, boolean>;
  position: number;
  archivadoEn?: string;
};
type CopyTask = {
  id: number;
  uuid: string;
  titulo: string;
  nota: string;
  fecha: string | null;
  hora: string | null;
  hecha: boolean;
  hechaEn: number | null;
  creadaEn: number;
};
type CopyReview = { fecha: string; respuestas: Record<string, string>; completado: boolean; completadoEn: string | null };
type Backup = {
  app: string;
  version: number;
  exportado: string;
  datos: {
    habits: CopyHabit[];
    habitos_archivados: CopyHabit[];
    habitos_tareas: CopyTask[];
    habitos_notas: Record<string, { texto: string; editado: string }>;
    habitos_repaso: (Omit<CopyReview, 'completadoEn'> & { version: number; avisoCanceladoEnviado: boolean }) | null;
    repasos: CopyReview[];
    habitos_config: { repasoActivo: boolean; hora: string };
  };
};
type Counts = {
  habits: number;
  logs: number;
  tasks: number;
  notes: number;
  notes_merged: number;
  notes_too_long: number;
  reviews: number;
};
const ZERO: Counts = { habits: 0, logs: 0, tasks: 0, notes: 0, notes_merged: 0, notes_too_long: 0, reviews: 0 };

const exportAs = (uid: string) =>
  as(uid, async () => (await db.query<{ r: Backup }>('select public.export_backup() as r')).rows[0]!.r);
const importAs = (uid: string, backup: unknown) =>
  as(uid, async () =>
    (await db.query<{ r: Counts }>('select public.import_legacy_backup($1::jsonb) as r', [JSON.stringify(backup)])).rows[0]!.r);
async function sql<T = Record<string, unknown>>(uid: string, text: string, params: unknown[] = []): Promise<T[]> {
  return as(uid, async () => (await db.query<T>(text, params)).rows);
}
const count = async (uid: string, table: string) =>
  (await sql<{ c: number }>(uid, `select count(*)::int as c from public.${table}`))[0]!.c;

/** Contenido comparable de una cuenta, sin identificadores (tiempos truncados a milisegundos). */
async function snapshot(uid: string) {
  const ms = (col: string) => `floor(extract(epoch from ${col}) * 1000)::bigint`;
  return {
    habits: await sql(uid, `
      select name, coalesce(description, '') as description, archived_at is not null as archived,
             case when archived_at is null
                  then row_number() over (partition by archived_at is null order by position, created_at)
                  else position end as pos,
             ${ms('archived_at')} as archived_ms
        from public.habits order by archived, pos, name`),
    logs: await sql(uid, `
      select h.name, l.day::text as day from public.habit_logs l join public.habits h on h.id = l.habit_id
       order by 1, 2`),
    tasks: await sql(uid, `
      select title, note, due_date::text as due_date, to_char(due_time, 'HH24:MI') as due_time,
             ${ms('done_at')} as done_ms, ${ms('created_at')} as created_ms
        from public.tasks order by created_ms, title`),
    notes: await sql(uid, 'select day::text as day, body from public.notes order by day'),
    reviews: await sql(uid, `
      select r.day::text as day, ${ms('r.completed_at')} as completed_ms,
             (select coalesce(jsonb_object_agg(h.name, a.value), '{}'::jsonb)
                from jsonb_each(r.answers) a join public.habits h on h.id::text = a.key) as answers
        from public.review_sessions r order by r.day`),
    profile: await sql(uid, `select review_enabled, to_char(review_time, 'HH24:MI') as review_time from public.profiles`),
  };
}

async function seedBackupUsers() {
  await db.query(
    `insert into auth.users (id, email) values ($1, 'ana@x'), ($2, 'bea@x'), ($3, 'carol@x'), ($4, 'dave@x'),
       ($5, 'eva@x'), ($6, 'fran@x'), ($7, 'gil@x')`,
    [ANA, BEA, CAROL, DAVE, EVA, FRAN, GIL],
  );
  await as(ANA, async () => {
    const habit = async (name: string, position: number, description: string | null = null, archivedAt: string | null = null) =>
      (await db.query<{ id: string }>(
        'insert into public.habits (name, position, description, archived_at) values ($1, $2, $3, $4) returning id',
        [name, position, description, archivedAt])).rows[0]!.id;
    const leer = await habit('Leer', 0);
    const correr = await habit('Correr', 5, '5 km');
    const meditar = await habit('Meditar', 9);
    const piano = await habit('Piano', 2, 'escalas', '2026-09-01T10:00:00.123456Z');
    const logs: [string, string][] = [
      [leer, '2026-11-01'], [leer, '2026-11-02'], [correr, '2026-11-01'], [meditar, '2026-11-03'], [piano, '2026-08-30'],
    ];
    for (const [id, day] of logs) {
      await db.query('insert into public.habit_logs (habit_id, day) values ($1, $2)', [id, day]);
    }
    await db.query(`insert into public.tasks (title, note, due_date, due_time, done_at, created_at) values
      ('Comprar pan', 'integral', '2026-11-12', '09:30', null, '2026-11-01T08:00:00.123456Z'),
      ('Llamar', null, '2026-11-02', null, '2026-11-02T10:00:00.500789Z', '2026-11-01T09:00:00Z'),
      ('Algún día', null, null, null, null, '2026-11-01T10:00:00.999999Z')`);
    await db.query(`insert into public.notes (day, body) values ('2026-11-01', 'Día bueno'), ('2026-11-02', 'Otro día')`);
    await db.query(
      `insert into public.review_sessions (day, answers, completed_at) values
        ('2026-11-01', jsonb_build_object($1::text, 'yes', $2::text, 'no', $3::text, 'yes'), '2026-11-01T22:05:00Z'),
        ('2026-11-02', jsonb_build_object($1::text, 'yes'), null)`,
      [leer, correr, STRANGER]);
    await db.query(`update public.profiles set review_enabled = false, review_time = '21:30'`);
  });
}

describe('export_backup', () => {
  beforeAll(seedBackupUsers);

  it('exporta todos los datos con el formato de la app original', async () => {
    const b = await exportAs(ANA);
    expect(b.app).toBe('mis-habitos');
    expect(b.version).toBe(2);
    expect(Number.isNaN(Date.parse(b.exportado))).toBe(false);

    const d = b.datos;
    expect(d.habits.map((h) => [h.name, h.position, h.description])).toEqual([
      ['Leer', 0, ''], ['Correr', 1, '5 km'], ['Meditar', 2, ''],
    ]);
    expect(d.habitos_archivados).toHaveLength(1);
    expect(d.habitos_archivados[0]).toMatchObject({ name: 'Piano', description: 'escalas', position: 2, history: { '2026-08-30': true } });
    expect(Date.parse(d.habitos_archivados[0]!.archivadoEn!)).toBe(Date.parse('2026-09-01T10:00:00.123Z'));

    const allHabits = [...d.habits, ...d.habitos_archivados];
    expect(new Set(allHabits.map((h) => h.id)).size).toBe(4);
    expect(allHabits.every((h) => Number.isSafeInteger(h.id))).toBe(true);
    const realHabits = await sql<{ id: string; name: string }>(ANA, 'select id, name from public.habits');
    for (const h of allHabits) expect(realHabits.find((r) => r.id === h.uuid)?.name).toBe(h.name);
    expect(d.habits[0]!.history).toEqual({ '2026-11-01': true, '2026-11-02': true });

    const tasks = Object.fromEntries(d.habitos_tareas.map((t) => [t.titulo, t]));
    expect(new Set(d.habitos_tareas.map((t) => t.id)).size).toBe(3);
    expect(tasks['Comprar pan']).toMatchObject({
      nota: 'integral', fecha: '2026-11-12', hora: '09:30', hecha: false, hechaEn: null,
      creadaEn: Date.parse('2026-11-01T08:00:00.123Z'),
    });
    expect(tasks['Llamar']).toMatchObject({ nota: '', fecha: '2026-11-02', hora: null, hecha: true, hechaEn: Date.parse('2026-11-02T10:00:00.500Z') });
    expect(tasks['Algún día']).toMatchObject({ fecha: null, hora: null, creadaEn: Date.parse('2026-11-01T10:00:00.999Z') });
    const realTasks = await sql<{ id: string }>(ANA, 'select id from public.tasks');
    expect(d.habitos_tareas.map((t) => t.uuid).sort()).toEqual(realTasks.map((t) => t.id).sort());

    expect(Object.keys(d.habitos_notas).sort()).toEqual(['2026-11-01', '2026-11-02']);
    expect(d.habitos_notas['2026-11-01']!.texto).toBe('Día bueno');
    expect(Number.isNaN(Date.parse(d.habitos_notas['2026-11-01']!.editado))).toBe(false);

    const leerId = String(d.habits[0]!.id);
    const correrId = String(d.habits[1]!.id);
    expect(d.repasos).toHaveLength(2);
    expect(d.repasos[0]).toEqual({
      fecha: '2026-11-01', respuestas: { [leerId]: 'si', [correrId]: 'no' }, completado: true, completadoEn: expect.any(String),
    });
    expect(Date.parse(d.repasos[0]!.completadoEn!)).toBe(Date.parse('2026-11-01T22:05:00Z'));
    expect(d.repasos[1]).toEqual({ fecha: '2026-11-02', respuestas: { [leerId]: 'si' }, completado: false, completadoEn: null });
    expect(d.habitos_repaso).toEqual({
      version: 1, fecha: '2026-11-02', respuestas: { [leerId]: 'si' }, completado: false, avisoCanceladoEnviado: false,
    });
    expect(JSON.stringify(b)).not.toContain(STRANGER);

    expect(d.habitos_config).toEqual({ repasoActivo: false, hora: '21:30' });
  });

  it('la copia pasa la validación de la app original', async () => {
    const b = await exportAs(ANA);
    // Mismas comprobaciones que validarCopia() de index.html.
    expect(b.app === 'mis-habitos' && typeof b.version === 'number' && b.version <= 2).toBe(true);
    expect(Array.isArray(b.datos.habits) && Array.isArray(b.datos.habitos_tareas)).toBe(true);
    expect(b.datos.habits.every((h) => typeof h.name === 'string' && typeof h.history === 'object' && h.history !== null)).toBe(true);
    expect(b.datos.habitos_tareas.every((t) => typeof t.titulo === 'string')).toBe(true);
    // Los id se usan sin comillas en los onclick de la app original.
    expect([...b.datos.habits, ...b.datos.habitos_tareas].every((x) => Number.isSafeInteger(x.id))).toBe(true);
    expect(b.datos.habits.some((h) => h.name === 'Piano')).toBe(false);
    expect(b.datos.habitos_config.hora).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
  });

  it('una cuenta sin datos exporta listas vacías y su configuración', async () => {
    const b = await exportAs(BEA);
    expect(b.datos).toEqual({
      habits: [], habitos_archivados: [], habitos_tareas: [], habitos_notas: {},
      habitos_repaso: null, repasos: [], habitos_config: { repasoActivo: true, hora: '22:00' },
    });
  });

  it('respeta RLS y no la pueden ejecutar los anónimos', async () => {
    expect(JSON.stringify(await exportAs(BEA))).not.toContain('Leer');
    await expect(as(null, () => db.query('select public.export_backup()'))).rejects.toThrow(/permission denied/);
  });

  it('mark_backup_exported usa el reloj de Postgres y solo toca el propio perfil', async () => {
    const before = (await db.query<{ t: string }>('select clock_timestamp()::text as t')).rows[0]!.t;
    await as(ANA, () => db.query('select public.mark_backup_exported()'));
    const after = (await db.query<{ t: string }>('select clock_timestamp()::text as t')).rows[0]!.t;
    const r = await db.query<{ ok: boolean }>(
      'select last_exported_at between $1::timestamptz and $2::timestamptz as ok from public.profiles where id = $3',
      [before, after, ANA]);
    expect(r.rows).toEqual([{ ok: true }]);
    const bea = await db.query('select last_exported_at from public.profiles where id = $1', [BEA]);
    expect(bea.rows).toEqual([{ last_exported_at: null }]);
    await expect(as(null, () => db.query('select public.mark_backup_exported()'))).rejects.toThrow(/permission denied/);
  });
});

describe('copia: ida y vuelta', () => {
  let copy: Backup;

  beforeAll(async () => {
    copy = await exportAs(ANA);
  });

  it('exportar → importar en un usuario nuevo deja los mismos datos', async () => {
    const r = await importAs(CAROL, copy);
    expect(r).toEqual({ habits: 4, logs: 5, tasks: 3, notes: 2, notes_merged: 0, notes_too_long: 0, reviews: 2 });
    expect(await snapshot(CAROL)).toEqual(await snapshot(ANA));
    expect(await sql(CAROL, 'select last_device from public.notes where last_device is not null')).toEqual([]);
  });

  it('importar dos veces la propia copia no duplica nada', async () => {
    const before = await snapshot(ANA);
    expect(await importAs(ANA, copy)).toEqual(ZERO);
    expect(await importAs(ANA, copy)).toEqual(ZERO);
    expect(await snapshot(ANA)).toEqual(before);
  });

  it('exportar en A → importar en B dos veces: sin errores ni duplicados', async () => {
    const anaBefore = await snapshot(ANA);
    expect(await importAs(DAVE, copy)).toMatchObject({ habits: 4, tasks: 3, notes: 2, reviews: 2 });
    const uuids = new Set(
      [...copy.datos.habits, ...copy.datos.habitos_archivados, ...copy.datos.habitos_tareas].map((x) => x.uuid),
    );
    const daveIds = [
      ...(await sql<{ id: string }>(DAVE, 'select id from public.habits')),
      ...(await sql<{ id: string }>(DAVE, 'select id from public.tasks')),
    ];
    expect(daveIds).toHaveLength(7);
    expect(daveIds.some((x) => uuids.has(x.id))).toBe(false);
    expect(await snapshot(ANA)).toEqual(anaBefore);
    expect(await importAs(DAVE, copy)).toEqual(ZERO);
    expect(await count(DAVE, 'habits')).toBe(4);
    expect(await count(DAVE, 'tasks')).toBe(3);
  });

  it('una copia de la app original importada dos veces no duplica nada', async () => {
    expect(await importAs(EVA, LEGACY_BACKUP)).toMatchObject({ habits: 2, logs: 2, tasks: 2, notes: 1 });
    expect(await importAs(EVA, LEGACY_BACKUP)).toEqual(ZERO);
    expect(await count(EVA, 'habits')).toBe(2);
    expect(await count(EVA, 'tasks')).toBe(2);
  });

  it('une una nota con otro texto y no la vuelve a unir', async () => {
    await sql(ANA, `update public.notes set body = 'Cambiado' where day = '2026-11-01'`);
    expect(await importAs(ANA, copy)).toEqual({ ...ZERO, notes_merged: 1 });
    expect(await sql(ANA, `select body, last_device from public.notes where day = '2026-11-01'`))
      .toEqual([{ body: `Cambiado${SEPARATOR}Día bueno`, last_device: null }]);
    expect(await importAs(ANA, copy)).toEqual(ZERO);
  });

  it('no une si el resultado supera 10 000 caracteres', async () => {
    const long = 'z'.repeat(9995);
    await sql(ANA, `update public.notes set body = $1 where day = '2026-11-02'`, [long]);
    expect(await importAs(ANA, copy)).toEqual({ ...ZERO, notes_too_long: 1 });
    expect(await sql(ANA, `select body from public.notes where day = '2026-11-02'`)).toEqual([{ body: long }]);
    await sql(ANA, `update public.notes set body = 'Otro día' where day = '2026-11-02'`);
  });

  it('reconoce por uuid un hábito renombrado o archivado después de exportar', async () => {
    const archivedAt = '2026-11-05T12:00:00.000Z';
    await sql(ANA, `update public.habits set name = 'Lectura' where name = 'Leer'`);
    await sql(ANA, `update public.habits set archived_at = $1 where name = 'Meditar'`, [archivedAt]);
    await sql(ANA, `delete from public.habit_logs l using public.habits h where h.id = l.habit_id and h.name = 'Meditar'`);

    expect(await importAs(ANA, copy)).toEqual({ ...ZERO, logs: 1 });
    expect(await sql(ANA, `select name from public.habits where name in ('Leer', 'Lectura')`)).toEqual([{ name: 'Lectura' }]);
    const meditar = await sql(ANA, `
      select h.archived_at = $1::timestamptz as archived,
             (select count(*)::int from public.habit_logs l where l.habit_id = h.id) as logs
        from public.habits h where h.name = 'Meditar'`, [archivedAt]);
    expect(meditar).toEqual([{ archived: true, logs: 1 }]);
    expect(await count(ANA, 'habits')).toBe(4);
  });

  it('reconoce por nombre sin distinguir mayúsculas ni espacios y trata un uuid inválido como ausente', async () => {
    await sql(FRAN, `insert into public.habits (name) values ('leer ')`);
    const legacy = { app: 'mis-habitos', version: 2, datos: { habits: [{ id: 1, name: 'Leer', history: { '2026-11-01': true } }] } };
    expect(await importAs(FRAN, legacy)).toEqual({ ...ZERO, logs: 1 });
    const bad = { app: 'mis-habitos', version: 2, datos: { habits: [{ id: 1, uuid: 'no-es-uuid', name: 'Nuevo' }] } };
    expect(await importAs(FRAN, bad)).toEqual({ ...ZERO, habits: 1 });
    expect(await count(FRAN, 'habits')).toBe(2);
  });

  it('rechaza una copia de una versión más nueva', async () => {
    await expect(importAs(FRAN, { app: 'mis-habitos', version: 3, datos: { habits: [] } })).rejects.toThrow(/invalid_backup/);
  });

  it('si se supera el límite de hábitos no importa nada', async () => {
    await as(GIL, async () => {
      for (let i = 0; i < 99; i++) await db.query('insert into public.habits (name) values ($1)', [`h${i}`]);
    });
    const big = {
      app: 'mis-habitos',
      version: 2,
      datos: {
        habits: [{ id: 1, name: 'Nuevo 1', history: { '2026-11-01': true } }, { id: 2, name: 'Nuevo 2' }],
        habitos_tareas: [{ id: 1, titulo: 'Tarea', creadaEn: 1761990000000 }],
      },
    };
    await expect(importAs(GIL, big)).rejects.toThrow(/limit_exceeded/);
    expect(await count(GIL, 'habits')).toBe(99);
    expect(await count(GIL, 'habit_logs')).toBe(0);
    expect(await count(GIL, 'tasks')).toBe(0);
  });

  it('aplica la configuración del repaso e ignora una hora inválida', async () => {
    const cfg = (repasoActivo: boolean, hora: string) =>
      ({ app: 'mis-habitos', version: 2, datos: { habits: [], habitos_config: { repasoActivo, hora } } });
    const read = () => sql(FRAN, `select review_enabled, to_char(review_time, 'HH24:MI') as t from public.profiles`);
    await importAs(FRAN, cfg(false, '07:15'));
    expect(await read()).toEqual([{ review_enabled: false, t: '07:15' }]);
    await importAs(FRAN, cfg(true, '25:00'));
    expect(await read()).toEqual([{ review_enabled: true, t: '07:15' }]);
  });
});

// ───────────────────────────── avisos push (spec 004) ─────────────────────────────

const PUSH_A = '00000000-0000-4000-8000-0000000004a1'; // registra y luego cede su dispositivo
const PUSH_B = '00000000-0000-4000-8000-0000000004b1'; // se queda el dispositivo de A
const PUSH_C = '00000000-0000-4000-8000-0000000004c1'; // límite de 10 y borrado de cuenta
const P256DH = `B${'A'.repeat(86)}`; // 65 bytes en base64url sin relleno
const AUTH = 'A'.repeat(22); // 16 bytes en base64url sin relleno
const endpoint = (n: string | number) => `https://fcm.googleapis.com/fcm/send/dispositivo-${n}`;

const register = (uid: string, ep: string, p256dh = P256DH, auth = AUTH) =>
  as(uid, () => db.query('select public.register_push_subscription($1, $2, $3)', [ep, p256dh, auth]));

const pushRows = async (uid: string) =>
  (await as(uid, () => db.query<{ endpoint: string; p256dh: string }>(
    'select endpoint, p256dh from public.push_subscriptions order by endpoint'))).rows;

const reminderDay = async (uid: string) =>
  (await db.query<{ d: string | null }>(
    `select to_char(last_reminder_day, 'YYYY-MM-DD') as d from public.profiles where id = $1`, [uid])).rows[0]!.d;

describe('avisos push: registro', () => {
  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email) values ($1, 'pa@x'), ($2, 'pb@x'), ($3, 'pc@x')`,
      [PUSH_A, PUSH_B, PUSH_C]);
    // Hora futura por defecto para que registrar no marque el aviso de hoy (salvo en la prueba de D4).
    await db.query(`update public.profiles set review_time = '23:59' where id = any($1)`, [[PUSH_A, PUSH_B, PUSH_C]]);
  });

  it('registra un dispositivo y al repetirlo actualiza las claves sin duplicar', async () => {
    await register(PUSH_A, endpoint('a'));
    expect(await pushRows(PUSH_A)).toEqual([{ endpoint: endpoint('a'), p256dh: P256DH }]);
    const otherKey = `B${'Q'.repeat(86)}`;
    await register(PUSH_A, endpoint('a'), otherKey);
    expect(await pushRows(PUSH_A)).toEqual([{ endpoint: endpoint('a'), p256dh: otherKey }]);
  });

  it('el mismo dispositivo pasa a la última cuenta que lo activa (FR-006)', async () => {
    await register(PUSH_B, endpoint('a'));
    expect(await pushRows(PUSH_A)).toEqual([]);
    expect((await pushRows(PUSH_B)).map((r) => r.endpoint)).toEqual([endpoint('a')]);
  });

  it('rechaza hosts no permitidos y claves mal formadas', async () => {
    await expect(register(PUSH_A, 'https://evil.com/x')).rejects.toThrow(/invalid_push_subscription/);
    await expect(register(PUSH_A, 'http://fcm.googleapis.com/x')).rejects.toThrow(/invalid_push_subscription/);
    await expect(register(PUSH_A, endpoint('k'), 'no válida')).rejects.toThrow(/invalid_push_subscription/);
    await expect(register(PUSH_A, endpoint('k'), P256DH, 'corta')).rejects.toThrow(/invalid_push_subscription/);
    // Tampoco se cuelan escribiendo directamente en la tabla (restricciones en SQL).
    await expect(as(PUSH_A, () => db.query(
      `insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://evil.com/x', $1, $2)`,
      [P256DH, AUTH]))).rejects.toThrow(/check constraint/);
    expect(await pushRows(PUSH_A)).toEqual([]);
  });

  it('admite como mucho 10 dispositivos por cuenta (FR-007)', async () => {
    for (let i = 0; i < 10; i++) await register(PUSH_C, endpoint(`c${i}`));
    await expect(register(PUSH_C, endpoint('c10'))).rejects.toThrow(/limit_exceeded/);
    // Volver a registrar uno que ya tiene no cuenta como nuevo.
    await register(PUSH_C, endpoint('c3'));
    expect(await pushRows(PUSH_C)).toHaveLength(10);
  });

  it('los anónimos no pueden registrar', async () => {
    await expect(as(null, () => db.query('select public.register_push_subscription($1, $2, $3)',
      [endpoint('anon'), P256DH, AUTH]))).rejects.toThrow(/permission denied/);
  });

  it('activar cuando ya pasó la hora de hoy deja el primer aviso para mañana (research D4)', async () => {
    await db.query(`update public.profiles set review_time = '00:00', last_reminder_day = null where id = $1`, [PUSH_A]);
    await register(PUSH_A, endpoint('d4'));
    const today = (await db.query<{ d: string }>(
      `select to_char((now() at time zone timezone)::date, 'YYYY-MM-DD') as d from public.profiles where id = $1`,
      [PUSH_A])).rows[0]!.d;
    expect(await reminderDay(PUSH_A)).toBe(today);

    // Con la hora aún por llegar no se toca (se omite si quedan menos de 2 h para medianoche).
    const late = (await db.query<{ late: boolean }>(
      `select (now() at time zone timezone)::time >= '22:00' as late from public.profiles where id = $1`, [PUSH_B])).rows[0]!.late;
    if (!late) {
      await db.query(`update public.profiles
        set review_time = ((now() at time zone timezone) + interval '2 hours')::time, last_reminder_day = null
        where id = $1`, [PUSH_B]);
      await register(PUSH_B, endpoint('d4-b'));
      expect(await reminderDay(PUSH_B)).toBeNull();
    }
  });

  it('borrar la cuenta borra sus dispositivos (FR-021)', async () => {
    await as(PUSH_C, () => db.query('select public.delete_account()'));
    const left = await db.query<{ c: number }>(
      'select count(*)::int as c from public.push_subscriptions where user_id = $1', [PUSH_C]);
    expect(left.rows[0]!.c).toBe(0);
  });
});

const SEND_U = '00000000-0000-4000-8000-0000000005a1'; // Europe/Madrid, repaso a las 22:00, 2 dispositivos
const SEND_V = '00000000-0000-4000-8000-0000000005b1'; // tiene hábito pero ningún dispositivo

type Claimed = { user_id: string; day: string; subscription_id: string; endpoint: string };

async function asSender<T>(fn: () => Promise<T>): Promise<T> {
  await db.exec('set role reminder_sender');
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}

/** Reclama como el cron en el instante `at` (UTC) y devuelve solo las filas de los usuarios de esta prueba. */
const claim = async (at: string) =>
  (await asSender(() => db.query<Claimed>(
    `select user_id, to_char(day, 'YYYY-MM-DD') as day, subscription_id, endpoint
     from public.claim_due_reminders(500, $1::timestamptz) order by endpoint`, [at])))
    .rows.filter((r) => r.user_id === SEND_U || r.user_id === SEND_V);

const report = (results: unknown) =>
  asSender(() => db.query('select public.report_reminder_results($1::jsonb)', [JSON.stringify(results)]));

const resetReminder = () => db.query('update public.profiles set last_reminder_day = null where id = $1', [SEND_U]);

describe('avisos push: envío', () => {
  // 24 nov 2026 en Madrid = UTC+1: las 22:00 locales son las 21:00Z.
  const BEFORE = '2026-11-24T20:59:00Z';
  const AT = '2026-11-24T21:00:00Z';
  let habitId = '';

  beforeAll(async () => {
    await db.query(`insert into auth.users (id, email, raw_user_meta_data) values
      ($1, 'su@x', '{"timezone":"Europe/Madrid"}'), ($2, 'sv@x', '{"timezone":"Europe/Madrid"}')`, [SEND_U, SEND_V]);
    habitId = await as(SEND_U, async () =>
      (await db.query<{ id: string }>(`insert into public.habits (name) values ('Leer') returning id`)).rows[0]!.id);
    await as(SEND_V, () => db.query(`insert into public.habits (name) values ('Correr')`));
    await db.query(`update public.profiles set review_time = '22:00' where id = any($1)`, [[SEND_U, SEND_V]]);
    await register(SEND_U, endpoint('u1'));
    await register(SEND_U, endpoint('u2'));
    await resetReminder(); // por si registrar marcó el día real de hoy
  });

  it('avisa a todos los dispositivos al llegar la hora, una sola vez al día (FR-010, FR-012)', async () => {
    expect(await claim(BEFORE)).toEqual([]);
    const rows = await claim(AT);
    expect(rows.map((r) => [r.user_id, r.day, r.endpoint])).toEqual([
      [SEND_U, '2026-11-24', endpoint('u1')],
      [SEND_U, '2026-11-24', endpoint('u2')],
    ]);
    expect(await reminderDay(SEND_U)).toBe('2026-11-24');
    expect(await claim('2026-11-24T22:30:00Z')).toEqual([]);
  });

  it('no avisa si el repaso está hecho, desactivado o no hay hábitos activos', async () => {
    await resetReminder();
    await as(SEND_U, () => db.query(
      `insert into public.review_sessions (day, completed_at) values ('2026-11-24', now())`));
    expect(await claim(AT)).toEqual([]);
    await db.query(`delete from public.review_sessions where user_id = $1`, [SEND_U]);

    await db.query('update public.profiles set review_enabled = false where id = $1', [SEND_U]);
    expect(await claim(AT)).toEqual([]);
    await db.query('update public.profiles set review_enabled = true where id = $1', [SEND_U]);

    await db.query('update public.habits set archived_at = now() where id = $1', [habitId]);
    expect(await claim(AT)).toEqual([]);
    await db.query('update public.habits set archived_at = null where id = $1', [habitId]);

    // Un repaso empezado pero sin terminar no cuenta como hecho.
    await as(SEND_U, () => db.query(`insert into public.review_sessions (day) values ('2026-11-24')`));
    expect(await claim(AT)).toHaveLength(2);
    await db.query(`delete from public.review_sessions where user_id = $1`, [SEND_U]);
  });

  it('aplica la regla de las 04:00 a la hora de madrugada', async () => {
    await db.query(`update public.profiles set review_time = '02:00' where id = $1`, [SEND_U]);
    const NIGHT = '2026-11-25T01:30:00Z'; // martes 25, 02:30 en Madrid → repaso del lunes 24
    await resetReminder();
    await as(SEND_U, () => db.query(
      `insert into public.review_sessions (day, completed_at) values ('2026-11-24', now())`));
    expect(await claim(NIGHT)).toEqual([]);
    await db.query(`delete from public.review_sessions where user_id = $1`, [SEND_U]);
    const rows = await claim(NIGHT);
    expect(rows.map((r) => r.day)).toEqual(['2026-11-25', '2026-11-25']);
  });

  it('el día del cambio de hora avisa en cuanto la hora local la supera', async () => {
    // 29 mar 2026: en Madrid se pasa de 02:00 a 03:00; las 02:30 no existen.
    await db.query(`update public.profiles set review_time = '02:30', last_reminder_day = null where id = $1`, [SEND_U]);
    expect(await claim('2026-03-29T00:59:00Z')).toEqual([]); // 01:59 locales
    expect(await claim('2026-03-29T01:00:00Z')).toHaveLength(2); // 03:00 locales
    await db.query(`update public.profiles set review_time = '22:00' where id = $1`, [SEND_U]);
  });

  it('report_reminder_results borra los caducados y libera los fallos temporales', async () => {
    await resetReminder();
    let rows = await claim(AT);
    expect(rows).toHaveLength(2);
    const [r1, r2] = rows as [Claimed, Claimed];
    const item = (r: Claimed, outcome: string) => ({ subscription_id: r.subscription_id, user_id: r.user_id, day: r.day, outcome });

    // Todo «retry» → se puede volver a reclamar el mismo día.
    await report([item(r1, 'retry'), item(r2, 'retry')]);
    rows = await claim(AT);
    expect(rows).toHaveLength(2);

    // Uno enviado y otro con fallo temporal → no se repite (evita duplicar en el que llegó).
    await report([item(r1, 'sent'), item(r2, 'retry')]);
    expect(await claim(AT)).toEqual([]);

    // «gone» borra ese dispositivo; los elementos mal formados se ignoran sin error.
    await report([item(r2, 'gone'), { subscription_id: 'no-uuid', outcome: 'gone' }, 42, null]);
    expect((await pushRows(SEND_U)).map((r) => r.endpoint)).toEqual([endpoint('u1')]);
    await report('no es un array');
  });

  it('el rol del cron no lee tablas y la app no puede usar sus funciones', async () => {
    for (const table of ['habits', 'profiles', 'push_subscriptions', 'review_sessions']) {
      await expect(asSender(() => db.query(`select * from public.${table}`))).rejects.toThrow(/permission denied/);
    }
    for (const uid of [SEND_U, null]) {
      await expect(as(uid, () => db.query('select * from public.claim_due_reminders(500, now())')))
        .rejects.toThrow(/permission denied/);
      await expect(as(uid, () => db.query(`select public.report_reminder_results('[]'::jsonb)`)))
        .rejects.toThrow(/permission denied/);
    }
    await expect(asSender(() => db.query('select public.register_push_subscription($1, $2, $3)',
      [endpoint('x'), P256DH, AUTH]))).rejects.toThrow(/permission denied/);
  });
});

/**
 * Lo mínimo de supabase-js que usan las funciones de `queries.ts` probadas aquí, sobre PGlite:
 * select/insert/delete con `eq`, `is`, `order`, `limit`, `single` y `maybeSingle`.
 */
function clientePg(): DB {
  const from = (tabla: string) => {
    let accion: 'select' | 'insert' | 'delete' = 'select';
    let fila: Record<string, unknown> = {};
    let columnas = '*';
    let forma: 'lista' | 'single' | 'maybe' = 'lista';
    let limite: number | undefined;
    const condiciones: string[] = [];
    const valores: unknown[] = [];
    const orden: string[] = [];

    const ejecutar = async () => {
      const donde = condiciones.length ? ` where ${condiciones.join(' and ')}` : '';
      const claves = Object.keys(fila).filter((k) => fila[k] !== undefined);
      const sql =
        accion === 'insert'
          ? `insert into public.${tabla} (${claves.join(', ')}) values (${claves.map((_, i) => `$${i + 1}`).join(', ')}) returning *`
          : accion === 'delete'
            ? `delete from public.${tabla}${donde} returning *`
            : `select ${columnas} from public.${tabla}${donde}${orden.length ? ` order by ${orden.join(', ')}` : ''}${limite ? ` limit ${limite}` : ''}`;
      try {
        const { rows } = await db.query(sql, accion === 'insert' ? claves.map((k) => fila[k]) : valores);
        if (forma === 'lista') return { data: rows, error: null };
        if (rows.length === 0 && forma === 'single') return { data: null, error: { code: 'PGRST116', message: '0 filas' } };
        return { data: rows[0] ?? null, error: null };
      } catch (e) {
        const error = e as { code?: string; message: string };
        return { data: null, error: { code: error.code, message: error.message } };
      }
    };

    const consulta = {
      select: (c = '*') => ((columnas = c), consulta),
      insert: (f: Record<string, unknown>) => ((accion = 'insert'), (fila = f), consulta),
      delete: () => ((accion = 'delete'), consulta),
      eq: (c: string, v: unknown) => (valores.push(v), condiciones.push(`${c} = $${valores.length}`), consulta),
      is: (c: string) => (condiciones.push(`${c} is null`), consulta),
      not: (c: string) => (condiciones.push(`${c} is not null`), consulta),
      order: (c: string, o?: { ascending?: boolean }) => (orden.push(`${c}${o?.ascending === false ? ' desc' : ''}`), consulta),
      limit: (n: number) => ((limite = n), consulta),
      single: () => ((forma = 'single'), consulta),
      maybeSingle: () => ((forma = 'maybe'), consulta),
      then: (ok: (v: unknown) => unknown, mal?: (e: unknown) => unknown) => ejecutar().then(ok, mal),
    };
    return consulta;
  };
  return { from } as unknown as DB;
}

// Cuentas propias de estas pruebas: las anteriores borran la de Bob.
const CARLA = '00000000-0000-4000-8000-0000000005c1';
const DIEGO = '00000000-0000-4000-8000-0000000005d1';
const filas = async (sql: string, params: unknown[] = []) => (await db.query(sql, params)).rows;

describe('altas y borrados idempotentes (spec 005)', () => {
  const pg = clientePg();
  const TAREA = '00000000-0000-4000-8000-000000000501';

  beforeAll(async () => {
    await db.query('insert into auth.users (id) values ($1), ($2)', [CARLA, DIEGO]);
  });

  it('createTask con id explícito: dos veces deja una sola fila y la segunda dice created: false', async () => {
    await as(CARLA, async () => {
      const primera = await createTask(pg, { id: TAREA, title: 'Pan' });
      expect(primera).toMatchObject({ created: true, task: { id: TAREA, title: 'Pan' } });
      const segunda = await createTask(pg, { id: TAREA, title: 'Otro título' });
      expect(segunda).toMatchObject({ created: false, task: { id: TAREA, title: 'Pan' } });
      expect(await filas('select id from public.tasks')).toHaveLength(1);
    });
  });

  it('otro usuario con ese id recibe conflicto (23505) y no ve la fila', async () => {
    await as(DIEGO, async () => {
      await expect(db.query('insert into public.tasks (id, title) values ($1, $2)', [TAREA, 'x'])).rejects.toMatchObject({
        code: '23505',
      });
      await expect(createTask(pg, { id: TAREA, title: 'x' })).rejects.toMatchObject({ code: 'conflict' });
      expect(await filas('select id from public.tasks')).toHaveLength(0);
    });
  });

  it('tasks_limit (10 000) sigue limitando las altas nuevas, no el reenvío', async () => {
    await as(CARLA, async () => {
      await db.query(`insert into public.tasks (title) select 't' || i from generate_series(1, 9999) i`);
      await expect(createTask(pg, { id: '00000000-0000-4000-8000-000000000502', title: 'de más' })).rejects.toMatchObject({
        code: 'limit_exceeded',
      });
      expect(await createTask(pg, { id: TAREA, title: 'Pan' })).toMatchObject({ created: false });
      await db.query('delete from public.tasks where id <> $1', [TAREA]);
    });
  });

  it('borrar dos veces la misma tarea no da error', async () => {
    await as(CARLA, async () => {
      await deleteTask(pg, TAREA);
      await expect(deleteTask(pg, TAREA)).resolves.toBeUndefined();
      expect(await filas('select id from public.tasks')).toHaveLength(0);
    });
  });

  it('marcar un hábito inexistente da 23503', async () => {
    await expect(
      as(CARLA, () => db.query(`insert into public.habit_logs (habit_id, day) values ($1, '2026-11-07')`, [TAREA])),
    ).rejects.toMatchObject({ code: '23503' });
  });
});

describe('hábitos idempotentes y archivados (spec 005)', () => {
  const pg = clientePg();
  const ELENA = '00000000-0000-4000-8000-0000000005e1';
  const FABIO = '00000000-0000-4000-8000-0000000005f1';
  const idNum = (n: number) => `00000000-0000-4000-8000-${String(600000 + n).padStart(12, '0')}`;

  beforeAll(async () => {
    await db.query('insert into auth.users (id) values ($1), ($2)', [ELENA, FABIO]);
  });

  it('createHabit con id explícito: dos veces deja una sola fila', async () => {
    await as(ELENA, async () => {
      expect(await createHabit(pg, { id: idNum(1), name: 'Leer' })).toMatchObject({
        created: true,
        habit: { id: idNum(1), position: 0 },
      });
      expect(await createHabit(pg, { id: idNum(1), name: 'Otro' })).toMatchObject({ created: false, habit: { name: 'Leer' } });
      expect(await filas('select id from public.habits')).toHaveLength(1);
    });
  });

  it('con 100 hábitos, reenviar el nº 100 devuelve la fila; habits_limit sigue limitando altas nuevas', async () => {
    await as(ELENA, async () => {
      for (let n = 2; n <= 100; n++) await createHabit(pg, { id: idNum(n), name: `h${n}` });
      expect(await createHabit(pg, { id: idNum(100), name: 'h100' })).toMatchObject({ created: false });
      await expect(createHabit(pg, { id: idNum(101), name: 'de más' })).rejects.toMatchObject({ code: 'limit_exceeded' });
    });
  });

  it('otro usuario con ese id recibe conflicto y no ve la fila', async () => {
    await as(FABIO, async () => {
      await expect(db.query('insert into public.habits (id, name) values ($1, $2)', [idNum(1), 'x'])).rejects.toMatchObject({
        code: '23505',
      });
      await expect(createHabit(pg, { id: idNum(1), name: 'x' })).rejects.toMatchObject({ code: 'conflict' });
      expect(await filas('select id from public.habits')).toHaveLength(0);
    });
  });

  it('listArchivedHabits solo devuelve los archivados del usuario', async () => {
    await as(ELENA, () => db.query('update public.habits set archived_at = now() where id = $1', [idNum(2)]));
    expect((await as(ELENA, () => listArchivedHabits(pg))).map((h) => h.id)).toEqual([idNum(2)]);
    expect(await as(FABIO, () => listArchivedHabits(pg))).toEqual([]);
  });

  it('borrar dos veces el mismo hábito no da error', async () => {
    await as(ELENA, async () => {
      await deleteHabit(pg, idNum(1));
      await expect(deleteHabit(pg, idNum(1))).resolves.toBeUndefined();
      await db.query('delete from public.habits');
    });
  });
});


// ===== 006: rediseño (tareas no finalizadas, «Ahora no» y repaso automático) =====

const U6 = (n: number) => `00000000-0000-4000-8000-0000000006${String(n).padStart(2, '0')}`;

async function crearCuenta(uid: string, timezone = 'Europe/Madrid') {
  await db.query(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, jsonb_build_object('timezone', $3::text))`, [
    uid,
    `${uid.slice(-4)}@x`,
    timezone,
  ]);
}

describe('006 tasks.unfinished_at', () => {
  const ALICIA = U6(1);
  const BENITO = U6(2);

  beforeAll(async () => {
    await crearCuenta(ALICIA);
    await crearCuenta(BENITO);
  });

  it('las tareas previas a la migración quedan pendientes o completadas, sin cambios', async () => {
    const antigua = new PGlite();
    try {
      await antigua.exec(SUPABASE_STUB);
      const dir = join(__dirname, '..', 'supabase', 'migrations');
      const archivos = readdirSync(dir).sort();
      const nueva = archivos.find((f) => f.endsWith('_rediseno.sql'))!;
      for (const f of archivos.filter((f) => f < nueva)) await antigua.exec(readFileSync(join(dir, f), 'utf8'));
      await antigua.query(`insert into auth.users (id) values ($1)`, [ALICIA]);
      await antigua.query(
        `insert into public.tasks (user_id, title, due_date, due_time, done_at) values
          ($1, 'Pendiente', '2026-11-02', '09:00', null), ($1, 'Hecha', null, null, '2026-11-03T10:00:00Z')`,
        [ALICIA],
      );
      const foto = () =>
        antigua.query(`select title, due_date::text, due_time::text, done_at::text, updated_at::text from public.tasks order by title`);
      const antes = (await foto()).rows;
      await antigua.exec(readFileSync(join(dir, nueva), 'utf8'));
      expect((await foto()).rows).toEqual(antes);
      expect((await antigua.query(`select unfinished_at from public.tasks`)).rows).toEqual([
        { unfinished_at: null },
        { unfinished_at: null },
      ]);
    } finally {
      await antigua.close();
    }
  });

  it('una tarea no puede estar completada y no finalizada a la vez', async () => {
    const [t] = await sql<{ id: string }>(ALICIA, `insert into public.tasks (title) values ('Banco') returning id`);
    await expect(sql(ALICIA, `update public.tasks set done_at = now(), unfinished_at = now() where id = $1`, [t!.id]))
      .rejects.toThrow(/tasks_done_or_unfinished/);
  });

  it('pasa de pendiente a no finalizada, a completada y se reabre', async () => {
    const [t] = await sql<{ id: string }>(
      ALICIA, `insert into public.tasks (title, due_date, due_time) values ('ITV', '2026-12-01', '10:00') returning id`);
    const estado = async () =>
      (await sql(ALICIA, `select done_at is not null as hecha, unfinished_at is not null as sin_terminar,
        due_date::text, due_time::text from public.tasks where id = $1`, [t!.id]))[0];
    const cambia = (set: string) => sql(ALICIA, `update public.tasks set ${set} where id = $1`, [t!.id]);

    await cambia('unfinished_at = now()');
    expect(await estado()).toMatchObject({ hecha: false, sin_terminar: true });
    await cambia('done_at = now(), unfinished_at = null');
    expect(await estado()).toMatchObject({ hecha: true, sin_terminar: false });
    await cambia('done_at = null');
    await cambia('unfinished_at = now()');
    await cambia('unfinished_at = null');
    expect(await estado()).toEqual({ hecha: false, sin_terminar: false, due_date: '2026-12-01', due_time: '10:00:00' });
  });

  it('RLS: otra cuenta no ve ni modifica las no finalizadas', async () => {
    const [t] = await sql<{ id: string }>(
      ALICIA, `insert into public.tasks (title, unfinished_at) values ('Secreta', now()) returning id`);
    expect(await sql(BENITO, `select id from public.tasks where unfinished_at is not null`)).toEqual([]);
    const r = await as(BENITO, () => db.query(`update public.tasks set unfinished_at = null where id = $1`, [t!.id]));
    expect(r.affectedRows).toBe(0);
  });
});

describe('006 profiles.overdue_snoozed_day', () => {
  const CELIA = U6(3);
  const DARIO = U6(4);
  const aplazar = (uid: string, de: string, dia: string) =>
    as(uid, () => db.query(`update public.profiles set overdue_snoozed_day = $1 where id = $2`, [dia, de]));
  const valor = async () =>
    (await db.query<{ d: string | null }>(`select overdue_snoozed_day::text as d from public.profiles where id = $1`, [CELIA]))
      .rows[0]!.d;

  beforeAll(async () => {
    await crearCuenta(CELIA);
    await crearCuenta(DARIO);
  });

  it('empieza vacío, es idempotente y nunca retrocede', async () => {
    expect(await valor()).toBeNull();
    await aplazar(CELIA, CELIA, '2026-12-10');
    await aplazar(CELIA, CELIA, '2026-12-10');
    expect(await valor()).toBe('2026-12-10');
    await aplazar(CELIA, CELIA, '2026-12-08');
    expect(await valor()).toBe('2026-12-10');
    await aplazar(CELIA, CELIA, '2026-12-11');
    expect(await valor()).toBe('2026-12-11');
  });

  it('otra cuenta no puede cambiarlo', async () => {
    const r = await aplazar(DARIO, CELIA, '2027-01-01');
    expect(r.affectedRows).toBe(0);
    expect(await valor()).toBe('2026-12-11');
  });

  it('no sale en la copia exportada', async () => {
    await aplazar(CELIA, CELIA, '2031-07-19'); // un día que no pueda coincidir con «exportado»
    expect(await valor()).toBe('2031-07-19');
    expect(JSON.stringify(await exportAs(CELIA))).not.toMatch(/overdue|aplazad|2031-07-19/);
  });
});

describe('006 repaso automático', () => {
  /** Hoy natural y día del repaso (corte de las 04:00) en Madrid, según el reloj de Postgres. */
  let hoy = '';
  let diaRepaso = '';
  let siguiente = 20;

  beforeAll(async () => {
    const r = await db.query<{ hoy: string; repaso: string }>(
      `select ((now() at time zone 'Europe/Madrid')::date)::text as hoy,
              (((now() at time zone 'Europe/Madrid') - interval '4 hours')::date)::text as repaso`,
    );
    ({ hoy, repaso: diaRepaso } = r.rows[0]!);
  });

  async function cuentaCon(nombres: string[]) {
    const uid = U6(siguiente++);
    await crearCuenta(uid);
    const ids: string[] = [];
    for (const nombre of nombres) {
      ids.push((await sql<{ id: string }>(uid, `insert into public.habits (name) values ($1) returning id`, [nombre]))[0]!.id);
    }
    return { uid, ids };
  }
  const marcar = (uid: string, habito: string, dia: string) =>
    sql(uid, `insert into public.habit_logs (habit_id, day) values ($1, $2) on conflict do nothing`, [habito, dia]);
  const repasos = (uid: string) =>
    sql<{ day: string; hecho: boolean; completed_at: string; answers: Record<string, string> }>(
      uid, `select day::text as day, completed_at is not null as hecho, completed_at::text, answers from public.review_sessions order by day`);

  it('marcar el último hábito activo de hoy completa el repaso; los archivados no cuentan', async () => {
    const { uid, ids } = await cuentaCon(['Leer', 'Correr', 'Viejo']);
    await sql(uid, `update public.habits set archived_at = now() where id = $1`, [ids[2]]);
    await marcar(uid, ids[0]!, hoy);
    expect(await repasos(uid)).toEqual([]);
    await marcar(uid, ids[1]!, hoy);
    expect(await repasos(uid)).toMatchObject([{ day: hoy, hecho: true, answers: {} }]);
  });

  it('completa el repaso empezado conservando las respuestas', async () => {
    const { uid, ids } = await cuentaCon(['Leer', 'Correr']);
    await sql(uid, `insert into public.review_sessions (day, answers) values ($1, jsonb_build_object($2::text, 'no'))`, [hoy, ids[0]]);
    await marcar(uid, ids[0]!, hoy);
    await marcar(uid, ids[1]!, hoy);
    expect(await repasos(uid)).toMatchObject([{ hecho: true, answers: { [ids[0]!]: 'no' } }]);
  });

  it('desmarcar después no lo deshace ni se pisa la hora en que se completó', async () => {
    const { uid, ids } = await cuentaCon(['Leer']);
    await sql(uid, `insert into public.review_sessions (day, completed_at) values ($1, '2026-01-01T10:00:00Z')`, [hoy]);
    await marcar(uid, ids[0]!, hoy);
    const antes = await repasos(uid);
    expect(antes[0]!.completed_at).toMatch(/^2026-01-01/);
    await sql(uid, `delete from public.habit_logs where habit_id = $1`, [ids[0]]);
    expect(await repasos(uid)).toEqual(antes);
  });

  it('el día del repaso (corte de las 04:00) también se completa', async () => {
    const { uid, ids } = await cuentaCon(['Leer']);
    await marcar(uid, ids[0]!, diaRepaso);
    expect(await repasos(uid)).toMatchObject([{ day: diaRepaso, hecho: true }]);
  });

  it('marcar un día fuera de la ventana no crea ningún repaso', async () => {
    const { uid, ids } = await cuentaCon(['Leer']);
    const fuera = await db.query<{ antes: string; despues: string }>(
      `select ($1::date - 1)::text as antes, ($2::date + 1)::text as despues`, [diaRepaso, hoy]);
    await marcar(uid, ids[0]!, fuera.rows[0]!.antes);
    await marcar(uid, ids[0]!, fuera.rows[0]!.despues);
    expect(await repasos(uid)).toEqual([]);
  });

  it('con «Sí, cumplido» en el último hábito dentro del propio repaso, queda hecho con sus respuestas', async () => {
    const { uid, ids } = await cuentaCon(['Leer', 'Correr']);
    await sql(uid, `select public.record_review_answer($1, $2, 'yes')`, [diaRepaso, ids[0]]);
    expect(await repasos(uid)).toMatchObject([{ hecho: false }]);
    await sql(uid, `select public.record_review_answer($1, $2, 'yes')`, [diaRepaso, ids[1]]);
    expect(await repasos(uid)).toMatchObject([
      { day: diaRepaso, hecho: true, answers: { [ids[0]!]: 'yes', [ids[1]!]: 'yes' } },
    ]);
  });

  it('con el repaso hecho así, ese día no se envía el aviso', async () => {
    const { uid, ids } = await cuentaCon(['Leer']);
    await db.query(`update public.profiles set review_time = '00:00' where id = $1`, [uid]);
    await register(uid, endpoint(`006-${uid.slice(-4)}`));
    const reclamar = async () => {
      await db.query('update public.profiles set last_reminder_day = null where id = $1', [uid]);
      const r = await asSender(() => db.query<{ user_id: string }>('select user_id from public.claim_due_reminders(500, now())'));
      return r.rows.filter((x) => x.user_id === uid).length;
    };
    expect(await reclamar()).toBe(1);
    await marcar(uid, ids[0]!, diaRepaso);
    expect(await reclamar()).toBe(0);
  });

  it('importar una copia con historial antiguo completo no crea repasos', async () => {
    const { uid } = await cuentaCon([]);
    const r = await importAs(uid, {
      app: 'mis-habitos',
      version: 2,
      datos: { habits: [{ id: 1, name: 'Meditar', history: { '2026-01-01': true, '2026-01-02': true } }] },
    });
    expect(r).toMatchObject({ habits: 1, logs: 2, reviews: 0 });
    expect(await repasos(uid)).toEqual([]);
  });
});

describe('006 copia de seguridad con tareas no finalizadas', () => {
  const ORIGEN = U6(60);
  const DESTINO = U6(61);
  const ANTIGUA = U6(62);
  type Tarea006 = CopyTask & { noFinalizada?: boolean; noFinalizadaEn?: number };
  let copia: Backup;
  const tareas = (uid: string) =>
    sql(uid, `select title, done_at is not null as hecha,
      floor(extract(epoch from unfinished_at) * 1000)::bigint as sin_terminar_ms from public.tasks order by title`);

  beforeAll(async () => {
    await crearCuenta(ORIGEN);
    await crearCuenta(DESTINO);
    await crearCuenta(ANTIGUA);
    await sql(ORIGEN, `insert into public.tasks (title, due_date, done_at, unfinished_at) values
      ('Hecha', null, '2026-12-01T10:00:00Z', null),
      ('Pendiente', '2026-12-20', null, null),
      ('Sin terminar', '2026-12-05', null, '2026-12-09T08:00:00.123Z')`);
    copia = await exportAs(ORIGEN);
  });

  it('solo las no finalizadas llevan los campos nuevos, con hecha: false y versión 2', () => {
    expect(copia.version).toBe(2);
    const porTitulo = Object.fromEntries((copia.datos.habitos_tareas as Tarea006[]).map((t) => [t.titulo, t]));
    expect(porTitulo['Sin terminar']).toMatchObject({
      hecha: false,
      noFinalizada: true,
      noFinalizadaEn: Date.parse('2026-12-09T08:00:00.123Z'),
    });
    for (const titulo of ['Hecha', 'Pendiente']) {
      expect(Object.keys(porTitulo[titulo]!).sort()).toEqual(
        ['creadaEn', 'fecha', 'hecha', 'hechaEn', 'hora', 'id', 'nota', 'titulo', 'uuid'],
      );
    }
  });

  it('importar en otra cuenta conserva el estado, y repetirlo no duplica', async () => {
    expect(await importAs(DESTINO, copia)).toMatchObject({ tasks: 3 });
    expect(await tareas(DESTINO)).toEqual(await tareas(ORIGEN));
    expect(await importAs(DESTINO, copia)).toEqual(ZERO);
    expect(await count(DESTINO, 'tasks')).toBe(3);
  });

  it('una copia antigua se importa como antes; «hecha» gana a «noFinalizada»', async () => {
    const antes = Date.now();
    await importAs(ANTIGUA, {
      app: 'mis-habitos',
      version: 2,
      datos: {
        habits: [],
        habitos_tareas: [
          { id: 1, titulo: 'A antigua', hecha: false, creadaEn: 1761990000000 },
          { id: 2, titulo: 'B contradictoria', hecha: true, hechaEn: 1761993600000, noFinalizada: true, creadaEn: 1761990000001 },
          { id: 3, titulo: 'C sin fecha de cierre', hecha: false, noFinalizada: true, noFinalizadaEn: 'ayer', creadaEn: 1761990000002 },
        ],
      },
    });
    const r = (await tareas(ANTIGUA)) as { title: string; hecha: boolean; sin_terminar_ms: number | string | null }[];
    expect(r[0]).toEqual({ title: 'A antigua', hecha: false, sin_terminar_ms: null });
    expect(r[1]).toEqual({ title: 'B contradictoria', hecha: true, sin_terminar_ms: null });
    expect(r[2]!.hecha).toBe(false);
    expect(Number(r[2]!.sin_terminar_ms)).toBeGreaterThanOrEqual(antes - 60_000);
  });
});
