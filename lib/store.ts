import { createHash, randomUUID } from 'node:crypto';
import { db, signingDb } from './db';
import type { Draft, Recipient } from './types';
import type { SigningField } from './signing-types';

type Row = {
  id: string; title: string; filename: string; size: number; recipients: string;
  created_at: string; updated_at: string; status: Draft['status'];
};
const columns = "id, title, filename, size, recipients, created_at, updated_at, COALESCE((SELECT status FROM signing_requests WHERE draft_id=drafts.id),'draft') AS status";
function map(row: Row): Draft {
  return {
    id: row.id, title: row.title, filename: row.filename, size: row.size, status: row.status,
    recipients: JSON.parse(row.recipients), createdAt: row.created_at, updatedAt: row.updated_at,
  };
}
export function listDrafts(organizationId: string): Draft[] {
  return (signingDb().prepare('SELECT ' + columns + ' FROM drafts WHERE organization_id = ? ORDER BY updated_at DESC').all(organizationId) as Row[]).map(map);
}
export function getDraft(organizationId: string, id: string): Draft | null {
  const row = signingDb().prepare('SELECT ' + columns + ' FROM drafts WHERE organization_id = ? AND id = ?').get(organizationId, id) as Row | undefined;
  return row ? map(row) : null;
}
export function createDraft(organizationId: string, title: string, filename: string, pdf: Uint8Array, recipients: Recipient[]): Draft {
  const id = randomUUID();
  const now = new Date().toISOString();
  const hash = createHash('sha256').update(pdf).digest('hex');
  db().prepare('INSERT INTO drafts (id,organization_id,title,filename,size,recipients,created_at,updated_at,sha256,pdf) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(id, organizationId, title, filename, pdf.byteLength, JSON.stringify(recipients), now, now, hash, pdf);
  return getDraft(organizationId, id)!;
}
export function updateDraft(organizationId: string, id: string, title: string, recipients: Recipient[]): Draft | null {
  const draft=getDraft(organizationId,id);
  if (!draft || draft.status!=='draft') return null;
  const c=signingDb();
  const layout=c.prepare('SELECT fields FROM field_layouts WHERE draft_id=?').get(id) as {fields:string}|undefined;
  let updated:SigningField[]|undefined;
  if (layout) {
    const oldEmails=new Set(draft.recipients.map(r=>r.email));
    const newSigners=new Set(recipients.filter(r=>r.role==='signer').map(r=>r.email));
    const mapping=new Map<string,string>();
    if (draft.recipients.length===recipients.length) draft.recipients.forEach((old,i)=>{
      const next=recipients[i];
      if (old.role==='signer' && next.role==='signer' && !newSigners.has(old.email) && !oldEmails.has(next.email)) mapping.set(old.email,next.email);
    });
    updated=(JSON.parse(layout.fields) as SigningField[]).map(f=>{
      const signer=mapping.get(f.signer)||f.signer;
      if (!newSigners.has(signer)) throw new Error('Remove the signing fields for a role before removing that role.');
      return {...f,signer};
    });
  }
  c.exec('BEGIN IMMEDIATE');
  try {
    const result=c.prepare("UPDATE drafts SET title = ?, recipients = ?, updated_at = ? WHERE organization_id = ? AND id = ? AND NOT EXISTS (SELECT 1 FROM signing_requests WHERE draft_id=drafts.id)")
      .run(title, JSON.stringify(recipients), new Date().toISOString(), organizationId, id);
    if (result.changes && updated) c.prepare('UPDATE field_layouts SET fields=? WHERE draft_id=?').run(JSON.stringify(updated),id);
    c.exec('COMMIT');
    return result.changes ? getDraft(organizationId,id) : null;
  } catch(e) {c.exec('ROLLBACK');throw e;}
}
export function getPdf(organizationId: string, id: string): { filename: string; pdf: Uint8Array } | null {
  return (db().prepare('SELECT filename, pdf FROM drafts WHERE organization_id = ? AND id = ?').get(organizationId, id) as
    { filename: string; pdf: Uint8Array } | undefined) ?? null;
}
