'use client';
import { useEffect, useLayoutEffect, type RefObject } from 'react';

/** Campo del diario: crece con el texto, sin desplazamiento interno ni recuadro (FR-070). */
export function NoteField({
  ref,
  value,
  onChange,
  label,
  placeholder,
}: {
  ref: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
}) {
  const ajustarAlto = () => {
    const el = ref.current;
    if (!el) return;
    // Al medir, el documento encoge un instante: sin restaurar el desplazamiento la pantalla salta.
    const y = window.scrollY;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
    window.scrollTo(0, y);
  };

  useLayoutEffect(ajustarAlto, [value, ref]);
  useEffect(() => {
    window.addEventListener('resize', ajustarAlto);
    return () => {
      window.removeEventListener('resize', ajustarAlto);
      // Si la pantalla se va con el campo enfocado, Safari no avisa: la barra no debe quedar oculta.
      delete document.documentElement.dataset.escribiendo;
    };
    // `ajustarAlto` solo usa la referencia, que no cambia.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <textarea
      ref={ref}
      data-diario-campo
      className="dia-campo"
      rows={1}
      maxLength={10000}
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
