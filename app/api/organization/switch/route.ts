import { switchOrganization } from '@/lib/auth';
import { forbidden, guard, json, readJson } from '@/lib/http';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  const result = await guard(request, true);
  if (result.error) return result.error;
  try {
    const { id } = await readJson(request);
    if (typeof id !== 'string' || !await switchOrganization(result.account.user.id, id)) return forbidden();
    return json({ ok: true });
  } catch { return json({ error: 'Invalid request.' }, 400); }
}
