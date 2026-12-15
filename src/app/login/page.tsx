'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { LanguageSelect, useT } from '@/components/locale';
import { ThemeToggle } from '@/components/theme-toggle';

function LoginForm() {
  const params = useSearchParams();
  const [channel, setChannel] = useState<'email' | 'sms'>('email');
  const [destination, setDestination] = useState('');
  const [code, setCode] = useState('');
  const [org, setOrg] = useState(params.get('org') ?? '');
  const [orgOpen, setOrgOpen] = useState(!!params.get('org'));
  const [step, setStep] = useState<'ask' | 'code'>('ask');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const t = useT();

  const post = async (url: string, body: unknown) => {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = (await res.json().catch(() => ({}))) as { message?: string | string[] };
    if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message.join('; ') : (data.message ?? `Request failed (${res.status})`));
    return data;
  };

  return (
    <form
      className="panel panel-pad"
      style={{ width: 'min(420px, 100%)', display: 'grid', gap: 14 }}
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
          if (step === 'ask') {
            await post('/api/auth/otp/request', { channel, destination, tenant: org.trim() || undefined });
            setStep('code');
          } else {
            await post('/api/auth/otp/verify', { channel, destination, code, tenant: org.trim() || undefined });
            const next = params.get('next');
            window.location.href = next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
          }
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <h1>{t('Sign in')}</h1>
        <p className="muted small">{t('For Upasona staff. We send a six-digit code to your email or phone.')}</p>
      </div>
      {step === 'ask' ? (
        <>
          <div className="actions" role="radiogroup" aria-label={t('Where to send the code')}>
            <label className="check">
              <input type="radio" name="channel" checked={channel === 'email'} onChange={() => setChannel('email')} /> {t('Email')}
            </label>
            <label className="check">
              <input type="radio" name="channel" checked={channel === 'sms'} onChange={() => setChannel('sms')} /> {t('Phone')}
            </label>
          </div>
          {orgOpen ? (
            <div className="field">
              <label htmlFor="org">{t('Organisation code')}</label>
              <input id="org" className="input" autoCapitalize="none" spellCheck={false} value={org} onChange={(e) => setOrg(e.target.value.toLowerCase())} placeholder="shanti-sangha" />
              <p className="help">{t('For staff of an organisation using its own app. Leave empty for the main Upasona console.')}</p>
            </div>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }} onClick={() => setOrgOpen(true)}>
              {t('Signing in to an organisation?')}
            </button>
          )}
          <div className="field">
            <label htmlFor="dest">{channel === 'email' ? t('Work email') : t('Phone number with country code')}</label>
            <input id="dest" className="input" type={channel === 'email' ? 'email' : 'tel'} autoComplete={channel === 'email' ? 'email' : 'tel'} required value={destination} onChange={(e) => setDestination(e.target.value)} placeholder={channel === 'email' ? 'you@example.org' : '+8801…'} />
          </div>
        </>
      ) : (
        <div className="field">
          <label htmlFor="code">{t('Code sent to {to}', { to: destination })}</label>
          <input id="code" className="input num" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} autoFocus />
          <button type="button" className="btn btn-ghost btn-sm" style={{ justifySelf: 'start' }} onClick={() => setStep('ask')}>
            {t('Use a different address')}
          </button>
        </div>
      )}
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
      <button className="btn btn-primary" disabled={busy}>
        {busy ? t('Please wait…') : step === 'ask' ? t('Send code') : t('Sign in')}
      </button>
    </form>
  );
}

export default function LoginPage() {
  return (
    <div className="login">
      <aside className="login-side">
        <div className="brand" style={{ padding: 0 }}>
          Upasona <small>console</small>
        </div>
        <blockquote lang="sa">
          योगः कर्मसु कौशलम्
          <footer className="small" style={{ color: '#a9acc7', fontFamily: 'var(--font-sans)', marginTop: 8 }}>
            Yoga is skill in action. Bhagavad Gita 2.50
          </footer>
        </blockquote>
        <p className="small" style={{ color: '#8c90b3' }}>
          Schedules, scripture, learning and community moderation for the Upasona apps.
        </p>
      </aside>
      <main className="login-main">
        <div className="actions" style={{ position: 'absolute', top: 16, right: 16 }}>
          <LanguageSelect />
          <ThemeToggle />
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
