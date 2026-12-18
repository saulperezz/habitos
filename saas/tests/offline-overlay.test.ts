import { describe, expect, it } from 'vitest';
import {
  aplicarPendientesHoy,
  aplicarPendientesTareas,
  avanzarDia,
  elegirCopia,
  hechoEl,
  hechosDe,
  hoyConPendientes,
  mejorDe,
  type DatosHoy,
  type DatosTareas,
  repasoPendiente,
} from '@/lib/offline/overlay';
import type { CambioNuevo, Operacion } from '@/lib/offline/queue';
import type { Task } from '@/lib/db/types';
import { rachaActual } from '@/lib/rachas';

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
  tasks: [],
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

let seq = 0;
const op = (cambio: Omit<CambioNuevo, 'etiqueta'>): Operacion =>
  ({ ...cambio, etiqueta: 'x', seq: ++seq, userId: 'u', creadaEn: Date.parse('2026-11-01T12:00:00Z'), enviando: false, intentos: 0 }) as Operacion;

const marcar = (id: string, day: string, done: boolean) => op({ tipo: 'habit.log', entityId: id, datos: { day, done } });

describe('aplicarPendientesHoy: habit.log', () => {
  const hechos = (datos: DatosHoy) => datos.habits.map((h) => h.done);

  it('marca y desmarca; varias veces = el último', () => {
    const cola = [marcar('b', '2026-11-01', true), marcar('a', '2026-11-01', false)];
    expect(hechos(aplicarPendientesHoy(datosHoy(), cola))).toEqual([false, true]);
    expect(hechos(aplicarPendientesHoy(datosHoy(), [...cola, marcar('a', '2026-11-01', true)]))).toEqual([true, true]);
  });

  it('ignora otros días y no modifica los datos de entrada', () => {
    const datos = datosHoy();
    expect(hechos(aplicarPendientesHoy(datos, [marcar('b', '2026-10-31', true)]))).toEqual([true, false]);
    aplicarPendientesHoy(datos, [marcar('b', '2026-11-01', true)]);
    expect(datos).toEqual(datosHoy());
  });

  it('hoyConPendientes: aplica cada día antes de pasar al siguiente', () => {
    const cola = [marcar('b', '2026-11-01', true), marcar('b', '2026-11-02', true)];
    const nuevo = hoyConPendientes(datosHoy(), cola, '2026-11-03');
    expect(nuevo.today).toBe('2026-11-03');
    expect(nuevo.habits[1]).toMatchObject({ done: false, streakBefore: 7 });
  });
});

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

const datosTareas = (): DatosTareas => ({
  today: '2026-11-01',
  nowTime: '10:00',
  pending: [tarea('p1', { due_date: '2026-11-05', note: 'nota' })],
  done: [tarea('h1', { done_at: '2026-10-30T00:00:00Z' })],
  unfinished: [],
});

describe('aplicarPendientesTareas', () => {
  const ids = (d: DatosTareas) => [d.pending.map((t) => t.id), d.done.map((t) => t.id)];
  const crear = (id: string, datos: { title: string; dueDate?: string }) => op({ tipo: 'task.create', entityId: id, datos });
  const editar = (id: string, datos: object) => op({ tipo: 'task.update', entityId: id, datos });
  const borrar = (id: string) => op({ tipo: 'task.delete', entityId: id, datos: {} });

  it('crea en el orden del servidor (fecha, sin fecha al final) y no duplica', () => {
    const cola = [crear('n1', { title: 'Sin fecha' }), crear('n2', { title: 'Antes', dueDate: '2026-11-02' })];
    const d = aplicarPendientesTareas(datosTareas(), cola);
    expect(ids(d)[0]).toEqual(['n2', 'p1', 'n1']);
    expect(ids(aplicarPendientesTareas(d, cola))[0]).toEqual(['n2', 'p1', 'n1']);
  });

  it('edita solo los campos enviados', () => {
    const d = aplicarPendientesTareas(datosTareas(), [editar('p1', { title: 'Nuevo' })]);
    expect(d.pending[0]).toMatchObject({ title: 'Nuevo', note: 'nota', due_date: '2026-11-05' });
  });

  it('completar y descompletar mueven entre pending y done', () => {
    const d = aplicarPendientesTareas(datosTareas(), [editar('p1', { done: true })]);
    expect(ids(d)).toEqual([[], ['p1', 'h1']]);
    expect(ids(aplicarPendientesTareas(d, [editar('h1', { done: false })]))[0]).toEqual(['h1']);
  });

  it('borra; crear y luego editar, completar o borrar', () => {
    expect(ids(aplicarPendientesTareas(datosTareas(), [borrar('p1'), borrar('h1')]))).toEqual([[], []]);
    const alta = crear('n1', { title: 'a' });
    const d = aplicarPendientesTareas(datosTareas(), [alta, editar('n1', { title: 'b' }), editar('n1', { done: true })]);
    expect(d.done[0]).toMatchObject({ id: 'n1', title: 'b' });
    expect(ids(aplicarPendientesTareas(datosTareas(), [alta, borrar('n1')]))).toEqual(ids(datosTareas()));
  });
});

describe('aplicarPendientesHoy: organizar hábitos', () => {
  const nombres = (d: DatosHoy) => d.habits.map((h) => h.name);
  const crear = (id: string, name: string) => op({ tipo: 'habit.create', entityId: id, datos: { name } });
  const editar = (id: string, datos: object) => op({ tipo: 'habit.update', entityId: id, datos });

  it('un alta aparece al final, una sola vez, y se puede marcar', () => {
    const cola = [crear('n', 'Nuevo'), marcar('n', '2026-11-01', true)];
    const d = aplicarPendientesHoy(aplicarPendientesHoy(datosHoy(), cola), cola);
    expect(nombres(d)).toEqual(['Leer', 'Correr', 'Nuevo']);
    expect(d.habits[2]).toMatchObject({ done: true, position: 2, streakBefore: 0 });
  });

  it('edita nombre y descripción', () => {
    const d = aplicarPendientesHoy(datosHoy(), [editar('a', { name: 'Leer 20' })]);
    expect(d.habits[0]).toMatchObject({ name: 'Leer 20', description: null });
    expect(aplicarPendientesHoy(d, [editar('a', { description: 'x' })]).habits[0]).toMatchObject({
      name: 'Leer 20',
      description: 'x',
    });
  });

  it('archivar lo pasa a archived y recuperar lo devuelve con su position', () => {
    const d = aplicarPendientesHoy(datosHoy(), [editar('a', { archived: true })]);
    expect(nombres(d)).toEqual(['Correr']);
    expect(d.archived).toMatchObject([{ id: 'a', name: 'Leer' }]);
    const vuelto = aplicarPendientesHoy(d, [editar('a', { archived: false })]);
    expect(nombres(vuelto)).toEqual(['Leer', 'Correr']);
    expect(vuelto.habits[0]).toMatchObject({ done: true, streakBefore: 3 });
    expect(vuelto.archived).toEqual([]);
  });

  it('borra activos y archivados', () => {
    const borrar = op({ tipo: 'habit.delete', entityId: 'a', datos: {} });
    expect(nombres(aplicarPendientesHoy(datosHoy(), [borrar]))).toEqual(['Correr']);
    expect(aplicarPendientesHoy(datosHoy(), [editar('a', { archived: true }), borrar]).archived).toEqual([]);
  });

  it('reordena', () => {
    const d = aplicarPendientesHoy(datosHoy(), [op({ tipo: 'habit.reorder', entityId: null, datos: { ids: ['b', 'a'] } })]);
    expect(nombres(d)).toEqual(['Correr', 'Leer']);
  });
});


describe('006: aplicarPendientesTareas con «no finalizada»', () => {
  const editar = (id: string, datos: object) => op({ tipo: 'task.update', entityId: id, datos });
  const ids = (d: DatosTareas) => ({
    pending: d.pending.map((t) => t.id),
    done: d.done.map((t) => t.id),
    unfinished: d.unfinished.map((t) => t.id),
  });

  it('mueve entre pendiente, no finalizada y completada', () => {
    const cerrada = aplicarPendientesTareas(datosTareas(), [editar('p1', { unfinished: true })]);
    expect(ids(cerrada)).toEqual({ pending: [], done: ['h1'], unfinished: ['p1'] });
    expect(cerrada.unfinished[0]).toMatchObject({ done_at: null, due_date: '2026-11-05' });
    expect(cerrada.unfinished[0]!.unfinished_at).not.toBeNull();

    const hecha = aplicarPendientesTareas(cerrada, [editar('p1', { done: true })]);
    expect(ids(hecha)).toEqual({ pending: [], done: ['p1', 'h1'], unfinished: [] });
    expect(hecha.done[0]!.unfinished_at).toBeNull();

    const deNuevo = aplicarPendientesTareas(hecha, [editar('p1', { unfinished: true })]);
    expect(ids(deNuevo)).toEqual({ pending: [], done: ['h1'], unfinished: ['p1'] });
    expect(deNuevo.unfinished[0]!.done_at).toBeNull();

    expect(ids(aplicarPendientesTareas(cerrada, [editar('p1', { unfinished: false })])))
      .toEqual({ pending: ['p1'], done: ['h1'], unfinished: [] });
  });

  it('edita y borra una no finalizada sin cambiarla de lista', () => {
    const cerrada = aplicarPendientesTareas(datosTareas(), [editar('p1', { unfinished: true })]);
    const editada = aplicarPendientesTareas(cerrada, [editar('p1', { title: 'Otro' })]);
    expect(editada.unfinished[0]).toMatchObject({ id: 'p1', title: 'Otro' });
    expect(ids(aplicarPendientesTareas(cerrada, [op({ tipo: 'task.delete', entityId: 'p1', datos: {} })])).unfinished).toEqual([]);
  });

  it('una copia antigua sin unfinished se lee como lista vacía', () => {
    const antigua = datosTareas() as Partial<DatosTareas>;
    delete antigua.unfinished;
    expect(aplicarPendientesTareas(antigua as DatosTareas, []).unfinished).toEqual([]);
    expect(aplicarPendientesTareas(antigua as DatosTareas, [editar('p1', { unfinished: true })]).unfinished.map((t) => t.id))
      .toEqual(['p1']);
  });
});

describe('006: Hoy con las tareas de hoy', () => {
  const conTareas = (): DatosHoy => ({
    ...datosHoy(),
    tasks: [tarea('vencida', { due_date: '2026-10-28' }), tarea('de-hoy', { due_date: '2026-11-01' })],
  });
  const ids = (d: DatosHoy) => d.tasks.map((t) => t.id);

  it('una copia antigua sin tasks se lee como lista vacía', () => {
    const antigua = datosHoy() as Partial<DatosHoy>;
    delete antigua.tasks;
    expect(hoyConPendientes(antigua as DatosHoy, [], '2026-11-01').tasks).toEqual([]);
  });

  it('una tarea creada sin conexión para hoy aparece; una futura o sin fecha, no', () => {
    const cola = [
      op({ tipo: 'task.create', entityId: 'n1', datos: { title: 'Hoy', dueDate: '2026-11-01' } }),
      op({ tipo: 'task.create', entityId: 'n2', datos: { title: 'Mañana', dueDate: '2026-11-02' } }),
      op({ tipo: 'task.create', entityId: 'n3', datos: { title: 'Algún día' } }),
    ];
    expect(ids(hoyConPendientes(conTareas(), cola, '2026-11-01'))).toEqual(['vencida', 'de-hoy', 'n1']);
    // Al pasar de día, la de mañana ya toca.
    expect(ids(hoyConPendientes(conTareas(), cola, '2026-11-02'))).toEqual(['vencida', 'de-hoy', 'n1', 'n2']);
  });

  it('completar, cerrar, reprogramar o borrar sin conexión la quita al momento', () => {
    const editar = (datos: object) => op({ tipo: 'task.update', entityId: 'de-hoy', datos });
    for (const cambio of [{ done: true }, { unfinished: true }, { dueDate: '2026-11-09' }]) {
      expect(ids(hoyConPendientes(conTareas(), [editar(cambio)], '2026-11-01'))).toEqual(['vencida']);
    }
    const borrada = op({ tipo: 'task.delete', entityId: 'vencida', datos: {} });
    expect(ids(hoyConPendientes(conTareas(), [borrada], '2026-11-01'))).toEqual(['de-hoy']);
  });
});

describe('006: historial de la ficha al cambiar de día', () => {
  const con = (): DatosHoy => {
    const d = datosHoy();
    return { ...d, habits: d.habits.map((h) => ({ ...h, recientes: ['2026-10-19', '2026-10-31'], mejorAntes: 3 })) };
  };

  it('añade el día hecho, descarta lo anterior a 13 días y actualiza la mejor racha', () => {
    const [leer, correr] = avanzarDia(con(), '2026-11-02').habits;
    expect(leer).toMatchObject({ recientes: ['2026-10-31', '2026-11-01'], mejorAntes: 4 });
    expect(correr).toMatchObject({ recientes: ['2026-10-31'], mejorAntes: 3 });
  });

  it('sin esos datos (copia antigua) no se inventan', () => {
    const [leer] = avanzarDia(datosHoy(), '2026-11-02').habits;
    expect(leer).not.toHaveProperty('recientes');
    expect(leer).not.toHaveProperty('mejorAntes');
  });
});

describe('006: repasoPendiente(datos, diaRepaso, hechoLocal)', () => {
  const dia = '2026-11-01';
  const datos = (marcados: [boolean, boolean]): DatosHoy => ({
    ...datosHoy(),
    habits: datosHoy().habits.map((h, i) => ({ ...h, done: marcados[i]! })),
    reviewCompleted: false,
  });

  it('se muestra mientras quede algún hábito sin marcar', () => {
    expect(repasoPendiente(datos([true, false]), dia, null)).toBe(true);
  });

  it('se oculta cuando todos están marcados y el día de Hoy es el del repaso', () => {
    expect(repasoPendiente(datos([true, true]), dia, null)).toBe(false);
  });

  it('no vuelve al desmarcar si ya quedó hecho ese día', () => {
    expect(repasoPendiente(datos([true, false]), dia, dia)).toBe(false);
    expect(repasoPendiente(datos([true, false]), dia, '2026-10-31')).toBe(true);
  });

  it('entre las 00:00 y las 04:00 marcar todo el día nuevo no oculta el repaso de ayer', () => {
    expect(repasoPendiente(datos([true, true]), '2026-10-31', null)).toBe(true);
  });

  it('no se muestra si no toca o el servidor ya lo da por hecho', () => {
    expect(repasoPendiente({ ...datos([false, false]), reviewDue: false }, dia, null)).toBe(false);
    expect(repasoPendiente({ ...datos([false, false]), reviewCompleted: true }, dia, null)).toBe(false);
  });

  it('sin conexión se calcula con la cola aplicada', () => {
    const marcado: Operacion = {
      tipo: 'habit.log', entityId: 'b', datos: { day: dia, done: true }, etiqueta: 'Correr',
      seq: 1, userId: 'u', creadaEn: 0, enviando: false, intentos: 0,
    };
    const visto = aplicarPendientesHoy(datos([true, false]), [marcado]);
    expect(repasoPendiente(visto, dia, null)).toBe(false);
  });
});

describe('008: hechosDe(h, today), hechoEl(h, dia, today) y mejorDe(h, today)', () => {
  const base = { id: 'm', name: 'Menjar', description: null, position: 0 };

  it('con `hechos` devuelve ese conjunto, sin mirar nada más', () => {
    const h = { ...base, hechos: ['2026-12-14', '2026-12-15', '2026-12-16'] };
    expect([...hechosDe(h, '2026-12-18')]).toEqual(['2026-12-14', '2026-12-15', '2026-12-16']);
    expect(hechoEl(h, '2026-12-15', '2026-12-18')).toBe(true);
    expect(hechoEl(h, '2026-12-17', '2026-12-18')).toBe(false);
    expect(mejorDe(h, '2026-12-18')).toBe(3);
  });

  it('copia anterior a la 008: recientes ∪ (done ? {today} : ∅)', () => {
    const h = { ...base, done: true, streakBefore: 0, recientes: ['2026-12-15'] };
    expect([...hechosDe(h, '2026-12-18')].sort()).toEqual(['2026-12-15', '2026-12-18']);
    expect(hechoEl(h, '2026-12-18', '2026-12-18')).toBe(true);
    expect(hechoEl(h, '2026-12-17', '2026-12-18')).toBe(false);
    const sin = { ...base, done: false, streakBefore: 0 }; // anterior a la 006: ni recientes
    expect([...hechosDe(sin, '2026-12-18')]).toEqual([]);
  });

  it('copia anterior a la 008: NUNCA usa streakBefore (el valor inflado)', () => {
    const h = { ...base, done: false, streakBefore: 3, recientes: ['2026-12-14', '2026-12-15', '2026-12-16'] };
    // El 17 no está hecho: la racha de hoy (18) es 0 aunque streakBefore diga 3.
    expect(rachaActual(hechosDe(h, '2026-12-18'), '2026-12-18')).toBe(0);
    const sinRecientes = { ...base, done: false, streakBefore: 3 };
    expect(rachaActual(hechosDe(sinRecientes, '2026-12-18'), '2026-12-18')).toBe(0);
  });

  it('mejorDe en copias antiguas = max(mejorAntes ?? 0, mejorRacha(conjunto))', () => {
    const antigua = { ...base, done: true, streakBefore: 1, recientes: ['2026-12-17'], mejorAntes: 6 };
    expect(mejorDe(antigua, '2026-12-18')).toBe(6); // hechos {17, 18} = 2; mejorAntes 6
    const corta = { ...base, done: true, streakBefore: 1, recientes: ['2026-12-17'], mejorAntes: 1 };
    expect(mejorDe(corta, '2026-12-18')).toBe(2);
    const sinMejor = { ...base, done: true, streakBefore: 0 };
    expect(mejorDe(sinMejor, '2026-12-18')).toBe(1);
  });
});
