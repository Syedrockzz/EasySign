import { guard,json,readJson } from '@/lib/http';
import { useTemplate,changeTemplate,duplicateTemplate,deleteTemplate } from '@/lib/signing';
type Context={params:Promise<{id:string}>};
export async function POST(req:Request,{params}:Context){
  const g=await guard(req,true);if(g.error)return g.error;
  try {
    const {id}=await params, org=g.account.organization.id, body=await readJson(req);
    if(body.action==='duplicate') return json({id:(await duplicateTemplate(org,id))},201);
    if(body.action==='edit') return json((await useTemplate(org,id,undefined,true)),201);
    if(body.action==='use') return json((await useTemplate(org,id,body.recipients)),201);
    return json({error:'Unknown action.'},400);
  } catch(e){return json({error:e instanceof Error?e.message:'Failed.'},400);}
}
export async function PATCH(req:Request,{params}:Context){
  const g=await guard(req,true);if(g.error)return g.error;
  try {
    const b=await readJson(req);
    if(typeof b.name!=='string'||typeof b.description!=='string'||typeof b.allowFieldEditing!=='boolean') throw Error('Invalid template details.');
    (await changeTemplate(g.account.organization.id,(await params).id,b.name,b.description,b.allowFieldEditing));
    return json({ok:true});
  } catch(e){return json({error:e instanceof Error?e.message:'Failed.'},400);}
}
export async function DELETE(req:Request,{params}:Context){
  const g=await guard(req,true);if(g.error)return g.error;
  try {(await deleteTemplate(g.account.organization.id,(await params).id));return json({ok:true});}
  catch(e){return json({error:e instanceof Error?e.message:'Failed.'},400);}
}
