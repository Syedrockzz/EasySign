import { NextResponse } from 'next/server';
import { createDraft, listDrafts } from '@/lib/store';
import { validateDraft } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET() {
  return NextResponse.json(listDrafts(), { headers: { 'Cache-Control': 'no-store' } });
}
export async function POST(request: Request) {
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
    return NextResponse.json(createDraft(draft.title, filename, pdf, draft.recipients), { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to create draft.' }, { status: 400 });
  }
}
