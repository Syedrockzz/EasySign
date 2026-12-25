'use client';
import { useEffect, useRef, useState } from 'react';

export function PdfPage({url,page,onPages,children,onPoint}:{url:string;page:number;onPages?:(n:number)=>void;children?:React.ReactNode;onPoint?:(x:number,y:number)=>void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const [error,setError]=useState('');
  useEffect(()=>{
    let cancelled=false;
    let task: { destroy:()=>Promise<void> } | undefined;
    let render: {cancel:()=>void} | undefined;
    (async()=>{
      try {
        const pdfjs=await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs';
        if(cancelled)return;
        const loading=pdfjs.getDocument({url}); task=loading;
        const doc=await loading.promise;
        if(cancelled)return;
        onPages?.(doc.numPages);
        if(page>doc.numPages)return;
        const p=await doc.getPage(page);
        if(cancelled || !canvas.current)return;
        const base=p.getViewport({scale:1});
        const viewport=p.getViewport({scale:Math.min(2,1000/base.width)});
        const ctx=canvas.current.getContext('2d'); if(!ctx)return;
        canvas.current.width=viewport.width;canvas.current.height=viewport.height;
        const job=p.render({canvasContext:ctx,canvas:canvas.current,viewport});render=job;
        await job.promise;
      } catch {if(!cancelled)setError('Unable to render this PDF.');}
    })();
    return ()=>{cancelled=true;render?.cancel();if(task)void task.destroy();};
  },[url,page,onPages]);
  return <div className="pdf-stage">{error && <p role="alert">{error}</p>}
    <div className="pdf-sheet" onClick={e=>{
      if(!onPoint)return;
      const r=e.currentTarget.getBoundingClientRect();
      onPoint((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);
    }}><canvas ref={canvas}/>{children}</div>
  </div>;
}
