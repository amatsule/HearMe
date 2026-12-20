import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Loading, Message, Page } from '../components/ui.tsx';
import { useProfiles } from '../lib/profiles.ts';

export function ProfilesPage() {
  const { t } = useTranslation();
  const { data: profiles, isPending, error } = useProfiles();
  const currentYear = new Date().getFullYear();

  return (
    <Page
      title={t('profiles.title')}
      actions={
        <Link to="/settings" className="rounded-lg p-2 text-2xl" aria-label={t('settings.title')}>
          ⚙️
        </Link>
      }
    >
      {isPending && <Loading />}
      {error && <Message kind="error">{t('common.error', { message: error.message })}</Message>}
      {profiles?.length === 0 && <Message>{t('profiles.empty')}</Message>}
      <ul className="grid grid-cols-2 gap-4">
        {profiles?.map((p) => (
          <li key={p.id} className="relative">
            <Link
              to={`/p/${p.id}`}
              className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-brand"
            >
              <span className="text-6xl" aria-hidden>
                {p.avatar}
              </span>
              <span className="text-center text-lg font-semibold text-slate-900">{p.display_name}</span>
              <span className="text-sm text-slate-500">
                {p.languages.map((l) => t(`languages.${l}`)).join(' · ')}
                {p.birth_year ? ` · ${t('profiles.age', { count: currentYear - p.birth_year })}` : ''}
              </span>
            </Link>
            <Link
              to={`/p/${p.id}/edit`}
              className="absolute top-2 right-2 rounded-lg px-2 py-1 text-sm text-brand"
              aria-label={`${t('profiles.edit')} ${p.display_name}`}
            >
              ✏️
            </Link>
          </li>
        ))}
        <li>
          <Link
            to="/new"
            className="flex aspect-square flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-4 text-slate-600 hover:border-brand hover:text-brand"
          >
            <span className="text-5xl" aria-hidden>
              ＋
            </span>
            <span className="font-semibold">{t('profiles.add')}</span>
          </Link>
        </li>
      </ul>
    </Page>
  );
}
