import { addDays, formatDay, startOfWeek, type Day } from '@/lib/dates';

/** «jueves 10 de diciembre» (la mayúscula la pone el CSS). */
export const fechaDia = (day: Day) => formatDay(day).replace(',', '');

const diaYMes = (day: Day) => formatDay(day, { day: 'numeric', month: 'long' });

/** «Del 7 al 13 de diciembre» o, si cambia de mes, «Del 30 de noviembre al 6 de diciembre». */
export function rangoSemana(monday: Day): string {
  const domingo = addDays(monday, 6);
  const desde = monday.slice(0, 7) === domingo.slice(0, 7) ? String(Number(monday.slice(8))) : diaYMes(monday);
  return `Del ${desde} al ${diaYMes(domingo)}`;
}

export const semanaDel = (monday: Day) => `Semana del ${diaYMes(monday)}`;

/** La vista de semana en la que está un día. */
export function rutaSemana(day: Day, today: Day): string {
  const monday = startOfWeek(day);
  return monday >= startOfWeek(today) ? '/notes?vista=semana' : `/notes?w=${monday}`;
}
