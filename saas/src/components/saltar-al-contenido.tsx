'use client';

/**
 * «Saltar al contenido» (007, FR-016): primer elemento del Tab desde 1024 px. Pasa el foco al
 * primer `h1` visible de `main`, que lo admite (`tabindex="-1"`) sin entrar en el orden del Tab.
 */
export function SaltarAlContenido() {
  return (
    <a
      href="#contenido"
      className="saltar hidden lg:block"
      onClick={(e) => {
        e.preventDefault();
        const titulo = [...document.querySelectorAll<HTMLElement>('main h1')].find((h) => h.checkVisibility());
        if (!titulo) return;
        if (!titulo.hasAttribute('tabindex')) titulo.setAttribute('tabindex', '-1');
        titulo.focus();
      }}
    >
      Saltar al contenido
    </a>
  );
}
