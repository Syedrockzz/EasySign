'use client';

import { useState } from 'react';
import type { Draft, Recipient } from '@/lib/types';
import { Icon } from './icons';

const blank = (): Recipient => ({ name: '', email: '', role: 'signer' });
export function RecipientEditor({ value, onChange }: { value: Recipient[]; onChange: (v: Recipient[]) => void }) {
  function change(index: number, patch: Partial<Recipient>) {
    onChange(value.map((r, i) => i === index ? { ...r, ...patch } : r));
  }
  return <div className="recipient-editor">
    <div className="field-heading"><strong>Recipients</strong><span>Optional for a draft</span></div>
    {value.map((r, i) => <div className="recipient-row" key={i}>
      <div className="recipient-inputs">
        <input aria-label={'Recipient ' + (i + 1) + ' name'} placeholder="Full name" value={r.name} onChange={e => change(i, { name: e.target.value })} required maxLength={120}/>
        <input aria-label={'Recipient ' + (i + 1) + ' email'} type="email" placeholder="Email address" value={r.email} onChange={e => change(i, { email: e.target.value })} required/>
        <select aria-label={'Recipient ' + (i + 1) + ' role'} value={r.role} onChange={e => change(i, { role: e.target.value as Recipient['role'] })}>
          <option value="signer">Signer</option><option value="cc">CC</option>
        </select>
      </div>
      <button className="icon-button" type="button" aria-label={'Remove recipient ' + (i + 1)} onClick={() => onChange(value.filter((_, j) => j !== i))}><Icon name="close" width="16" height="16"/></button>
    </div>)}
    <button className="text-button" type="button" disabled={value.length >= 50} onClick={() => onChange([...value, blank()])}><Icon name="plus" width="16" height="16"/> Add recipient</button>
  </div>;
}
export function NewDraft({ onClose, onCreated }: { onClose: () => void; onCreated: (d: Draft) => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  function selectFile(f?: File) {
    if (!f) return;
    if (!f.name.toLowerCase().endsWith('.pdf') || f.size > 15 * 1024 * 1024) {
      setError('Choose a PDF of 15 MB or smaller.'); return;
    }
    setError(''); setFile(f);
    if (!title) setTitle(f.name.replace(/\.pdf$/i, '').replace(/[_-]/g, ' '));
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { setError('Choose a PDF first.'); return; }
    setBusy(true); setError('');
    try {
      const data = new FormData();
      data.set('file', file); data.set('title', title); data.set('recipients', JSON.stringify(recipients));
      const res = await fetch('/api/documents', { method: 'POST', body: data });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Unable to save draft.');
      onCreated(body);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save draft.'); }
    finally { setBusy(false); }
  }
  return <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <section className="modal" role="dialog" aria-modal="true" aria-labelledby="new-title">
      <div className="modal-header"><div><div className="eyebrow">DOCUMENT PREPARATION</div><h2 id="new-title">Create a draft</h2></div><button className="icon-button" onClick={onClose} aria-label="Close" disabled={busy}><Icon name="close"/></button></div>
      <form onSubmit={save}>
        <label className={'dropzone' + (drag ? ' dragging' : '')}
          onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); selectFile(e.dataTransfer.files[0]); }}>
          <span className="upload-icon"><Icon name={file ? 'file' : 'upload'}/></span>
          <strong>{file ? file.name : 'Choose a PDF or drop it here'}</strong>
          <span>{file ? 'Click to replace file' : 'PDF files up to 15 MB'}</span>
          <input type="file" accept=".pdf,application/pdf" onChange={e => selectFile(e.target.files?.[0])}/>
        </label>
        <label className="field-label">Document title<input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Employment agreement" required maxLength={160}/></label>
        <RecipientEditor value={recipients} onChange={setRecipients}/>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="modal-actions"><button className="secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="primary" disabled={busy} type="submit">{busy ? 'Saving…' : 'Save draft'} <Icon name="arrow" width="17" height="17"/></button></div>
      </form>
    </section>
  </div>;
}
