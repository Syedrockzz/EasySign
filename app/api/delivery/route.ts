import { guard,json,readJson } from '@/lib/http';
import { deliveryConfig,previewInbox,failedMessages,retryDelivery,processDelivery } from '@/lib/delivery';
export const runtime='nodejs';
export async function GET(req:Request) {
  const g=await guard(req);if(g.error)return g.error;
  const org=g.account.organization.id;
  let mode='unconfigured';
  try {mode=deliveryConfig().mode;} catch {}
  if (new URL(req.url).searchParams.has('config')) return json({mode});
  return json({mode,preview:(await previewInbox(org)),failed:(await failedMessages(org))});
}
export async function POST(req:Request) {
  const g=await guard(req,true);if(g.error)return g.error;
  try {
    const body=await readJson(req);
    if (typeof body.id!=='string') throw Error('Message ID required.');
    (await retryDelivery(g.account.organization.id,body.id));
    void processDelivery().catch(()=>{});
    return json({ok:true});
  } catch(e){return json({error:e instanceof Error?e.message:'Retry failed.'},400);}
}
