'use client';
import { Icono } from '@/components/ui/iconos';

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="error-pantalla" role="alert">
      <span className="icono-error" aria-hidden>
        <Icono nombre="aviso" />
      </span>
      <h1>Algo ha fallado al cargar esta pantalla</h1>
      <p>Tus datos están a salvo. Vuelve a intentarlo; si sigue fallando, espera unos minutos.</p>
      <div className="repaso-botones">
        <button type="button" className="btn amarillo grande" onClick={reset}>
          Reintentar
        </button>
        {/* Carga completa: si lo que falla es la navegación interna, así se sale igual. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/tasks" className="btn suave grande">
          Ir a Tareas
        </a>
      </div>
    </div>
  );
}
