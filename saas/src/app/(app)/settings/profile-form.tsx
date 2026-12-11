'use client';
import { NeedsConnection } from '@/components/needs-connection';
import { useState, useTransition } from 'react';
import { updateProfileAction } from '@/features/profile/actions';

export function ProfileForm(props: { timezone: string; reviewTime: string; reviewEnabled: boolean }) {
  const [timezone, setTimezone] = useState(props.timezone);
  const [reviewTime, setReviewTime] = useState(props.reviewTime);
  const [reviewEnabled, setReviewEnabled] = useState(props.reviewEnabled);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [props.timezone];

  return (
    <form
      className="tarjeta"
      aria-labelledby="repaso-titulo"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await updateProfileAction({ timezone, reviewTime, reviewEnabled });
          setMsg(r.ok ? { ok: true, text: 'Guardado ✓' } : { ok: false, text: r.error });
        });
      }}
    >
      <h2 id="repaso-titulo">Repaso diario</h2>
      <NeedsConnection texto="Necesita conexión para cambiarlo">
        <div>
          <div className="ajuste">
            <span>
              Proponer el repaso cada día<small>Aparece en Hoy a partir de la hora que elijas.</small>
            </span>
            <button
              type="button"
              role="switch"
              className="interruptor"
              aria-checked={reviewEnabled}
              aria-label="Proponer el repaso cada día"
              onClick={() => setReviewEnabled((v) => !v)}
            >
              <i />
            </button>
          </div>
          <div className="ajuste">
            <label htmlFor="review-time">A partir de las</label>
            <input id="review-time" type="time" className="hora" required value={reviewTime} onChange={(e) => setReviewTime(e.target.value)} />
          </div>
          <div className="ajuste">
            <label htmlFor="tz">Zona horaria</label>
            <select id="tz" className="hora" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              {(zones.includes(timezone) ? zones : [timezone, ...zones]).map((z) => (
                <option key={z} value={z}>
                  {z.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <button className="btn suave ancho" disabled={pending}>
            Guardar
          </button>
        </div>
      </NeedsConnection>
      {msg && (
        <p className={msg.ok ? 'estado-ok' : 'error-campo'} role="status">
          {msg.text}
        </p>
      )}
    </form>
  );
}
