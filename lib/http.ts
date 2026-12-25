import { NextResponse } from 'next/server';
import type { Account } from './account-types';
import { getAccount, sameOrigin } from './auth';
export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
export const unauthorized = () => json({ error: 'Sign in required.' }, 401);
export const forbidden = () => json({ error: 'Access denied.' }, 403);
export async function guard(request: Request, mutation = false): Promise<
  { account: Account; error?: never } | { account?: never; error: NextResponse }
> {
  if (mutation && !sameOrigin(request)) return { error: forbidden() } as const;
  const account = await getAccount();
  return account ? { account } as const : { error: unauthorized() } as const;
}
export async function readJson(request: Request, limit = 8192): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('content-length') || 0) > limit) throw new Error('Request too large.');
  const text = await request.text();
  if (text.length > limit) throw new Error('Request too large.');
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid request.');
  return value as Record<string, unknown>;
}
