'use client';
import { NeedsConnection } from '@/components/needs-connection';
import { useState, useTransition } from 'react';
import { deleteAccountAction } from '@/features/profile/actions';

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <section className="tarjeta peligro" aria-labelledby="peligro-titulo">
      <h2 id="peligro-titulo">Zona peligrosa</h2>
      <p>Se borran tu cuenta, hábitos, historial, tareas y notas. No se puede deshacer.</p>
      {!open ? (
        <NeedsConnection>
          <button type="button" className="btn peligro ancho" onClick={() => setOpen(true)}>
            Borrar mi cuenta
          </button>
        </NeedsConnection>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await deleteAccountAction(confirmation);
              if (r && !r.ok) setError(r.error);
            });
          }}
        >
          <label className="campo mt-3">
            <span>Escribe BORRAR para confirmar</span>
            <input aria-label="Confirmación" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="off" />
          </label>
          {error && (
            <p className="error-campo" role="alert">
              {error}
            </p>
          )}
          <NeedsConnection>
            <button className="btn peligro ancho" disabled={pending || confirmation !== 'BORRAR'}>
              Borrar definitivamente
            </button>
          </NeedsConnection>
          <button type="button" className="btn suave ancho" onClick={() => setOpen(false)}>
            Cancelar
          </button>
        </form>
      )}
    </section>
  );
}
