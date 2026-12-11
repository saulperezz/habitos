import Link from 'next/link';
import { Icono, type NombreIcono } from '@/components/ui/iconos';

const VENTAJAS: [NombreIcono, string, string][] = [
  ['check', 'Repaso diario', 'Una pregunta por hábito. Menos de un minuto.'],
  ['cal', 'Calendario', 'Tus tareas y tus notas en una sola vista.'],
  ['sync', 'Siempre sincronizado', 'Tus datos en la nube, protegidos y solo para ti.'],
];

export default async function Landing({ searchParams }: { searchParams: Promise<{ cuenta?: string }> }) {
  const { cuenta } = await searchParams;
  return (
    <main className="entrar">
      {cuenta === 'borrada' && (
        <p className="formulario mt-3 text-sm" role="status">
          Tu cuenta y todos tus datos se han borrado.
        </p>
      )}
      <div className="marca">
        <span className="logo" aria-hidden>
          <Icono nombre="check" grosor={3} />
        </span>
        <h1>Mis Hábitos</h1>
        <p>Marca tus hábitos en un toque, organiza tus tareas y escribe tu diario, en el móvil y en el ordenador.</p>
      </div>
      <ul className="grupo">
        {VENTAJAS.map(([icono, titulo, texto]) => (
          <li key={titulo} className="flex items-center gap-3 p-3.5">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-hecho text-hecho-texto">
              <Icono nombre={icono} className="size-6" />
            </span>
            <span className="text-sm">
              <strong className="block text-base">{titulo}</strong>
              <span className="text-texto-2">{texto}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="repaso-botones mt-4">
        <Link href="/login?mode=signup" className="btn amarillo grande">
          Crear cuenta gratis
        </Link>
        <Link href="/login" className="btn texto">
          Ya tengo cuenta
        </Link>
      </div>
    </main>
  );
}
