'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Account } from '@/lib/account-types';
import { Icon } from './icons';

export function Workspace({ children, account, active = 'overview' }: {
  children: React.ReactNode; account: Account; active?: 'overview' | 'documents' | 'settings' | 'templates' | 'delivery';
}) {
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function logout() {
    setBusy(true); setError('');
    try {
      const res = await fetch('/api/auth/logout', { method: 'POST' });
      if (!res.ok) throw new Error('Could not sign out. Try again.');
      window.location.assign('/login');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not sign out.'); setBusy(false); }
  }
  return <div className="shell">
    <aside className={'sidebar' + (menu ? ' sidebar-open' : '')}>
      <Link href="/" className="brand" onClick={() => setMenu(false)}><span className="brand-mark"><Icon name="logo" width="25" height="25"/></span><span>EasySign<span className="brand-dot">.</span></span></Link>
      <div className="nav-label">WORKSPACE</div>
      <nav className="nav">
        <Link className={active === 'overview' ? 'nav-item selected' : 'nav-item'} href="/" onClick={() => setMenu(false)}><Icon name="grid"/>Overview</Link>
        <Link className={active === 'documents' ? 'nav-item selected' : 'nav-item'} href="/documents" onClick={() => setMenu(false)}><Icon name="files"/>Documents</Link>
        <Link className="nav-item" href="/sign-pdf" onClick={()=>setMenu(false)}><Icon name="file"/>Sign a PDF</Link>
        <Link className={active === 'templates' ? 'nav-item selected' : 'nav-item'} href="/templates" onClick={()=>setMenu(false)}><Icon name="layers"/>Templates</Link>
        <Link className={active === 'delivery' ? 'nav-item selected' : 'nav-item'} href="/delivery" onClick={()=>setMenu(false)}><Icon name="file"/>Email outbox</Link>
        <Link className={active === 'settings' ? 'nav-item selected' : 'nav-item'} href="/settings" onClick={() => setMenu(false)}><Icon name="users"/>Organization</Link>
      </nav>
      <div className="sidebar-bottom"><div className="workspace-icon">{account.user.name.charAt(0).toUpperCase()}</div>
        <div className="account-label"><strong>{account.user.name}</strong><small>{account.organization.name}</small></div></div>
      <button className="signout-button" onClick={logout} disabled={busy}>{busy ? 'Signing out…' : 'Sign out'}</button>
      {error && <p className="error" role="alert">{error}</p>}
    </aside>
    <div className="main-area">
      <header className="topbar"><button className="menu-button" onClick={() => setMenu(!menu)} aria-label="Toggle navigation"><Icon name="menu"/></button><span>Workspace</span><Icon name="chevron" width="14" height="14"/><strong>{active === 'overview' ? 'Overview' : active === 'documents' ? 'Documents' : active === 'templates' ? 'Templates' : active === 'delivery' ? 'Email outbox' : 'Organization'}</strong><Link href="/settings" className="local-pill"><i/> {account.organization.name}</Link></header>
      <main className="content">{children}</main>
    </div>
  </div>;
}
