import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { APIRequestContext } from '@playwright/test';
import { addDays } from '../src/lib/dates';

/** Prefijo de todo lo que crea la 008 en prueba2; `limpiar` borra solo esto. */
export const PREFIJO = 'e2e-008';

type Habito = { id: string; name: string };

// La API no lista los archivados: los ids sembrados se guardan aquí para poder borrarlos.
const ARCHIVO_IDS = 'e2e/.auth/ids-008.json';

async function ok<T>(r: Awaited<ReturnType<APIRequestContext['get']>>): Promise<T> {
  if (!r.ok()) throw new Error(`${r.url()} → ${r.status()} ${await r.text()}`);
  const cuerpo = (await r.json()) as { data?: T };
  return (cuerpo.data ?? cuerpo) as T;
}

async function crear(request: APIRequestContext, nombre: string): Promise<string> {
  const h = await ok<Habito>(await request.post('/api/v1/habits', { data: { name: `${PREFIJO} ${nombre}` } }));
  return h.id;
}

async function marcar(request: APIRequestContext, id: string, hoy: string, restas: number[]): Promise<void> {
  for (const n of restas) {
    const r = await request.put(`/api/v1/habits/${id}/logs/${addDays(hoy, -n)}`);
    if (!r.ok()) throw new Error(`marcar ${n}: ${r.status()} ${await r.text()}`);
  }
}

/**
 * Siembra la cuenta prueba2 (quickstart, «Requisitos previos»), con H = `hoy`:
 *  - «Menjar»: H−13, H−12, H−9, H−8, H−7, H−4, H−3 y H−2; sin H−1 ni H (racha 0, mejor 3).
 *  - «Meditar»: H−2.
 *  - «20 flexiones»: H−3, archivado.
 */
export async function sembrar(request: APIRequestContext, hoy: string): Promise<{ menjar: string; meditar: string; flexiones: string }> {
  await limpiar(request);
  const menjar = await crear(request, 'Menjar');
  await marcar(request, menjar, hoy, [13, 12, 9, 8, 7, 4, 3, 2]);
  const meditar = await crear(request, 'Meditar');
  await marcar(request, meditar, hoy, [2]);
  const flexiones = await crear(request, '20 flexiones');
  await marcar(request, flexiones, hoy, [3]);
  await ok(await request.patch(`/api/v1/habits/${flexiones}`, { data: { archived: true } }));
  mkdirSync('e2e/.auth', { recursive: true });
  writeFileSync(ARCHIVO_IDS, JSON.stringify([menjar, meditar, flexiones]));
  return { menjar, meditar, flexiones };
}

/** Borra los hábitos con el prefijo (activos) y los ids sembrados antes (también el archivado). */
export async function limpiar(request: APIRequestContext): Promise<void> {
  const ids = new Set<string>();
  const activos = await ok<Habito[]>(await request.get('/api/v1/habits'));
  for (const h of activos) if (h.name?.startsWith(PREFIJO)) ids.add(h.id);
  if (existsSync(ARCHIVO_IDS)) for (const id of JSON.parse(readFileSync(ARCHIVO_IDS, 'utf8')) as string[]) ids.add(id);
  for (const id of ids) await request.delete(`/api/v1/habits/${id}`); // repetir un borrado no es un error
}
