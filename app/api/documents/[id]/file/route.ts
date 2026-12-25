import { getPdf } from '@/lib/store';
import { guard, json } from '@/lib/http';
export const runtime = 'nodejs';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const result = await guard(request);
  if (result.error) return result.error;
  const file = (await getPdf(result.account.organization.id, (await params).id));
  if (!file) return json({ error: 'Draft not found.' }, 404);
  return new Response(new Uint8Array(file.pdf), {
    headers: {
      'Content-Type': 'application/pdf', 'Content-Disposition': 'inline',
      'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    },
  });
}
