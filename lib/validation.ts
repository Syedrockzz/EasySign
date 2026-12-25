import type { Recipient } from './types';

export function validateDraft(input: unknown): { title: string; recipients: Recipient[] } {
  if (!input || typeof input !== 'object') throw new Error('Invalid draft.');
  const data = input as Record<string, unknown>;
  if (typeof data.title !== 'string' || !data.title.trim() || data.title.trim().length > 160)
    throw new Error('Enter a title of 1–160 characters.');
  if (!Array.isArray(data.recipients) || data.recipients.length > 50)
    throw new Error('Add up to 50 recipients.');
  const recipients: Recipient[] = data.recipients.map((item: unknown) => {
    if (!item || typeof item !== 'object') throw new Error('Invalid recipient.');
    const r = item as Record<string, unknown>;
    if (typeof r.name !== 'string' || !r.name.trim() || r.name.trim().length > 120 ||
        typeof r.email !== 'string' || r.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email.trim()) ||
        (r.role !== 'signer' && r.role !== 'cc'))
      throw new Error('Each recipient needs a name, valid email and role.');
    return { name: r.name.trim(), email: r.email.trim().toLowerCase(), role: r.role };
  });
  if (new Set(recipients.map(r => r.email)).size !== recipients.length)
    throw new Error('Recipient email addresses must be unique.');
  return { title: data.title.trim(), recipients };
}
