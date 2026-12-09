/**
 * Envío de la cola a `/api/v1` (research D6): en serie por `seq`, una sola pestaña a la vez y sin
 * descartar nada ante fallos temporales. Tras la cola envía los borradores del diario (`diary.ts`).
 * Esos dos módulos y el `keepalive` del diario son los que llaman a `/api/v1`.
 */
import { aPeticion, CABECERA_USUARIO, clasificar, esperaReintento, textoAviso, type Operacion, type Respuesta } from './queue';
import { borrarCambios, contarCambios, descartarCambio, listarCambios, marcarEnviando, sumarIntento } from './idb';
import { estadoConexion, notificarExito, notificarFalloDeRed, subscribe } from './connectivity';
import { enviarBorradores } from './diary';

export type EventoCola =
  | { tipo: 'estado'; pendientes: number; sincronizando: boolean }
  | { tipo: 'confirmado'; op: Operacion }
  | { tipo: 'descartado'; op: Operacion; motivo: 'borrado' | 'rechazo'; mensaje?: string }
  | { tipo: 'enPausaPorSesion' }
  | { tipo: 'vaciada' }
  | { tipo: 'aviso'; userId: string; texto: string };

const CANAL = 'habitos-cola';
const oyentes = new Set<(evento: EventoCola) => void>();
const ocupados = new Set<string>();
const repetir = new Set<string>();
const temporizadores = new Map<string, ReturnType<typeof setTimeout>>();
const noAntesDe = new Map<string, number>(); // `Retry-After` del servidor
let canal: BroadcastChannel | null = null;
let sincronizando = false;

function abrirCanal(): BroadcastChannel | null {
  if (!canal && typeof BroadcastChannel !== 'undefined') canal = new BroadcastChannel(CANAL);
  return canal;
}

export function emitir(evento: EventoCola): void {
  for (const oyente of oyentes) oyente(evento);
}

type Difundido =
  | { tipo?: undefined; pendientes: number; sincronizando: boolean }
  | Extract<EventoCola, { tipo: 'aviso' }>;

/** Eventos de esta pestaña y lo que difunden las demás: estado de la cola y avisos. */
export function suscribirEventos(oyente: (evento: EventoCola) => void): () => void {
  oyentes.add(oyente);
  const c = abrirCanal();
  const deOtraPestana = (e: MessageEvent<Difundido>) =>
    oyente(e.data.tipo === 'aviso' ? e.data : { ...e.data, tipo: 'estado' });
  c?.addEventListener('message', deOtraPestana);
  return () => {
    oyentes.delete(oyente);
    c?.removeEventListener('message', deOtraPestana);
  };
}

/** Avisa a esta y a las otras pestañas de cuántos cambios quedan. */
export async function difundirEstado(userId: string): Promise<void> {
  const estado = { pendientes: await contarCambios(userId), sincronizando };
  emitir({ tipo: 'estado', ...estado });
  abrirCanal()?.postMessage(estado);
}

function programar(userId: string, ms: number): void {
  clearTimeout(temporizadores.get(userId));
  temporizadores.set(
    userId,
    setTimeout(() => void sincronizar(userId), ms),
  );
}

async function enviar(op: Operacion): Promise<Respuesta | Error> {
  const { method, url, body } = aPeticion(op);
  try {
    const res = await fetch(url, {
      method,
      credentials: 'same-origin',
      redirect: 'manual', // una redirección (p. ej. un portal wifi) nunca cuenta como confirmación
      headers: { [CABECERA_USUARIO]: op.userId, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    let mensaje: string | undefined;
    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      mensaje = json?.error?.message;
    }
    return { status: res.status, mensaje, retryAfter: res.headers.get('retry-after') };
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

async function vaciar(userId: string): Promise<void> {
  let procesadas = 0;
  try {
    while (estadoConexion() === 'con-conexion') {
      // Se relee en cada vuelta: pueden haber entrado o haberse compactado cambios.
      const [primera] = await listarCambios(userId);
      if (!primera) {
        if (procesadas > 0) emitir({ tipo: 'vaciada' });
        return;
      }
      const op = await marcarEnviando(primera.seq);
      if (!op) continue;
      sincronizando = true;
      await difundirEstado(userId);

      const respuesta = await enviar(op);
      if (respuesta instanceof Error) notificarFalloDeRed();
      else notificarExito();
      const resultado = clasificar(op, respuesta);

      if (resultado.accion === 'pausar') {
        emitir({ tipo: 'enPausaPorSesion' });
        return;
      }
      if (resultado.accion === 'reintentar') {
        const fallida = await sumarIntento(op.seq);
        const espera = esperaReintento(fallida?.intentos ?? 1, resultado.retryAfter);
        if (resultado.retryAfter) noAntesDe.set(userId, Date.now() + espera);
        programar(userId, espera);
        return;
      }
      // Antes de borrarla, para que la pantalla no la pierda de vista entre medias.
      if (resultado.accion === 'confirmar') emitir({ tipo: 'confirmado', op });
      procesadas += 1;
      if (resultado.accion === 'descartar') {
        const nMas = await descartarCambio(op);
        const mensaje = resultado.motivo === 'rechazo' ? resultado.mensaje : undefined;
        emitir({ tipo: 'descartado', op, motivo: resultado.motivo, mensaje });
        // En todas las pestañas de la cuenta; la cola sigue con la siguiente.
        avisar(userId, textoAviso(op, resultado, nMas));
      } else {
        await borrarCambios([op.seq]);
      }
    }
  } finally {
    sincronizando = false;
    await difundirEstado(userId);
  }
}

const fallosDiario = new Map<string, number>();

function avisar(userId: string, texto: string): void {
  const aviso = { tipo: 'aviso', userId, texto } as const;
  emitir(aviso);
  abrirCanal()?.postMessage(aviso);
}

/** Los borradores del diario salen con los mismos disparadores que la cola (FR-015). */
async function vaciarDiario(userId: string): Promise<void> {
  let empezado = false;
  const { confirmados, avisos, seguir } = await enviarBorradores(userId, async () => {
    empezado = true;
    sincronizando = true;
    await difundirEstado(userId);
  });
  if (!empezado) return;
  sincronizando = false;
  await difundirEstado(userId);
  for (const texto of avisos) avisar(userId, texto);
  if (confirmados > 0) emitir({ tipo: 'vaciada' });
  if (seguir.accion === 'pausar') emitir({ tipo: 'enPausaPorSesion' });
  if (seguir.accion !== 'reintentar') {
    fallosDiario.delete(userId);
    return;
  }
  const intentos = (fallosDiario.get(userId) ?? 0) + 1;
  fallosDiario.set(userId, intentos);
  const espera = esperaReintento(intentos, seguir.retryAfter);
  if (seguir.retryAfter) noAntesDe.set(userId, Date.now() + espera);
  programar(userId, espera);
}

async function conBloqueo(userId: string): Promise<void> {
  // Sin Web Locks basta el bloqueo en memoria de `ocupados`.
  if (!navigator.locks) return vaciar(userId);
  await navigator.locks.request(`${CANAL}:${userId}`, { ifAvailable: true }, async (bloqueo) => {
    if (bloqueo) await vaciar(userId);
  });
}

/** Envía los cambios pendientes de la cuenta. Se puede llamar tantas veces como haga falta. */
export async function sincronizar(userId: string): Promise<void> {
  const espera = (noAntesDe.get(userId) ?? 0) - Date.now();
  if (espera > 0) return programar(userId, espera);
  if (ocupados.has(userId)) {
    repetir.add(userId); // puede haber entrado un cambio justo cuando terminaba
    return;
  }
  ocupados.add(userId);
  try {
    do {
      repetir.delete(userId);
      await conBloqueo(userId);
      await vaciarDiario(userId);
    } while (repetir.has(userId));
  } catch (error) {
    // Fallo del almacenamiento: los cambios siguen guardados y se reintenta en el próximo disparador.
    console.error('No se ha podido sincronizar', error);
  } finally {
    ocupados.delete(userId);
  }
}

/** Disparadores automáticos: vuelta de la conexión y app visible. Devuelve cómo quitarlos. */
export function iniciarDisparadores(userId: string): () => void {
  const intentar = () => void sincronizar(userId);
  const alVolver = () => {
    if (document.visibilityState === 'visible') intentar();
  };
  const quitar = subscribe(() => {
    if (estadoConexion() === 'con-conexion') intentar();
  });
  window.addEventListener('online', intentar);
  document.addEventListener('visibilitychange', alVolver);
  return () => {
    quitar();
    window.removeEventListener('online', intentar);
    document.removeEventListener('visibilitychange', alVolver);
    clearTimeout(temporizadores.get(userId));
  };
}
