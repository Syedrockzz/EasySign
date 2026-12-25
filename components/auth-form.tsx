'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Icon } from './icons';

export function AuthForm() {
  const [register, setRegister] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    const data = new FormData(event.currentTarget);
    try {
      const body = Object.fromEntries(data.entries());
      const res = await fetch('/api/auth/' + (register ? 'register' : 'login'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Unable to continue.');
      window.location.assign('/');
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to continue.'); }
    finally { setBusy(false); }
  }
  return <main className="auth-page"><section className="auth-card">
    <div className="brand auth-brand"><span className="brand-mark"><Icon name="logo" width="25" height="25"/></span><span>EasySign<span className="brand-dot">.</span></span></div>
    <div className="eyebrow">SIGNING WORKSPACE</div>
    <h1>{register ? 'Create your workspace' : 'Welcome back'}</h1>
    <p>{register ? 'Set up your account and organization.' : 'Sign in to access your documents.'}</p>
    <form onSubmit={submit} key={register ? 'register' : 'login'}>
      {register && <label className="field-label">Your name<input name="name" autoComplete="name" required minLength={2} maxLength={120}/></label>}
      <label className="field-label">Email address<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label className="field-label">Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={12} maxLength={128}/></label>
      {register && <><p className="input-hint">Use at least 12 characters.</p><label className="field-label">Organization name<input name="organization" required minLength={2} maxLength={120} placeholder="Your company or team"/></label></>}
      {error && <p role="alert" className="error">{error}</p>}
      <button className="primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
    </form>
    <div className="auth-switch">{register ? 'Already have an account?' : 'New to EasySign?'} <button className="text-button" onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Sign in' : 'Create account'}</button></div>
    <div className="auth-switch"><Link className="view-link" href="/sign-pdf">Sign your own PDF without an account →</Link></div>
  </section></main>;
}
