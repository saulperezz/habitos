import { addDays, isValidDay, startOfWeek, type Day } from '@/lib/dates';

/**
 * Rutas del Diario en móvil y escritorio (007, FR-040 a FR-046, contracts/rutas-diario.md).
 * Función pura: no consulta nada. `page.tsx` solo la llama y pide las notas que hacen falta.
 */
export type ParametrosDiario = { d?: string; w?: string; vista?: string };

/** Lo que enseña el móvil, con el mismo criterio que antes salvo que `d` va antes que `w`. */
export type VistaMovil =
  | { tipo: 'anteriores' }
  | { tipo: 'futuro'; day: Day }
  | { tipo: 'fijo'; day: Day }
  | { tipo: 'dia-semana'; day: Day }
  | { tipo: 'semana-pasada'; monday: Day }
  | { tipo: 'semana-actual' }
  | { tipo: 'hoy' };

export type ColumnaIzquierda = { tipo: 'anteriores' } | { tipo: 'semana'; monday: Day };

export type VistaEscritorio = {
  /** Día de la columna derecha (el editor). */
  der: Day;
  izq: ColumnaIzquierda;
  /** Día invertido en la izquierda, o `null` si la semana visible no lo contiene. */
  marcado: Day | null;
};

export function resolverDiario({ d, w, vista }: ParametrosDiario, hoy: Day): { movil: VistaMovil; escritorio: VistaEscritorio } {
  const lunesActual = startOfWeek(hoy);
  const dia = d && isValidDay(d) ? d : null;
  const pedida = w && isValidDay(w) ? startOfWeek(w) : null;

  let movil: VistaMovil;
  if (vista === 'anteriores') movil = { tipo: 'anteriores' };
  else if (dia && dia > hoy) movil = { tipo: 'futuro', day: dia };
  else if (dia && dia < lunesActual) movil = { tipo: 'fijo', day: dia };
  else if (dia) movil = { tipo: 'dia-semana', day: dia };
  else if (pedida && pedida < lunesActual) movil = { tipo: 'semana-pasada', monday: pedida };
  else if (vista === 'semana' || pedida) movil = { tipo: 'semana-actual' };
  else movil = { tipo: 'hoy' };

  const der = dia ?? hoy;
  if (vista === 'anteriores') return { movil, escritorio: { der, izq: { tipo: 'anteriores' }, marcado: null } };

  // La columna izquierda nunca enseña semanas posteriores a la actual (FR-042).
  const base = pedida ?? startOfWeek(der);
  const monday = base > lunesActual ? lunesActual : base;
  const marcado = der <= hoy && startOfWeek(der) === monday ? der : null;
  return { movil, escritorio: { der, izq: { tipo: 'semana', monday }, marcado } };
}

/** Enlaces del escritorio (FR-044): cada uno añade una entrada al historial. */
export const hrefDia = (dia: Day) => `/notes?d=${dia}`;
export const hrefSemana = (lunes: Day, der: Day) => `/notes?w=${lunes}&d=${der}`;
export const hrefAnteriores = (der: Day) => `/notes?vista=anteriores&d=${der}`;
/** «‹ Esta semana»: la semana actual, conservando el día de la derecha. */
export const hrefEstaSemana = (der: Day, hoy: Day) => hrefSemana(startOfWeek(hoy), der);

/** Lunes de la semana anterior y de la siguiente, para las flechas. */
export const semanaAnterior = (lunes: Day) => addDays(lunes, -7);
export const semanaSiguiente = (lunes: Day) => addDays(lunes, 7);
