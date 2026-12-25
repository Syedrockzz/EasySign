import { timingSafeEqual } from 'node:crypto';
import { runDeliveryWorker } from '@/lib/delivery-worker';
import { json } from '@/lib/http';
export const runtime='nodejs';
export async function POST(req:Request) {
  const secret=process.env.DELIVERY_CRON_SECRET;
  const actual=Buffer.from(req.headers.get('authorization')||'');
  const expected=Buffer.from('Bearer '+(secret||''));
  if (!secret || secret.length<32 || actual.length!==expected.length || !timingSafeEqual(actual,expected)) return json({error:'Access denied.'},403);
  try {await runDeliveryWorker();return json({ok:true});}
  catch {return json({error:'Delivery worker failed.'},500);}
}
