import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { APIRequestContext } from '@playwright/test';
import { addDays } from '../src/lib/dates';

/** Prefijo de todo lo que crea la 008 en prueba2; `limpiar` borra solo esto. */
export const PREFIJO = 'e2e-008';

type Habito = { id: string; name: string };

// La API no lista los archivados: los ids sembrados se guardan aquí para poder borrarlos.
const ARCHIVO_IDS = 'e2e/.auth/ids-008.json';

type Respuesta = Awaited<ReturnType<APIRequestContext['get']>>;

/**
 * La API limita a 120 peticiones por minuto y cuenta (`rate_limited`, 429 con `Retry-After`).
 * Sembrar y limpiar hacen unas 25 por prueba: ante un 429 se espera lo que pida y se reintenta.
 */
export async function pedir(fn: () => Promise<Respuesta>): Promise<Respuesta> {
  for (let intento = 0; ; intento++) {
    const r = await fn();
    if (r.status() !== 429 || intento >= 4) return r;
    const espera = Number(r.headers()['retry-after'] ?? '30');
    await new Promise((fin) => setTimeout(fin, (Number.isFinite(espera) ? espera : 30) * 1000 + 500));
  }
}

async function ok<T>(r: Respuesta): Promise<T> {
  if (!r.ok()) throw new Error(`${r.url()} → ${r.status()} ${await r.text()}`);
  const cuerpo = (await r.json()) as { data?: T };
  return (cuerpo.data ?? cuerpo) as T;
}

async function crear(request: APIRequestContext, nombre: string): Promise<string> {
  const h = await ok<Habito>(await pedir(() => request.post('/api/v1/habits', { data: { name: `${PREFIJO} ${nombre}` } })));
  return h.id;
}

async function marcar(request: APIRequestContext, id: string, hoy: string, restas: number[]): Promise<void> {
  for (const n of restas) {
    const r = await pedir(() => request.put(`/api/v1/habits/${id}/logs/${addDays(hoy, -n)}`));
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
  await ok(await pedir(() => request.patch(`/api/v1/habits/${flexiones}`, { data: { archived: true } })));
  mkdirSync('e2e/.auth', { recursive: true });
  writeFileSync(ARCHIVO_IDS, JSON.stringify([menjar, meditar, flexiones]));
  return { menjar, meditar, flexiones };
}

/** Borra los hábitos con el prefijo (activos) y los ids sembrados antes (también el archivado). */
export async function limpiar(request: APIRequestContext): Promise<void> {
  const ids = new Set<string>();
  const activos = await ok<Habito[]>(await pedir(() => request.get('/api/v1/habits')));
  for (const h of activos) if (h.name?.startsWith(PREFIJO)) ids.add(h.id);
  if (existsSync(ARCHIVO_IDS)) for (const id of JSON.parse(readFileSync(ARCHIVO_IDS, 'utf8')) as string[]) ids.add(id);
  for (const id of ids) await pedir(() => request.delete(`/api/v1/habits/${id}`)); // repetir un borrado no es un error
}

/** Ids de los hábitos activos con marca en `dia` (para dejar la cuenta como estaba). */
export async function conMarcaEn(request: APIRequestContext, dia: string): Promise<Set<string>> {
  const hs = await ok<(Habito & { days: string[] })[]>(await pedir(() => request.get(`/api/v1/habits?from=${dia}&to=${dia}`)));
  return new Set(hs.filter((h) => h.days.includes(dia)).map((h) => h.id));
}

/** Quita la marca de `dia` a los hábitos activos que no la tenían en `antes` (los que marcó la prueba). */
export async function restaurarDia(request: APIRequestContext, dia: string, antes: Set<string>): Promise<void> {
  for (const id of await conMarcaEn(request, dia)) {
    if (!antes.has(id)) await pedir(() => request.delete(`/api/v1/habits/${id}/logs/${dia}`));
  }
}

/** Instante (UTC) en que el reloj de `timezone` marca `hora` (HH:MM) del día `dia`. */
export function instante(dia: string, hora: string, timezone: string): Date {
  for (const desfase of ['+01:00', '+02:00', '+00:00', '-05:00', '-04:00']) {
    const d = new Date(`${dia}T${hora}:00${desfase}`);
    const partes = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d);
    const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
    if (`${p.year}-${p.month}-${p.day}` === dia && `${p.hour}:${p.minute}` === hora) return d;
  }
  throw new Error(`No se encontró el instante ${dia} ${hora} en ${timezone}`);
}

type TareaApi = { id: string; title: string; due_date: string | null };

/** Borra las tareas pendientes con el prefijo (las que crean las pruebas de «Otro día» y de vencidas). */
export async function limpiarTareas(request: APIRequestContext): Promise<void> {
  const { items } = await ok<{ items: TareaApi[] }>(await pedir(() => request.get('/api/v1/tasks')));
  for (const t of items) if (t.title.startsWith(PREFIJO)) await pedir(() => request.delete(`/api/v1/tasks/${t.id}`));
}

export async function crearTarea(request: APIRequestContext, titulo: string, dueDate: string | null): Promise<string> {
  const t = await ok<TareaApi>(await pedir(() => request.post('/api/v1/tasks', { data: { title: `${PREFIJO} ${titulo}`, dueDate } })));
  return t.id;
}

export async function tareaPorId(request: APIRequestContext, id: string): Promise<TareaApi | undefined> {
  const { items } = await ok<{ items: TareaApi[] }>(await pedir(() => request.get('/api/v1/tasks')));
  return items.find((t) => t.id === id);
}

export async function tareasConPrefijo(request: APIRequestContext): Promise<TareaApi[]> {
  const { items } = await ok<{ items: TareaApi[] }>(await pedir(() => request.get('/api/v1/tasks')));
  return items.filter((t) => t.title.startsWith(PREFIJO));
}
