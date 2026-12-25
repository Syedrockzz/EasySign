'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from './icons';

export function Workspace({ children, active = 'overview' }: { children: React.ReactNode; active?: 'overview' | 'documents' }) {
  const [menu, setMenu] = useState(false);
  return <div className="shell">
    <aside className={'sidebar' + (menu ? ' sidebar-open' : '')}>
      <Link href="/" className="brand" onClick={() => setMenu(false)}><span className="brand-mark"><Icon name="logo" width="25" height="25"/></span><span>EasySign<span className="brand-dot">.</span></span></Link>
      <div className="nav-label">WORKSPACE</div>
      <nav className="nav">
        <Link className={active === 'overview' ? 'nav-item selected' : 'nav-item'} href="/" onClick={() => setMenu(false)}><Icon name="grid"/>Overview</Link>
        <Link className={active === 'documents' ? 'nav-item selected' : 'nav-item'} href="/documents" onClick={() => setMenu(false)}><Icon name="files"/>Documents</Link>
      </nav>
      <div className="sidebar-bottom"><div className="workspace-icon">E</div><div><strong>Local workspace</strong><small>Development</small></div></div>
    </aside>
    <div className="main-area">
      <header className="topbar"><button className="menu-button" onClick={() => setMenu(!menu)} aria-label="Toggle navigation"><Icon name="menu"/></button><span>Workspace</span><Icon name="chevron" width="14" height="14"/><strong>{active === 'overview' ? 'Overview' : 'Documents'}</strong><div className="local-pill"><i/> Local workspace</div></header>
      <main className="content">{children}</main>
    </div>
  </div>;
}
