import { BottomNav } from '@/components/bottom-nav';
import { OfflineProvider } from '@/components/offline-provider';
import { PushSync } from '@/components/push-sync';
import { TecladoDiario } from '@/components/teclado-diario';
import { AvisoBreve } from '@/components/ui/aviso-breve';
import { requireSession } from '@/lib/server/session';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireSession();
  return (
    <OfflineProvider key={user.id} userId={user.id}>
      {/* Cada pantalla pone su cabecera (y, bajo ella, el estado de la conexión). */}
      <div className="franja-sup" aria-hidden />
      <main className="pantalla">{children}</main>
      <AvisoBreve />
      <BottomNav />
      <TecladoDiario />
      <PushSync vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null} />
    </OfflineProvider>
  );
}
