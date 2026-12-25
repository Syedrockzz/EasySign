import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

let database: DatabaseSync | undefined;
export function db(): DatabaseSync {
  if (database) return database;
  const dir = join(process.cwd(), '.data');
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const connection = new DatabaseSync(join(dir, 'easysign.sqlite'));
  connection.exec(
    'PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;' +
    'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS organizations (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS memberships (user_id TEXT NOT NULL REFERENCES users(id), organization_id TEXT NOT NULL REFERENCES organizations(id), role TEXT NOT NULL CHECK(role IN (\'admin\',\'sender\')), PRIMARY KEY(user_id, organization_id));' +
    'CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), organization_id TEXT NOT NULL REFERENCES organizations(id), expires_at INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS auth_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at INTEGER NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS drafts (id TEXT PRIMARY KEY, title TEXT NOT NULL, filename TEXT NOT NULL, size INTEGER NOT NULL, recipients TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, sha256 TEXT NOT NULL, pdf BLOB NOT NULL);'
  );
  // Existing local drafts remain unassigned until explicitly migrated.
  const columns = connection.prepare('PRAGMA table_info(drafts)').all() as { name: string }[];
  if (!columns.some(c => c.name === 'organization_id'))
    connection.exec('ALTER TABLE drafts ADD COLUMN organization_id TEXT REFERENCES organizations(id)');
  connection.exec('CREATE INDEX IF NOT EXISTS drafts_organization ON drafts(organization_id); CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);');
  database = connection;
  return connection;
}

export function signingDb() {
  const c = db();
  c.exec(
    'CREATE TABLE IF NOT EXISTS field_layouts (draft_id TEXT PRIMARY KEY REFERENCES drafts(id), fields TEXT NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS signing_requests (id TEXT PRIMARY KEY, draft_id TEXT NOT NULL UNIQUE REFERENCES drafts(id), organization_id TEXT NOT NULL, fields TEXT NOT NULL, status TEXT NOT NULL, completed_pdf BLOB, created_at TEXT NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS signing_participants (id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES signing_requests(id), email TEXT NOT NULL, name TEXT NOT NULL, token_hash TEXT UNIQUE, values_json TEXT, signed_at TEXT);' +
    'CREATE TABLE IF NOT EXISTS signing_events (id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES signing_requests(id), event TEXT NOT NULL, participant_id TEXT, occurred_at TEXT NOT NULL);' +
    'CREATE TABLE IF NOT EXISTS signing_templates (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, name TEXT NOT NULL, filename TEXT NOT NULL, pdf BLOB NOT NULL, fields TEXT NOT NULL, recipients TEXT NOT NULL, created_at TEXT NOT NULL);'
  );
  const templateColumns = c.prepare('PRAGMA table_info(signing_templates)').all() as {name:string}[];
  if (!templateColumns.some(x=>x.name==='description')) c.exec("ALTER TABLE signing_templates ADD COLUMN description TEXT NOT NULL DEFAULT ''");
  if (!templateColumns.some(x=>x.name==='allow_field_editing')) c.exec('ALTER TABLE signing_templates ADD COLUMN allow_field_editing INTEGER NOT NULL DEFAULT 1');
  c.exec('CREATE TABLE IF NOT EXISTS template_draft_settings (draft_id TEXT PRIMARY KEY REFERENCES drafts(id), allow_field_editing INTEGER NOT NULL)');
  return c;
}
