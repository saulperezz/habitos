import { describe, expect, it } from 'vitest';
import { validarCambio } from '@/lib/offline/client';
import {
  aPeticion,
  clasificar,
  compactar,
  descartarEnCascada,
  textoAviso,
  esperaReintento,
  type CambioNuevo,
  type NuevaOperacion,
  type Operacion,
} from '@/lib/offline/queue';

const userId = '00000000-0000-4000-8000-000000000001';
const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';

function nueva(cambio: CambioNuevo): NuevaOperacion {
  return { ...cambio, userId, creadaEn: 1, enviando: false, intentos: 0 };
}
function enCola(seq: number, cambio: CambioNuevo, enviando = false): Operacion {
  return { ...nueva(cambio), seq, enviando };
}

const habitCreate = (): CambioNuevo => ({ tipo: 'habit.create', entityId: A, datos: { name: 'Leer' }, etiqueta: 'Leer' });
const habitUpdate = (datos: { name?: string; description?: string | null; archived?: boolean }, id = A): CambioNuevo => ({
  tipo: 'habit.update',
  entityId: id,
  datos,
  etiqueta: 'Leer',
});
const habitDelete = (): CambioNuevo => ({ tipo: 'habit.delete', entityId: A, datos: {}, etiqueta: 'Leer' });
const log = (done: boolean, day = '2026-11-01', id = A): CambioNuevo => ({
  tipo: 'habit.log',
  entityId: id,
  datos: { day, done },
  etiqueta: 'Leer',
});
const reorder = (ids: string[]): CambioNuevo => ({ tipo: 'habit.reorder', entityId: null, datos: { ids }, etiqueta: 'Orden' });
const taskCreate = (): CambioNuevo => ({ tipo: 'task.create', entityId: B, datos: { title: 'Pan' }, etiqueta: 'Pan' });
const taskUpdate = (datos: { title?: string; done?: boolean; unfinished?: boolean }): CambioNuevo => ({
  tipo: 'task.update',
  entityId: B,
  datos,
  etiqueta: 'Pan',
});

/** Aplica el resultado de compactar como lo hace IndexedDB (seq autoincremental). */
function anadir(cola: Operacion[], cambio: CambioNuevo): Operacion[] {
  const r = compactar(cola, nueva(cambio));
  let seq = Math.max(0, ...cola.map((o) => o.seq));
  return [
    ...cola.filter((o) => !r.borrar.includes(o.seq)).map((o) => r.actualizar.find((a) => a.seq === o.seq) ?? o),
    ...r.anadir.map((o) => ({ ...o, seq: ++seq })),
  ];
}
const resumen = (cola: Operacion[]) => cola.map((o) => [o.tipo, o.entityId, o.datos]);

describe('compactar()', () => {
  it('sin nada que fusionar, añade al final', () => {
    expect(compactar([], nueva(habitCreate()))).toEqual({ borrar: [], actualizar: [], anadir: [nueva(habitCreate())] });
  });

  it('regla 1: crear y borrar = nada, y quita el id de los reordenamientos pendientes', () => {
    const cola = [enCola(1, habitCreate()), enCola(2, log(true)), enCola(3, reorder([A, B])), enCola(4, habitUpdate({ name: 'X' }))];
    expect(resumen(anadir(cola, habitDelete()))).toEqual([['habit.reorder', null, { ids: [B] }]]);
  });

  it('regla 1: un reordenamiento que se queda vacío se elimina', () => {
    expect(anadir([enCola(1, habitCreate()), enCola(2, reorder([A]))], habitDelete())).toEqual([]);
  });

  it('regla 2: borrar descarta ediciones y marcados sin enviar y añade el borrado', () => {
    const cola = [enCola(1, habitUpdate({ name: 'X' })), enCola(2, log(true)), enCola(3, log(true, '2026-11-01', B))];
    expect(resumen(anadir(cola, habitDelete()))).toEqual([
      ['habit.log', B, { day: '2026-11-01', done: true }],
      ['habit.delete', A, {}],
    ]);
  });

  it('regla 3: ediciones seguidas = una, gana la nueva campo a campo y conserva el seq', () => {
    const cola = [enCola(1, habitUpdate({ name: 'Uno', description: 'D' })), enCola(2, taskCreate())];
    const r = anadir(cola, habitUpdate({ name: 'Dos' }));
    expect(r.map((o) => o.seq)).toEqual([1, 2]);
    expect(r[0]?.datos).toEqual({ name: 'Dos', description: 'D' });
  });

  it('regla 4: la edición sobre un alta sin enviar se fusiona en el alta', () => {
    const r = anadir([enCola(1, habitCreate())], habitUpdate({ description: '10 min' }));
    expect(resumen(r)).toEqual([['habit.create', A, { name: 'Leer', description: '10 min' }]]);
  });

  it('regla 4: done no forma parte del alta de una tarea y se añade aparte', () => {
    const r = anadir([enCola(1, taskCreate())], taskUpdate({ title: 'Pan integral', done: true }));
    expect(resumen(r)).toEqual([
      ['task.create', B, { title: 'Pan integral' }],
      ['task.update', B, { done: true }],
    ]);
  });

  it('regla 4: archived no forma parte del alta de un hábito y se añade aparte', () => {
    const r = anadir([enCola(1, habitCreate())], habitUpdate({ archived: true }));
    expect(resumen(r)).toEqual([
      ['habit.create', A, { name: 'Leer' }],
      ['habit.update', A, { archived: true }],
    ]);
  });

  it('regla 5: marcar varias veces el mismo día = el último, en la posición del anterior', () => {
    const cola = [enCola(1, log(true)), enCola(2, log(true, '2026-11-02'))];
    const r = anadir(cola, log(false));
    expect(r.map((o) => o.seq)).toEqual([1, 2]);
    expect(r[0]?.datos).toEqual({ day: '2026-11-01', done: false });
  });

  it('regla 6: reordenar = el último, al final', () => {
    const cola = [enCola(1, reorder([A, B])), enCola(2, taskCreate())];
    expect(resumen(anadir(cola, reorder([B, A])))).toEqual([
      ['task.create', B, { title: 'Pan' }],
      ['habit.reorder', null, { ids: [B, A] }],
    ]);
  });

  it('I1: mantiene el orden relativo entre elementos distintos', () => {
    const cola = [enCola(1, habitCreate()), enCola(2, taskCreate())];
    expect(anadir(cola, habitUpdate({ name: 'X' })).map((o) => o.entityId)).toEqual([A, B]);
  });

  it('I2: nunca toca ni elimina una operación que se está enviando', () => {
    const enviando = [enCola(1, habitCreate(), true), enCola(2, log(true), true), enCola(3, reorder([A]), true)];
    for (const cambio of [habitDelete(), habitUpdate({ name: 'X' }), log(false), reorder([B])]) {
      expect(compactar(enviando, nueva(cambio))).toEqual({ borrar: [], actualizar: [], anadir: [nueva(cambio)] });
    }
  });

  it('I3: el estado final es el mismo que sin compactar', () => {
    const cambios = [
      taskCreate(),
      taskUpdate({ done: true }),
      taskUpdate({ title: 'Pan integral' }),
      habitUpdate({ name: 'Uno' }),
      log(true),
      log(false),
      habitUpdate({ name: 'Dos' }),
    ];
    const estado = (ops: CambioNuevo[]) => {
      const s: Record<string, object> = {};
      for (const o of ops) {
        const clave = o.tipo === 'habit.log' ? `${o.entityId}:${o.datos.day}` : `${o.entityId}`;
        s[clave] = { ...s[clave], ...o.datos };
      }
      return s;
    };
    expect(estado(cambios.reduce(anadir, [] as Operacion[]))).toEqual(estado(cambios));
  });
});

describe('aPeticion()', () => {
  const p = (c: CambioNuevo) => aPeticion(enCola(1, c));

  it('traduce los 8 tipos', () => {
    expect(p(habitCreate())).toEqual({ method: 'POST', url: '/api/v1/habits', body: { id: A, name: 'Leer' } });
    expect(p(habitUpdate({ name: 'X' }))).toEqual({ method: 'PATCH', url: `/api/v1/habits/${A}`, body: { name: 'X' } });
    expect(p(habitDelete())).toEqual({ method: 'DELETE', url: `/api/v1/habits/${A}` });
    expect(p(log(true))).toEqual({ method: 'PUT', url: `/api/v1/habits/${A}/logs/2026-11-01` });
    expect(p(log(false))).toEqual({ method: 'DELETE', url: `/api/v1/habits/${A}/logs/2026-11-01` });
    expect(p(reorder([A, B]))).toEqual({ method: 'PUT', url: '/api/v1/habits/reorder', body: { ids: [A, B] } });
    expect(p(taskCreate())).toEqual({ method: 'POST', url: '/api/v1/tasks', body: { id: B, title: 'Pan' } });
    expect(p(taskUpdate({ done: true }))).toEqual({ method: 'PATCH', url: `/api/v1/tasks/${B}`, body: { done: true } });
    expect(p({ tipo: 'task.delete', entityId: B, datos: {}, etiqueta: 'Pan' })).toEqual({
      method: 'DELETE',
      url: `/api/v1/tasks/${B}`,
    });
  });
});

describe('clasificar()', () => {
  const upd = enCola(1, habitUpdate({ name: 'X' }));
  const alta = enCola(1, habitCreate());

  it('2xx → confirmado', () => {
    for (const status of [200, 201, 204]) expect(clasificar(upd, { status })).toEqual({ accion: 'confirmar' });
  });

  it('404 en update, log o delete → descartar por borrado', () => {
    for (const c of [habitUpdate({ name: 'X' }), log(true), habitDelete(), taskUpdate({ done: true })]) {
      expect(clasificar(enCola(1, c), { status: 404 })).toEqual({ accion: 'descartar', motivo: 'borrado' });
    }
  });

  it('400/409/413/422 y 404 en un alta → descartar con el mensaje del servidor', () => {
    for (const status of [400, 404, 409, 413, 422]) {
      expect(clasificar(alta, { status, mensaje: 'Ya existe.' })).toEqual({
        accion: 'descartar',
        motivo: 'rechazo',
        mensaje: 'Ya existe.',
      });
    }
  });

  it('401 → pausa', () => {
    expect(clasificar(upd, { status: 401 })).toEqual({ accion: 'pausar' });
  });

  it('408, 429, 5xx, red y tiempo agotado → reintentar', () => {
    for (const status of [408, 429, 500, 503]) expect(clasificar(upd, { status })).toEqual({ accion: 'reintentar' });
    expect(clasificar(upd, new TypeError('fetch failed'))).toEqual({ accion: 'reintentar' });
    expect(clasificar(upd, new DOMException('t', 'TimeoutError'))).toEqual({ accion: 'reintentar' });
  });

  it('respeta Retry-After', () => {
    expect(clasificar(upd, { status: 429, retryAfter: '30' })).toEqual({ accion: 'reintentar', retryAfter: 30 });
  });
});

describe('esperaReintento()', () => {
  it('2 s, 4 s, 8 s… hasta 60 s, con ±20 % de azar', () => {
    for (const [intentos, base] of [[1, 2000], [2, 4000], [3, 8000], [10, 60_000]] as const) {
      const ms = esperaReintento(intentos);
      expect(ms).toBeGreaterThanOrEqual(base * 0.8);
      expect(ms).toBeLessThanOrEqual(base * 1.2);
    }
  });

  it('nunca reintenta antes de lo que pide Retry-After', () => {
    expect(esperaReintento(1, 30)).toBe(30_000);
    expect(esperaReintento(1, 120)).toBe(120_000);
  });
});

describe('validarCambio()', () => {
  it('aplica los esquemas del servidor y no deja claves sin valor', () => {
    const ok = validarCambio({ tipo: 'task.update', entityId: B, datos: { title: ' Pan ' }, etiqueta: 'Pan' });
    expect(ok.ok && ok.cambio.datos).toStrictEqual({ title: 'Pan' });
    expect(validarCambio({ tipo: 'task.create', entityId: B, datos: { title: '' }, etiqueta: '' }).ok).toBe(false);
  });
});

describe('descartarEnCascada(cola, opRechazada)', () => {
  it('un alta rechazada arrastra las operaciones posteriores sobre ese elemento', () => {
    const cola = [
      enCola(1, habitCreate(), true),
      enCola(2, log(true)),
      enCola(3, taskCreate()),
      enCola(4, reorder([B, A])),
      enCola(5, habitUpdate({ name: 'x' })),
    ];
    const r = descartarEnCascada(cola, cola[0]!);
    expect(r.borrar).toEqual([1, 2, 5]);
    expect(r.actualizar.map((o) => [o.seq, o.datos])).toEqual([[4, { ids: [B] }]]);
    expect(r.nMas).toBe(2);
  });

  it('un reordenamiento que queda vacío se borra', () => {
    const cola = [enCola(1, habitCreate(), true), enCola(2, reorder([A]))];
    expect(descartarEnCascada(cola, cola[0]!)).toEqual({ borrar: [1, 2], actualizar: [], nMas: 0 });
  });

  it('si no es un alta, solo se descarta esa operación', () => {
    const cola = [enCola(1, habitUpdate({ name: 'x' }), true), enCola(2, log(true))];
    expect(descartarEnCascada(cola, cola[0]!)).toEqual({ borrar: [1], actualizar: [], nMas: 0 });
  });
});

describe('textoAviso(op, resultado, nMas)', () => {
  it('elemento borrado en otro dispositivo', () => {
    expect(textoAviso(nueva(taskUpdate({ done: true })), { motivo: 'borrado' }, 0)).toBe(
      'La tarea “Pan” se borró en otro dispositivo; tu cambio no se ha aplicado.',
    );
    expect(textoAviso(nueva(log(true)), { motivo: 'borrado' }, 0)).toBe(
      'El hábito “Leer” se borró en otro dispositivo; tu cambio no se ha aplicado.',
    );
  });

  it('rechazo del servidor, sin duplicar el punto final', () => {
    const rechazo = { motivo: 'rechazo', mensaje: 'Has alcanzado el máximo permitido.' } as const;
    expect(textoAviso(nueva(habitCreate()), rechazo, 0)).toBe('No se ha guardado “Leer”: Has alcanzado el máximo permitido.');
    expect(textoAviso(nueva(habitCreate()), rechazo, 1)).toBe(
      'No se ha guardado “Leer”: Has alcanzado el máximo permitido. (y 1 cambio más sobre él)',
    );
    expect(textoAviso(nueva(habitCreate()), rechazo, 3)).toContain('(y 3 cambios más sobre él)');
  });
});

describe('006: «no finalizada» en la cola', () => {
  it('sobre un alta pendiente se envía aparte, como done', () => {
    const cola = [taskCreate(), taskUpdate({ title: 'Pan integral', unfinished: true })].reduce(anadir, [] as Operacion[]);
    expect(resumen(cola)).toEqual([
      ['task.create', B, { title: 'Pan integral' }],
      ['task.update', B, { unfinished: true }],
    ]);
  });

  it('aPeticion lo envía en el PATCH', () => {
    expect(aPeticion(enCola(1, taskUpdate({ unfinished: true })))).toEqual({
      method: 'PATCH',
      url: `/api/v1/tasks/${B}`,
      body: { unfinished: true },
    });
  });

  it('validarCambio lo conserva y rechaza combinarlo con done', () => {
    const r = validarCambio(taskUpdate({ unfinished: true }));
    expect(r).toMatchObject({ ok: true, cambio: { datos: { unfinished: true } } });
    expect(validarCambio(taskUpdate({ done: true, unfinished: true })).ok).toBe(false);
  });
});

describe('006: completada y no finalizada seguidas en la cola', () => {
  it('gana la última y no se envían juntas', () => {
    const hecha = [taskUpdate({ title: 'X', done: true }), taskUpdate({ unfinished: true })].reduce(anadir, [] as Operacion[]);
    expect(resumen(hecha)).toEqual([['task.update', B, { title: 'X', unfinished: true }]]);
    const cerrada = [taskUpdate({ unfinished: true }), taskUpdate({ done: true })].reduce(anadir, [] as Operacion[]);
    expect(resumen(cerrada)).toEqual([['task.update', B, { done: true }]]);
  });
});

describe('006: overdue.snooze', () => {
  const aplazar = (day: string): CambioNuevo => ({ tipo: 'overdue.snooze', entityId: null, datos: { day }, etiqueta: 'Tareas vencidas' });

  it('se queda solo la última sin enviar', () => {
    const cola = [aplazar('2026-12-09'), taskCreate(), aplazar('2026-12-10')].reduce(anadir, [] as Operacion[]);
    expect(resumen(cola)).toEqual([
      ['task.create', B, { title: 'Pan' }],
      ['overdue.snooze', null, { day: '2026-12-10' }],
    ]);
    const enviando = [enCola(1, aplazar('2026-12-09'), true)];
    expect(compactar(enviando, nueva(aplazar('2026-12-10'))).borrar).toEqual([]);
  });

  it('es un PATCH a /api/v1/me', () => {
    expect(aPeticion(enCola(1, aplazar('2026-12-10')))).toEqual({
      method: 'PATCH',
      url: '/api/v1/me',
      body: { overdueSnoozedDay: '2026-12-10' },
    });
  });

  it('validarCambio no pide identificador y rechaza un día mal formado', () => {
    expect(validarCambio(aplazar('2026-12-10')).ok).toBe(true);
    expect(validarCambio(aplazar('10/12/2026')).ok).toBe(false);
  });

  it('un rechazo se descarta con el aviso genérico, nunca como «borrado en otro dispositivo»', () => {
    const operacion = enCola(1, aplazar('2026-12-10'));
    for (const status of [400, 404]) {
      expect(clasificar(operacion, { status, mensaje: 'Fecha inválida' })).toEqual({
        accion: 'descartar',
        motivo: 'rechazo',
        mensaje: 'Fecha inválida',
      });
    }
    expect(textoAviso(operacion, { motivo: 'rechazo', mensaje: 'Fecha inválida' }, 0)).toBe(
      'No se ha guardado “Tareas vencidas”: Fecha inválida.',
    );
  });
});
