import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import type { Draft, Recipient } from './types';

let database: DatabaseSync | undefined;
function db() {
  if (!database) {
    const dir = join(process.cwd(), '.data');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    database = new DatabaseSync(join(dir, 'easysign.sqlite'));
    database.exec(
      'PRAGMA journal_mode = WAL; ' +
      'CREATE TABLE IF NOT EXISTS drafts (' +
      'id TEXT PRIMARY KEY, title TEXT NOT NULL, filename TEXT NOT NULL, size INTEGER NOT NULL, ' +
      'recipients TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, ' +
      'sha256 TEXT NOT NULL, pdf BLOB NOT NULL);'
    );
  }
  return database;
}
type Row = {
  id: string; title: string; filename: string; size: number; recipients: string;
  created_at: string; updated_at: string;
};
const columns = 'id, title, filename, size, recipients, created_at, updated_at';
function map(row: Row): Draft {
  return {
    id: row.id, title: row.title, filename: row.filename, size: row.size, status: 'draft',
    recipients: JSON.parse(row.recipients), createdAt: row.created_at, updatedAt: row.updated_at,
  };
}
export function listDrafts(): Draft[] {
  return (db().prepare('SELECT ' + columns + ' FROM drafts ORDER BY updated_at DESC').all() as Row[]).map(map);
}
export function getDraft(id: string): Draft | null {
  const row = db().prepare('SELECT ' + columns + ' FROM drafts WHERE id = ?').get(id) as Row | undefined;
  return row ? map(row) : null;
}
export function createDraft(title: string, filename: string, pdf: Uint8Array, recipients: Recipient[]): Draft {
  const id = randomUUID();
  const now = new Date().toISOString();
  const hash = createHash('sha256').update(pdf).digest('hex');
  db().prepare('INSERT INTO drafts (id,title,filename,size,recipients,created_at,updated_at,sha256,pdf) VALUES (?,?,?,?,?,?,?,?,?)')
    .run(id, title, filename, pdf.byteLength, JSON.stringify(recipients), now, now, hash, pdf);
  return getDraft(id)!;
}
export function updateDraft(id: string, title: string, recipients: Recipient[]): Draft | null {
  const result = db().prepare('UPDATE drafts SET title = ?, recipients = ?, updated_at = ? WHERE id = ?')
    .run(title, JSON.stringify(recipients), new Date().toISOString(), id);
  return result.changes ? getDraft(id) : null;
}
export function getPdf(id: string): { filename: string; pdf: Uint8Array } | null {
  return (db().prepare('SELECT filename, pdf FROM drafts WHERE id = ?').get(id) as
    { filename: string; pdf: Uint8Array } | undefined) ?? null;
}
