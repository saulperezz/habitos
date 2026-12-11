'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { answerReviewAction, completeReviewAction } from '@/features/review/actions';
import { NeedsConnection } from '@/components/needs-connection';
import { Icono } from '@/components/ui/iconos';

type H = { id: string; name: string; description: string | null };
type Paso = 'inicio' | 'preguntas' | 'fin';

/**
 * El repaso a pantalla completa: un hábito por pantalla, solo los que están sin marcar
 * (FR-050, FR-051).
 */
export function ReviewFlow({
  day,
  dayLabel,
  habits,
  marked,
  completed,
}: {
  day: string;
  dayLabel: string;
  habits: H[];
  /** Hábitos ya marcados el día del repaso. */
  marked: string[];
  completed: boolean;
}) {
  const [hechos, setHechos] = useState(() => new Set(marked));
  // La lista de preguntas se fija al empezar: responder no la cambia a mitad.
  const [preguntas, setPreguntas] = useState(() => habits.filter((h) => !marked.includes(h.id)));
  const [paso, setPaso] = useState<Paso>(() => (completed || preguntas.length === 0 ? 'fin' : 'inicio'));
  const [i, setI] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();

  // Todo marcado ya al entrar: se da por hecho también en el servidor.
  const cerrado = useRef(false);
  useEffect(() => {
    if (completed || cerrado.current || habits.length === 0 || marked.length < habits.length) return;
    cerrado.current = true;
    void completeReviewAction(day).catch(() => {});
  }, [completed, day, habits.length, marked.length]);

  const current = preguntas[i];
  const sinMarcar = habits.filter((h) => !hechos.has(h.id));

  function responder(answer: 'yes' | 'skip') {
    if (!current) return;
    const habit = current;
    const ultima = i + 1 >= preguntas.length;
    setError(null);
    if (answer === 'yes') setHechos((previos) => new Set(previos).add(habit.id));
    if (ultima) setPaso('fin');
    else setI(i + 1);
    start(async () => {
      const r = await answerReviewAction({ day, habitId: habit.id, answer });
      if (!r.ok) {
        // Lo que no se ha guardado no se cuenta como hecho.
        setHechos((previos) => new Set([...previos].filter((id) => id !== habit.id)));
        setError(`No se ha guardado “${habit.name}”: ${r.error}`);
      }
      if (ultima) await completeReviewAction(day);
    });
  }

  const repetir = () => {
    setPreguntas(sinMarcar);
    setI(0);
    setPaso('preguntas');
  };

  if (habits.length === 0) {
    return (
      <div className="repaso-pantalla">
        <Barra />
        <div className="repaso-cuerpo">
          <h1>Aún no tienes hábitos que repasar</h1>
        </div>
        <div className="repaso-botones">
          <Link href="/today" className="btn amarillo grande">
            Crear un hábito
          </Link>
        </div>
      </div>
    );
  }

  if (paso === 'inicio') {
    const n = preguntas.length;
    return (
      <div className="repaso-fondo-negro">
        <div className="repaso-pantalla">
          <Barra sobreNegro />
          <div className="repaso-cuerpo">
            <p className="antetitulo">{dayLabel}</p>
            <h1>Es hora del repaso</h1>
            <p className="desc">
              Repasa tu día hábito a hábito. {n === 1 ? 'Es 1 pregunta' : `Son ${n} preguntas`} y no llega a un minuto.
            </p>
            <ul className="lista-repaso">
              {preguntas.map((h) => (
                <li key={h.id}>
                  <i aria-hidden />
                  {h.name}
                </li>
              ))}
            </ul>
          </div>
          <div className="repaso-botones">
            <button type="button" className="btn amarillo grande" onClick={() => setPaso('preguntas')}>
              Empezar
            </button>
            <Link href="/today" className="btn texto">
              Ahora no
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (paso === 'fin' || !current) {
    const si = habits.length - sinMarcar.length;
    return (
      <div className="repaso-pantalla">
        <Barra />
        <div className="repaso-cuerpo">
          <span className="chispa grid size-16 place-items-center rounded-[18px] bg-hecho text-hecho-texto">
            <Icono nombre="check" grosor={3} className="size-16" />
          </span>
          <h1 className="mt-2">El repaso de hoy ya está hecho</h1>
          <p className="desc">
            <b className="text-texto">
              {si} de {habits.length} cumplidos.
            </b>{' '}
            {si === habits.length ? '¡Día perfecto!' : 'Mañana es otra oportunidad.'}
          </p>
          <ul className="resultado">
            {habits.map((h) => (
              <li key={h.id} className={hechos.has(h.id) ? 'si' : ''}>
                {hechos.has(h.id) && <Icono nombre="check" grosor={3} />}
                {h.name}
                <span className="sr-only">{hechos.has(h.id) ? ', cumplido' : ', sin cumplir'}</span>
              </li>
            ))}
          </ul>
          {error && (
            <p className="error-campo" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className="repaso-botones">
          <Link href="/today" className="btn amarillo grande">
            Volver a Hoy
          </Link>
          {sinMarcar.length > 0 && (
            <button type="button" className="btn texto" onClick={repetir}>
              Repetir el repaso
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="repaso-pantalla">
      <Barra texto={`${i + 1} de ${preguntas.length}`} salir="Salir del repaso" />
      <div className="segmentos" aria-hidden>
        {preguntas.map((h, j) => (
          <i key={h.id} className={j === i ? 'ahora' : j < i && hechos.has(h.id) ? 'si' : ''} />
        ))}
      </div>
      <div className="repaso-cuerpo">
        <p className="antetitulo">¿Has cumplido hoy…?</p>
        <h1 aria-live="polite">{current.name}</h1>
        {current.description && <p className="desc">{current.description}</p>}
        {error && (
          <p className="error-campo" role="alert">
            {error}
          </p>
        )}
      </div>
      <NeedsConnection texto="El repaso necesita conexión">
        <div className="repaso-botones">
          <button type="button" className="btn amarillo grande" onClick={() => responder('yes')}>
            Sí, cumplido
          </button>
          <button type="button" className="btn suave grande" onClick={() => responder('skip')}>
            Saltar
          </button>
        </div>
      </NeedsConnection>
    </div>
  );
}

/** La cabecera del repaso: el progreso y salir. */
function Barra({ texto = '', salir = 'Cerrar', sobreNegro = false }: { texto?: string; salir?: string; sobreNegro?: boolean }) {
  return (
    <header className="cabecera">
      <span className="fecha">{texto}</span>
      <Link href="/today" className={`icono-btn ${sobreNegro ? '' : 'relleno'}`} aria-label={salir}>
        <Icono nombre="cerrar" grosor={2.4} />
      </Link>
    </header>
  );
}
