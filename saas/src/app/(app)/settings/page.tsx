import type { Metadata } from 'next';
import { requireSession } from '@/lib/server/session';
import { SignOutButton } from '@/components/sign-out-button';
import { PastillaEstado } from '@/components/ui/pastilla-estado';
import { hasAnyData, needsBackupReminder } from '@/features/profile/queries';
import { BACKUP_MAX_BYTES } from '@/lib/validation';
import { ProfileForm } from './profile-form';
import { ExportBackup } from './export-backup';
import { ImportBackup } from './import-backup';
import { DeleteAccount } from './delete-account';
import { PushSettings } from './push-settings';
import { listPushEndpoints } from '@/features/push/queries';

export const metadata: Metadata = { title: 'Ajustes' };

export default async function SettingsPage() {
  const { db, user, profile } = await requireSession();
  // Solo se cuenta si hay datos cuando nunca se ha exportado, para no consultar de más.
  const [hasData, endpoints] = await Promise.all([
    profile.last_exported_at === null ? hasAnyData(db) : Promise.resolve(true),
    listPushEndpoints(db),
  ]);
  const showReminder = needsBackupReminder(profile.last_exported_at, hasData, new Date());
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Ajustes</h1>
      <PastillaEstado />

      <section className="card space-y-1">
        <p className="label">Cuenta</p>
        <p className="font-semibold break-all">{user.email}</p>
        <SignOutButton />
      </section>

      <ProfileForm timezone={profile.timezone} reviewTime={profile.review_time.slice(0, 5)} reviewEnabled={profile.review_enabled} />
      <PushSettings
        endpoints={endpoints}
        reviewTime={profile.review_time.slice(0, 5)}
        reviewEnabled={profile.review_enabled}
        timezone={profile.timezone}
        vapidPublicKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? null}
      />
      <ExportBackup
        userId={user.id}
        maxBytes={BACKUP_MAX_BYTES}
        lastExportedAt={profile.last_exported_at}
        showReminder={showReminder}
        timezone={profile.timezone}
      />
      <ImportBackup />
      <DeleteAccount />
    </div>
  );
}
