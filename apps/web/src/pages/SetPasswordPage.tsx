import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Message, Page } from '../components/ui.tsx';
import { useAuth } from '../lib/auth.tsx';
import { supabase } from '../lib/supabase.ts';

const MIN_LENGTH = 8;

export function SetPasswordPage() {
  const { t } = useTranslation();
  const { passwordSet } = useAuth();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (password.length < MIN_LENGTH) return setError(t('setPassword.tooShort'));
    if (password !== confirm) return setError(t('setPassword.mismatch'));
    setBusy(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) return setError(updateError.message);
    window.history.replaceState(null, '', '/');
    passwordSet();
  }

  return (
    <Page title={t('setPassword.title')}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field
          label={t('setPassword.password')}
          hint={t('setPassword.hint')}
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Field
          label={t('setPassword.confirm')}
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        {error && <Message kind="error">{error}</Message>}
        <Button type="submit" disabled={busy}>
          {t('setPassword.save')}
        </Button>
      </form>
    </Page>
  );
}
