import { guard, json, readJson } from '@/lib/http';
import { manualReminder, processDelivery } from '@/lib/delivery';
import { fieldsFor, saveFields, sendRequest, requestFor, issueLink, saveTemplate, completedFile, canEditFields } from '@/lib/signing';
type Context={params:Promise<{id:string}>};
export const runtime='nodejs';
export async function GET(req:Request,{params}:Context) {
  const g=await guard(req); if(g.error)return g.error;
  const {id}=await params, org=g.account.organization.id;
  if (new URL(req.url).searchParams.has('completed')) {
    const f=completedFile(org,id);
    return f ? new Response(new Uint8Array(f.completed_pdf),{headers:{'Content-Type':'application/pdf','Content-Disposition':(new URL(req.url).searchParams.has('inline')?'inline':'attachment')+'; filename="signed.pdf"','Cache-Control':'private, no-store'}}) : json({error:'Not completed.'},404);
  }
  const fields=fieldsFor(org,id);
  return fields ? json({fields,canEditFields:canEditFields(id),request:requestFor(org,id)}) : json({error:'Not found.'},404);
}
export async function POST(req:Request,{params}:Context) {
  const g=await guard(req,true); if(g.error)return g.error;
  const {id}=await params, org=g.account.organization.id;
  try {
    const body=await readJson(req, 128 * 1024);
    if(body.action==='fields')return json({fields:saveFields(org,id,body.fields)});
    if(body.action==='send'){await sendRequest(org,id,g.account.user.email,typeof body.reminderDays==='number'?body.reminderDays:3);
      void processDelivery().catch(()=>{});
      return json({request:requestFor(org,id)});}
    if(body.action==='remind' && typeof body.participant==='string'){
      const request=requestFor(org,id);
      if(!request) throw Error('Request not found.');
      manualReminder(org,request.id,body.participant);
      void processDelivery().catch(()=>{});
      return json({request:requestFor(org,id)});
    }
    if(body.action==='link' && typeof body.participant==='string')return json({token:issueLink(org,id,body.participant)});
    if(body.action==='template' && typeof body.name==='string'){
      const templateId=saveTemplate(org,id,body.name,typeof body.templateId==='string'?body.templateId:undefined);
      return json({id:templateId},201);
    }
    return json({error:'Unknown action.'},400);
  } catch(e){return json({error:e instanceof Error?e.message:'Request failed.'},400);}
}
