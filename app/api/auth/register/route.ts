import { allowAttempt, createAccount, createSession, normalizeEmail, passwordHash, sameOrigin, validEmail, validName, validPassword } from '@/lib/auth';
import { forbidden, json, readJson } from '@/lib/http';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  try {
    const { name, email, password, organization } = await readJson(request);
    if (!validName(name) || !validEmail(email) || !validPassword(password) || !validName(organization))
      return json({ error: 'Enter a name, valid email, workspace name and a password of 12–128 characters.' }, 400);
    if (!(await allowAttempt('register:global', 30)) || !(await allowAttempt('register:' + normalizeEmail(email), 5)))
      return json({ error: 'Too many attempts. Try again in 15 minutes.' }, 429);
    const hashed = await passwordHash(password);
    const account = (await createAccount(name, email, hashed, organization));
    const response = json({ ok: true }, 201);
    (await createSession(response, account.userId, account.organizationId));
    return response;
  } catch {
    return json({ error: 'Unable to create account with these details.' }, 400);
  }
}
