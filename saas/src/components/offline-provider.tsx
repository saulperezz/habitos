'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { contarPendientes, EVENTO_PENDIENTES } from '@/features/notes/pending-store';
import { cerrarAvisoCuandoToque } from '@/lib/avisos';
import { configurarUsuario } from '@/lib/offline/client';
import { comprobarConexion, estadoConexion, subscribe, type Conexion } from '@/lib/offline/connectivity';
import { safeStorage } from '@/lib/push-client';
import { guardarCopia, leerCopia, listarCambios, type Vista } from '@/lib/offline/idb';
import { elegirCopia, type Copia } from '@/lib/offline/overlay';
import type { Operacion } from '@/lib/offline/queue';
import { iniciarDisparadores, sincronizar, suscribirEventos } from '@/lib/offline/sync';

export type Aviso = { id: number; texto: string; accion?: { texto: string; alPulsar: () => void } };

type Contexto = {
  userId: string;
  conexion: Conexion;
  pendientes: number;
  cola: Operacion[];
  /** Lo que hay que pintar encima de los datos: lo confirmado aún sin refrescar y la cola. */
  cambios: Operacion[];
  sincronizando: boolean;
  enPausaPorSesion: boolean;
  avisos: Aviso[];
  /** Muestra un aviso breve; se cierra solo. */
  avisar: (aviso: Omit<Aviso, 'id'>) => void;
  cerrarAviso: (id: number) => void;
};

/** Marca de «ya se ha calentado en esta sesión»; la borra la pantalla de entrada. */
export const CALENTADO_FLAG = 'habitos:calentado';

const AVISO_MS = 6000;
const escribiendoEnCampo = () => document.documentElement.dataset.escribiendo === 'campo';
function observarEscritura(alCambiar: () => void): () => void {
  const observador = new MutationObserver(alCambiar);
  observador.observe(document.documentElement, { attributes: true, attributeFilter: ['data-escribiendo'] });
  return () => observador.disconnect();
}
const OfflineContext = createContext<Contexto | null>(null);
const sinNotas = () => 0;
function suscribirNotas(oyente: () => void): () => void {
  window.addEventListener(EVENTO_PENDIENTES, oyente);
  window.addEventListener('storage', oyente); // otras pestañas
  return () => {
    window.removeEventListener(EVENTO_PENDIENTES, oyente);
    window.removeEventListener('storage', oyente);
  };
}
const conexionEnServidor = (): Conexion => 'con-conexion';

export function OfflineProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const router = useRouter();
  const conexion = useSyncExternalStore(subscribe, estadoConexion, conexionEnServidor);
  const [cola, setCola] = useState<Operacion[]>([]);
  // Los días del diario con texto sin guardar cuentan en el mismo aviso.
  const notas = useSyncExternalStore(suscribirNotas, () => contarPendientes(userId), sinNotas);
  const [sincronizando, setSincronizando] = useState(false);
  const [enPausaPorSesion, setEnPausa] = useState(false);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [confirmadas, setConfirmadas] = useState<Operacion[]>([]);
  const ultimoAviso = useRef(0);
  const [, startRefresh] = useTransition();
  const cerrarAviso = useCallback((id: number) => setAvisos((previos) => previos.filter((a) => a.id !== id)), []);
  const avisar = useCallback(
    (aviso: Omit<Aviso, 'id'>) => {
      const id = ++ultimoAviso.current;
      setAvisos((previos) => [...previos, { ...aviso, id }]);
      // Mientras se escribe en un campo los avisos están ocultos: la cuenta empieza al cerrar el teclado (008, D10).
      cerrarAvisoCuandoToque(() => cerrarAviso(id), { ms: AVISO_MS, escribiendoEnCampo, alCambiar: observarEscritura });
    },
    [cerrarAviso],
  );

  useEffect(() => {
    // Siempre, no solo al activar los avisos; no afecta a las suscripciones push (004).
    navigator.serviceWorker?.register('/sw.js').catch(() => {});
    // La página puede venir de la caché con `navigator.onLine` en true (wifi sin internet).
    if (navigator.onLine) void comprobarConexion();
  }, []);

  // Una vez por sesión con conexión: el SW guarda las pantallas que funcionan sin ella.
  useEffect(() => {
    if (conexion !== 'con-conexion' || safeStorage.get('sessionStorage', CALENTADO_FLAG) === userId) return;
    navigator.serviceWorker?.ready
      .then((registro) => {
        if (!registro.active) return;
        registro.active.postMessage({ t: 'calentar' });
        safeStorage.set('sessionStorage', CALENTADO_FLAG, userId);
      })
      .catch(() => {});
  }, [conexion, userId]);

  useEffect(() => {
    configurarUsuario(userId);
    const releer = () =>
      listarCambios(userId)
        .then(setCola)
        .catch(() => {}); // sin IndexedDB no hay cola
    const quitarEventos = suscribirEventos((evento) => {
      if (evento.tipo === 'estado') {
        setSincronizando(evento.sincronizando);
        if (evento.sincronizando || evento.pendientes === 0) setEnPausa(false);
        void releer();
      } else if (evento.tipo === 'enPausaPorSesion') {
        setEnPausa(true);
      } else if (evento.tipo === 'confirmado') {
        // El canal y los envíos en curso pueden ser de otra cuenta (FR-026).
        if (evento.op.userId === userId) setConfirmadas((previas) => [...previas, evento.op]);
      } else if (evento.tipo === 'aviso') {
        if (evento.userId !== userId) return;
        avisar({ texto: evento.texto });
      } else {
        // 'vaciada' o 'descartado': la pantalla vuelve a los datos del servidor (FR-019, FR-024).
        // En la misma transición: lo confirmado se quita cuando ya se ven los datos nuevos.
        startRefresh(() => {
          router.refresh();
          setConfirmadas([]);
        });
      }
    });
    const quitarDisparadores = iniciarDisparadores(userId);
    void releer();
    void sincronizar(userId);
    return () => {
      quitarEventos();
      quitarDisparadores();
    };
  }, [userId, router, avisar]);

  const cambios = useMemo(() => {
    const enCola = new Set(cola.map((o) => o.seq));
    return [...confirmadas.filter((o) => !enCola.has(o.seq)), ...cola];
  }, [confirmadas, cola]);

  const valor = useMemo(
    () => ({
      userId,
      conexion,
      pendientes: cola.length + notas,
      cola,
      cambios,
      sincronizando,
      enPausaPorSesion,
      avisos,
      avisar,
      cerrarAviso,
    }),
    [userId, conexion, cola, notas, cambios, sincronizando, enPausaPorSesion, avisos, avisar, cerrarAviso],
  );

  return <OfflineContext.Provider value={valor}>{children}</OfflineContext.Provider>;
}

export function useOffline(): Contexto {
  const contexto = useContext(OfflineContext);
  if (!contexto) throw new Error('useOffline debe usarse dentro de OfflineProvider');
  return contexto;
}

/**
 * Guarda la copia de la vista (con conexión) y devuelve la más reciente entre los datos del
 * servidor y la guardada en este dispositivo (research D7).
 */
export function useCopia<T>(vista: Vista, datos: T, generadoEn: string): Copia<T> {
  const { userId, conexion } = useOffline();
  const [guardada, setGuardada] = useState<Copia<T> | null>(null);
  const props = useMemo(() => ({ datos, generadoEn }), [datos, generadoEn]);

  useEffect(() => {
    let vigente = true;
    (async () => {
      // Un fallo al guardar la copia no impide leer la anterior.
      if (conexion === 'con-conexion') await guardarCopia(userId, vista, props).catch(() => {});
      const copia = await leerCopia<T>(userId, vista).catch(() => null);
      if (vigente) setGuardada(copia);
    })();
    return () => {
      vigente = false;
    };
  }, [userId, vista, props, conexion]);

  return elegirCopia(props, guardada);
}
