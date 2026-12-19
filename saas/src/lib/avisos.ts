/**
 * Cuándo se cierra solo un aviso breve (spec 008, research D10, «Avisos que no se pierden»).
 * Con `data-escribiendo="campo"` los avisos están ocultos: la cuenta no empieza hasta que se cierra
 * el teclado, para que un «No se pudo guardar» se vea entero. Con `"diario"` (o sin escribir) dura
 * `ms` desde que sale, como siempre. Devuelve la función que cancela todo.
 */
export function cerrarAvisoCuandoToque(
  cerrar: () => void,
  { ms, escribiendoEnCampo, alCambiar }: { ms: number; escribiendoEnCampo: () => boolean; alCambiar: (aviso: () => void) => () => void },
): () => void {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  let cerrado = false;
  // `terminar` se declara antes de observar (el primer cambio puede llegar al momento).
  const dejar: { observar?: () => void } = {};

  const terminar = () => {
    cerrado = true;
    clearTimeout(temporizador);
    dejar.observar?.();
  };
  const revisar = () => {
    if (cerrado) return;
    if (escribiendoEnCampo()) {
      clearTimeout(temporizador);
      temporizador = undefined;
    } else if (temporizador === undefined) {
      temporizador = setTimeout(() => {
        terminar();
        cerrar();
      }, ms);
    }
  };

  // Solo se observa si hay algo que esperar: sin escribir en un campo, es un temporizador de siempre.
  dejar.observar = alCambiar(revisar);
  revisar();
  return terminar;
}
