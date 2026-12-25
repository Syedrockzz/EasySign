import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { redirect } from 'next/navigation';
import { db, transaction } from './db';
import type { Account, Member, Organization, Role } from './account-types';

const COOKIE = 'easysign_session';
const TTL = 7 * 24 * 60 * 60;
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export function validEmail(email: unknown): email is string {
  return typeof email === 'string' && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}
export function validName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= 120;
}
export function validPassword(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 12 && value.length <= 128;
}
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => err ? reject(err) : resolve(key));
  });
}
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString('hex');
  return salt + ':' + (await derive(password, salt)).toString('hex');
}
export async function verifyPassword(password: string, stored?: string) {
  const [salt, expected] = (stored || '').split(':');
  const key = await derive(password, salt && /^[a-f0-9]{32}$/.test(salt) ? salt : '00000000000000000000000000000000');
  if (!expected || !/^[a-f0-9]{128}$/.test(expected)) return false;
  return timingSafeEqual(key, Buffer.from(expected, 'hex'));
}
export async function allowAttempt(key: string, max: number): Promise<boolean> {
  const now = Date.now();
  const row = (await db().prepare(
    'INSERT INTO auth_limits (key,count,reset_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET ' +
    'count = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END, ' +
    'reset_at = CASE WHEN reset_at <= ? THEN excluded.reset_at ELSE reset_at END RETURNING count'
  ).get(hash(key), now + 15 * 60 * 1000, now, now)) as { count: number };
  return row.count <= max;
}
export async function clearAttempts(key: string) {
  (await db().prepare('DELETE FROM auth_limits WHERE key = ?').run(hash(key)));
}
export async function createAccount(name: string, email: string, password: string, organization: string) {
  // Password hashing happens before entering the synchronous transaction.
  const id = randomUUID(), orgId = randomUUID(), now = Date.now();
  return transaction(async()=>{
    const connection=db();
    (await connection.prepare('INSERT INTO users (id,name,email,password_hash,created_at) VALUES (?,?,?,?,?)')
      .run(id, name.trim(), normalizeEmail(email), password, now));
    (await connection.prepare('INSERT INTO organizations (id,name,created_at) VALUES (?,?,?)').run(orgId, organization.trim(), now));
    (await connection.prepare('INSERT INTO memberships (user_id,organization_id,role) VALUES (?,?,?)').run(id, orgId, 'admin'));
    return { userId: id, organizationId: orgId };
  });
}
export async function findUser(email: string) {
  return (await db().prepare('SELECT id,password_hash FROM users WHERE email = ?').get(normalizeEmail(email))) as
    { id: string; password_hash: string } | undefined;
}
export async function defaultOrganization(userId: string): Promise<string | undefined> {
  return ((await db().prepare("SELECT m.organization_id FROM memberships m JOIN organizations o ON o.id=m.organization_id WHERE m.user_id = ? ORDER BY CASE m.role WHEN 'admin' THEN 0 ELSE 1 END, o.created_at, o.id LIMIT 1")
    .get(userId)) as { organization_id: string } | undefined)?.organization_id;
}
export async function createSession(response: NextResponse, userId: string, organizationId: string) {
  const token = randomBytes(32).toString('base64url');
  const connection = db();
  (await connection.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now()));
  (await connection.prepare('INSERT INTO sessions (token_hash,user_id,organization_id,expires_at) VALUES (?,?,?,?)')
    .run(hash(token), userId, organizationId, Date.now() + TTL * 1000));
  response.cookies.set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: TTL });
}
async function tokenHash() {
  const token = (await cookies()).get(COOKIE)?.value;
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? hash(token) : null;
}
export async function getAccount(): Promise<Account | null> {
  const token = await tokenHash();
  if (!token) return null;
  const row = (await db().prepare(
    'SELECT u.id,u.name,u.email,s.organization_id FROM sessions s JOIN users u ON u.id=s.user_id ' +
    'JOIN memberships m ON m.user_id=s.user_id AND m.organization_id=s.organization_id ' +
    'WHERE s.token_hash=? AND s.expires_at>?'
  ).get(token, Date.now())) as { id: string; name: string; email: string; organization_id: string } | undefined;
  if (!row) return null;
  const organizations = (await db().prepare(
    'SELECT o.id,o.name,m.role FROM memberships m JOIN organizations o ON o.id=m.organization_id WHERE m.user_id=? ORDER BY o.name'
  ).all(row.id)) as Organization[];
  const plainOrganizations = organizations.map(o => ({ id: o.id, name: o.name, role: o.role }));
  const organization = plainOrganizations.find(o => o.id === row.organization_id);
  return organization ? { user: { id: row.id, name: row.name, email: row.email }, organization, organizations: plainOrganizations } : null;
}
export async function requireAccount() {
  const account = await getAccount();
  if (!account) redirect('/login');
  return account;
}
export async function endSession(response: NextResponse) {
  const token = await tokenHash();
  if (token) (await db().prepare('DELETE FROM sessions WHERE token_hash=?').run(token));
  response.cookies.set(COOKIE, '', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 0 });
}
export async function switchOrganization(userId: string, organizationId: string): Promise<boolean> {
  const token = await tokenHash();
  if (!token) return false;
  const membership = (await db().prepare('SELECT 1 FROM memberships WHERE user_id=? AND organization_id=?').get(userId, organizationId));
  if (!membership) return false;
  return !!(await db().prepare('UPDATE sessions SET organization_id=? WHERE token_hash=? AND user_id=? AND expires_at>?')
    .run(organizationId, token, userId, Date.now())).changes;
}
export function sameOrigin(request: Request): boolean {
  try {
    const origin = request.headers.get('origin');
    if (!origin) return false;
    const actual = new URL(origin);
    const configuredOrigin=process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL;
    if (configuredOrigin) return actual.origin === new URL(configuredOrigin).origin;
    return actual.host === request.headers.get('host') && actual.protocol === new URL(request.url).protocol;
  } catch { return false; }
}
export async function members(organizationId: string): Promise<Member[]> {
  return (await db().prepare(
    'SELECT u.id,u.name,u.email,m.role FROM memberships m JOIN users u ON u.id=m.user_id WHERE m.organization_id=? ORDER BY u.name'
  ).all(organizationId)) as Member[];
}
export async function addMember(organizationId: string, email: string, role: Role): Promise<boolean> {
  const user = (await findUser(email));
  if (!user) return false;
  return !!(await db().prepare('INSERT OR IGNORE INTO memberships (user_id,organization_id,role) VALUES (?,?,?)')
    .run(user.id, organizationId, role)).changes;
}
export async function removeMember(organizationId: string, userId: string): Promise<boolean> {
  // Sessions using this membership stop authorizing immediately.
  return !!(await db().prepare('DELETE FROM memberships WHERE organization_id=? AND user_id=?').run(organizationId, userId)).changes;
}
