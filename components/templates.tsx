'use client';
import Link from 'next/link';
import { useEffect,useState } from 'react';
import type { Recipient } from '@/lib/types';
type Template={id:string;name:string;description:string;filename:string;createdAt:string;allowFieldEditing:boolean;roles:Recipient[]};
export function Templates(){
  const [items,setItems]=useState<Template[]>([]),[error,setError]=useState(''),[query,setQuery]=useState('');
  const [selected,setSelected]=useState<Template|null>(null),[people,setPeople]=useState<{name:string;email:string}[]>([]);
  const [chosen,setChosen]=useState<string[]>([]);
  const [merging,setMerging]=useState(false);
  const [mergePeople,setMergePeople]=useState<Record<string,{name:string;email:string}[]>>({});
  const [metadata,setMetadata]=useState<Template|null>(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false);
  async function refresh(){
    const r=await fetch('/api/templates',{cache:'no-store'});const b=await r.json();
    if(!r.ok)throw Error(b.error||'Could not load templates.');
    setItems(b);setLoaded(true);
  }
  useEffect(()=>{refresh().catch(e=>{setError(e.message);setLoaded(true);});},[]);
  async function request(id:string,method:string,body?:object){
    const r=await fetch('/api/templates/'+id,{method,headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined});
    const b=await r.json();if(!r.ok)throw Error(b.error||'Action failed.');return b;
  }
  async function run(fn:()=>Promise<void>){
    setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Action failed.');}finally{setBusy(false);}
  }
  function use(t:Template){setError('');setSelected(t);setMetadata(null);setPeople(t.roles.map(r=>({name:r.email?r.name:'',email:r.email})));}
  const visible=items.filter(t=>(t.name+' '+t.description).toLowerCase().includes(query.toLowerCase()));
  return <>
    <div className="page-heading"><div><div className="eyebrow">WORKSPACE LIBRARY</div><h1>Templates</h1><p>Reuse a PDF and field layout with different recipients.</p></div>
      <Link className="primary" href="/templates/new">+ Create template</Link></div>
    <section className="panel org-body">
      <div className="editor-controls"><button className="secondary" disabled={chosen.length<2||busy} onClick={()=>{
        setError('');setMergePeople(Object.fromEntries(items.filter(t=>chosen.includes(t.id)).map(t=>[t.id,t.roles.map(r=>({name:r.email?r.name:'',email:r.email}))])));setMerging(true);
      }}>Merge selected ({chosen.length})</button></div>
      <label className="field-label">Search templates<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by name or description"/></label>
      {!loaded && <p>Loading templates…</p>}
      {loaded && !visible.length && <p>{query?'No matching templates.':'No templates yet. Create one or save a document as a template.'}</p>}
      {visible.map(t=><div className="template-item" key={t.id}>
        <label className="template-check"><input type="checkbox" checked={chosen.includes(t.id)} disabled={!chosen.includes(t.id)&&chosen.length>=10} onChange={e=>setChosen(v=>e.target.checked?[...v,t.id]:v.filter(id=>id!==t.id))}/><strong>{t.name}</strong></label><p>{t.description||t.filename}</p><small>Roles: {t.roles.map(r=>r.name+' ('+r.role+')').join(', ')}</small>
        <div className="editor-controls">
          <button className="primary" disabled={busy} onClick={()=>use(t)}>Use template</button>
          <button className="secondary" disabled={busy} onClick={()=>run(async()=>{const d=await request(t.id,'POST',{action:'edit'});window.location.assign('/documents/'+d.id+'?template='+t.id);})}>Edit layout</button>
          <button className="secondary" disabled={busy} onClick={()=>{setError('');setSelected(null);setMetadata({...t});}}>Edit details</button>
          <button className="secondary" disabled={busy} onClick={()=>run(async()=>{await request(t.id,'POST',{action:'duplicate'});await refresh();})}>Duplicate</button>
          <button className="text-button" disabled={busy} onClick={()=>run(async()=>{if(!window.confirm('Delete this template? Existing documents will remain.'))return;await request(t.id,'DELETE');await refresh();})}>Delete</button>
        </div>
      </div>)}
    </section>
    {merging && <div className="modal-backdrop"><section className="modal template-form" role="dialog" aria-modal="true" aria-label="Merge templates">
      <h2>Merge templates</h2><p>Files are combined in selection order. Use the same email for roles belonging to the same person.</p>
      <form onSubmit={e=>{e.preventDefault();run(async()=>{
        const r=await fetch('/api/templates/merge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({templates:chosen.map(id=>({id,recipients:mergePeople[id]}))})});
        const b=await r.json();if(!r.ok)throw Error(b.error||'Merge failed.');window.location.assign('/documents/'+b.id);
      });}}>
        {chosen.map(id=>{const t=items.find(x=>x.id===id);return <fieldset className="template-person" key={id}><legend>{t?.name}</legend>
          {t?.roles.map((role,i)=><div key={i}><strong>{role.name} · {role.role}</strong>
            {(['name','email'] as const).map(key=><label className="field-label" key={key}>{key}<input required type={key==='email'?'email':'text'} value={mergePeople[id][i][key]} onChange={e=>setMergePeople(v=>({...v,[id]:v[id].map((p,j)=>i===j?{...p,[key]:e.target.value}:p)}))}/></label>)}
          </div>)}</fieldset>;})}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setMerging(false)}>Cancel</button><button className="primary" disabled={busy}>Create merged document</button></div>
      </form>
    </section></div>}
    {selected && <div className="modal-backdrop"><section className="modal template-form" role="dialog" aria-modal="true" aria-label="Use template">
      <h2>Use {selected.name}</h2><p>Enter the people for each role. The saved fields will be assigned to them.</p>
      <form onSubmit={e=>{e.preventDefault();run(async()=>{const d=await request(selected.id,'POST',{action:'use',recipients:people});window.location.assign('/documents/'+d.id);});}}>
        {selected.roles.map((r,i)=><fieldset className="template-person" key={i}><legend>{r.name} · {r.role}</legend>
          <label className="field-label">Name<input required maxLength={120} value={people[i].name} onChange={e=>setPeople(v=>v.map((p,j)=>j===i?{...p,name:e.target.value}:p))}/></label>
          <label className="field-label">Email<input required type="email" value={people[i].email} onChange={e=>setPeople(v=>v.map((p,j)=>j===i?{...p,email:e.target.value}:p))}/></label>
        </fieldset>)}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setSelected(null)}>Cancel</button><button className="primary" disabled={busy}>Create document</button></div>
      </form>
    </section></div>}
    {metadata && <div className="modal-backdrop"><section className="modal template-form" role="dialog" aria-modal="true" aria-label="Edit template details">
      <h2>Edit template details</h2><form onSubmit={e=>{e.preventDefault();run(async()=>{await request(metadata.id,'PATCH',{name:metadata.name,description:metadata.description,allowFieldEditing:metadata.allowFieldEditing});setMetadata(null);await refresh();});}}>
        <label className="field-label">Name<input required maxLength={160} value={metadata.name} onChange={e=>setMetadata({...metadata,name:e.target.value})}/></label>
        <label className="field-label">Description<textarea maxLength={1000} value={metadata.description} onChange={e=>setMetadata({...metadata,description:e.target.value})}/></label>
        <label className="template-check"><input type="checkbox" checked={metadata.allowFieldEditing} onChange={e=>setMetadata({...metadata,allowFieldEditing:e.target.checked})}/> Allow senders to change fields</label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="button" className="secondary" disabled={busy} onClick={()=>setMetadata(null)} >Cancel</button><button className="primary" disabled={busy}>Save details</button></div>
      </form>
    </section></div>}
    {error && !selected && !metadata && !merging && <p className="error" role="alert">{error}</p>}
  </>;
}
