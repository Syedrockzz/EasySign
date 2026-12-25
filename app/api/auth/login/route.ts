import { allowAttempt, clearAttempts, createSession, defaultOrganization, findUser, normalizeEmail, sameOrigin, validEmail, validPassword, verifyPassword } from '@/lib/auth';
import { forbidden, json, readJson } from '@/lib/http';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  if (!sameOrigin(request)) return forbidden();
  try {
    const { email, password } = await readJson(request);
    if (!validEmail(email) || !validPassword(password)) return json({ error: 'Invalid email or password.' }, 401);
    const key = 'login:' + normalizeEmail(email);
    if (!(await allowAttempt('login:global', 120)) || !(await allowAttempt(key, 10)))
      return json({ error: 'Too many attempts. Try again in 15 minutes.' }, 429);
    const user = (await findUser(email));
    const valid = await verifyPassword(password, user?.password_hash);
    const org = user && valid ? (await defaultOrganization(user.id)) : undefined;
    if (!user || !valid || !org) return json({ error: 'Invalid email or password.' }, 401);
    (await clearAttempts(key));
    const response = json({ ok: true });
    (await createSession(response, user.id, org));
    return response;
  } catch { return json({ error: 'Unable to sign in.' }, 400); }
}
