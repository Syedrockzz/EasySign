import { participant } from '@/lib/signing';
import { getPdf } from '@/lib/store';
import { json } from '@/lib/http';
export async function GET(_:Request,{params}:{params:Promise<{token:string}>}){
  const p=(await participant((await params).token));
  if(!p || p.signed_at || p.status!=='sent')return json({error:'Link unavailable.'},404);
  const f=(await getPdf(p.organization_id,p.draft_id));
  return f?new Response(new Uint8Array(f.pdf),{headers:{'Content-Type':'application/pdf','Cache-Control':'private, no-store'}}):json({error:'Not found.'},404);
}
