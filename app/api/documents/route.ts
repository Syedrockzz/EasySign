import { createDraft, listDrafts } from '@/lib/store';
import { validateDraft } from '@/lib/validation';
import { guard, json } from '@/lib/http';
export const runtime = 'nodejs';
export async function GET(request: Request) {
  const result = await guard(request);
  if (result.error) return result.error;
  return json((await listDrafts(result.account.organization.id)));
}
export async function POST(request: Request) {
  const result = await guard(request, true);
  if (result.error) return result.error;
  try {
    const length = Number(request.headers.get('content-length') || 0);
    if (length > 16 * 1024 * 1024) throw new Error('PDF must be 15 MB or smaller.');
    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File) || !file.size || file.size > 15 * 1024 * 1024)
      throw new Error('Choose a PDF of 15 MB or smaller.');
    const pdf = new Uint8Array(await file.arrayBuffer());
    if (Buffer.from(pdf.subarray(0, 5)).toString() !== '%PDF-') throw new Error('The file must be a PDF.');
    const draft = validateDraft({ title: form.get('title'), recipients: JSON.parse(String(form.get('recipients') || '[]')) });
    const filename = file.name.replace(/[\\/\x00-\x1f]/g, '_').slice(0, 180) || 'document.pdf';
    return json((await createDraft(result.account.organization.id, draft.title, filename, pdf, draft.recipients)), 201);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Unable to create draft.' }, 400);
  }
}
