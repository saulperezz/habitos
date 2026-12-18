import { BarraLateral } from '@/components/barra-lateral';
import { BottomNav } from '@/components/bottom-nav';
import { Principal, SalvoEnRepaso } from '@/components/marco-app';
import { OfflineProvider } from '@/components/offline-provider';
import { PushSync } from '@/components/push-sync';
import { SaltarAlContenido } from '@/components/saltar-al-contenido';
import { TecladoDiario } from '@/components/teclado-diario';
import { AvisoBreve } from '@/components/ui/aviso-breve';
import { listOverdueCandidates } from '@/features/tasks/queries';
import { requireSession } from '@/lib/server/session';
import { VencidasHoja } from './vencidas-hoja';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { db, user, profile, today } = await requireSession();
  const generadoEn = new Date().toISOString();
  // Si esta consulta falla no se pregunta por las vencidas, pero la app se abre igual.
  const vencidas = await listOverdueCandidates(db, today).catch(() => null);
  return (
    <OfflineProvider key={user.id} userId={user.id}>
      {/* Cada pantalla pone su cabecera (y, bajo ella, el estado de la conexión). */}
      <SalvoEnRepaso>
        <SaltarAlContenido />
        <BarraLateral />
        <div className="franja-sup" aria-hidden />
      </SalvoEnRepaso>
      <Principal>{children}</Principal>
      <AvisoBreve />
      <SalvoEnRepaso>
        <BottomNav />
      </SalvoEnRepaso>
      <TecladoDiario />
      {vencidas && (
        <VencidasHoja
          tareas={vencidas}
          today={today}
          timezone={profile.timezone}
          aplazadaEl={profile.overdue_snoozed_day}
          generadoEn={generadoEn}
        />
      )}
      <PushSync vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
    </OfflineProvider>
  );
}
