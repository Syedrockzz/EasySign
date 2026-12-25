import type { FieldKind, SigningField } from './signing-types';
import { parseSignature, signatureFont } from './signature-style';

export type SelfField = SigningField & { value:string };
export const MAX_SELF_PDF = 15 * 1024 * 1024;

async function pdfJs() {
  const pdf=await import('pdfjs-dist');
  pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.min.mjs';
  return pdf;
}
export async function inspectPdf(file:File) {
  if (!file.size || file.size>MAX_SELF_PDF) throw new Error('Choose a PDF of 15 MB or smaller.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if (String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-') throw new Error('Choose a valid PDF file.');
  const pdf=await pdfJs();
  const task=pdf.getDocument({data:bytes.slice()});
  try {
    const doc=await task.promise;
    if (doc.numPages>500) throw new Error('Choose a PDF with 500 pages or fewer.');
    return {bytes,pages:doc.numPages};
  } catch(e) {
    if (e instanceof Error && e.message.includes('500 pages')) throw e;
    throw new Error('This PDF is damaged, password protected, or unsupported.');
  } finally { await task.destroy(); }
}
async function fieldImage(kind:FieldKind,value:string,width:number,height:number) {
  const canvas=document.createElement('canvas');
  const scale=Math.min(3,2048/Math.max(width,height));
  canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
  const ctx=canvas.getContext('2d');if(!ctx) throw new Error('Canvas is unavailable.');
  const w=canvas.width,h=canvas.height;
  if (value.startsWith('data:image/png;base64,')) {
    return new Promise<string>((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>{
        const ratio=Math.min(w/image.width,h/image.height);
        ctx.drawImage(image,0,(h-image.height*ratio)/2,image.width*ratio,image.height*ratio);
        resolve(canvas.toDataURL('image/png'));
      };
      image.onerror=()=>reject(new Error('Could not read the drawn signature.'));
      image.src=value;
    });
  }
  const signature=kind==='signature'?parseSignature(value):null;
  const text=signature?.name || value;
  const font=signature?signatureFont(signature.style):'Arial, sans-serif';
  await document.fonts.load('48px '+font.replace(/^italic /,''),text);
  const italic=font.startsWith('italic ')?'italic ':'';
  const family=font.replace(/^italic /,'');
  let size=Math.max(1,h*.72);
  ctx.font=italic+size+'px '+family;
  const measured=ctx.measureText(text).width;
  if (measured>w*.94) size*=w*.94/measured;
  ctx.font=italic+size+'px '+family;
  ctx.fillStyle='#18203c';ctx.textBaseline='middle';
  ctx.fillText(text,w*.03,h/2);
  return Promise.resolve(canvas.toDataURL('image/png'));
}
export async function exportSelfPdf(bytes:Uint8Array,fields:SelfField[]) {
  const [js,lib]=await Promise.all([pdfJs(),import('pdf-lib')]);
  const task=js.getDocument({data:bytes.slice()});
  try {
    const view=await task.promise;
    const doc=await lib.PDFDocument.load(bytes);
    for (const f of fields) {
      const page=await view.getPage(f.page), viewport=page.getViewport({scale:1});
      const x=f.x*viewport.width,y=f.y*viewport.height,w=f.width*viewport.width,h=f.height*viewport.height;
      const bl=viewport.convertToPdfPoint(x,y+h), br=viewport.convertToPdfPoint(x+w,y+h), tl=viewport.convertToPdfPoint(x,y);
      const width=Math.hypot(br[0]-bl[0],br[1]-bl[1]),height=Math.hypot(tl[0]-bl[0],tl[1]-bl[1]);
      const angle=Math.atan2(br[1]-bl[1],br[0]-bl[0])*180/Math.PI;
      const png=await doc.embedPng(await fieldImage(f.kind,f.value,width,height));
      doc.getPage(f.page-1).drawImage(png,{x:bl[0],y:bl[1],width,height,rotate:lib.degrees(angle)});
    }
    const output=await doc.save();
    return new Blob([new Uint8Array(output).buffer],{type:'application/pdf'});
  } finally {await task.destroy();}
}
