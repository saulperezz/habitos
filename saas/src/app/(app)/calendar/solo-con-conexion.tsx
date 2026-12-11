'use client';
import type { ReactNode } from 'react';
import { useOffline } from '@/components/offline-provider';
import { Icono } from '@/components/ui/iconos';

/** Tapa el mes si se pierde la conexión con el calendario abierto: sus datos son del servidor. */
export function BloqueoSinConexion() {
  if (useOffline().conexion !== 'sin-conexion') return null;
  return (
    <div className="bloqueo" role="status">
      <Icono nombre="nube" />
      <strong>Necesita conexión</strong>
      <p>El calendario se carga del servidor. Vuelve cuando tengas conexión; Hoy, Tareas y Diario siguen funcionando.</p>
    </div>
  );
}

export function SoloConConexion({ children }: { children: ReactNode }) {
  return useOffline().conexion === 'sin-conexion' ? null : children;
}
