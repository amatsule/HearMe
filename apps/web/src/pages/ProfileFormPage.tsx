import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { Button, Field, Loading, Message, Page } from '../components/ui.tsx';
import { useAuth } from '../lib/auth.tsx';
import { useDeleteProfile, useProfile, useSaveProfile, type Profile, type ProfileInput } from '../lib/profiles.ts';
import { LANGUAGES, type Language } from '../lib/supabase.ts';

const AVATARS = ['🙂', '😎', '🦊', '🐻', '🐼', '🦁', '🐯', '🐶', '🐱', '🐸', '🦄', '🐙', '🚀', '⚽', '🎸', '🦖'];

export function ProfileFormPage() {
  const { profileId } = useParams();
  const { data: profile, isPending } = useProfile(profileId);
  if (profileId && isPending) return <Loading />;
  // Remount when switching profiles so the form state starts from the right values.
  return <ProfileForm key={profile?.id ?? 'new'} profile={profile} />;
}

function ProfileForm({ profile }: { profile?: Profile }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { session } = useAuth();
  const save = useSaveProfile();
  const remove = useDeleteProfile();
  const [form, setForm] = useState<ProfileInput>({
    display_name: profile?.display_name ?? '',
    avatar: profile?.avatar ?? AVATARS[0]!,
    birth_year: profile?.birth_year ?? null,
    languages: profile?.languages ?? ['ru', 'es'],
    default_language: profile?.default_language ?? 'ru',
  });
  const [error, setError] = useState('');
  const isOwner = profile?.owner_user_id === session?.user.id;

  function toggleLanguage(lang: Language) {
    setForm((f) => {
      const languages = f.languages.includes(lang) ? f.languages.filter((l) => l !== lang) : [...f.languages, lang];
      const default_language = languages.includes(f.default_language) ? f.default_language : (languages[0] ?? f.default_language);
      return { ...f, languages, default_language };
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (form.languages.length === 0) return setError(t('profileForm.needLanguage'));
    setError('');
    try {
      await save.mutateAsync({ id: profile?.id, input: { ...form, display_name: form.display_name.trim() } });
      navigate('/');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function onDelete() {
    if (!profile || !window.confirm(t('profileForm.deleteConfirm', { name: profile.display_name }))) return;
    try {
      await remove.mutateAsync(profile.id);
      navigate('/');
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const currentYear = new Date().getFullYear();

  return (
    <Page title={t(profile ? 'profileForm.titleEdit' : 'profileForm.titleNew')} back="/">
      <form onSubmit={onSubmit} className="flex flex-col gap-6">
        <Field
          label={t('profileForm.name')}
          required
          maxLength={60}
          value={form.display_name}
          onChange={(e) => setForm({ ...form, display_name: e.target.value })}
        />

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-slate-700">{t('profileForm.avatar')}</legend>
          <div className="grid grid-cols-8 gap-2">
            {AVATARS.map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={form.avatar === a}
                onClick={() => setForm({ ...form, avatar: a })}
                className={`aspect-square rounded-xl text-2xl ${form.avatar === a ? 'bg-brand/15 ring-2 ring-brand' : 'bg-slate-100'}`}
              >
                {a}
              </button>
            ))}
          </div>
        </fieldset>

        <Field
          label={t('profileForm.birthYear')}
          type="number"
          inputMode="numeric"
          min={currentYear - 25}
          max={currentYear}
          value={form.birth_year ?? ''}
          onChange={(e) => setForm({ ...form, birth_year: e.target.value ? Number(e.target.value) : null })}
        />

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium text-slate-700">{t('profileForm.languages')}</legend>
          {LANGUAGES.map((lang) => (
            <label key={lang} className="flex min-h-12 items-center gap-3 rounded-xl border border-slate-200 px-3">
              <input type="checkbox" className="h-5 w-5" checked={form.languages.includes(lang)} onChange={() => toggleLanguage(lang)} />
              <span className="flex-1 text-lg">{t(`languages.${lang}`)}</span>
              {form.languages.includes(lang) && (
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="radio"
                    name="default_language"
                    className="h-5 w-5"
                    checked={form.default_language === lang}
                    onChange={() => setForm({ ...form, default_language: lang })}
                    aria-label={`${t('profileForm.defaultLanguage')}: ${t(`languages.${lang}`)}`}
                  />
                  {t('profileForm.defaultLanguage')}
                </span>
              )}
            </label>
          ))}
        </fieldset>

        {error && <Message kind="error">{error}</Message>}

        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => navigate('/')}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" className="flex-1" disabled={save.isPending}>
            {t('common.save')}
          </Button>
        </div>

        {profile && isOwner && (
          <Button variant="danger" onClick={onDelete} disabled={remove.isPending}>
            {t('profileForm.delete')}
          </Button>
        )}
      </form>
    </Page>
  );
}
