'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Draft, Recipient } from '@/lib/types';
import { Icon } from './icons';
import { RecipientEditor } from './draft-form';
import { SigningEditor } from './signing-editor';

export function DraftDetail({ id, templateMode }: { id: string; templateMode?:string }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [title, setTitle] = useState('');
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/documents/' + encodeURIComponent(id), { signal: controller.signal, cache: 'no-store' })
      .then(async res => { if (res.status === 401) { window.location.assign('/login'); throw new Error('Sign in required.'); } const body = await res.json(); if (!res.ok) throw new Error(body.error); return body; })
      .then((d: Draft) => { setDraft(d); setTitle(d.title); setRecipients(d.recipients); })
      .catch(err => { if (err.name !== 'AbortError') setError(err.message || 'Could not load draft.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id]);
  async function save(e: React.FormEvent) {
    e.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      const res = await fetch('/api/documents/' + encodeURIComponent(id), {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title, recipients }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Could not save draft.');
      setDraft(body); setTitle(body.title); setRecipients(body.recipients); setMessage('Draft saved.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not save draft.'); }
    finally { setSaving(false); }
  }
  return <>
    <Link href={templateMode?"/templates":"/documents"} className="back-link"><Icon name="back" width="17" height="17"/> {templateMode?"All templates":"All documents"}</Link>
    {loading ? <p>Loading draft…</p> : !draft ? <p className="error" role="alert">{error || 'Draft not found.'}</p> : <>
      <div className="page-heading"><div><div className="eyebrow">DOCUMENT PREPARATION</div><h1>{draft.title}</h1><p>Review the PDF and configure recipients for this draft.</p></div><span className="status">{draft.status}</span></div>
      <div className="detail-grid">
        <section className="panel preview-panel"><div className="panel-heading"><div><div className="eyebrow">SOURCE FILE</div><h2>Document preview</h2></div>
          <a className="icon-button" href={'/api/documents/' + id + '/file'} target="_blank" rel="noreferrer" aria-label="Open PDF"><Icon name="arrow"/></a></div>
          <iframe title="PDF preview" src={'/api/documents/' + id + '/file'}/>
          <div className="file-meta"><Icon name="file" width="16" height="16"/>{draft.filename} · {(draft.size / 1024).toFixed(1)} KB</div>
        </section>
        <section className="panel settings-panel"><div className="panel-heading"><div><div className="eyebrow">CONFIGURATION</div><h2>Draft details</h2></div></div>
          <form onSubmit={save}>
            <label className="field-label">Document title<input value={title} onChange={e => { setTitle(e.target.value); setMessage(''); }} required maxLength={160}/></label>
            {templateMode ? <div className="recipient-editor"><strong>Recipient roles</strong>{recipients.map((r,i)=><div className="template-role" key={r.email}>
              <input aria-label={'Role '+(i+1)+' name'} required maxLength={120} value={r.name} onChange={e=>setRecipients(v=>v.map((p,j)=>i===j?{...p,name:e.target.value}:p))}/>
              <select aria-label={'Role '+(i+1)+' type'} value={r.role} onChange={e=>setRecipients(v=>v.map((p,j)=>i===j?{...p,role:e.target.value as Recipient['role']}:p))}><option value="signer">Signer</option><option value="cc">CC</option></select>
              <button type="button" className="text-button" onClick={()=>setRecipients(v=>v.filter((_,j)=>i!==j))}>Remove</button>
            </div>)}
            <button type="button" className="text-button" disabled={recipients.length>=50} onClick={()=>setRecipients(v=>[...v,{name:'',email:crypto.randomUUID()+'@template.invalid',role:'signer'}])}>+ Add role</button>
            <p className="input-hint">Save changes here before updating the template. Remove a role’s fields before removing the role.</p>
          </div> : <RecipientEditor value={recipients} onChange={v => { setRecipients(v); setMessage(''); }}/>}
            {error && <p className="error" role="alert">{error}</p>}
            {message && <p className="success" role="status">{message}</p>}
            <button className="primary" disabled={saving || draft.status !== 'draft'} type="submit">{saving ? 'Saving…' : 'Save changes'}</button>
          </form>
          <div className="next-note"><Icon name="clock" width="17" height="17"/><span>Configure signing fields below. Generate private links after preparing the request.</span></div>
        </section>
      </div>
      <SigningEditor key={JSON.stringify(draft.recipients)} draft={draft} templateMode={templateMode}/>
    </>}
  </>;
}
