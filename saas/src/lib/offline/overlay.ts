/** Elección entre los datos del servidor y la copia guardada (research D7). Módulo puro. */

export type Copia<T> = { datos: T; generadoEn: string };

/** La de `generadoEn` más reciente; en empate o sin copia, los *props*. */
export function elegirCopia<T>(props: Copia<T>, copia: Copia<T> | null): Copia<T> {
  return copia && Date.parse(copia.generadoEn) > Date.parse(props.generadoEn) ? copia : props;
}
