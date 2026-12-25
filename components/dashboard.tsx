'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Draft } from '@/lib/types';
import { Icon } from './icons';
import { NewDraft } from './draft-form';

const stats = [
  { label: 'Drafts', icon: 'file', tone: 'violet' },
  { label: 'Awaiting signature', icon: 'clock', tone: 'amber' },
  { label: 'Completed', icon: 'check', tone: 'green' },
  { label: 'Total documents', icon: 'files', tone: 'blue' },
] as const;
function date(value: string) {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(value));
}
export function Dashboard({ documentsOnly = false }: { documentsOnly?: boolean }) {
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modal, setModal] = useState(false);
  const [query, setQuery] = useState('');
  const router = useRouter();
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/documents', { signal: controller.signal, cache: 'no-store' })
      .then(async res => { if (res.status === 401) { window.location.assign('/login'); throw new Error('Sign in required.'); } if (!res.ok) throw new Error('Could not load documents.'); return res.json(); })
      .then(setDrafts).catch(err => { if (err.name !== 'AbortError') setError('Could not load documents. Refresh to try again.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const filtered = useMemo(() => drafts.filter(d => (d.title + ' ' + d.filename).toLowerCase().includes(query.toLowerCase().trim())), [drafts, query]);
  function created(d: Draft) { setModal(false); router.push('/documents/' + d.id); }
  return <>
    {!documentsOnly && <section className="hero">
      <div className="hero-copy"><div className="hero-kicker"><Icon name="spark" width="15" height="15"/> SIGNING WORKSPACE</div>
        <h1>Your documents, ready to sign.</h1>
        <p>Prepare agreements and keep your signing workflow organized in one place.</p>
        <button className="hero-button" onClick={() => setModal(true)}><Icon name="plus" width="18" height="18"/> Create draft</button>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/>
        <div className="art-sheet"><div className="art-sheet-top"><span/><span/><span/></div><div className="art-line long"/><div className="art-line"/><div className="art-line medium"/><div className="art-sign">E<span>〰</span></div></div>
        <div className="art-badge"><Icon name="check" width="25" height="25"/></div><div className="art-star">✦</div>
      </div>
    </section>}
    {documentsOnly && <div className="page-heading"><div><div className="eyebrow">WORKSPACE</div><h1>Documents</h1><p>Manage your prepared documents and drafts.</p></div><button className="primary" onClick={() => setModal(true)}><Icon name="plus"/> Create draft</button></div>}
    {!documentsOnly && <section className="overview-section">
      <div className="section-heading"><div><div className="eyebrow">AT A GLANCE</div><h2>Document overview</h2></div></div>
      <div className="stats-grid">{stats.map((s, i) => <div className="stat-card" key={s.label}>
        <span className={'stat-icon ' + s.tone}><Icon name={s.icon}/></span>
        <strong>{loading || error ? '—' : i === 3 ? drafts.length : drafts.filter(d => d.status === (i === 0 ? 'draft' : i === 1 ? 'sent' : 'completed')).length}</strong><span>{s.label}</span>
      </div>)}</div>
    </section>}
    <section className="documents-section">
      <div className="section-heading table-heading"><div><div className="eyebrow">{documentsOnly ? 'LIBRARY' : 'WORKSPACE ACTIVITY'}</div><h2>{documentsOnly ? 'All documents' : 'Recent documents'}</h2></div>
        {!documentsOnly && <Link className="view-link" href="/documents">View all <Icon name="arrow" width="16" height="16"/></Link>}
      </div>
      <div className="table-card">
        <div className="table-toolbar"><div className="tab-active">All documents <span>{drafts.length}</span></div>
          <label className="search-box"><Icon name="search" width="17" height="17"/><input placeholder="Search documents" aria-label="Search documents" value={query} onChange={e => setQuery(e.target.value)}/></label></div>
        <div className="table-head"><span>Document name</span><span>Status</span><span>Updated</span><span/></div>
        {loading ? <div className="empty">Loading documents…</div> : error ? <div className="empty error" role="alert">{error}</div> :
          filtered.length ? <div>{(documentsOnly ? filtered : filtered.slice(0, 5)).map(d => <Link href={'/documents/' + d.id} className="doc-row" key={d.id}>
            <span className="doc-name"><span className="file-icon"><Icon name="file"/></span><span><strong>{d.title}</strong><small>{d.filename}</small></span></span>
            <span><span className="status">{d.status}</span></span><span className="date-cell">{date(d.updatedAt)}</span><Icon name="chevron" width="16" height="16"/>
          </Link>)}</div> :
          <div className="empty-state"><span className="empty-icon"><Icon name={query ? 'search' : 'files'} width="28" height="28"/></span>
            <strong>{query ? 'No matching documents' : 'No documents yet'}</strong>
            <p>{query ? 'Try a different search term.' : 'Create your first draft to start preparing a signing request.'}</p>
            {!query && <button className="secondary" onClick={() => setModal(true)}><Icon name="plus" width="16" height="16"/> Create draft</button>}
          </div>}
      </div>
    </section>
    <div className="workspace-note"><Icon name="shield" width="16" height="16"/> Local development workspace</div>
    {modal && <NewDraft onClose={() => setModal(false)} onCreated={created}/>}
  </>;
}
