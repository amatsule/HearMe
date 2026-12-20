import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Button, Page } from '../components/ui.tsx';
import { UI_LANGUAGES } from '../i18n/index.ts';
import { useAuth } from '../lib/auth.tsx';
import { supabase } from '../lib/supabase.ts';

const NATIVE_NAMES: Record<(typeof UI_LANGUAGES)[number], string> = { ru: 'Русский', es: 'Español', en: 'English' };

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const { session } = useAuth();
  const queryClient = useQueryClient();

  async function signOut() {
    await supabase.auth.signOut();
    queryClient.clear();
  }

  return (
    <Page title={t('settings.title')} back="/">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">{t('settings.uiLanguage')}</legend>
        <div className="grid grid-cols-3 gap-2">
          {UI_LANGUAGES.map((lng) => (
            <Button
              key={lng}
              variant={i18n.resolvedLanguage === lng ? 'primary' : 'secondary'}
              aria-pressed={i18n.resolvedLanguage === lng}
              onClick={() => void i18n.changeLanguage(lng)}
            >
              {NATIVE_NAMES[lng]}
            </Button>
          ))}
        </div>
      </fieldset>

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 p-4">
        <p className="text-slate-700">{t('settings.signedInAs', { email: session?.user.email })}</p>
        <Button variant="secondary" onClick={() => void signOut()}>
          {t('settings.signOut')}
        </Button>
      </section>
    </Page>
  );
}
