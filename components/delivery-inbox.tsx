'use client';
import { useEffect,useState } from 'react';
type Message={id:string;recipient:string;subject:string;body:string;link:string|null;kind:string;status:string;createdAt:number};
type Failed={id:string;recipient:string;subject:string};
export function DeliveryInbox(){
  const [mode,setMode]=useState('loading'),[messages,setMessages]=useState<Message[]>([]),[failed,setFailed]=useState<Failed[]>([]),[error,setError]=useState('');
  async function refresh(){
    const r=await fetch('/api/delivery',{cache:'no-store'});const b=await r.json();
    if(!r.ok)throw Error(b.error||'Could not load outbox.');
    setMode(b.mode);setMessages(b.preview);setFailed(b.failed);
  }
  useEffect(()=>{refresh().catch(e=>setError(e.message));const timer=setInterval(()=>void refresh().catch(()=>{}),15000);return ()=>clearInterval(timer);},[]);
  async function retry(id:string){
    try {setError('');const r=await fetch('/api/delivery',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});
      const b=await r.json();if(!r.ok)throw Error(b.error);await refresh();
    }catch(e){setError(e instanceof Error?e.message:'Retry failed.');}
  }
  return <><div className="page-heading"><div><div className="eyebrow">EMAIL DELIVERY</div><h1>Email outbox</h1>
    <p>Review local email previews and retry failed messages.</p></div></div>
    <section className="panel org-body"><p><strong>Delivery mode:</strong> {mode==='preview'?'Local preview':mode==='resend'?'Resend':mode}</p>
      {mode==='preview' && <p>These messages stay on this device. Open a signing link below to try the recipient experience.</p>}
      {failed.map(m=><div className="member-row" key={m.id}><span>{m.subject} · {m.recipient}</span><button className="secondary" onClick={()=>retry(m.id)}>Retry</button></div>)}
      {mode==='preview' && !messages.length && <p>No preview messages yet. Send a document for signature to see one here.</p>}
      {messages.map(m=><article className="template-item" key={m.id}><strong>{m.subject}</strong><p>To: {m.recipient} · {new Date(m.createdAt).toLocaleString()} · {m.status}</p>
        <p className="mail-body">{m.body}</p>{m.link && <a className="view-link" href={m.link} target="_blank" rel="noreferrer">{m.kind==='invitation'||m.kind==='reminder'?'Open signing page ↗':'Open document ↗'}</a>}
      </article>)}
      {error && <p className="error" role="alert">{error}</p>}
    </section></>;
}
