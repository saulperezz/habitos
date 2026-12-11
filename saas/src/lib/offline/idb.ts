/**
 * IndexedDB `habitos-sin-conexion` (data-model §2): la cola `cambios` y las `copias` de las vistas.
 * Los errores (cuota llena, almacenamiento bloqueado, modo privado) se propagan siempre (D14).
 */
import { compactar, descartarEnCascada, type NuevaOperacion, type Operacion } from './queue';
import { elegirCopia, type Copia } from './overlay';

const BASE = 'habitos-sin-conexion';
const VERSION = 1;

export type Vista = 'hoy' | 'tareas' | 'diario' | 'vencidas';

let conexion: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  conexion ??= new Promise<IDBDatabase>((resolve, reject) => {
    const peticion = indexedDB.open(BASE, VERSION);
    peticion.onupgradeneeded = () => {
      const db = peticion.result;
      db.createObjectStore('cambios', { keyPath: 'seq', autoIncrement: true }).createIndex('userId', 'userId');
      db.createObjectStore('copias', { keyPath: ['userId', 'vista'] });
    };
    peticion.onsuccess = () => {
      const db = peticion.result;
      db.onversionchange = () => {
        db.close();
        conexion = null;
      };
      // Reduce el riesgo de que el navegador desaloje los datos; no pide nada al usuario.
      void navigator.storage?.persist?.().catch(() => {});
      resolve(db);
    };
    peticion.onerror = () => reject(peticion.error);
  }).catch((error) => {
    conexion = null; // se vuelve a intentar la próxima vez
    throw error;
  });
  return conexion;
}

/**
 * Ejecuta `fn` en una transacción y resuelve cuando se ha confirmado. `fn` encadena sus peticiones
 * en los `onsuccess` (sin `await`, que cerraría la transacción) y deja el resultado con `devolver`.
 */
async function transaccion<T>(
  almacen: 'cambios' | 'copias',
  modo: IDBTransactionMode,
  fn: (store: IDBObjectStore, devolver: (valor: T) => void) => void,
): Promise<T> {
  const db = await abrir();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(almacen, modo);
    let resultado: T;
    tx.oncomplete = () => resolve(resultado);
    tx.onabort = () => reject(tx.error ?? new Error('Transacción cancelada'));
    fn(tx.objectStore(almacen), (valor) => {
      resultado = valor;
    });
  });
}

function deUsuario(store: IDBObjectStore, userId: string, listo: (ops: Operacion[]) => void): void {
  // El índice devuelve en orden de clave primaria, es decir, de `seq`.
  const peticion = store.index('userId').getAll(userId);
  peticion.onsuccess = () => listo(peticion.result as Operacion[]);
}

function modificar(seq: number, cambio: (op: Operacion) => Operacion): Promise<Operacion | null> {
  return transaccion<Operacion | null>('cambios', 'readwrite', (store, devolver) => {
    devolver(null);
    const peticion = store.get(seq);
    peticion.onsuccess = () => {
      const op = peticion.result as Operacion | undefined;
      if (!op) return;
      const nueva = cambio(op);
      store.put(nueva);
      devolver(nueva);
    };
  });
}

// ===== Cola =====

/** Añade un cambio compactando la cola en la misma transacción. */
export function anadirCambio(userId: string, op: NuevaOperacion): Promise<void> {
  return transaccion<void>('cambios', 'readwrite', (store) => {
    deUsuario(store, userId, (cola) => {
      const { borrar, actualizar, anadir } = compactar(cola, { ...op, userId });
      for (const seq of borrar) store.delete(seq);
      for (const cambiada of actualizar) store.put(cambiada);
      for (const nueva of anadir) store.add({ ...nueva, userId });
    });
  });
}

export function listarCambios(userId: string): Promise<Operacion[]> {
  return transaccion<Operacion[]>('cambios', 'readonly', (store, devolver) => deUsuario(store, userId, devolver));
}

export function contarCambios(userId: string): Promise<number> {
  return transaccion<number>('cambios', 'readonly', (store, devolver) => {
    const peticion = store.index('userId').count(userId);
    peticion.onsuccess = () => devolver(peticion.result);
  });
}

/** Devuelve la operación tal como está ahora (puede haberse compactado) o `null` si ya no existe. */
export function marcarEnviando(seq: number): Promise<Operacion | null> {
  return modificar(seq, (op) => ({ ...op, enviando: true }));
}

export function sumarIntento(seq: number): Promise<Operacion | null> {
  return modificar(seq, (op) => ({ ...op, intentos: op.intentos + 1 }));
}

export function borrarCambios(seqs: number[]): Promise<void> {
  return transaccion<void>('cambios', 'readwrite', (store) => {
    for (const seq of seqs) store.delete(seq);
  });
}

/** Borra la operación rechazada y lo que depende de ella, en una sola transacción. */
export function descartarCambio(op: Operacion): Promise<number> {
  return transaccion<number>('cambios', 'readwrite', (store, devolver) => {
    devolver(0);
    deUsuario(store, op.userId, (cola) => {
      const { borrar, actualizar, nMas } = descartarEnCascada(cola, op);
      for (const seq of borrar) store.delete(seq);
      for (const cambiada of actualizar) store.put(cambiada);
      devolver(nMas);
    });
  });
}

// ===== Copias de las vistas =====

/** Guarda la copia salvo que ya haya una más reciente (p. ej. al abrir un HTML en caché). */
export function guardarCopia<T>(userId: string, vista: Vista, copia: Copia<T>): Promise<void> {
  return transaccion<void>('copias', 'readwrite', (store) => {
    const peticion = store.get([userId, vista]);
    peticion.onsuccess = () => {
      const guardada = (peticion.result as Copia<T> | undefined) ?? null;
      if (elegirCopia(copia, guardada) === copia) store.put({ ...copia, userId, vista });
    };
  });
}

export function leerCopia<T>(userId: string, vista: Vista): Promise<Copia<T> | null> {
  return transaccion<Copia<T> | null>('copias', 'readonly', (store, devolver) => {
    const peticion = store.get([userId, vista]);
    peticion.onsuccess = () => devolver((peticion.result as Copia<T> | undefined) ?? null);
  });
}

export function borrarCopias(userId: string): Promise<void> {
  return transaccion<void>('copias', 'readwrite', (store) => {
    store.delete(IDBKeyRange.bound([userId, ''], [userId, '￿']));
  });
}
