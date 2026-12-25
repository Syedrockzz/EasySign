import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { signingDb, transaction } from './db';
import { getDraft, getPdf, createDraft } from './store';
import type { SigningField, FieldValues } from './signing-types';
import type { Recipient } from './types';
import { parseSignature, scriptStyles } from './signature-style';
import { validateDraft } from './validation';
import { deliveryConfig, deliveryDb, setupDelivery, deliveryStatus, completionDelivery } from './delivery';

const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const now = () => new Date().toISOString();
async function event(request: string, kind: string, participant: string | null = null) {
  (await signingDb().prepare('INSERT INTO signing_events VALUES (?,?,?,?,?)').run(randomUUID(), request, kind, participant, now()));
}
export async function fieldsFor(org: string, id: string): Promise<SigningField[] | null> {
  if (!(await getDraft(org, id))) return null;
  const row = (await signingDb().prepare('SELECT fields FROM field_layouts WHERE draft_id=?').get(id)) as { fields: string } | undefined;
  return row ? JSON.parse(row.fields) : [];
}
export async function requestFor(org: string, id: string) {
  const row = (await signingDb().prepare('SELECT id,status FROM signing_requests WHERE organization_id=? AND draft_id=?').get(org,id)) as {id:string;status:string} | undefined;
  if (!row) return null;
  const participants = (await signingDb().prepare('SELECT id,name,email,signed_at FROM signing_participants WHERE request_id=?').all(row.id));
  const events = (await signingDb().prepare('SELECT event,occurred_at FROM signing_events WHERE request_id=? ORDER BY occurred_at').all(row.id));
  return { ...row, delivery:(await deliveryStatus(row.id)), participants: participants.map(p => ({id:p.id,name:p.name,email:p.email,signedAt:p.signed_at})), events: events.map(e => ({event:e.event,at:e.occurred_at})) };
}
export function validateFields(value: unknown, recipients: Recipient[]): SigningField[] {
  if (!Array.isArray(value) || value.length > 200) throw new Error('Invalid fields.');
  const signers = new Set(recipients.filter(r => r.role === 'signer').map(r => r.email));
  const ids = new Set<string>();
  return value.map(f => {
    if (!f || typeof f.id !== 'string' || ids.has(f.id) || !['signature','initials','date','text','checkbox'].includes(f.kind) ||
      !Number.isInteger(f.page) || f.page < 1 || f.page > 500 || !signers.has(f.signer) ||
      ![f.x,f.y,f.width,f.height].every((n: unknown) => typeof n === 'number' && Number.isFinite(n)) ||
      f.x < 0 || f.y < 0 || f.width < .01 || f.height < .01 || f.x+f.width > 1.00001 || f.y+f.height > 1.00001)
      throw new Error('Invalid field placement or signer.');
    ids.add(f.id);
    return {id:f.id,kind:f.kind,page:f.page,x:f.x,y:f.y,width:f.width,height:f.height,signer:f.signer};
  });
}
export async function saveFields(org: string, id: string, value: unknown) {
  const draft = (await getDraft(org,id));
  if (!draft || (await requestFor(org,id))) throw new Error('Draft unavailable or already sent.');
  if (!(await canEditFields(id))) throw new Error('This template does not allow field changes.');
  const fields = validateFields(value,draft.recipients);
  (await signingDb().prepare('INSERT INTO field_layouts VALUES (?,?) ON CONFLICT(draft_id) DO UPDATE SET fields=excluded.fields').run(id,JSON.stringify(fields)));
  return fields;
}
export async function sendRequest(org: string, id: string, senderEmail:string, reminderDays=3) {
  deliveryConfig();
  const draft = (await getDraft(org,id)), fields = (await fieldsFor(org,id)), file = (await getPdf(org,id));
  if (!draft || !fields || !file || (await requestFor(org,id))) throw new Error('Draft unavailable or already sent.');
  const signers = draft.recipients.filter(r => r.role === 'signer');
  if (draft.recipients.some(r=>r.email.endsWith('@template.invalid'))) throw new Error('Replace template roles with real recipients before sending.');
  if (!signers.length || signers.some(r => !fields.some(f => f.signer===r.email && f.kind==='signature')))
    throw new Error('Each signer needs a signature field.');
  const pdf = await PDFDocument.load(file.pdf);
  if (fields.some(f => f.page > pdf.getPageCount())) throw new Error('Field page does not exist.');
  const c = signingDb(), requestId = randomUUID();
  await transaction(async()=>{
    if ((await requestFor(org,id))) throw new Error('Request already sent.');
    (await c.prepare('INSERT INTO signing_requests (id,draft_id,organization_id,fields,status,created_at) VALUES (?,?,?,?,?,?)')
      .run(requestId,id,org,JSON.stringify(fields),'sent',now()));
    const people=signers.map(r=>({...r,id:randomUUID(),token:randomBytes(32).toString('base64url')}));
    for (const r of people) (await c.prepare('INSERT INTO signing_participants (id,request_id,email,name,token_hash) VALUES (?,?,?,?,?)')
      .run(r.id,requestId,r.email,r.name,digest(r.token)));
    (await setupDelivery(org,requestId,draft.title,senderEmail,reminderDays,people,draft.recipients.filter(r=>r.role==='cc').map(r=>r.email)));
    (await event(requestId,'sent'));
  });
}
export async function issueLink(org: string, draftId: string, participantId: string) {
  const c=signingDb();
  const existing=(await deliveryStatusForLink(org,draftId,participantId));
  if (existing) return existing;
  const token=randomBytes(32).toString('base64url');
  const result=(await c.prepare("UPDATE signing_participants SET token_hash=? WHERE id=? AND signed_at IS NULL AND request_id IN (SELECT id FROM signing_requests WHERE organization_id=? AND draft_id=? AND status='sent')")
    .run(digest(token),participantId,org,draftId));
  if (!result.changes) throw new Error('Signer unavailable.');
  return token;
}
async function deliveryStatusForLink(org:string,draft:string,participant:string) {
  const row=(await deliveryDb().prepare("SELECT m.link FROM mail_outbox m JOIN signing_requests r ON r.id=m.request_id JOIN signing_participants p ON p.id=m.participant_id WHERE r.organization_id=? AND r.draft_id=? AND p.id=? AND p.signed_at IS NULL AND r.status='sent' AND m.kind='invitation'")
    .get(org,draft,participant)) as {link:string}|undefined;
  return row?.link.split('/').pop() || null;
}
type SigningRow = { id:string; request_id:string; email:string; name:string; signed_at:string|null; fields:string; draft_id:string; organization_id:string; status:string };
export async function participant(token: string): Promise<SigningRow | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return (await signingDb().prepare(
    'SELECT p.id,p.request_id,p.email,p.name,p.signed_at,r.fields,r.draft_id,r.organization_id,r.status FROM signing_participants p JOIN signing_requests r ON r.id=p.request_id WHERE p.token_hash=?'
  ).get(digest(token))) as SigningRow | undefined ?? null;
}
export async function sign(token: string, values: FieldValues, signatureImage?:unknown) {
  const p=(await participant(token));
  if (!p || p.signed_at || p.status!=='sent') throw new Error('Signing link is unavailable.');
  const fields=JSON.parse(p.fields) as SigningField[];
  const own=fields.filter(f=>f.signer===p.email);
  const clean: FieldValues={};
  if (signatureImage!==undefined) {
    if (typeof signatureImage!=='string' || signatureImage.length>500000 || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signatureImage))
      throw new Error('Invalid signature image.');
    const check=await PDFDocument.create();
    await check.embedPng(signatureImage);
  }
  let imageFor:string|undefined;
  for (const f of own) {
    const v=values[f.id];
    if (f.kind==='date') clean[f.id]=now().slice(0,10);
    else if (f.kind==='checkbox') clean[f.id]=v==='true'?'true':'false';
    else if (typeof v!=='string' || !v.trim() || v.length > (f.kind==='signature'?500000:300)) throw new Error('Complete all required fields.');
    else if (f.kind==='signature' && v.startsWith('data:') && !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(v)) throw new Error('Invalid signature image.');
    else {
      if (f.kind==='signature') {
        const typed=parseSignature(v.trim());
        if (typed && typeof signatureImage==='string') {
          if (imageFor && imageFor!==v.trim()) throw new Error('Use one typed signature per request.');
          imageFor=v.trim();clean[f.id]=signatureImage;continue;
        }
        if (typed && scriptStyles.includes(typed.style)) throw new Error('The selected signature style could not be rendered.');
      }
      clean[f.id]=v.trim();
    }
  }
  const c=signingDb();
  await transaction(async()=>{
    const updated=(await c.prepare('UPDATE signing_participants SET values_json=?,signed_at=?,token_hash=NULL WHERE id=? AND signed_at IS NULL AND token_hash=?')
      .run(JSON.stringify(clean),now(),p.id,digest(token)));
    if (!updated.changes) throw new Error('Signing link is unavailable.');
    (await event(p.request_id,'signed',p.id));
  });
  await finalize(p.request_id,p.organization_id,p.draft_id);
}
export async function finalize(requestId:string, org:string, draftId:string) {
  const c=signingDb();
  const people=(await c.prepare('SELECT email,values_json,signed_at FROM signing_participants WHERE request_id=?').all(requestId)) as {email:string;values_json:string|null;signed_at:string|null}[];
  if (people.some(p=>!p.signed_at)) return;
  const r=(await c.prepare('SELECT fields,status FROM signing_requests WHERE id=?').get(requestId)) as {fields:string;status:string};
  if (r.status==='completed') return;
  const file=(await getPdf(org,draftId)); if (!file) throw new Error('Source missing.');
  const pdf=await PDFDocument.load(file.pdf);
  const font=await pdf.embedFont(StandardFonts.Helvetica);
  const signatureFonts={
    classic:await pdf.embedFont(StandardFonts.TimesRomanItalic),
    modern:await pdf.embedFont(StandardFonts.HelveticaOblique),
    typewriter:await pdf.embedFont(StandardFonts.CourierOblique)
  };
  const fields=JSON.parse(r.fields) as SigningField[];
  for (const f of fields) {
    const person=people.find(p=>p.email===f.signer);
    const value=person?.values_json ? (JSON.parse(person.values_json) as FieldValues)[f.id] : '';
    const page=pdf.getPage(f.page-1), {width,height}=page.getSize();
    const x=f.x*width, y=(1-f.y-f.height)*height, w=f.width*width, h=f.height*height;
    if (value?.startsWith('data:image/png;base64,')) {
      const img=await pdf.embedPng(value.split(',')[1]);
      const scale=Math.min(w/img.width,h/img.height);
      page.drawImage(img,{x,y,width:img.width*scale,height:img.height*scale});
    } else {
      const signature=f.kind==='signature' ? parseSignature(value||'') : null;
      const drawFont=signature && signature.style in signatureFonts ? signatureFonts[signature.style as keyof typeof signatureFonts] : font;
      const text=signature ? signature.name.replace(/[^\x20-\x7E]/g,'?') : f.kind==='checkbox'?(value==='true'?'X':''):String(value||'').replace(/[^\x20-\x7E]/g,'?');
      const size=Math.min(signature?24:14,h*.72,(w*.94)/Math.max(1,drawFont.widthOfTextAtSize(text,1)));
      page.drawText(text,{x:x+w*.03,y:y+(h-size)*.45,size,font:drawFont,color:rgb(.08,.08,.15)});
    }
  }
  const bytes=await pdf.save();
  await transaction(async()=>{
    const result=(await c.prepare("UPDATE signing_requests SET completed_pdf=?,status='completed' WHERE id=? AND status='sent'").run(bytes,requestId));
    if (result.changes) { (await event(requestId,'completed')); (await completionDelivery(org,requestId,draftId)); }
  });
}
export async function completedFile(org:string,id:string) {
  return (await signingDb().prepare("SELECT completed_pdf FROM signing_requests WHERE organization_id=? AND draft_id=? AND status='completed'").get(org,id)) as {completed_pdf:Uint8Array}|undefined;
}
export async function canEditFields(id:string) {
  const row=(await signingDb().prepare('SELECT allow_field_editing FROM template_draft_settings WHERE draft_id=?').get(id)) as {allow_field_editing:number}|undefined;
  return !row || !!row.allow_field_editing;
}
type TemplateRow = {id:string; name:string; description:string; allow_field_editing:number; filename:string; pdf:Uint8Array; fields:string; recipients:string; created_at:string};
async function templateRow(org:string,id:string) {
  const r=(await signingDb().prepare('SELECT * FROM signing_templates WHERE organization_id=? AND id=?').get(org,id)) as TemplateRow|undefined;
  if (!r) throw new Error('Template not found.');
  return r;
}
const isPlaceholder = (email:string) => email.endsWith('@template.invalid');
export async function saveTemplate(org:string,id:string,name:string,templateId?:string) {
  const d=(await getDraft(org,id)), file=(await getPdf(org,id)), fields=(await fieldsFor(org,id));
  if (!d || !file || !fields || !name.trim() || name.trim().length>160 || !d.recipients.some(r=>r.role==='signer')) throw new Error('Add a template name and at least one signer.');
  const c=signingDb();
  if (templateId) {
    (await templateRow(org,templateId));
    (await c.prepare('UPDATE signing_templates SET name=?,filename=?,pdf=?,fields=?,recipients=? WHERE organization_id=? AND id=?')
      .run(name.trim(),file.filename,file.pdf,JSON.stringify(fields),JSON.stringify(d.recipients),org,templateId));
    return templateId;
  }
  const newId=randomUUID();
  (await c.prepare('INSERT INTO signing_templates (id,organization_id,name,filename,pdf,fields,recipients,created_at,description,allow_field_editing) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(newId,org,name.trim(),file.filename,file.pdf,JSON.stringify(fields),JSON.stringify(d.recipients),now(),'',1));
  return newId;
}
export async function listTemplates(org:string) {
  return (await signingDb().prepare('SELECT id,name,description,filename,recipients,created_at,allow_field_editing FROM signing_templates WHERE organization_id=? ORDER BY created_at DESC').all(org)).map(r=>({
    id:String(r.id),name:String(r.name),description:String(r.description),filename:String(r.filename),
    createdAt:String(r.created_at),allowFieldEditing:!!r.allow_field_editing,roles:(JSON.parse(String(r.recipients)) as Recipient[]).map(p=>({
      name:p.name,role:p.role,email:isPlaceholder(p.email)?'':p.email
    }))
  }));
}
export async function changeTemplate(org:string,id:string,name:string,description:string,allowFieldEditing:boolean) {
  const template=(await templateRow(org,id));
  if (!allowFieldEditing) {
    const fields=JSON.parse(template.fields) as SigningField[], roles=JSON.parse(template.recipients) as Recipient[];
    if (roles.some(r=>r.role==='signer' && !fields.some(f=>f.signer===r.email && f.kind==='signature')))
      throw new Error('Add a signature field for every signer before locking the layout.');
  }
  if (!name.trim() || name.trim().length>160 || description.length>1000) throw new Error('Enter a name and a description of up to 1,000 characters.');
  (await signingDb().prepare('UPDATE signing_templates SET name=?,description=?,allow_field_editing=? WHERE organization_id=? AND id=?').run(name.trim(),description.trim(),allowFieldEditing?1:0,org,id));
}
export async function duplicateTemplate(org:string,id:string) {
  const r=(await templateRow(org,id)), newId=randomUUID();
  (await signingDb().prepare('INSERT INTO signing_templates (id,organization_id,name,filename,pdf,fields,recipients,created_at,description,allow_field_editing) VALUES (?,?,?,?,?,?,?,?,?,?)')
    .run(newId,org,(r.name.slice(0,153)+' (copy)'),r.filename,r.pdf,r.fields,r.recipients,now(),r.description,r.allow_field_editing));
  return newId;
}
export async function deleteTemplate(org:string,id:string) {
  (await templateRow(org,id));
  (await signingDb().prepare('DELETE FROM signing_templates WHERE organization_id=? AND id=?').run(org,id));
}
export async function useTemplate(org:string,id:string,input?:unknown,edit=false) {
  const r=(await templateRow(org,id)), original=JSON.parse(r.recipients) as Recipient[];
  let recipients=original;
  if (!edit) {
    if (!Array.isArray(input) || input.length!==original.length) throw new Error('Complete every recipient role.');
    recipients=validateDraft({title:r.name,recipients:original.map((p,i)=>({
      name:input[i]?.name,email:input[i]?.email,role:p.role
    }))}).recipients;
  }
  const mapping=new Map(original.map((p,i)=>[p.email,recipients[i].email]));
  const fields=(JSON.parse(r.fields) as SigningField[]).map(f=>({...f,signer:mapping.get(f.signer) || f.signer}));
  validateFields(fields,recipients);
  const draft=(await createDraft(org,r.name,r.filename,r.pdf,recipients));
  (await saveFields(org,draft.id,fields));
  if (!edit) (await signingDb().prepare('INSERT INTO template_draft_settings VALUES (?,?)').run(draft.id,r.allow_field_editing));
  return draft;
}

export async function mergeTemplates(org:string, entries:unknown) {
  if (!Array.isArray(entries) || entries.length<2 || entries.length>10) throw new Error('Choose between 2 and 10 templates.');
  const pdf=await PDFDocument.create();
  const fields:SigningField[]=[], recipients:Recipient[]=[];
  let allowEditing=true;
  const seen=new Set<string>();
  for (const entry of entries) {
    if (!entry || typeof entry.id!=='string' || seen.has(entry.id)) throw new Error('Invalid template selection.');
    seen.add(entry.id);
    const r=(await templateRow(org,entry.id)), roles=JSON.parse(r.recipients) as Recipient[];
    if (!Array.isArray(entry.recipients) || entry.recipients.length!==roles.length) throw new Error('Complete every recipient role.');
    const people=validateDraft({title:r.name,recipients:roles.map((p,i)=>({
      name:entry.recipients[i]?.name,email:entry.recipients[i]?.email,role:p.role
    }))}).recipients;
    const mapping=new Map(roles.map((p,i)=>[p.email,people[i].email]));
    for (const p of people) {
      const existing=recipients.find(x=>x.email===p.email);
      if (existing && existing.role!==p.role) throw new Error('The same email cannot be both signer and CC.');
      if (!existing) recipients.push(p);
    }
    const source=await PDFDocument.load(r.pdf), offset=pdf.getPageCount();
    if (offset+source.getPageCount()>500) throw new Error('Combined PDF exceeds 500 pages.');
    const pages=await pdf.copyPages(source,source.getPageIndices());
    pages.forEach(p=>pdf.addPage(p));
    for (const f of JSON.parse(r.fields) as SigningField[]) fields.push({...f,id:randomUUID(),page:f.page+offset,signer:mapping.get(f.signer)||f.signer});
    allowEditing=allowEditing && !!r.allow_field_editing;
  }
  if (recipients.length>50) throw new Error('Combined document exceeds 50 recipients.');
  validateFields(fields,recipients);
  const bytes=await pdf.save(), draft=(await createDraft(org,'Combined templates','combined-templates.pdf',bytes,recipients));
  (await saveFields(org,draft.id,fields));
  (await signingDb().prepare('INSERT INTO template_draft_settings VALUES (?,?)').run(draft.id,allowEditing?1:0));
  return draft;
}
