'use client';
import { useSyncExternalStore } from 'react';
import { randomId } from '@/features/notes/pending-store';

/**
 * Borradores de formulario compartidos entre la pieza del móvil y la del escritorio (007, FR-062,
 * FR-063, research D7). Viven en memoria: se pierden al recargar la página, no tocan `localStorage`.
 *
 * Claves: `tarea:nueva:<pantalla>`, `tarea:editar:<id>` y `habito:nuevo`.
 */
export type Valores = Record<string, string>;

export type Borrador = {
  clave: string;
  abierto: boolean;
  /** Contador creciente al abrir: el diálogo de tarea enseña el mayor. */
  abiertoEn: number;
  valores: Valores;
  /** Solo en las altas desde el calendario: el día elegido. */
  fechaFija: string | null;
  /** Id del alta, generado al abrir; `null` en la edición. */
  idAlta: string | null;
  /** Solo en la edición: cómo estaba al abrir. */
  antes: Valores | null;
  /** Solo en la edición: lo último enviado. */
  enviado: Valores | null;
  enviando: boolean;
  error: string | null;
  /** `name` del último campo con el foco. */
  campo: string | null;
};

export type OpcionesAbrir = { valores: Valores; alta: boolean; fechaFija?: string | null; antes?: Valores };
export type ResultadoEnvio = { ok: true; enviado?: Valores } | { ok: false; error: string };

export function crearAlmacen(nuevoId: () => string = randomId) {
  let borradores: ReadonlyMap<string, Borrador> = new Map();
  let contador = 0;
  const oyentes = new Set<() => void>();

  const guardar = (siguiente: Map<string, Borrador>) => {
    borradores = siguiente;
    oyentes.forEach((o) => o());
  };
  const con = (clave: string, cambios: Partial<Borrador>) => {
    const actual = borradores.get(clave);
    if (!actual) return;
    guardar(new Map(borradores).set(clave, { ...actual, ...cambios }));
  };

  return {
    leer: (clave: string): Borrador | undefined => borradores.get(clave),
    todos: () => borradores,

    abrir(clave: string, { valores, alta, fechaFija = null, antes }: OpcionesAbrir) {
      // Ya abierto: no se reinicia (conserva valores, idAlta y campo).
      if (borradores.get(clave)?.abierto) return;
      guardar(
        new Map(borradores).set(clave, {
          clave,
          abierto: true,
          abiertoEn: ++contador,
          valores,
          fechaFija,
          idAlta: alta ? nuevoId() : null,
          antes: antes ?? null,
          enviado: antes ?? null,
          enviando: false,
          error: null,
          campo: null,
        }),
      );
    },
    cambiar: (clave: string, cambios: Valores) => {
      const b = borradores.get(clave);
      if (b) con(clave, { valores: { ...b.valores, ...cambios } });
    },
    enfocar: (clave: string, campo: string | null) => con(clave, { campo }),
    /** Edición: lo último enviado (se fija al enviar y se revierte si falla). */
    fijarEnviado: (clave: string, enviado: Valores) => con(clave, { enviado }),
    fijarError: (clave: string, error: string | null) => con(clave, { error }),

    /** Devuelve lo que hay que enviar, o `null` si no hay borrador o ya hay un envío en curso. */
    empezarEnvio(clave: string): { idAlta: string | null; valores: Valores } | null {
      const b = borradores.get(clave);
      if (!b || b.enviando) return null;
      con(clave, { enviando: true, error: null });
      return { idAlta: b.idAlta, valores: b.valores };
    },
    terminarEnvio(clave: string, resultado: ResultadoEnvio) {
      const b = borradores.get(clave);
      if (!b) return;
      if (!resultado.ok) return con(clave, { enviando: false, error: resultado.error });
      if (b.idAlta !== null) return this.cerrar(clave);
      con(clave, { enviando: false, enviado: resultado.enviado ?? b.valores });
    },
    cerrar(clave: string) {
      if (!borradores.has(clave)) return;
      const siguiente = new Map(borradores);
      siguiente.delete(clave);
      guardar(siguiente);
    },
    /** El borrador abierto más reciente cuya clave empieza por el prefijo. */
    masReciente(prefijo: string): Borrador | undefined {
      let mejor: Borrador | undefined;
      for (const b of borradores.values()) {
        if (b.abierto && b.clave.startsWith(prefijo) && (!mejor || b.abiertoEn > mejor.abiertoEn)) mejor = b;
      }
      return mejor;
    },
    suscribir(oyente: () => void) {
      oyentes.add(oyente);
      return () => {
        oyentes.delete(oyente);
      };
    },
  };
}

/** El almacén de la aplicación: uno por pestaña del navegador. */
export const borradores = crearAlmacen();

/** El borrador de una clave; se vuelve a pintar cuando cambia. */
export function useBorrador(clave: string): Borrador | undefined {
  return useSyncExternalStore(
    borradores.suscribir,
    () => borradores.leer(clave),
    () => undefined,
  );
}

/** El borrador abierto más reciente con ese prefijo (el diálogo de tarea). */
export function useBorradorReciente(prefijo: string): Borrador | undefined {
  return useSyncExternalStore(
    borradores.suscribir,
    () => borradores.masReciente(prefijo),
    () => undefined,
  );
}
