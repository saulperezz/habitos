import type { Metadata } from 'next';
import { LoginForm } from './login-form';
import { Icono } from '@/components/ui/iconos';
import { isSupabaseConfigured } from '@/lib/env';

export const metadata: Metadata = { title: 'Entrar' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; next?: string; error?: string }>;
}) {
  const { mode, next, error } = await searchParams;
  return (
    <main className="entrar">
      <div className="marca">
        <span className="logo" aria-hidden>
          <Icono nombre="check" grosor={3} />
        </span>
        <h1>Mis Hábitos</h1>
        <p>{mode === 'signup' ? 'Crea tu cuenta.' : 'Tus hábitos y tareas del día, a un toque.'}</p>
      </div>
      {!isSupabaseConfigured() && (
        <p className="error-campo mb-3">Falta configurar Supabase: copia .env.example a .env.local y rellena las claves.</p>
      )}
      {error && (
        <p className="error-campo mb-3" role="alert">
          El enlace no es válido o ha caducado. Pide uno nuevo.
        </p>
      )}
      <LoginForm initialMode={mode === 'signup' ? 'signup' : 'signin'} next={safeNext(next)} />
    </main>
  );
}

/** Evita redirecciones abiertas: solo rutas internas. */
function safeNext(next?: string) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/today';
}
