'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { Recipient } from '@/lib/types';
export function NewTemplate(){
  const [name,setName]=useState(''),[file,setFile]=useState<File|null>(null);
  const [roles,setRoles]=useState<{name:string;role:Recipient['role']}[]>([{name:'',role:'signer'}]);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  function change(i:number,patch:Partial<typeof roles[number]>){setRoles(v=>v.map((r,j)=>i===j?{...r,...patch}:r));}
  async function submit(e:React.FormEvent){
    e.preventDefault();setError('');
    if(!file || !file.name.toLowerCase().endsWith('.pdf') || file.size>15*1024*1024){setError('Choose a PDF up to 15 MB.');return;}
    if(!roles.some(r=>r.role==='signer')){setError('Add at least one signer role.');return;}
    setBusy(true);
    try {
      const recipients=roles.map(r=>({...r,email:crypto.randomUUID()+'@template.invalid'}));
      const data=new FormData();data.set('file',file);data.set('title',name);data.set('recipients',JSON.stringify(recipients));
      const res=await fetch('/api/documents',{method:'POST',body:data});const b=await res.json();
      if(!res.ok)throw Error(b.error||'Could not prepare template.');
      window.location.assign('/documents/'+b.id+'?template=new');
    }catch(e){setError(e instanceof Error?e.message:'Could not prepare template.');setBusy(false);}
  }
  return <><Link href="/templates" className="back-link">← All templates</Link>
    <div className="page-heading"><div><h1>Create template</h1><p>Upload a PDF and define the roles that will receive it.</p></div></div>
    <section className="panel org-panel"><form className="org-body template-form" onSubmit={submit}>
      <label className="field-label">Template name<input required maxLength={160} value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Employment agreement"/></label>
      <label className="field-label">PDF file<input required type="file" accept=".pdf,application/pdf" onChange={e=>setFile(e.target.files?.[0]||null)}/></label>
      <strong>Recipient roles</strong>
      {roles.map((r,i)=><div className="template-role" key={i}>
        <input required maxLength={120} aria-label={'Role '+(i+1)+' name'} placeholder="Role name, e.g. Employee" value={r.name} onChange={e=>change(i,{name:e.target.value})}/>
        <select aria-label={'Role '+(i+1)+' type'} value={r.role} onChange={e=>change(i,{role:e.target.value as Recipient['role']})}><option value="signer">Signer</option><option value="cc">CC</option></select>
        <button type="button" className="text-button" onClick={()=>setRoles(v=>v.filter((_,j)=>i!==j))}>Remove</button>
      </div>)}
      <button type="button" className="text-button" disabled={roles.length>=50} onClick={()=>setRoles(v=>[...v,{name:'',role:'signer'}])}>+ Add role</button>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>{busy?'Preparing…':'Place signing fields →'}</button>
    </form></section></>;
}
