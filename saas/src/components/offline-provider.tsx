'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { configurarUsuario } from '@/lib/offline/client';
import { estadoConexion, subscribe, type Conexion } from '@/lib/offline/connectivity';
import { guardarCopia, leerCopia, listarCambios, type Vista } from '@/lib/offline/idb';
import { elegirCopia, type Copia } from '@/lib/offline/overlay';
import type { Operacion } from '@/lib/offline/queue';
import { iniciarDisparadores, sincronizar, suscribirEventos } from '@/lib/offline/sync';

export type Aviso = { id: number; texto: string };

type Contexto = {
  userId: string;
  conexion: Conexion;
  pendientes: number;
  cola: Operacion[];
  sincronizando: boolean;
  enPausaPorSesion: boolean;
  avisos: Aviso[];
  cerrarAviso: (id: number) => void;
};

const OfflineContext = createContext<Contexto | null>(null);
const conexionEnServidor = (): Conexion => 'con-conexion';

export function OfflineProvider({ userId, children }: { userId: string; children: React.ReactNode }) {
  const router = useRouter();
  const conexion = useSyncExternalStore(subscribe, estadoConexion, conexionEnServidor);
  const [cola, setCola] = useState<Operacion[]>([]);
  const [sincronizando, setSincronizando] = useState(false);
  const [enPausaPorSesion, setEnPausa] = useState(false);
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const ultimoAviso = useRef(0);

  useEffect(() => {
    // Siempre, no solo al activar los avisos; no afecta a las suscripciones push (004).
    navigator.serviceWorker?.register('/sw.js').catch(() => {});
  }, []);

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
      } else if (evento.tipo === 'aviso') {
        const id = ++ultimoAviso.current;
        setAvisos((previos) => [...previos, { id, texto: evento.texto }]);
      } else {
        // 'vaciada' o 'descartado': la pantalla vuelve a los datos del servidor (FR-019, FR-024).
        router.refresh();
      }
    });
    const quitarDisparadores = iniciarDisparadores(userId);
    void releer();
    void sincronizar(userId);
    return () => {
      quitarEventos();
      quitarDisparadores();
    };
  }, [userId, router]);

  const cerrarAviso = useCallback((id: number) => setAvisos((previos) => previos.filter((a) => a.id !== id)), []);

  const valor = useMemo(
    () => ({ userId, conexion, pendientes: cola.length, cola, sincronizando, enPausaPorSesion, avisos, cerrarAviso }),
    [userId, conexion, cola, sincronizando, enPausaPorSesion, avisos, cerrarAviso],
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
