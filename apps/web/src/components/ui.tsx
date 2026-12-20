import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark disabled:opacity-50',
  secondary: 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 disabled:opacity-50',
  danger: 'border border-red-300 bg-white text-red-700 hover:bg-red-50 disabled:opacity-50',
  ghost: 'text-brand hover:underline disabled:opacity-50',
};

export function Button({ variant = 'primary', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={`min-h-12 rounded-xl px-4 text-base font-semibold transition-colors ${VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

export function Field({ label, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      <input
        className="min-h-12 rounded-xl border border-slate-300 bg-white px-3 text-lg outline-none focus:border-brand focus:ring-2 focus:ring-brand/30"
        {...props}
      />
      {hint && <span className="text-sm text-slate-500">{hint}</span>}
    </label>
  );
}

export function Message({ kind = 'info', children }: { kind?: 'info' | 'error'; children: ReactNode }) {
  const style = kind === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-blue-200 bg-blue-50 text-blue-900';
  return (
    <p role={kind === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 ${style}`}>
      {children}
    </p>
  );
}

export function Page({ title, back, actions, children }: { title: string; back?: string; actions?: ReactNode; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex min-h-full max-w-xl flex-col gap-6 px-4 py-6">
      <header className="flex items-center gap-3">
        {back && (
          <Link to={back} className="-ml-2 rounded-lg px-2 py-2 text-brand" aria-label={t('common.back')}>
            ←
          </Link>
        )}
        <h1 className="flex-1 text-2xl font-bold text-slate-900">{title}</h1>
        {actions}
      </header>
      {children}
    </div>
  );
}

export function Loading() {
  const { t } = useTranslation();
  return <p className="p-8 text-center text-slate-500">{t('common.loading')}</p>;
}
