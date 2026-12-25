import { createHash, randomUUID } from 'node:crypto';
import { db, signingDb, transaction } from './db';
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
export async function listDrafts(organizationId: string): Promise<Draft[]> {
  return ((await signingDb().prepare('SELECT ' + columns + ' FROM drafts WHERE organization_id = ? ORDER BY updated_at DESC').all(organizationId)) as Row[]).map(map);
}
export async function getDraft(organizationId: string, id: string): Promise<Draft | null> {
  const row = (await signingDb().prepare('SELECT ' + columns + ' FROM drafts WHERE organization_id = ? AND id = ?').get(organizationId, id)) as Row | undefined;
  return row ? map(row) : null;
}
export async function createDraft(organizationId: string, title: string, filename: string, pdf: Uint8Array, recipients: Recipient[]): Promise<Draft> {
  const id = randomUUID();
  const now = new Date().toISOString();
  const hash = createHash('sha256').update(pdf).digest('hex');
  (await db().prepare('INSERT INTO drafts (id,organization_id,title,filename,size,recipients,created_at,updated_at,sha256,pdf) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(id, organizationId, title, filename, pdf.byteLength, JSON.stringify(recipients), now, now, hash, pdf));
  return (await getDraft(organizationId, id))!;
}
export async function updateDraft(organizationId: string, id: string, title: string, recipients: Recipient[]): Promise<Draft | null> {
  const draft=(await getDraft(organizationId,id));
  if (!draft || draft.status!=='draft') return null;
  const c=signingDb();
  const layout=(await c.prepare('SELECT fields FROM field_layouts WHERE draft_id=?').get(id)) as {fields:string}|undefined;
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
  return transaction(async()=>{
    const result=(await c.prepare("UPDATE drafts SET title = ?, recipients = ?, updated_at = ? WHERE organization_id = ? AND id = ? AND NOT EXISTS (SELECT 1 FROM signing_requests WHERE draft_id=drafts.id)")
      .run(title, JSON.stringify(recipients), new Date().toISOString(), organizationId, id));
    if (result.changes && updated) (await c.prepare('UPDATE field_layouts SET fields=? WHERE draft_id=?').run(JSON.stringify(updated),id));
    return result.changes ? (await getDraft(organizationId,id)) : null;
  });
}
export async function getPdf(organizationId: string, id: string): Promise<{ filename: string; pdf: Uint8Array } | null> {
  return ((await db().prepare('SELECT filename, pdf FROM drafts WHERE organization_id = ? AND id = ?').get(organizationId, id)) as
    { filename: string; pdf: Uint8Array } | undefined) ?? null;
}
