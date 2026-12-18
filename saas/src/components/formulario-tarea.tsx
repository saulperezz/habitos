'use client';
import { useEffect, useRef, useTransition } from 'react';
import { borradores, useBorrador } from '@/lib/borradores';
import type { Day } from '@/lib/dates';
import { CamposTarea, type ValoresTarea } from './campos-tarea';
import { borrarTarea, cerrarBorradorTarea, enviarAlta, enviarEdicion, tareaEnEdicion } from './envio-tarea';
import { useOffline } from './offline-provider';
import { Icono } from './ui/iconos';

/**
 * El formulario de una tarea (nueva o editada) sobre su borrador (007, research D7/D8). Lo pintan
 * dos piezas: en la lista (móvil) y dentro del diálogo (escritorio); las dos leen y escriben el
 * mismo borrador, así que cruzar los 1024 px no pierde nada.
 */
export function FormularioTarea({ clave, today, enDialogo = false }: { clave: string; today: Day; enDialogo?: boolean }) {
  const b = useBorrador(clave);
  const { avisar } = useOffline();
  const [pending, start] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  // Al montarse en otra pieza, el foco vuelve al campo en el que estaba (FR-062). Tras un tick, para
  // ir después del foco inicial del diálogo.
  useEffect(() => {
    const campo = borradores.leer(clave)?.campo;
    const id = setTimeout(() => {
      if (campo) form.current?.querySelector<HTMLElement>(`[name="${campo}"]`)?.focus();
    }, 0);
    return () => clearTimeout(id);
  }, [clave]);

  if (!b) return null;
  const edicion = b.idAlta === null;
  const valores = b.valores as ValoresTarea;
  const ocupado = pending || b.enviando;
  const fechaFija = b.fechaFija !== null;
  const cerrar = () => cerrarBorradorTarea(clave);
  const guardar = (alTerminar?: () => void) =>
    start(async () => {
      if (await enviarEdicion(clave)) alTerminar?.();
    });

  return (
    <form
      ref={form}
      className={`formulario en-linea ${enDialogo || edicion ? '' : 'mt-3'}`}
      aria-label={enDialogo ? undefined : edicion ? 'Editar tarea' : 'Nueva tarea'}
      onSubmit={(e) => {
        e.preventDefault();
        if (edicion) guardar(cerrar);
        else void enviarAlta(clave);
      }}
      // Salir del formulario también guarda (solo en la lista del móvil, I19 de la 006).
      onBlur={
        edicion && !enDialogo
          ? (e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) guardar();
            }
          : undefined
      }
      // Los botones no roban el foco: en iOS, tocar «Cancelar» contaría como salir y guardaría.
      onMouseDown={
        edicion && !enDialogo
          ? (e) => {
              if ((e.target as HTMLElement).closest('button')) e.preventDefault();
            }
          : undefined
      }
    >
      <CamposTarea
        valores={valores}
        onCambio={(c) => borradores.cambiar(clave, c)}
        onFoco={(campo) => borradores.enfocar(clave, campo)}
        today={today}
        fechaFija={fechaFija}
      />
      {b.error && (
        <p className="error-campo" role="alert">
          {b.error}
        </p>
      )}
      <div className="acciones-form">
        <button className="btn amarillo" disabled={ocupado || !valores.title.trim()}>
          {edicion ? 'Guardar' : 'Añadir tarea'}
        </button>
        <button type="button" className="btn suave" onClick={cerrar}>
          Cancelar
        </button>
        {edicion && (
          <button
            type="button"
            className="icono-btn empuja text-peligro"
            aria-label="Eliminar tarea"
            disabled={ocupado}
            onClick={() =>
              start(async () => {
                const task = tareaEnEdicion(clave);
                if (!task) return;
                const fallo = await borrarTarea(task, avisar);
                if (fallo) borradores.fijarError(clave, fallo);
                else cerrar();
              })
            }
          >
            <Icono nombre="papelera" />
          </button>
        )}
      </div>
    </form>
  );
}
