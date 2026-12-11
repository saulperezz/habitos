import { describe, expect, it } from 'vitest';
import { habitCreate, legacyBackup, profileUpdate, pushEndpoint, pushSubscription, rangeQuery, taskCreate, taskListQuery, taskUpdate, uuidParam } from '@/lib/validation';
import { backupFileName, needsBackupReminder } from '@/features/profile/queries';

describe('validación', () => {
  it('recorta y limita nombres de hábito', () => {
    expect(habitCreate.parse({ name: '  Leer  ' })).toEqual({ name: 'Leer' });
    expect(habitCreate.safeParse({ name: '   ' }).success).toBe(false);
    expect(habitCreate.safeParse({ name: 'x'.repeat(41) }).success).toBe(false);
  });

  it('tareas: cadenas vacías son null y la hora exige fecha', () => {
    expect(taskCreate.parse({ title: 'Pan', note: '', dueDate: '', dueTime: '' })).toEqual({ title: 'Pan', note: null, dueDate: null, dueTime: null });
    expect(taskCreate.safeParse({ title: 'Pan', dueTime: '10:00' }).success).toBe(false);
    expect(taskCreate.safeParse({ title: 'Pan', dueDate: '2026-02-30' }).success).toBe(false);
  });

  it('perfil: zona horaria y hora válidas', () => {
    expect(profileUpdate.safeParse({ timezone: 'America/Bogota' }).success).toBe(true);
    expect(profileUpdate.safeParse({ timezone: 'Nada/Nada' }).success).toBe(false);
    expect(profileUpdate.safeParse({ reviewTime: '24:00' }).success).toBe(false);
    expect(profileUpdate.safeParse({}).success).toBe(false);
  });

  it('habitCreate y taskCreate aceptan id uuid opcional y rechazan id no uuid', () => {
    // habitCreate: id opcional válido
    expect(habitCreate.safeParse({ name: 'Leer', id: '00000000-0000-4000-8000-000000000001' }).success).toBe(true);
    // habitCreate: sin id (opcional)
    expect(habitCreate.safeParse({ name: 'Leer' }).success).toBe(true);
    // habitCreate: id no uuid → error
    expect(habitCreate.safeParse({ name: 'Leer', id: 'no-es-uuid' }).success).toBe(false);
    expect(habitCreate.safeParse({ name: 'Leer', id: 'no-es-uuid' }).error?.issues[0]?.message).toBe('Identificador inválido');

    // taskCreate: id opcional válido
    expect(taskCreate.safeParse({ title: 'Pan', id: '00000000-0000-4000-8000-000000000002' }).success).toBe(true);
    // taskCreate: sin id
    expect(taskCreate.safeParse({ title: 'Pan' }).success).toBe(true);
    // taskCreate: id no uuid → error
    expect(taskCreate.safeParse({ title: 'Pan', id: 'no-es-uuid' }).success).toBe(false);
    expect(taskCreate.safeParse({ title: 'Pan', id: 'no-es-uuid' }).error?.issues[0]?.message).toBe('Identificador inválido');

    // uuidParam solo: uuid válido
    expect(uuidParam.safeParse('00000000-0000-4000-8000-000000000001').success).toBe(true);
    // uuidParam: no uuid
    expect(uuidParam.safeParse('no-es-uuid').success).toBe(false);
    expect(uuidParam.safeParse('no-es-uuid').error?.issues[0]?.message).toBe('Identificador inválido');
  });

  it('rangos acotados para proteger la BD', () => {
    expect(rangeQuery.safeParse({ from: '2026-01-01', to: '2026-12-31' }).success).toBe(true);
    expect(rangeQuery.safeParse({ from: '2020-01-01', to: '2026-12-31' }).success).toBe(false);
    expect(rangeQuery.safeParse({ from: '2026-02-01', to: '2026-01-01' }).success).toBe(false);
  });

  it('reconoce la copia de la app original', () => {
    expect(legacyBackup.safeParse({ app: 'mis-habitos', version: 2, datos: { habits: [], habitos_tareas: [] } }).success).toBe(true);
    expect(legacyBackup.safeParse({ app: 'otra', version: 2, datos: { habits: [] } }).success).toBe(false);
    expect(legacyBackup.safeParse({ app: 'mis-habitos', version: 9, datos: { habits: [] } }).success).toBe(false);
  });

  it('copia de saas/: nombre del archivo y campos extra acotados', () => {
    expect(backupFileName('2026-11-03')).toBe('mis-habitos-2026-11-03.json');
    const base = { app: 'mis-habitos', version: 2, datos: { habits: [], habitos_tareas: [] } };
    expect(legacyBackup.safeParse({ ...base, datos: { ...base.datos, habitos_archivados: [{ id: 1 }], repasos: [{ fecha: '2026-11-01' }] } }).success).toBe(true);
    expect(legacyBackup.safeParse({ ...base, version: 3 }).success).toBe(false);
    expect(legacyBackup.safeParse({ ...base, datos: { ...base.datos, habitos_archivados: Array.from({ length: 501 }, () => ({})) } }).success).toBe(false);
  });
});

describe('aviso de copia de seguridad', () => {
  const now = new Date('2026-11-11T12:00:00.000Z');
  const DAY = 24 * 3600 * 1000;
  const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

  it('nunca exportado: avisa solo si hay datos', () => {
    expect(needsBackupReminder(null, true, now)).toBe(true);
    expect(needsBackupReminder(null, false, now)).toBe(false);
  });

  it('avisa a partir de 30 días y 1 ms', () => {
    expect(needsBackupReminder(ago(30 * DAY), true, now)).toBe(false);
    expect(needsBackupReminder(ago(30 * DAY + 1), true, now)).toBe(true);
    expect(needsBackupReminder(now.toISOString(), true, now)).toBe(false);
  });
});

describe('validación de avisos push', () => {
  const real = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/eXaMpLe:APA91b',
    expirationTime: null,
    keys: { p256dh: `B${'x'.repeat(86)}`, auth: 'y'.repeat(22) },
  };

  it('acepta un PushSubscription.toJSON() real y descarta expirationTime', () => {
    expect(pushSubscription.parse(real)).toEqual({ endpoint: real.endpoint, keys: real.keys });
  });

  it('rechaza hosts no permitidos, http y claves mal formadas', () => {
    expect(pushSubscription.safeParse({ ...real, endpoint: 'https://evil.com/x' }).success).toBe(false);
    expect(pushSubscription.safeParse({ ...real, endpoint: 'http://fcm.googleapis.com/x' }).success).toBe(false);
    expect(pushSubscription.safeParse({ ...real, keys: { ...real.keys, p256dh: 'corta' } }).success).toBe(false);
    expect(pushSubscription.safeParse({ ...real, keys: { ...real.keys, auth: 'con espacios y más largo' } }).success).toBe(false);
    expect(pushEndpoint.safeParse('https://web.push.apple.com/abc').success).toBe(true);
  });
});

describe('006: tareas no finalizadas y aplazamiento de vencidas', () => {
  it('taskUpdate acepta unfinished y rechaza completada y no finalizada a la vez', () => {
    expect(taskUpdate.parse({ unfinished: true })).toEqual({ unfinished: true });
    expect(taskUpdate.parse({ unfinished: false })).toEqual({ unfinished: false });
    expect(taskUpdate.safeParse({ done: false, unfinished: true }).success).toBe(true);
    const r = taskUpdate.safeParse({ done: true, unfinished: true });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toBe('Una tarea no puede estar completada y no finalizada');
  });

  it('taskListQuery acepta status unfinished', () => {
    expect(taskListQuery.parse({ status: 'unfinished' }).status).toBe('unfinished');
    expect(taskListQuery.safeParse({ status: 'otro' }).success).toBe(false);
  });

  it('profileUpdate acepta overdueSnoozedDay válido y rechaza un día mal formado', () => {
    expect(profileUpdate.parse({ overdueSnoozedDay: '2026-12-11' })).toEqual({ overdueSnoozedDay: '2026-12-11' });
    expect(profileUpdate.safeParse({ overdueSnoozedDay: '2026-02-30' }).success).toBe(false);
    expect(profileUpdate.safeParse({ overdueSnoozedDay: 'ayer' }).success).toBe(false);
  });
});
