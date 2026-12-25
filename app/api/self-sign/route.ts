import { randomUUID } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';
import { guard,json } from '@/lib/http';
import { signingDb } from '@/lib/db';
import { createDraft } from '@/lib/store';

export const runtime='nodejs';
export async function POST(req:Request) {
  const g=await guard(req,true);if(g.error)return g.error;
  try {
    const max=25*1024*1024;
    if (Number(req.headers.get('content-length')||0)>max+1024*1024) throw Error('Signed PDF is too large.');
    const form=await req.formData(), file=form.get('file'), title=form.get('title');
    if (!(file instanceof File) || !file.size || file.size>max || typeof title!=='string' || !title.trim() || title.trim().length>160)
      throw Error('Choose a signed PDF and a title.');
    const bytes=new Uint8Array(await file.arrayBuffer());
    if (Buffer.from(bytes.subarray(0,5)).toString()!=='%PDF-') throw Error('Invalid PDF.');
    const pdf=await PDFDocument.load(bytes);
    if (pdf.getPageCount()>500 || pdf.getPageCount()<1) throw Error('PDF must contain 1 to 500 pages.');
    const c=signingDb(), org=g.account.organization.id, request=randomUUID(), now=new Date().toISOString();
    c.exec('BEGIN IMMEDIATE');
    try {
      const filename=file.name.replace(/[\\/\x00-\x1f]/g,'_').slice(0,180)||'signed.pdf';
      const draft=createDraft(org,title.trim(),filename,bytes,[]);
      c.prepare('INSERT INTO signing_requests (id,draft_id,organization_id,fields,status,completed_pdf,created_at) VALUES (?,?,?,?,?,?,?)')
        .run(request,draft.id,org,'[]','completed',bytes,now);
      c.prepare('INSERT INTO signing_events VALUES (?,?,?,?,?)').run(randomUUID(),request,'self-signed copy saved',null,now);
      c.exec('COMMIT');
      return json({id:draft.id},201);
    } catch(e) {c.exec('ROLLBACK');throw e;}
  } catch(e){return json({error:e instanceof Error?e.message:'Could not save the signed PDF.'},400);}
}
