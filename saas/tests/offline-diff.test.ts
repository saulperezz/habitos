import { describe, expect, it } from 'vitest';
import { camposCambiadosHabito, camposCambiadosTarea } from '@/lib/offline/diff';

describe('camposCambiadosHabito()', () => {
  const antes = { name: 'Leer', description: '10 min' };

  it('solo devuelve los campos cambiados', () => {
    expect(camposCambiadosHabito(antes, { name: 'Lectura', description: '10 min' })).toEqual({ name: 'Lectura' });
  });

  it('sin cambios → objeto vacío (también con espacios de más)', () => {
    expect(camposCambiadosHabito(antes, { name: ' Leer ', description: '10 min' })).toEqual({});
    expect(camposCambiadosHabito({ name: 'Leer', description: null }, { name: 'Leer', description: '' })).toEqual({});
  });

  it('descripción vacía → null', () => {
    expect(camposCambiadosHabito(antes, { name: 'Leer', description: '' })).toEqual({ description: null });
  });
});

describe('camposCambiadosTarea()', () => {
  // La BD devuelve la hora con segundos; el formulario, sin ellos.
  const antes = { title: 'Pan', note: 'integral', dueDate: '2026-11-01', dueTime: '09:30:00' };
  const igual = { title: 'Pan', note: 'integral', dueDate: '2026-11-01', dueTime: '09:30' };

  it('sin cambios → objeto vacío', () => {
    expect(camposCambiadosTarea(antes, igual)).toEqual({});
  });

  it('solo devuelve los campos cambiados', () => {
    expect(camposCambiadosTarea(antes, { ...igual, title: 'Leche' })).toEqual({ title: 'Leche' });
  });

  it('si cambia la fecha o la hora se envían las dos', () => {
    expect(camposCambiadosTarea(antes, { ...igual, dueDate: '2026-11-02' })).toEqual({ dueDate: '2026-11-02', dueTime: '09:30' });
    expect(camposCambiadosTarea(antes, { ...igual, dueTime: '10:00' })).toEqual({ dueDate: '2026-11-01', dueTime: '10:00' });
    expect(camposCambiadosTarea(antes, { ...igual, dueDate: '', dueTime: '' })).toEqual({ dueDate: null, dueTime: null });
  });

  it('nota vacía → null', () => {
    expect(camposCambiadosTarea(antes, { ...igual, note: '' })).toEqual({ note: null });
  });
});
