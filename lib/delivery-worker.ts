import { deliveryDb, processDelivery } from './delivery';
import { finalize } from './signing';

export async function runDeliveryWorker() {
  const c=deliveryDb();
  // Recover a completed signing session if PDF generation was interrupted.
  const unfinished=(await c.prepare("SELECT r.id,r.organization_id,r.draft_id FROM signing_requests r WHERE r.status='sent' AND EXISTS (SELECT 1 FROM signing_participants p WHERE p.request_id=r.id) AND NOT EXISTS (SELECT 1 FROM signing_participants p WHERE p.request_id=r.id AND p.signed_at IS NULL) LIMIT 20")
    .all()) as {id:string;organization_id:string;draft_id:string}[];
  for (const r of unfinished) {
    try {await finalize(r.id,r.organization_id,r.draft_id);} catch { /* Retry on the next pass. */ }
  }
  await processDelivery();
}
