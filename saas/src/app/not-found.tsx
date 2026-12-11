import Link from 'next/link';
import { Icono } from '@/components/ui/iconos';

export default function NotFound() {
  return (
    <main className="entrar">
      <div className="error-pantalla">
        <span className="icono-error" aria-hidden>
          <Icono nombre="aviso" />
        </span>
        <h1>Página no encontrada</h1>
        <p>La dirección no existe en Mis Hábitos.</p>
        <div className="repaso-botones">
          <Link href="/" className="btn amarillo grande">
            Ir al inicio
          </Link>
        </div>
      </div>
    </main>
  );
}
