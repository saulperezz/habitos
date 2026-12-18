'use client';
import { useBorradorReciente } from '@/lib/borradores';
import type { Day } from '@/lib/dates';
import { useEsEscritorio } from '@/lib/escritorio';
import { cerrarBorradorTarea, claveNueva, hayCambios, type PantallaTarea } from './envio-tarea';
import { FormularioTarea } from './formulario-tarea';
import { HojaInferior, type MotivoCierre } from './ui/hoja-inferior';

/**
 * Diálogo «Nueva tarea» / «Editar tarea» (007, FR-031). Pinta el borrador de tarea abierto más
 * reciente de la pantalla, en escritorio. Con `tarea:nueva:hoy` también por debajo de 1024 px, como
 * hoja inferior, porque Hoy no tiene formulario de tarea en el móvil (research D8).
 */
export function DialogoTarea({ pantalla, today }: { pantalla: PantallaTarea; today: Day }) {
  const escritorio = useEsEscritorio();
  const nueva = useBorradorReciente(claveNueva(pantalla));
  const edicion = useBorradorReciente('tarea:editar:');
  // Por debajo de 1024 px solo Hoy usa el diálogo (su «Nueva tarea»); las demás pantallas usan la lista.
  const candidatas = escritorio ? [nueva, edicion] : pantalla === 'hoy' ? [nueva] : [];
  const b = candidatas.reduce((mejor, c) => (c && (!mejor || c.abiertoEn > mejor.abiertoEn) ? c : mejor), undefined as typeof nueva);
  if (!b) return null;

  // Con algo escrito o cambiado, Esc y el velo no cierran; ✕ y «Cancelar» sí (descartando lo no guardado).
  const cerrar = (motivo: MotivoCierre) => {
    if (motivo !== 'boton' && hayCambios(b.clave)) return;
    cerrarBorradorTarea(b.clave);
  };

  return (
    <HojaInferior key={b.clave} titulo={b.idAlta === null ? 'Editar tarea' : 'Nueva tarea'} onCerrar={cerrar}>
      <FormularioTarea clave={b.clave} today={today} enDialogo />
    </HojaInferior>
  );
}
