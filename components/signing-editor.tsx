'use client';
import { useCallback, useEffect, useState } from 'react';
import type { Draft } from '@/lib/types';
import type { FieldKind, SigningField } from '@/lib/signing-types';
import { PdfPage } from './pdf-page';
import { MovableField } from './movable-field';

const kinds:FieldKind[]=['signature','initials','date','text','checkbox'];
export function SigningEditor({draft,templateMode}:{draft:Draft;templateMode?:string}) {
  const [fields,setFields]=useState<SigningField[]>([]);
  const [page,setPage]=useState(1),[pages,setPages]=useState(1);
  const [kind,setKind]=useState<FieldKind>('signature');
  const signers=draft.recipients.filter(r=>r.role==='signer');
  const [signer,setSigner]=useState(signers[0]?.email||'');
  const [request,setRequest]=useState<any>(null);
  const [message,setMessage]=useState(''),[link,setLink]=useState('');
  const [canEdit,setCanEdit]=useState(true);
  const [reminderDays,setReminderDays]=useState(3),[deliveryMode,setDeliveryMode]=useState('loading');
  const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[dirty,setDirty]=useState(false);
  const [name,setName]=useState(templateMode?draft.title:'');
  const onPages=useCallback((n:number)=>setPages(n),[]);
  useEffect(()=>{if(!signers.some(s=>s.email===signer))setSigner(signers[0]?.email||'');},[draft.recipients,signer]);
  const endpoint='/api/documents/'+draft.id+'/signing';
  useEffect(()=>{fetch(endpoint).then(async r=>{if(!r.ok)throw Error();return r.json();}).then(b=>{setFields(b.fields);setCanEdit(b.canEditFields);setRequest(b.request);setReady(true);}).catch(()=>setMessage('Could not load signing settings.'));},[endpoint]);
  useEffect(()=>{
    fetch('/api/delivery?config=1',{cache:'no-store'}).then(r=>r.json()).then(b=>setDeliveryMode(b.mode)).catch(()=>setDeliveryMode('unconfigured'));
  },[]);
  useEffect(()=>{
    if (!request || request.status==='completed') return;
    let active=true;
    const refresh=()=>fetch(endpoint,{cache:'no-store'}).then(r=>r.ok?r.json():null).then(b=>{if(active && b?.request)setRequest(b.request);}).catch(()=>{});
    const timer=setInterval(refresh,15000);
    return ()=>{active=false;clearInterval(timer);};
  },[endpoint,request?.status]);
  async function action(body:object) {
    setBusy(true);setMessage('');
    try {
      const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const b=await r.json();if(!r.ok)throw Error(b.error||'Action failed.');return b;
    }catch(e){setMessage(e instanceof Error?e.message:'Action failed.');return null;}
    finally{setBusy(false);}
  }
  async function save(){const b=await action({action:'fields',fields});if(b){setDirty(false);setMessage('Fields saved.');}return !!b;}
  async function send(){if(dirty && !await save())return;const b=await action({action:'send',reminderDays});if(b){setRequest(b.request);setMessage('Signing request created. Invitations are queued.');}}
  function place(x:number,y:number){
    if(request||!canEdit||!ready||!signer)return;
    const width=kind==='checkbox'?.04:.28,height=kind==='checkbox'?.03:.055;
    setFields(f=>[...f,{id:crypto.randomUUID(),kind,page,x:Math.max(0,Math.min(x,1-width)),y:Math.max(0,Math.min(y,1-height)),width,height,signer}]);setDirty(true);
  }
  return <section className="panel signing-editor">
    <div className="panel-heading"><div><div className="eyebrow">SIGNING WORKFLOW</div><h2>Signing fields</h2></div></div>
    <div className="org-body">
      {!request && canEdit && <div className="editor-controls">
        <label>Field type<select value={kind} onChange={e=>setKind(e.target.value as FieldKind)}>{kinds.map(k=><option key={k}>{k}</option>)}</select></label>
        <label>Assign to<select value={signer} onChange={e=>setSigner(e.target.value)}><option value="">Select signer</option>{signers.map(s=><option key={s.email} value={s.email}>{s.name}</option>)}</select></label>
      </div>}
      <p className="input-hint">{request?'Request locked after sending.':!canEdit?'This template locks field placement.':'Select a field and signer, then click the PDF to place it. Drag fields to move them; use the corner to resize.'}</p>
      <div className="page-controls"><button className="secondary" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button> Page {page} of {pages} <button className="secondary" disabled={page>=pages} onClick={()=>setPage(p=>p+1)}>Next</button></div>
      <PdfPage url={'/api/documents/'+draft.id+'/file'} page={page} onPages={onPages} onPoint={request||!canEdit?undefined:place}>
        {fields.filter(f=>f.page===page).map(f=>request||!canEdit
          ? <div className="placed-field" key={f.id} style={{left:f.x*100+'%',top:f.y*100+'%',width:f.width*100+'%',height:f.height*100+'%'}}>{f.kind}</div>
          : <MovableField key={f.id} field={f} onChange={updated=>{setFields(v=>v.map(x=>x.id===updated.id?updated:x));setDirty(true);}}/>)}
      </PdfPage>
      {!request && <><div className="field-list">{fields.map(f=><div key={f.id}>{f.kind} · Page {f.page} · {signers.find(s=>s.email===f.signer)?.name}{canEdit && <button className="text-button" onClick={()=>{setFields(v=>v.filter(x=>x.id!==f.id));setDirty(true);}}>Remove</button>}</div>)}</div>
      {!templateMode && <div className="delivery-options">
        <strong>Signing invitations</strong>
        <label>Automatic reminders<select value={reminderDays} onChange={e=>setReminderDays(Number(e.target.value))}>
          <option value={0}>Off</option><option value={1}>Every day</option><option value={3}>Every 3 days</option><option value={7}>Every 7 days</option>
        </select></label>
        <p className="input-hint">{deliveryMode==='preview'?'Local preview mode: emails appear in Email outbox.':deliveryMode==='resend'?'Invitations will be emailed to signers.':deliveryMode==='loading'?'Checking email settings…':'Email delivery is not configured. See the setup guide.'}</p>
      </div>}
      <div className="editor-controls">{canEdit && <button className="secondary" disabled={!ready||busy} onClick={save}>Save fields</button>}{!templateMode && <button className="primary" disabled={!ready||busy||deliveryMode==='unconfigured'||deliveryMode==='loading'} onClick={send}>Send for signature</button>}</div></>}
      {request && <div className="field-list"><strong>Status: {request.status}</strong>{request.participants.map((p:any)=>{
        const invite=request.delivery?.messages.find((m:any)=>m.participantId===p.id && m.kind==='invitation');
        const label=invite?.status==='sent'?'Email accepted':invite?.status==='preview'?'Local preview':invite?.status==='failed'?'Email failed':invite?.status==='queued'||invite?.status==='processing'?'Email queued':'';
        return <div key={p.id}>{p.name} · {p.signedAt?'Signed':'Pending'} {label && <small>· {label}</small>}
          {!p.signedAt && request.delivery && <button className="text-button" disabled={busy} onClick={async()=>{const b=await action({action:'remind',participant:p.id});if(b){setRequest(b.request);setMessage('Reminder queued.');}}}>Send reminder</button>}
          {!p.signedAt && !request.delivery && <button className="text-button" disabled={busy} onClick={async()=>{const b=await action({action:'link',participant:p.id});if(b)setLink(window.location.origin+'/sign/'+b.token);}}>Generate link</button>}
        </div>;
      })}
      {request.delivery && <small>Automatic reminders: {request.delivery.reminderDays?'every '+request.delivery.reminderDays+' day(s)':'off'}</small>}
      {link && <div className="private-link"><strong>Private signing link</strong><a href={link} target="_blank" rel="noreferrer">Open signing page ↗</a>
        <input readOnly value={link} onFocus={e=>e.target.select()}/>
        <button className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(link);setMessage('Link copied.');}catch{setMessage('Select and copy the link above.');}}}>Copy link</button></div>}
      {request.status==='completed' && <><div className="editor-controls">
        <a className="primary" href={endpoint+'?completed=1'}>Download signed PDF</a>
        <a className="secondary" href={endpoint+'?completed=1&inline=1'} target="_blank" rel="noreferrer">View signed PDF ↗</a>
      </div><iframe className="signed-preview" title="Completed signed PDF" src={endpoint+'?completed=1&inline=1'}/></>}
      {request.events.map((e:any,i:number)=><small key={i}>{e.event} · {e.at}<br/></small>)}</div>}
      <div className="editor-controls"><input placeholder="Template name" value={name} onChange={e=>setName(e.target.value)}/><button className="secondary" disabled={busy||!name.trim()||dirty} onClick={async()=>{if(await action({action:'template',name,templateId:templateMode && templateMode!=='new'?templateMode:undefined})){
          setMessage('Template saved.'); if(templateMode)window.location.assign('/templates');
        }}}>{templateMode && templateMode!=='new'?'Update template':'Save template'}</button></div>
      {message && <p role="status">{message}</p>}
    </div>
  </section>;
}
