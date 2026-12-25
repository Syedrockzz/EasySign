import { guard,json } from '@/lib/http';
import { listTemplates } from '@/lib/signing';
export async function GET(req:Request){const g=await guard(req);return g.error || json((await listTemplates(g.account.organization.id)));}
