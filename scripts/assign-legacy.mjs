import { DatabaseSync } from 'node:sqlite';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const [email, organizationId] = process.argv.slice(2);
const path = join(process.cwd(), '.data', 'easysign.sqlite');
if (!email || !organizationId || !existsSync(path)) {
  console.error('Usage: npm run assign:legacy -- <admin-email> <workspace-id> (create your account first)');
  process.exit(1);
}
const db = new DatabaseSync(path);
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; BEGIN IMMEDIATE');
try {
  const admin = db.prepare(
    "SELECT 1 FROM memberships m JOIN users u ON u.id=m.user_id WHERE u.email=? AND m.organization_id=? AND m.role='admin'"
  ).get(email.trim().toLowerCase(), organizationId);
  if (!admin) throw new Error('The specified account is not an admin of that workspace.');
  const result = db.prepare('UPDATE drafts SET organization_id=? WHERE organization_id IS NULL').run(organizationId);
  db.exec('COMMIT');
  console.log('Assigned ' + result.changes + ' unassigned drafts to the specified workspace.');
} catch (error) {
  db.exec('ROLLBACK');
  console.error(error.message);
  process.exitCode = 1;
} finally { db.close(); }
