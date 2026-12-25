'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PdfPage } from './pdf-page';
import { MovableField } from './movable-field';
import { exportSelfPdf, inspectPdf, type SelfField } from '@/lib/self-sign-pdf';
import type { FieldKind } from '@/lib/signing-types';
import { parseSignature, typedSignature, type SignatureStyle } from '@/lib/signature-style';
import { SignaturePicker } from './signature-picker';

const kinds:FieldKind[]=['signature','initials','date','text'];
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
function today(){
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function display(f:SelfField) {
  const typed=f.kind==='signature'?parseSignature(f.value):null;
  if (f.value.startsWith('data:image/png;base64,')) return <img className="self-field-image" src={f.value} alt="Drawn signature"/>;
  return <span className={typed?'signature-'+typed.style:undefined}>{typed?.name || f.value}</span>;
}
function SignatureInput({value,onChange}:{value:string;onChange:(v:string)=>void}) {
  const [mode,setMode]=useState<'type'|'draw'>('type'),[name,setName]=useState(''),[style,setStyle]=useState<SignatureStyle>('classic');
  const pad=useRef<HTMLCanvasElement>(null), drawing=useRef(false);
  function point(e:React.PointerEvent<HTMLCanvasElement>) {
    const c=e.currentTarget,r=c.getBoundingClientRect();
    return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];
  }
  function start(e:React.PointerEvent<HTMLCanvasElement>) {
    const ctx=pad.current?.getContext('2d');if(!ctx)return;
    e.currentTarget.setPointerCapture(e.pointerId);const [x,y]=point(e);
    ctx.beginPath();ctx.moveTo(x,y);drawing.current=true;
  }
  function move(e:React.PointerEvent<HTMLCanvasElement>) {
    if(!drawing.current)return;
    const ctx=pad.current?.getContext('2d');if(!ctx)return;
    const [x,y]=point(e);ctx.lineWidth=3;ctx.lineCap='round';ctx.strokeStyle='#18203c';ctx.lineTo(x,y);ctx.stroke();
  }
  function end(){if(drawing.current && pad.current)onChange(pad.current.toDataURL('image/png'));drawing.current=false;}
  function changeMode(next:'type'|'draw'){
    setMode(next);
    onChange(next==='type' && name.trim()?typedSignature(name,style):'');
  }
  return <div className="self-signature-input">
    <div className="editor-controls"><button type="button" className={mode==='type'?'primary':'secondary'} onClick={()=>changeMode('type')}>Type</button>
      <button type="button" className={mode==='draw'?'primary':'secondary'} onClick={()=>changeMode('draw')}>Draw</button></div>
    {mode==='type'?<>
      <label className="field-label">Signature name<input maxLength={120} value={name} placeholder="Your name" onChange={e=>{setName(e.target.value);onChange(e.target.value.trim()?typedSignature(e.target.value,style):'');}}/></label>
      <SignaturePicker name={name} style={style} onChange={s=>{setStyle(s);onChange(name.trim()?typedSignature(name,s):'');}}/>
    </>:<>
      <canvas ref={pad} className="sign-pad" width={600} height={140} aria-label="Draw your signature" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}/>
      <button className="secondary" type="button" onClick={()=>{pad.current?.getContext('2d')?.clearRect(0,0,600,140);onChange('');}}>Clear drawing</button>
    </>}
    <small>{value?'Signature ready to place.':'Enter a name or draw a signature first.'}</small>
  </div>;
}
export function SelfSign({signedIn}:{signedIn:boolean}) {
  const [file,setFile]=useState<File|null>(null),[bytes,setBytes]=useState<Uint8Array|null>(null),[url,setUrl]=useState('');
  const [pages,setPages]=useState(1),[page,setPage]=useState(1),[fields,setFields]=useState<SelfField[]>([]);
  const [kind,setKind]=useState<FieldKind>('signature'),[signature,setSignature]=useState(''),[text,setText]=useState('');
  const [selected,setSelected]=useState<string|null>(null),[consent,setConsent]=useState(false);
  const [output,setOutput]=useState<Blob|null>(null),[savedId,setSavedId]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[dragging,setDragging]=useState(false);
  const [title,setTitle]=useState('');
  useEffect(()=>{
    if(!file){setUrl('');return;}
    const local=URL.createObjectURL(file);setUrl(local);
    return ()=>URL.revokeObjectURL(local);
  },[file]);
  useEffect(()=>{
    if(!fields.length || output)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn);
  },[fields.length,output]);
  function changed(){setOutput(null);setSavedId('');setConsent(false);setMessage('');setError('');}
  async function open(f?:File) {
    if(!f)return;
    setBusy(true);setError('');setMessage('');
    try {
      const result=await inspectPdf(f);
      setFile(f);setBytes(result.bytes);setPages(result.pages);setPage(1);setFields([]);setSelected(null);
      setSignature('');setText('');setKind('signature');setTitle(f.name.replace(/\.pdf$/i,'').slice(0,145)+' signed');changed();
    } catch(e){setError(e instanceof Error?e.message:'Could not open PDF.');}
    finally{setBusy(false);}
  }
  function reset(){
    if(fields.length && !output && !window.confirm('Discard your current placements?'))return;
    setFile(null);setBytes(null);setFields([]);setSelected(null);setOutput(null);setSavedId('');setSignature('');setText('');setConsent(false);setError('');setMessage('');
  }
  const value=kind==='signature'?signature:kind==='date'?today():text.trim();
  function place(x:number,y:number) {
    if(busy)return;
    if(!value){setError('Enter a value for this field first.');return;}
    if(fields.length>=200){setError('A PDF can have up to 200 placements.');return;}
    const width=kind==='signature'?.28:.23,height=kind==='signature'?.06:.05,id=crypto.randomUUID();
    const next:SelfField={id,kind,page,x:clamp(x,0,1-width),y:clamp(y,0,1-height),width,height,signer:'self',value};
    setFields(v=>[...v,next]);setSelected(id);changed();
  }
  const active=fields.find(f=>f.id===selected);
  function update(id:string,patch:Partial<SelfField>){setFields(v=>v.map(f=>f.id===id?{...f,...patch}:f));changed();}
  function adjust(key:'x'|'y'|'width'|'height',percent:number){
    if(!active || !Number.isFinite(percent))return;
    const n=percent/100;
    const v=key==='x'?clamp(n,0,1-active.width):key==='y'?clamp(n,0,1-active.height):
      key==='width'?clamp(n,.01,1-active.x):clamp(n,.01,1-active.y);
    update(active.id,{[key]:v});
  }
  const onPages=useCallback((n:number)=>setPages(n),[]);
  async function download() {
    if(!bytes || !fields.some(f=>f.kind==='signature') || !consent)return;
    setBusy(true);setError('');setMessage('');
    try {
      const blob=output || await exportSelfPdf(bytes,fields);
      setOutput(blob);
      const local=URL.createObjectURL(blob),a=document.createElement('a');
      a.href=local;a.download=(file?.name.replace(/\.pdf$/i,'')||'document')+'-signed.pdf';
      document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(local),60000);
      setMessage('Signed PDF downloaded.');
    } catch(e){setError(e instanceof Error?e.message:'Could not export the PDF.');}
    finally{setBusy(false);}
  }
  async function saveWorkspace() {
    if(!output || !title.trim() || savedId)return;
    setBusy(true);setError('');setMessage('');
    try {
      const form=new FormData();form.set('file',output,'signed.pdf');form.set('title',title.trim());
      const res=await fetch('/api/self-sign',{method:'POST',body:form});const b=await res.json();
      if(!res.ok)throw Error(b.error||'Could not save to workspace.');
      setSavedId(b.id);setMessage('Signed copy saved to your workspace.');
    } catch(e){setError(e instanceof Error?e.message:'Could not save to workspace.');}
    finally{setBusy(false);}
  }
  return <main className="self-sign-page">
    <header className="self-sign-header"><Link href={signedIn?'/':'/login'} className="brand">EasySign<span className="brand-dot">.</span></Link>
      <Link className="secondary" href={signedIn?'/documents':'/login'}>{signedIn?'Workspace documents':'Sign in'}</Link></header>
    <div className="self-sign-content">
      <div className="page-heading"><div><div className="eyebrow">SELF SIGNING</div><h1>Sign your own PDF</h1>
        <p>Place your signature and download a signed copy.</p></div></div>
      <p className="privacy-note">Your PDF and signature stay in this browser unless you choose to save a copy to your workspace. Refreshing clears the editor.</p>
      {!file?<section className="panel org-body">
        <label className={'dropzone'+(dragging?' dragging':'')} onDragOver={e=>{e.preventDefault();setDragging(true);}} onDragLeave={()=>setDragging(false)}
          onDrop={e=>{e.preventDefault();setDragging(false);if(!busy)void open(e.dataTransfer.files[0]);}}>
          <strong>{busy?'Opening PDF…':'Choose a PDF or drop it here'}</strong><span>PDF · up to 15 MB · 500 pages</span>
          <input type="file" accept=".pdf,application/pdf" disabled={busy} onChange={e=>{void open(e.target.files?.[0]);e.target.value='';}}/>
        </label>
      </section>:<>
        <div className="self-file-bar"><strong>{file.name}</strong><span>{pages} page(s)</span><button className="secondary" disabled={busy} onClick={reset}>Start over</button></div>
        <fieldset className="self-editor" disabled={busy}>
          <section className="panel org-body self-tools">
            <h2>1. Choose a field</h2>
            <label className="field-label">Field type<select value={kind} onChange={e=>{setKind(e.target.value as FieldKind);if(kind==='signature')setSignature('');setText('');setError('');}}>
              {kinds.map(k=><option key={k} value={k}>{k[0].toUpperCase()+k.slice(1)}</option>)}</select></label>
            {kind==='signature'?<SignatureInput value={signature} onChange={v=>{setSignature(v);setError('');}}/>:
              kind==='date'?<p>Date: {today()}</p>:<label className="field-label">{kind==='initials'?'Initials':'Text'}
                <input maxLength={kind==='initials'?12:300} value={text} onChange={e=>setText(e.target.value)}/></label>}
            <p className="input-hint">Click the PDF to place the field, or use the button below.</p>
            <button className="secondary" type="button" onClick={()=>place(.35,.45)}>Place in center</button>
          </section>
          <section className="panel org-body self-preview">
            <h2>2. Place and adjust</h2>
            <div className="page-controls"><button type="button" className="secondary" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button>
              Page {page} of {pages}<button type="button" className="secondary" disabled={page===pages} onClick={()=>setPage(p=>p+1)}>Next</button></div>
            {url && <PdfPage url={url} page={page} onPages={onPages} onPoint={place}>
              {fields.filter(f=>f.page===page).map(f=><MovableField key={f.id} field={f} label={display(f)} onSelect={()=>setSelected(f.id)}
                onChange={updated=>update(f.id,updated as Partial<SelfField>)}/>)}
            </PdfPage>}
            <p className="input-hint">Drag a field to move it. Drag its corner to resize.</p>
          </section>
          <section className="panel org-body self-tools"><h2>Placements</h2>
            {!fields.length && <p>No fields placed yet.</p>}
            {fields.map((f,i)=><div className="member-row" key={f.id}>
              <button type="button" className={selected===f.id?'primary':'secondary'} onClick={()=>{setSelected(f.id);setPage(f.page);}}>{i+1}. {f.kind} · page {f.page}</button>
              <button type="button" className="text-button" onClick={()=>{setFields(v=>v.filter(x=>x.id!==f.id));if(selected===f.id)setSelected(null);changed();}}>Remove</button>
            </div>)}
            {active && <div className="self-adjust"><strong>Adjust selected field (%)</strong><div className="self-number-grid">
              {(['x','y','width','height'] as const).map(k=><label key={k}>{k}<input type="number" min={0} max={100} step={1}
                value={Math.round(active[k]*100)} onChange={e=>adjust(k,Number(e.target.value))}/></label>)}
            </div></div>}
          </section>
          <section className="panel org-body self-tools"><h2>3. Download</h2>
            <p>Editing can invalidate existing digital signatures. This adds a visible electronic signature.</p>
            <label className="template-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/> I intend to sign this PDF electronically.</label>
            <div className="editor-controls"><button type="button" className="primary" disabled={!consent||!fields.some(f=>f.kind==='signature')} onClick={()=>void download()}>Download signed PDF</button></div>
            {signedIn && output && <div className="self-save"><label className="field-label">Workspace document title<input maxLength={160} value={title} onChange={e=>setTitle(e.target.value)}/></label>
              <button type="button" className="secondary" disabled={!!savedId||!title.trim()} onClick={()=>void saveWorkspace()}>{savedId?'Saved to workspace':'Save to workspace'}</button>
              {savedId && <Link className="view-link" href={'/documents/'+savedId}>Open saved document →</Link>}
            </div>}
            {!signedIn && output && <p><Link className="view-link" href="/login">Sign in to use workspace features</Link> (save your download first).</p>}
          </section>
        </fieldset>
      </>}
      {error && <p className="error" role="alert">{error}</p>}
      {message && <p className="success" role="status">{message}</p>}
    </div>
  </main>;
}
