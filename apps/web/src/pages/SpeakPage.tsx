import { useTranslation } from 'react-i18next';
import { Navigate, useParams } from 'react-router';
import { Loading, Message, Page } from '../components/ui.tsx';
import { useProfile } from '../lib/profiles.ts';

/** Placeholder for the child's speaking screen (Phase 3). */
export function SpeakPage() {
  const { t } = useTranslation();
  const { profileId } = useParams();
  const { data: profile, isPending } = useProfile(profileId);
  if (isPending) return <Loading />;
  if (!profile) return <Navigate to="/" replace />;

  return (
    <Page title={`${profile.avatar} ${profile.display_name}`} back="/">
      <div className="flex flex-1 flex-col items-center justify-center gap-6 py-10">
        <div className="flex h-40 w-40 items-center justify-center rounded-full bg-slate-200 text-6xl text-slate-400" aria-hidden>
          🎤
        </div>
        <Message>{t('speak.comingSoon')}</Message>
      </div>
    </Page>
  );
}
