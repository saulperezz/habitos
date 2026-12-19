import { describe, expect, it } from 'vitest';
import {
  aplicarPendientesHoy,
  aplicarPendientesTareas,
  avanzarDia,
  diaCambiado,
  elegirCopia,
  hechoEl,
  hechosDe,
  hoyConPendientes,
  mejorDe,
  type DatosHoy,
  type DatosTareas,
  repasoPendiente,
  todoMarcado,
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
  // 008 (T011): al cambiar de día solo cambia `today` (y el repaso); nada se arrastra. Las rachas
  // salen de las fechas hechas, no de `streakBefore + 1`.
  it('día posterior: solo cambia today y el repaso; los hechos no se tocan', () => {
    const nuevo = avanzarDia(datosHoy(), '2026-11-02');
    expect(nuevo.today).toBe('2026-11-02');
    expect(nuevo.habits.map((h) => [hechoEl(h, '2026-11-01', nuevo.today), hechoEl(h, '2026-11-02', nuevo.today)])).toEqual([
      [true, false],
      [false, false],
    ]);
    expect(nuevo.reviewDue).toBe(false);
    expect(nuevo.reviewCompleted).toBe(false);
  });

  it('Menjar con hoy hecho, al avanzar un día: la racha es la que había hasta ayer, nunca streakBefore + 1', () => {
    const datos: DatosHoy = {
      ...datosHoy(),
      habits: [{ id: 'm', name: 'Menjar', description: null, position: 0, hechos: ['2026-10-30', '2026-10-31', '2026-11-01'] }],
    };
    const nuevo = avanzarDia(datos, '2026-11-02');
    expect(nuevo.habits[0]).toBe(datos.habits[0]); // el hábito es el mismo objeto: no se toca
    expect(rachaActual(hechosDe(nuevo.habits[0]!, nuevo.today), nuevo.today)).toBe(3);
  });

  it('copia anterior a la 008 con streakBefore inflado: tras avanzar, racha 0 (nunca 4)', () => {
    const datos: DatosHoy = {
      ...datosHoy(),
      habits: [{ id: 'm', name: 'Menjar', description: null, position: 0, done: false, streakBefore: 3, recientes: ['2026-10-29'] }],
    };
    const nuevo = avanzarDia(datos, '2026-11-02');
    expect(rachaActual(hechosDe(nuevo.habits[0]!, nuevo.today), nuevo.today)).toBe(0);
    const hecho: DatosHoy = { ...datos, habits: [{ ...datos.habits[0]!, done: true }] };
    const dia2 = avanzarDia(hecho, '2026-11-02');
    expect(rachaActual(hechosDe(dia2.habits[0]!, dia2.today), dia2.today)).toBe(1); // solo el 1: no 3 + 1
  });

  it('si pasan varios días, la racha se corta sola (el conjunto no cambia)', () => {
    const nuevo = avanzarDia(datosHoy(), '2026-11-04');
    expect(nuevo.habits.map((h) => rachaActual(hechosDe(h, nuevo.today), nuevo.today))).toEqual([0, 0]);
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
  const hechos = (datos: DatosHoy) => datos.habits.map((h) => hechoEl(h, datos.today, datos.today));

  it('marca y desmarca; varias veces = el último', () => {
    const cola = [marcar('b', '2026-11-01', true), marcar('a', '2026-11-01', false)];
    expect(hechos(aplicarPendientesHoy(datosHoy(), cola))).toEqual([false, true]);
    expect(hechos(aplicarPendientesHoy(datosHoy(), [...cola, marcar('a', '2026-11-01', true)]))).toEqual([true, true]);
  });

  it('no modifica los datos de entrada', () => {
    const datos = datosHoy();
    aplicarPendientesHoy(datos, [marcar('b', '2026-11-01', true)]);
    expect(datos).toEqual(datosHoy());
  });

  // 008 (FR-017, FR-020): un marcado de cualquier día se aplica al conjunto del hábito; antes solo
  // se aplicaban los de hoy y los demás se descartaban.
  it('un marcado de otro día (ayer) se aplica a su día y no toca el de hoy', () => {
    const d = aplicarPendientesHoy(datosHoy(), [marcar('b', '2026-10-31', true)]);
    expect(hechos(d)).toEqual([true, false]); // hoy, igual que antes
    expect(hechoEl(d.habits[1]!, '2026-10-31', d.today)).toBe(true);
  });

  it('hoyConPendientes: aplica cada día antes de pasar al siguiente', () => {
    const cola = [marcar('b', '2026-11-01', true), marcar('b', '2026-11-02', true)];
    const nuevo = hoyConPendientes(datosHoy(), cola, '2026-11-03');
    expect(nuevo.today).toBe('2026-11-03');
    // Marcado el 1 y el 2: el 3 está pendiente y no corta → racha 2 (antes 5 + 2 = 7, arrastrada).
    expect([...hechosDe(nuevo.habits[1]!, nuevo.today)].sort()).toEqual(['2026-11-01', '2026-11-02']);
    expect(hechoEl(nuevo.habits[1]!, '2026-11-03', nuevo.today)).toBe(false);
    expect(rachaActual(hechosDe(nuevo.habits[1]!, nuevo.today), nuevo.today)).toBe(2);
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
    expect(d.habits[2]).toMatchObject({ position: 2, hechos: ['2026-11-01'] });
    expect(rachaActual(hechosDe(d.habits[2]!, d.today), d.today)).toBe(1);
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
    expect(hechoEl(vuelto.habits[0]!, '2026-11-01', vuelto.today)).toBe(true);
    expect(vuelto.habits[0]).toMatchObject({ id: 'a' });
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

describe('006/008: historial de la ficha al cambiar de día', () => {
  const con = (): DatosHoy => {
    const d = datosHoy();
    return {
      ...d,
      habits: d.habits.map((h, i) => ({ ...h, hechos: i === 0 ? ['2026-10-19', '2026-10-31', '2026-11-01'] : ['2026-10-19', '2026-10-31'] })),
    };
  };

  it('el conjunto de fechas no cambia al avanzar: «Últimos 14 días» y la mejor racha salen de él', () => {
    const nuevo = avanzarDia(con(), '2026-11-02');
    const [leer, correr] = nuevo.habits;
    expect([...hechosDe(leer!, nuevo.today)]).toEqual(['2026-10-19', '2026-10-31', '2026-11-01']);
    expect(mejorDe(leer!, nuevo.today)).toBe(2);
    expect(mejorDe(correr!, nuevo.today)).toBe(1);
  });

  it('copia antigua: el avance la convierte en conjunto sin inventar recientes ni mejorAntes', () => {
    const [leer] = avanzarDia(datosHoy(), '2026-11-02').habits;
    expect(leer).not.toHaveProperty('recientes');
    expect(leer).not.toHaveProperty('mejorAntes');
    expect(leer).not.toHaveProperty('done');
    expect(leer).toMatchObject({ hechos: ['2026-11-01'] });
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

describe('008: hoyConPendientes con marcas de hoy sobre el conjunto', () => {
  const nuevos = (): DatosHoy => ({
    ...datosHoy(),
    habits: [
      { id: 'a', name: 'Leer', description: null, position: 0, hechos: ['2026-10-30', '2026-10-31'] },
      { id: 'b', name: 'Correr', description: null, position: 1, hechos: ['2026-11-01'] },
    ],
  });

  it('un habit.log de hoy añade el día al conjunto y otro lo quita', () => {
    const d = hoyConPendientes(nuevos(), [marcar('a', '2026-11-01', true), marcar('b', '2026-11-01', false)], '2026-11-01');
    expect([...hechosDe(d.habits[0]!, d.today)]).toEqual(['2026-10-30', '2026-10-31', '2026-11-01']);
    expect([...hechosDe(d.habits[1]!, d.today)]).toEqual([]);
    expect(rachaActual(hechosDe(d.habits[0]!, d.today), d.today)).toBe(3);
  });

  it('marcar, desmarcar y volver a marcar deja el último, y aplicarlo dos veces da lo mismo', () => {
    const cola = [marcar('a', '2026-11-01', true), marcar('a', '2026-11-01', false), marcar('a', '2026-11-01', true)];
    const una = aplicarPendientesHoy(nuevos(), cola);
    expect(aplicarPendientesHoy(una, cola)).toEqual(una);
    expect(hechoEl(una.habits[0]!, '2026-11-01', una.today)).toBe(true);
  });
});

describe('008: todoMarcado(datos, diaRepaso) sobre los conjuntos (research D8)', () => {
  const datos = (hechos: Record<string, string[]>): DatosHoy => ({
    ...datosHoy(),
    today: '2026-11-02',
    habits: [
      { id: 'a', name: 'Leer', description: null, position: 0, hechos: hechos.a! },
      { id: 'b', name: 'Correr', description: null, position: 1, hechos: hechos.b! },
    ],
    reviewDue: true,
    reviewCompleted: false,
  });

  it('a la 01:30 (diaRepaso = ayer): todos con ayer en hechos → verdadero y el repaso ya no está pendiente', () => {
    const d = datos({ a: ['2026-11-01'], b: ['2026-11-01'] });
    expect(todoMarcado(d, '2026-11-01')).toBe(true);
    expect(repasoPendiente(d, '2026-11-01', null)).toBe(false);
  });

  it('con uno sin marcar ayer, no', () => {
    const d = datos({ a: ['2026-11-01'], b: ['2026-10-31'] });
    expect(todoMarcado(d, '2026-11-01')).toBe(false);
    expect(repasoPendiente(d, '2026-11-01', null)).toBe(true);
  });

  it('a las 05:00 (diaRepaso = hoy): marcar ayer no cuenta', () => {
    const d = datos({ a: ['2026-11-01'], b: ['2026-11-01'] });
    expect(todoMarcado(d, '2026-11-02')).toBe(false);
    expect(repasoPendiente(d, '2026-11-02', null)).toBe(true);
  });

  it('sin hábitos no hay nada que marcar', () => {
    expect(todoMarcado({ ...datos({ a: [], b: [] }), habits: [] }, '2026-11-01')).toBe(false);
  });
});

describe('008: marcas de otros días en la cola (FR-017)', () => {
  const nuevos = (): DatosHoy => ({
    ...datosHoy(),
    habits: [
      { id: 'a', name: 'Meditar', description: null, position: 0, hechos: ['2026-10-30'] },
      { id: 'b', name: 'Menjar', description: null, position: 1, hechos: ['2026-10-27', '2026-10-28', '2026-10-29'] },
    ],
    archived: [{ id: 'z', name: '20 flexiones', description: null, position: 2, archivedAt: '2026-10-31T00:00:00Z', hechos: ['2026-10-25'] }],
  });
  const racha = (d: DatosHoy, i: number, dia: string) => rachaActual(hechosDe(d.habits[i]!, d.today), dia);

  it('un habit.log de ayer (done: true) añade ayer al conjunto y cambia la racha de hoy y la de ayer', () => {
    const d = hoyConPendientes(nuevos(), [marcar('a', '2026-10-31', true)], '2026-11-01');
    expect([...hechosDe(d.habits[0]!, d.today)].sort()).toEqual(['2026-10-30', '2026-10-31']);
    expect(racha(d, 0, '2026-11-01')).toBe(2); // hoy pendiente no corta
    expect(racha(d, 0, '2026-10-31')).toBe(2);
    expect(racha(nuevos(), 0, '2026-11-01')).toBe(0); // sin la marca, hoy 0
  });

  it('con done: false lo quita', () => {
    const d = hoyConPendientes(nuevos(), [marcar('a', '2026-10-30', false)], '2026-11-01');
    expect([...hechosDe(d.habits[0]!, d.today)]).toEqual([]);
    expect(racha(d, 0, '2026-11-01')).toBe(0);
  });

  it('marca y desmarca ayer y hoy: gana la última operación de cada día', () => {
    const cola = [
      marcar('a', '2026-10-31', true),
      marcar('a', '2026-11-01', true),
      marcar('a', '2026-10-31', false),
      marcar('a', '2026-11-01', false),
      marcar('a', '2026-10-31', true),
    ];
    const d = hoyConPendientes(nuevos(), cola, '2026-11-01');
    expect([...hechosDe(d.habits[0]!, d.today)].sort()).toEqual(['2026-10-30', '2026-10-31']);
  });

  it('también sobre un hábito archivado (conserva sus hechos) y sobre copias antiguas', () => {
    const d = aplicarPendientesHoy(nuevos(), [marcar('z', '2026-10-31', true)]);
    expect([...hechosDe(d.archived[0]!, d.today)].sort()).toEqual(['2026-10-25', '2026-10-31']);
    const antigua: DatosHoy = { ...datosHoy(), habits: [{ id: 'a', name: 'Leer', description: null, position: 0, done: true, streakBefore: 9, recientes: ['2026-10-29'] }] };
    const e = aplicarPendientesHoy(antigua, [marcar('a', '2026-10-31', true)]);
    expect([...hechosDe(e.habits[0]!, e.today)].sort()).toEqual(['2026-10-29', '2026-10-31', '2026-11-01']);
  });
});

describe('008: medianoche con la cola (FR-020)', () => {
  const del17 = (): DatosHoy => ({
    ...datosHoy(),
    today: '2026-12-17',
    habits: [{ id: 'a', name: 'Meditar', description: null, position: 0, hechos: ['2026-12-15', '2026-12-16'] }],
  });

  it('una marca de las 23:59 del 17 (cola con day: 17) vista ya el 18: el 17 hecho y el 18 no', () => {
    const d = hoyConPendientes(del17(), [marcar('a', '2026-12-17', true)], '2026-12-18');
    const h = d.habits[0]!;
    expect(d.today).toBe('2026-12-18');
    expect(hechoEl(h, '2026-12-17', d.today)).toBe(true);
    expect(hechoEl(h, '2026-12-18', d.today)).toBe(false);
    expect(rachaActual(hechosDe(h, d.today), '2026-12-18')).toBe(3); // hoy pendiente no corta
  });

  it('marcar, desmarcar y volver a marcar ayer y hoy: el conjunto sigue a la última operación de cada día', () => {
    const cola = [
      marcar('a', '2026-12-17', true),
      marcar('a', '2026-12-18', true),
      marcar('a', '2026-12-17', false),
      marcar('a', '2026-12-17', true),
      marcar('a', '2026-12-18', false),
    ];
    const d = hoyConPendientes(del17(), cola, '2026-12-18');
    const h = d.habits[0]!;
    expect([...hechosDe(h, d.today)].sort()).toEqual(['2026-12-15', '2026-12-16', '2026-12-17']);
    expect(rachaActual(hechosDe(h, d.today), '2026-12-18')).toBe(3);
    expect(rachaActual(hechosDe(h, d.today), '2026-12-17')).toBe(3);
  });

  it('copia anterior a la 008 (streakBefore: 3, sin ayer en recientes) avanzada un día: racha 0, nunca 4', () => {
    const antigua: DatosHoy = {
      ...datosHoy(),
      today: '2026-12-17',
      habits: [{ id: 'a', name: 'Leer', description: null, position: 0, done: true, streakBefore: 3, recientes: [] }],
    };
    const d = avanzarDia(antigua, '2026-12-18');
    expect(rachaActual(hechosDe(d.habits[0]!, d.today), '2026-12-18')).toBe(1); // solo el 17, que estaba hecho
    const sinHoy = avanzarDia({ ...antigua, habits: [{ ...antigua.habits[0]!, done: false }] }, '2026-12-18');
    expect(rachaActual(hechosDe(sinHoy.habits[0]!, sinHoy.today), '2026-12-18')).toBe(0);
  });
});

describe('008: diaCambiado(vistaDia, hoyAhora) (research D7)', () => {
  it('el día siguiente al que se ve es el de siempre: no ha cambiado', () => {
    expect(diaCambiado('2026-12-17', '2026-12-18')).toBe(false);
  });
  it('dos días después o más: ha cambiado', () => {
    expect(diaCambiado('2026-12-17', '2026-12-19')).toBe(true);
    expect(diaCambiado('2026-12-17', '2026-12-25')).toBe(true);
  });
  it('con cambio de mes y de año', () => {
    expect(diaCambiado('2026-11-30', '2026-12-01')).toBe(false);
    expect(diaCambiado('2026-11-30', '2026-12-02')).toBe(true);
    expect(diaCambiado('2026-12-31', '2027-01-01')).toBe(false);
    expect(diaCambiado('2026-12-31', '2027-01-02')).toBe(true);
    expect(diaCambiado('2028-02-28', '2028-02-29')).toBe(false); // bisiesto
    expect(diaCambiado('2028-02-28', '2028-03-01')).toBe(true);
  });
  it('un reloj que va hacia atrás no cierra Ayer', () => {
    expect(diaCambiado('2026-12-17', '2026-12-17')).toBe(false);
    expect(diaCambiado('2026-12-17', '2026-12-16')).toBe(false);
  });
});
