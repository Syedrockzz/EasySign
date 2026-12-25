import { getAccount } from '@/lib/auth';
import { json, unauthorized } from '@/lib/http';
export const runtime = 'nodejs';
export async function GET() {
  const account = await getAccount();
  return account ? json(account) : unauthorized();
}
