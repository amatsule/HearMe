import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Field, Message } from '../components/ui.tsx';
import { supabase } from '../lib/supabase.ts';

type Notice = { kind: 'info' | 'error'; text: string } | null;

export function LoginPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  async function run(action: () => Promise<{ error: Error | null }>, successText?: string) {
    setBusy(true);
    setNotice(null);
    const { error } = await action();
    setBusy(false);
    if (error) setNotice({ kind: 'error', text: error.message });
    else if (successText) setNotice({ kind: 'info', text: successText });
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void run(() => supabase.auth.signInWithPassword({ email, password }));
  }

  function needEmail(): boolean {
    if (email.trim()) return false;
    setNotice({ kind: 'error', text: t('login.enterEmail') });
    return true;
  }

  function sendMagicLink() {
    if (needEmail()) return;
    void run(
      () => supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: window.location.origin } }),
      t('login.magicLinkSent'),
    );
  }

  function sendReset() {
    if (needEmail()) return;
    void run(() => supabase.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin }), t('login.resetSent'));
  }

  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center gap-6 px-4 py-10">
      <div className="text-center">
        <img src="/icon.svg" alt="" className="mx-auto mb-3 h-20 w-20" />
        <h1 className="text-3xl font-bold text-slate-900">{t('app.name')}</h1>
        <p className="text-slate-600">{t('app.tagline')}</p>
      </div>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label={t('login.email')} type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field
          label={t('login.password')}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Button type="submit" disabled={busy}>
          {t('login.signIn')}
        </Button>
      </form>
      <div className="flex flex-col gap-2">
        <Button variant="secondary" disabled={busy} onClick={sendMagicLink}>
          {t('login.magicLink')}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={sendReset}>
          {t('login.forgot')}
        </Button>
      </div>
      {notice && <Message kind={notice.kind}>{notice.text}</Message>}
      <p className="text-center text-sm text-slate-500">{t('login.inviteOnly')}</p>
    </div>
  );
}
