import { endSession, sameOrigin } from '@/lib/auth';
import { forbidden, json } from '@/lib/http';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  const response = json({ ok: true });
  await endSession(response);
  return response;
}
