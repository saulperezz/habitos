'use client';
import { useEffect } from 'react';
import { borradores, useBorrador } from '@/lib/borradores';
import type { Day } from '@/lib/dates';
import { useEsEscritorio } from '@/lib/escritorio';
import type { ValoresTarea } from './campos-tarea';
import { abrirAlta, claveNueva, type PantallaTarea } from './envio-tarea';
import { FormularioTarea } from './formulario-tarea';
import { Icono } from './ui/iconos';

/**
 * Alta de tarea: una barra que se despliega. Con `fixedDate` (calendario) la fecha viene dada.
 * Lo escrito vive en el borrador `tarea:nueva:<pantalla>`; en escritorio la barra no se despliega:
 * abre el borrador y lo enseña el diálogo (007, FR-031, research D8).
 */
export function TaskForm({ today, fixedDate, pantalla }: { today: Day; fixedDate?: Day; pantalla: PantallaTarea }) {
  const clave = claveNueva(pantalla);
  const b = useBorrador(clave);
  const escritorio = useEsEscritorio();

  // Cambiar de día en el calendario cierra el formulario del día anterior, como al remontarse.
  useEffect(() => {
    const abierto = borradores.leer(clave);
    if (abierto && abierto.fechaFija !== null && abierto.fechaFija !== (fixedDate ?? null)) borradores.cerrar(clave);
  }, [clave, fixedDate]);

  const abrir = () => {
    const inicial: ValoresTarea = { title: '', note: '', dueDate: fixedDate ?? '', dueTime: '' };
    abrirAlta(pantalla, inicial, fixedDate ?? null);
  };

  if (!b?.abierto || escritorio) {
    return (
      <div className="nueva-tarea">
        {fixedDate ? (
          <>
            {/* A partir de 1280 px el botón del carril es más estrecho: texto corto (FR-034). */}
            <BarraSoloLectura className="xl:hidden" clave={clave} placeholder="Añadir tarea para este día…" etiqueta="Nueva tarea para este día" abrir={abrir} />
            <BarraSoloLectura className="hidden xl:block" clave={clave} placeholder="Añadir tarea…" etiqueta="Nueva tarea para este día" abrir={abrir} />
          </>
        ) : (
          <BarraSoloLectura clave={clave} placeholder="Añadir tarea…" etiqueta="Nueva tarea" abrir={abrir} />
        )}
        <button type="button" className={`btn compacto ${fixedDate ? 'suave' : 'amarillo'}`} data-abre={clave} onClick={abrir}>
          <Icono nombre="mas" grosor={2.6} />
          Añadir
        </button>
      </div>
    );
  }

  return <FormularioTarea clave={clave} today={today} />;
}

function BarraSoloLectura({
  clave,
  placeholder,
  etiqueta,
  abrir,
  className,
}: {
  clave: string;
  placeholder: string;
  etiqueta: string;
  abrir: () => void;
  className?: string;
}) {
  return (
    <input
      readOnly
      className={className}
      placeholder={placeholder}
      aria-label={etiqueta}
      data-abre={clave}
      onClick={abrir}
      onKeyDown={(e) => e.key === 'Enter' && abrir()}
    />
  );
}
