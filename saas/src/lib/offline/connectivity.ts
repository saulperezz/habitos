/**
 * Estado de la conexión (research D9): «con conexión» exige `navigator.onLine` Y que el último
 * intento de red no haya fallado (cubre el wifi sin internet).
 */
import { esperaReintento } from './queue';

export type Conexion = 'con-conexion' | 'sin-conexion';

const oyentes = new Set<() => void>();
let falloDeRed = false;
let anunciado: Conexion = 'con-conexion';
let sonda: ReturnType<typeof setTimeout> | null = null;
let intentosSonda = 0;
let escuchando = false;

export function estadoConexion(): Conexion {
  if (typeof navigator === 'undefined') return 'con-conexion';
  return navigator.onLine !== false && !falloDeRed ? 'con-conexion' : 'sin-conexion';
}

function anunciar(): void {
  const estado = estadoConexion();
  if (estado === anunciado) return;
  anunciado = estado;
  for (const oyente of oyentes) oyente();
}

function pararSonda(): void {
  if (sonda) clearTimeout(sonda);
  sonda = null;
}

/** `GET /api/health` para saber si hay acceso real. */
export async function comprobarConexion(): Promise<boolean> {
  pararSonda();
  try {
    const res = await fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(String(res.status));
    notificarExito();
    return true;
  } catch {
    notificarFalloDeRed();
    return false;
  }
}

/** Mientras se esté sin conexión, la sonda se repite con espera creciente. */
function programarSonda(): void {
  if (sonda || typeof window === 'undefined') return;
  intentosSonda += 1;
  sonda = setTimeout(() => {
    sonda = null;
    void comprobarConexion();
  }, esperaReintento(intentosSonda));
}

export function notificarFalloDeRed(): void {
  falloDeRed = true;
  anunciar();
  programarSonda();
}

export function notificarExito(): void {
  falloDeRed = false;
  intentosSonda = 0;
  pararSonda();
  anunciar();
}

function escuchar(): void {
  if (escuchando || typeof window === 'undefined') return;
  escuchando = true;
  window.addEventListener('offline', anunciar);
  window.addEventListener('online', () => {
    if (falloDeRed) void comprobarConexion();
    else anunciar();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && falloDeRed) void comprobarConexion();
  });
  anunciado = estadoConexion();
}

export function subscribe(oyente: () => void): () => void {
  escuchar();
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}
