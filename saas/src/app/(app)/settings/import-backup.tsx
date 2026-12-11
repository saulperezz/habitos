'use client';
import { NeedsConnection } from '@/components/needs-connection';
import { Icono } from '@/components/ui/iconos';
import { useState, useTransition } from 'react';
import { importBackupAction } from '@/features/profile/actions';
import type { ImportResult } from '@/features/profile/import';

type Message = { ok: boolean; lines: string[] };

function summary(r: ImportResult): string[] {
  const toReview = r.notes_merged + r.notes_too_long;
  const added = r.habits + r.logs + r.tasks + r.notes + r.reviews;
  if (added === 0 && toReview === 0) return ['No había nada nuevo que añadir.'];
  const lines = [
    `Importado ✓ ${r.habits} hábitos, ${r.logs} días cumplidos, ${r.tasks} tareas, ${r.notes} notas y ${r.reviews} repasos.`,
  ];
  if (toReview > 0) lines.push(`${toReview} notas tenían otro texto: revísalas en el Diario.`);
  return lines;
}

export function ImportBackup() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<Message | null>(null);

  return (
    <>
      <NeedsConnection>
        <label className="btn suave ancho cursor-pointer focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-foco">
          <Icono nombre="subida" />
          {pending ? 'Importando…' : 'Traer datos'}
          <input
            type="file"
            accept="application/json,.json"
            className="sr-only"
            disabled={pending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setMsg(null);
              start(async () => {
                const r = await importBackupAction(await file.text());
                setMsg(r.ok ? { ok: true, lines: summary(r.data) } : { ok: false, lines: [r.error] });
              });
            }}
          />
        </label>
      </NeedsConnection>
      <p>
        Elige un archivo <code>mis-habitos-….json</code> exportado aquí o desde la app original. Solo añade lo que falte;
        no borra nada.
      </p>
      {msg && (
        <div role="status">
          {msg.lines.map((line) => (
            <p key={line} className={msg.ok ? 'estado-ok' : 'error-campo'}>
              {line}
            </p>
          ))}
        </div>
      )}
    </>
  );
}
