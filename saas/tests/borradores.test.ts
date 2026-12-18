import { beforeEach, describe, expect, it } from 'vitest';
import { crearAlmacen } from '@/lib/borradores';

let n = 0;
let almacen = crearAlmacen(() => `id-${++n}`);

beforeEach(() => {
  n = 0;
  almacen = crearAlmacen(() => `id-${++n}`);
});

const TAREA = 'tarea:nueva:tareas';

describe('borradores de formulario (007, data-model)', () => {
  it('1. abrir crea el borrador con idAlta y abierto', () => {
    almacen.abrir(TAREA, { valores: { title: '' }, alta: true });
    const b = almacen.leer(TAREA);
    expect(b).toMatchObject({ clave: TAREA, abierto: true, idAlta: 'id-1', valores: { title: '' }, enviando: false, error: null, campo: null });
  });

  it('1. abrir sin alta (edición) no tiene idAlta y guarda antes/enviado', () => {
    const antes = { title: 'a', note: '', dueDate: '', dueTime: '' };
    almacen.abrir('tarea:editar:7', { valores: antes, alta: false, antes });
    expect(almacen.leer('tarea:editar:7')).toMatchObject({ idAlta: null, antes, enviado: antes });
  });

  it('1. si ya estaba abierto, abrir NO lo reinicia: conserva valores, idAlta y campo', () => {
    almacen.abrir(TAREA, { valores: { title: '' }, alta: true });
    almacen.cambiar(TAREA, { title: 'comprar pan' });
    almacen.enfocar(TAREA, 'note');
    almacen.abrir(TAREA, { valores: { title: 'otra cosa' }, alta: true });
    expect(almacen.leer(TAREA)).toMatchObject({ idAlta: 'id-1', campo: 'note', valores: { title: 'comprar pan' } });
  });

  it('2. cambiar mezcla los campos y no toca idAlta', () => {
    almacen.abrir(TAREA, { valores: { title: '', note: '' }, alta: true });
    almacen.cambiar(TAREA, { title: 'x' });
    almacen.cambiar(TAREA, { note: 'y' });
    expect(almacen.leer(TAREA)).toMatchObject({ idAlta: 'id-1', valores: { title: 'x', note: 'y' } });
  });

  it('3. empezarEnvio devuelve el idAlta y pone enviando; si ya enviaba devuelve null', () => {
    almacen.abrir(TAREA, { valores: { title: 'x' }, alta: true });
    expect(almacen.empezarEnvio(TAREA)).toEqual({ idAlta: 'id-1', valores: { title: 'x' } });
    expect(almacen.leer(TAREA)?.enviando).toBe(true);
    expect(almacen.empezarEnvio(TAREA)).toBeNull();
  });

  it('3. empezarEnvio sin borrador devuelve null', () => {
    expect(almacen.empezarEnvio('nada')).toBeNull();
  });

  it('4. terminarEnvio ok en un alta borra el borrador', () => {
    almacen.abrir(TAREA, { valores: { title: 'x' }, alta: true });
    almacen.empezarEnvio(TAREA);
    almacen.terminarEnvio(TAREA, { ok: true });
    expect(almacen.leer(TAREA)).toBeUndefined();
  });

  it('4. terminarEnvio ok en una edición actualiza enviado y sigue abierta', () => {
    const antes = { title: 'a' };
    almacen.abrir('tarea:editar:7', { valores: antes, alta: false, antes });
    almacen.cambiar('tarea:editar:7', { title: 'b' });
    almacen.empezarEnvio('tarea:editar:7');
    almacen.terminarEnvio('tarea:editar:7', { ok: true, enviado: { title: 'b' } });
    expect(almacen.leer('tarea:editar:7')).toMatchObject({ abierto: true, enviando: false, enviado: { title: 'b' }, valores: { title: 'b' } });
  });

  it('4. terminarEnvio con error conserva lo escrito y guarda el error', () => {
    almacen.abrir(TAREA, { valores: { title: 'x' }, alta: true });
    almacen.empezarEnvio(TAREA);
    almacen.terminarEnvio(TAREA, { ok: false, error: 'Sin red' });
    expect(almacen.leer(TAREA)).toMatchObject({ enviando: false, error: 'Sin red', valores: { title: 'x' }, idAlta: 'id-1' });
    // Reintentar usa el mismo id: una sola alta.
    expect(almacen.empezarEnvio(TAREA)?.idAlta).toBe('id-1');
  });

  it('5. cerrar borra el borrador', () => {
    almacen.abrir(TAREA, { valores: { title: 'x' }, alta: true });
    almacen.cerrar(TAREA);
    expect(almacen.leer(TAREA)).toBeUndefined();
  });

  it('6. dos claves no se tocan', () => {
    almacen.abrir(TAREA, { valores: { title: 'a' }, alta: true });
    almacen.abrir('habito:nuevo', { valores: { name: 'b' }, alta: true });
    almacen.cambiar(TAREA, { title: 'a2' });
    almacen.cerrar('habito:nuevo');
    expect(almacen.leer(TAREA)?.valores).toEqual({ title: 'a2' });
    expect(almacen.leer('habito:nuevo')).toBeUndefined();
  });

  it('abiertoEn crece y masReciente devuelve el abierto más reciente con ese prefijo', () => {
    almacen.abrir('tarea:nueva:tareas', { valores: {}, alta: true });
    almacen.abrir('tarea:editar:9', { valores: {}, alta: false, antes: {} });
    almacen.abrir('habito:nuevo', { valores: {}, alta: true });
    expect(almacen.masReciente('tarea:')?.clave).toBe('tarea:editar:9');
    almacen.cerrar('tarea:editar:9');
    expect(almacen.masReciente('tarea:')?.clave).toBe('tarea:nueva:tareas');
    almacen.cerrar('tarea:nueva:tareas');
    expect(almacen.masReciente('tarea:')).toBeUndefined();
  });

  it('fijarEnviado y fijarError actualizan solo esos campos', () => {
    const antes = { title: 'a' };
    almacen.abrir('tarea:editar:7', { valores: antes, alta: false, antes });
    almacen.fijarEnviado('tarea:editar:7', { title: 'b' });
    almacen.fijarError('tarea:editar:7', 'mal');
    expect(almacen.leer('tarea:editar:7')).toMatchObject({ antes, enviado: { title: 'b' }, error: 'mal', valores: antes });
    almacen.fijarError('tarea:editar:7', null);
    expect(almacen.leer('tarea:editar:7')?.error).toBeNull();
  });

  it('avisa a los suscriptores en cada cambio y se puede dejar de escuchar', () => {
    let avisos = 0;
    const baja = almacen.suscribir(() => avisos++);
    almacen.abrir(TAREA, { valores: {}, alta: true });
    almacen.cambiar(TAREA, { title: 'x' });
    baja();
    almacen.cerrar(TAREA);
    expect(avisos).toBe(2);
  });
});
