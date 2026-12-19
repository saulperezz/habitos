/**
 * Rachas de un hábito: el único cálculo (spec 008, research D1). Módulo puro: recibe el conjunto
 * completo de días hechos, venga de donde venga (servidor, copia local o cola), y no arrastra ni
 * guarda nada derivado.
 */
import { addDays, type Day } from '@/lib/dates';

export type Hechos = ReadonlySet<Day>;

/**
 * Racha vista desde `dia` (FR-002): cuenta desde `dia` si está hecho; si no, desde el día anterior
 * (el día que se está viendo, pendiente, no corta la racha); y si el anterior tampoco está hecho, 0.
 */
export function rachaActual(hechos: Hechos, dia: Day): number {
  let d = hechos.has(dia) ? dia : addDays(dia, -1);
  let racha = 0;
  while (hechos.has(d)) {
    racha++;
    d = addDays(d, -1);
  }
  return racha;
}

/** La secuencia más larga de días seguidos de todo el conjunto (FR-003). Puede bajar si se quita un día. */
export function mejorRacha(hechos: Hechos): number {
  let mejor = 0;
  for (const dia of hechos) {
    if (hechos.has(addDays(dia, -1))) continue; // no es el principio de una racha
    let largo = 1;
    while (hechos.has(addDays(dia, largo))) largo++;
    if (largo > mejor) mejor = largo;
  }
  return mejor;
}
