import { addMember, members, normalizeEmail, removeMember, validEmail } from '@/lib/auth';
import { forbidden, guard, json, readJson } from '@/lib/http';
export const runtime = 'nodejs';
export async function GET(request: Request) {
  const result = await guard(request);
  if (result.error) return result.error;
  if (result.account.organization.role !== 'admin') return forbidden();
  return json((await members(result.account.organization.id)));
}
export async function POST(request: Request) {
  const result = await guard(request, true);
  if (result.error) return result.error;
  if (result.account.organization.role !== 'admin') return forbidden();
  try {
    const { email, role } = await readJson(request);
    if (!validEmail(email) || (role !== 'admin' && role !== 'sender')) return json({ error: 'Enter a valid email and role.' }, 400);
    if (!(await addMember(result.account.organization.id, normalizeEmail(email), role)))
      return json({ error: 'Account not found or already a member.' }, 400);
    return json({ ok: true }, 201);
  } catch { return json({ error: 'Invalid request.' }, 400); }
}
export async function DELETE(request: Request) {
  const result = await guard(request, true);
  if (result.error) return result.error;
  if (result.account.organization.role !== 'admin') return forbidden();
  try {
    const { id } = await readJson(request);
    if (typeof id !== 'string' || id === result.account.user.id) return json({ error: 'You cannot remove yourself.' }, 400);
    if (!(await removeMember(result.account.organization.id, id))) return json({ error: 'Member not found.' }, 404);
    return json({ ok: true });
  } catch { return json({ error: 'Invalid request.' }, 400); }
}
