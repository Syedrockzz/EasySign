'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PdfPage } from './pdf-page';
import type { SigningField, FieldValues } from '@/lib/signing-types';
import { typedSignature, parseSignature, type SignatureStyle } from '@/lib/signature-style';
import { SignaturePicker } from './signature-picker';
import { renderSignature } from '@/lib/signature-render';

export function Signer({token}:{token:string}) {
  const [fields,setFields]=useState<SigningField[]>([]),[values,setValues]=useState<FieldValues>({});
  const [name,setName]=useState(''),[error,setError]=useState(''),[done,setDone]=useState(false),[loaded,setLoaded]=useState(false);
  const [page,setPage]=useState(1),[pages,setPages]=useState(1),[draw,setDraw]=useState(false),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false);
  const pad=useRef<HTMLCanvasElement>(null),drawing=useRef(false);
  const [signatureName,setSignatureName]=useState(''),[style,setStyle]=useState<SignatureStyle>('classic');
  function updateTyped(name:string,style:SignatureStyle) {
    setSignatureName(name);setStyle(style);
    setValues(old=>{const next={...old};fields.filter(f=>f.kind==='signature').forEach(f=>next[f.id]=name.trim()?typedSignature(name,style):'');return next;});
  }
  function fieldDisplay(f:SigningField) {
    const v=values[f.id];if(!v)return f.kind;
    if(f.kind==='signature'){const typed=parseSignature(v);return typed ? <span className={'signature-'+typed.style}>{typed.name}</span> : 'Drawn signature';}
    return v;
  }
  const onPages=useCallback((n:number)=>setPages(n),[]);
  useEffect(()=>{fetch('/api/sign/'+token).then(async r=>{const b=await r.json();if(!r.ok)throw Error(b.error);return b;}).then(b=>{setName(b.name);setFields(b.fields);setLoaded(true);}).catch(e=>setError(e.message||'Link unavailable.'));},[token]);
  function point(e:React.PointerEvent<HTMLCanvasElement>){const c=e.currentTarget,r=c.getBoundingClientRect();return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height];}
  function start(e:React.PointerEvent<HTMLCanvasElement>){const ctx=pad.current?.getContext('2d');if(!ctx)return;e.currentTarget.setPointerCapture(e.pointerId);const [x,y]=point(e);ctx.beginPath();ctx.moveTo(x,y);drawing.current=true;}
  function move(e:React.PointerEvent<HTMLCanvasElement>){if(!drawing.current)return;const ctx=pad.current?.getContext('2d');if(!ctx)return;const [x,y]=point(e);ctx.lineWidth=2;ctx.lineCap='round';ctx.lineTo(x,y);ctx.stroke();}
  function end(){if(drawing.current && pad.current){const v=pad.current.toDataURL('image/png');setValues(old=>{const n={...old};fields.filter(f=>f.kind==='signature').forEach(f=>n[f.id]=v);return n;});}drawing.current=false;}
  async function submit(e:React.FormEvent){e.preventDefault();setBusy(true);setError('');try{
    const signatureImage=!draw && fields.some(f=>f.kind==='signature') && signatureName.trim() ? await renderSignature(signatureName.trim(),style) : undefined;
    const r=await fetch('/api/sign/'+token,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({values,consent,signatureImage})});
    const b=await r.json();if(!r.ok)throw Error(b.error);setDone(true);
  }catch(e){setError(e instanceof Error?e.message:'Signing failed.');}finally{setBusy(false);}}
  return <main className="auth-page"><section className="panel sign-panel"><h1>Sign document</h1>
    {done?<p role="status">Your signature has been recorded.</p>:loaded?<form className="sign-form" onSubmit={submit}>
      <p>Signing as {name}</p>
      <div className="page-controls"><button type="button" className="secondary" disabled={page===1} onClick={()=>setPage(p=>p-1)}>Previous</button>Page {page} of {pages}<button type="button" className="secondary" disabled={page===pages} onClick={()=>setPage(p=>p+1)}>Next</button></div>
      <PdfPage url={'/api/sign/'+token+'/file'} page={page} onPages={onPages}>
        {fields.filter(f=>f.page===page).map(f=><div key={f.id} className="placed-field" style={{left:f.x*100+'%',top:f.y*100+'%',width:f.width*100+'%',height:f.height*100+'%'}}>{fieldDisplay(f)}</div>)}
      </PdfPage>
      <h2>Complete your fields</h2>
      {fields.filter(f=>f.kind!=='signature').map(f=><label key={f.id}>{f.kind} · page {f.page}
        {f.kind==='date'?<span>Automatically recorded</span>:f.kind==='checkbox'?<input type="checkbox" checked={values[f.id]==='true'} onChange={e=>setValues({...values,[f.id]:String(e.target.checked)})}/>:<input required value={values[f.id]||''} onChange={e=>setValues({...values,[f.id]:e.target.value})}/>}
      </label>)}
      <h2>Signature</h2>
      <button type="button" className="secondary" onClick={()=>{setDraw(!draw);if(draw)updateTyped(signatureName,style);else setValues(old=>{const n={...old};fields.filter(f=>f.kind==='signature').forEach(f=>delete n[f.id]);return n;});}}>{draw?'Type signature':'Draw signature'}</button>
      {!draw && <><label>Type your name<input aria-label="Type your signature" required maxLength={120} value={signatureName} onChange={e=>updateTyped(e.target.value,style)}/></label>
        <SignaturePicker name={signatureName} style={style} onChange={s=>updateTyped(signatureName,s)}/></>}
      {draw && <><canvas className="sign-pad" width={600} height={140} ref={pad} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}/><button type="button" onClick={()=>{pad.current?.getContext('2d')?.clearRect(0,0,600,140);setValues(v=>Object.fromEntries(Object.entries(v).filter(([k])=>!fields.some(f=>f.id===k&&f.kind==='signature'))));}}>Clear drawing</button></>}
      <label><input type="checkbox" required checked={consent} onChange={e=>setConsent(e.target.checked)}/> I consent to sign electronically.</label>
      <button className="primary" disabled={busy}>Complete signing</button>
    </form>:null}
    {error && <p className="error" role="alert">{error}</p>}
  </section></main>;
}
