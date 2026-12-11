import { describe, expect, it } from 'vitest';
import { isOverdue } from '@/features/tasks/queries';
import { debePreguntar, vencidasParaPreguntar, type DatosVencidas } from '@/lib/offline/overlay';
import type { CambioNuevo, Operacion } from '@/lib/offline/queue';
import type { Task } from '@/lib/db/types';

const HOY = '2026-12-10';
const AYER = '2026-12-09';
const AHORA = { today: HOY, time: '12:00' };

const tarea = (id: string, extra: Partial<Task> = {}): Task => ({
  id,
  user_id: 'u',
  title: id,
  note: null,
  due_date: null,
  due_time: null,
  done_at: null,
  unfinished_at: null,
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-01T00:00:00Z',
  ...extra,
});

let seq = 0;
const op = (cambio: Omit<CambioNuevo, 'etiqueta'>): Operacion =>
  ({ ...cambio, etiqueta: 'x', seq: ++seq, userId: 'u', creadaEn: Date.parse('2026-12-10T10:00:00Z'), enviando: false, intentos: 0 }) as Operacion;
const aplazar = (day: string) => op({ tipo: 'overdue.snooze', entityId: null, datos: { day } });

describe('isOverdue (FR-030)', () => {
  const vence = (extra: Partial<Task>) => isOverdue(tarea('t', extra), HOY, '12:00');

  it('fecha anterior a hoy, con o sin hora', () => {
    expect(vence({ due_date: AYER })).toBe(true);
    expect(vence({ due_date: AYER, due_time: '23:00:00' })).toBe(true);
  });

  it('hoy solo con la hora ya pasada', () => {
    expect(vence({ due_date: HOY, due_time: '11:59:00' })).toBe(true);
    expect(vence({ due_date: HOY, due_time: '12:00:00' })).toBe(false);
    expect(vence({ due_date: HOY, due_time: '18:00:00' })).toBe(false);
    expect(vence({ due_date: HOY })).toBe(false);
  });

  it('nunca sin fecha, completada o no finalizada', () => {
    expect(vence({})).toBe(false);
    expect(vence({ due_date: AYER, done_at: '2026-12-09T10:00:00Z' })).toBe(false);
    expect(vence({ due_date: AYER, unfinished_at: '2026-12-09T10:00:00Z' })).toBe(false);
  });
});

const datos = (extra: Partial<DatosVencidas> = {}): DatosVencidas => ({
  today: HOY,
  timezone: 'Europe/Madrid',
  tareas: [
    tarea('antigua', { due_date: '2026-12-01' }),
    tarea('ayer', { due_date: AYER }),
    tarea('hoy-temprano', { due_date: HOY, due_time: '09:00:00' }),
    tarea('hoy-tarde', { due_date: HOY, due_time: '20:00:00' }),
  ],
  aplazadaEl: null,
  ...extra,
});
const ids = (lista: Task[]) => lista.map((t) => t.id);

describe('vencidasParaPreguntar', () => {
  it('de la más antigua a la más reciente, sin las que aún no han vencido', () => {
    const desordenadas = datos();
    desordenadas.tareas = [...desordenadas.tareas].reverse();
    expect(ids(vencidasParaPreguntar(desordenadas, [], AHORA, null))).toEqual(['antigua', 'ayer', 'hoy-temprano']);
  });

  it('quita las ya preguntadas hoy con «Todavía no», pero no las de otro día', () => {
    expect(ids(vencidasParaPreguntar(datos(), [], AHORA, { dia: HOY, ids: ['hoy-temprano'] }))).toEqual(['antigua', 'ayer']);
    expect(ids(vencidasParaPreguntar(datos(), [], AHORA, { dia: AYER, ids: ['hoy-temprano'] }))).toHaveLength(3);
  });

  it('aplica la cola: respondidas, reprogramadas, borradas y creadas sin conexión', () => {
    const cola = [
      op({ tipo: 'task.update', entityId: 'antigua', datos: { done: true } }),
      op({ tipo: 'task.update', entityId: 'ayer', datos: { unfinished: true } }),
      op({ tipo: 'task.update', entityId: 'hoy-temprano', datos: { dueDate: '2026-12-11' } }),
      op({ tipo: 'task.create', entityId: 'nueva', datos: { title: 'n', dueDate: AYER } }),
    ];
    expect(ids(vencidasParaPreguntar(datos(), cola, AHORA, null))).toEqual(['nueva']);
    const borrada = op({ tipo: 'task.delete', entityId: 'antigua', datos: {} });
    expect(ids(vencidasParaPreguntar(datos(), [borrada], AHORA, null))).toEqual(['ayer', 'hoy-temprano']);
  });
});

describe('debePreguntar', () => {
  it('sí cuando no se ha aplazado', () => {
    expect(debePreguntar(datos(), [], null, HOY)).toBe(true);
  });

  it('no si se aplazó hoy en la cuenta, en la cola o en el dispositivo', () => {
    expect(debePreguntar(datos({ aplazadaEl: HOY }), [], null, HOY)).toBe(false);
    expect(debePreguntar(datos(), [aplazar(HOY)], null, HOY)).toBe(false);
    expect(debePreguntar(datos(), [], HOY, HOY)).toBe(false);
  });

  it('sí si el aplazamiento es de ayer', () => {
    expect(debePreguntar(datos({ aplazadaEl: AYER }), [aplazar(AYER)], AYER, HOY)).toBe(true);
  });
});
