import { NextResponse } from 'next/server';
import { getDraft, updateDraft } from '@/lib/store';
import { validateDraft } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ id: string }> };
export async function GET(_: Request, { params }: Context) {
  const draft = getDraft((await params).id);
  return draft ? NextResponse.json(draft, { headers: { 'Cache-Control': 'no-store' } }) :
    NextResponse.json({ error: 'Draft not found.' }, { status: 404 });
}
export async function PATCH(request: Request, { params }: Context) {
  try {
    const data = validateDraft(await request.json());
    const draft = updateDraft((await params).id, data.title, data.recipients);
    return draft ? NextResponse.json(draft) : NextResponse.json({ error: 'Draft not found.' }, { status: 404 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid draft.' }, { status: 400 });
  }
}
