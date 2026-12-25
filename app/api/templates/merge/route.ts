import { guard,json,readJson } from '@/lib/http';
import { mergeTemplates } from '@/lib/signing';
export const runtime='nodejs';
export async function POST(req:Request){
  const g=await guard(req,true);if(g.error)return g.error;
  try {const b=await readJson(req,128*1024);return json(await mergeTemplates(g.account.organization.id,b.templates),201);}
  catch(e){return json({error:e instanceof Error?e.message:'Could not merge templates.'},400);}
}
