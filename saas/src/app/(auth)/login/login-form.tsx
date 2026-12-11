'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CALENTADO_FLAG } from '@/components/offline-provider';
import { safeStorage } from '@/lib/push-client';
import { createClient } from '@/lib/supabase/client';

type Mode = 'signin' | 'signup' | 'magic';

export function LoginForm({ initialMode, next }: { initialMode: Mode; next: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  // Las páginas guardadas pueden ser de la cuenta anterior: no se sirven a la siguiente (FR-029).
  useEffect(() => {
    safeStorage.remove('sessionStorage', CALENTADO_FLAG);
    navigator.serviceWorker?.ready.then((registro) => registro.active?.postMessage({ t: 'olvidar-paginas' })).catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const supabase = createClient();
    const emailRedirectTo = `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`;
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        router.replace(next);
        router.refresh();
        return;
      }
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo, data: { timezone } },
        });
        if (error) throw error;
        if (data.session) {
          router.replace(next);
          router.refresh();
          return;
        }
        setSent(true);
        return;
      }
      const { error } = await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo, data: { timezone } } });
      if (error) throw error;
      setSent(true);
    } catch (err) {
      setError(translate(err instanceof Error ? err.message : ''));
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="formulario mb-8" role="status">
        <p className="font-bold">Revisa tu correo</p>
        <p className="text-sm text-texto-2">
          Te hemos enviado un enlace a <strong>{email}</strong>. Ábrelo en este dispositivo para entrar.
        </p>
      </div>
    );
  }

  const incorrecto = error !== null;

  return (
    <>
      <form onSubmit={submit} className="formulario">
        <label className="campo">
          <span>Correo</span>
          <input
            type="email"
            required
            autoComplete="email"
            aria-invalid={incorrecto || undefined}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        {mode !== 'magic' && (
          <label className="campo">
            <span>Contraseña</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              aria-invalid={incorrecto || undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
        )}
        {error && (
          <p className="error-campo" role="alert">
            {error}
          </p>
        )}
        <button className="btn amarillo grande" disabled={pending}>
          {pending ? 'Un momento…' : mode === 'signin' ? 'Entrar' : mode === 'signup' ? 'Crear cuenta' : 'Enviarme un enlace'}
        </button>
        <p className="separador">o</p>
        <button type="button" className="btn suave" onClick={() => setMode(mode === 'magic' ? 'signin' : 'magic')}>
          {mode === 'magic' ? 'Entrar con contraseña' : 'Enviarme un enlace'}
        </button>
      </form>
      <p className="pie-entrar">
        <button type="button" className="btn texto" onClick={() => setMode(mode === 'signup' ? 'signin' : 'signup')}>
          {mode === 'signup' ? '¿Ya tienes cuenta? Entra' : '¿No tienes cuenta? Regístrate'}
        </button>
      </p>
    </>
  );
}

function translate(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Correo o contraseña incorrectos.';
  if (/already registered/i.test(message)) return 'Ese correo ya tiene cuenta. Entra con tu contraseña.';
  if (/password/i.test(message)) return 'La contraseña debe tener al menos 8 caracteres.';
  if (/rate limit|too many/i.test(message)) return 'Demasiados intentos. Espera un minuto.';
  if (/email not confirmed/i.test(message)) return 'Confirma tu correo con el enlace que te enviamos.';
  return 'No se pudo completar. Inténtalo de nuevo.';
}
