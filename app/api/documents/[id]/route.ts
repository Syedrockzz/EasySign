import { getDraft, updateDraft } from '@/lib/store';
import { validateDraft } from '@/lib/validation';
import { guard, json } from '@/lib/http';
export const runtime = 'nodejs';
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  const result = await guard(request);
  if (result.error) return result.error;
  const draft = (await getDraft(result.account.organization.id, (await params).id));
  return draft ? json(draft) : json({ error: 'Draft not found.' }, 404);
}
export async function PATCH(request: Request, { params }: Context) {
  const result = await guard(request, true);
  if (result.error) return result.error;
  try {
    const data = validateDraft(await request.json());
    const draft = (await updateDraft(result.account.organization.id, (await params).id, data.title, data.recipients));
    return draft ? json(draft) : json({ error: 'Draft not found.' }, 404);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Invalid draft.' }, 400);
  }
}
