import { randomUUID } from 'node:crypto';
import { signingDb } from './db';

export type DeliveryOptions = { reminderDays: number };
type Mode = 'preview' | 'resend';
type Mail = {
  id:string; organization_id:string; request_id:string; participant_id:string|null;
  kind:string; recipient:string; subject:string; body:string; link:string|null;
  transport:Mode; attempts:number;
};

let initialized=false;
export function deliveryDb() {
  const c=signingDb();
  if (initialized) return c;
  c.exec(
    'CREATE TABLE IF NOT EXISTS delivery_settings (request_id TEXT PRIMARY KEY REFERENCES signing_requests(id), organization_id TEXT NOT NULL, sender_email TEXT NOT NULL, title TEXT NOT NULL, reminder_days INTEGER NOT NULL, next_reminder_at INTEGER, cc_json TEXT NOT NULL DEFAULT \'[]\');' +
    'CREATE TABLE IF NOT EXISTS mail_outbox (id TEXT PRIMARY KEY, dedupe_key TEXT NOT NULL UNIQUE, organization_id TEXT NOT NULL, request_id TEXT NOT NULL REFERENCES signing_requests(id), participant_id TEXT, kind TEXT NOT NULL, recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, link TEXT, transport TEXT NOT NULL, status TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at INTEGER NOT NULL, lease_until INTEGER, created_at INTEGER NOT NULL, processed_at INTEGER, provider_id TEXT, error TEXT);' +
    'CREATE INDEX IF NOT EXISTS outbox_ready ON mail_outbox(status,next_attempt_at);'
  );
  const columns=c.prepare('PRAGMA table_info(delivery_settings)').all() as {name:string}[];
  if (!columns.some(x=>x.name==='cc_json')) c.exec("ALTER TABLE delivery_settings ADD COLUMN cc_json TEXT NOT NULL DEFAULT '[]'");
  initialized=true;
  return c;
}
export function deliveryConfig():{mode:Mode; origin:string; from?:string; key?:string} {
  const mode=process.env.EMAIL_TRANSPORT || (process.env.RESEND_API_KEY ? 'resend' : process.env.NODE_ENV==='production' ? '' : 'preview');
  if (mode!=='preview' && mode!=='resend') throw new Error('Configure email delivery before sending.');
  if (mode==='preview' && process.env.NODE_ENV==='production' && process.env.EMAIL_TRANSPORT!=='preview') throw new Error('Email delivery is not configured.');
  const configuredOrigin=process.env.APP_ORIGIN || process.env.RENDER_EXTERNAL_URL || (mode==='preview'?'http://localhost:3000':'');
  if (!configuredOrigin) throw new Error('Set APP_ORIGIN to the public application origin.');
  let origin:URL;
  try {origin=new URL(configuredOrigin);} catch {throw new Error('Set APP_ORIGIN to a valid application origin.');}
  if (!['http:','https:'].includes(origin.protocol) || origin.username || origin.password || origin.pathname!=='/' || origin.search || origin.hash)
    throw new Error('Set APP_ORIGIN to the public application origin.');
  if (mode==='resend' && (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || (origin.protocol!=='https:' && !['localhost','127.0.0.1'].includes(origin.hostname))))
    throw new Error('Set RESEND_API_KEY, EMAIL_FROM and a secure APP_ORIGIN.');
  return {mode,origin:origin.origin,from:process.env.EMAIL_FROM,key:process.env.RESEND_API_KEY};
}
function queue(input:{key:string;org:string;request:string;participant?:string;kind:string;to:string;subject:string;body:string;link?:string;mode:Mode}) {
  const now=Date.now();
  deliveryDb().prepare('INSERT OR IGNORE INTO mail_outbox (id,dedupe_key,organization_id,request_id,participant_id,kind,recipient,subject,body,link,transport,status,next_attempt_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,\'queued\',?,?)')
    .run(randomUUID(),input.key,input.org,input.request,input.participant||null,input.kind,input.to,input.subject,input.body,input.link||null,input.mode,now,now);
}
export function setupDelivery(org:string,request:string,title:string,sender:string,days:number,people:{id:string;name:string;email:string;token:string}[],cc:string[]=[]) {
  if (![0,1,3,7].includes(days)) throw new Error('Choose a valid reminder interval.');
  const config=deliveryConfig();
  const c=deliveryDb();
  const count=c.prepare("SELECT COUNT(*) AS n FROM mail_outbox WHERE organization_id=? AND kind='invitation' AND created_at>?").get(org,Date.now()-3600000) as {n:number};
  if (count.n+people.length>500) throw new Error('This workspace has reached its hourly invitation limit.');
  c.prepare('INSERT INTO delivery_settings (request_id,organization_id,sender_email,title,reminder_days,next_reminder_at,cc_json) VALUES (?,?,?,?,?,?,?)').run(request,org,sender,title,days,days?Date.now()+days*86400000:null,JSON.stringify(cc));
  for (const p of people) {
    const link=config.origin+'/sign/'+p.token;
    queue({key:'invite:'+p.id,org,request,participant:p.id,kind:'invitation',to:p.email,subject:'Signature requested: '+title,
      body:'Hello '+p.name+',\n\nPlease review and sign "'+title+'".',link,mode:config.mode});
  }
}
function reminder(org:string,request:string,participant:string,key:string) {
  const c=deliveryDb();
  const row=c.prepare("SELECT p.email,p.name,s.title,m.link,m.transport FROM signing_participants p JOIN delivery_settings s ON s.request_id=p.request_id JOIN signing_requests r ON r.id=p.request_id JOIN mail_outbox m ON m.dedupe_key='invite:' || p.id WHERE p.id=? AND r.id=? AND r.organization_id=? AND r.status='sent' AND p.signed_at IS NULL")
    .get(participant,request,org) as {email:string;name:string;title:string;link:string;transport:Mode}|undefined;
  if (!row) return false;
  queue({key,org,request,participant,kind:'reminder',to:row.email,subject:'Reminder to sign: '+row.title,
    body:'Hello '+row.name+',\n\nYour signature is still needed on "'+row.title+'".',link:row.link,mode:row.transport});
  return true;
}
export function manualReminder(org:string,request:string,participant:string) {
  const c=deliveryDb();
  const recent=c.prepare("SELECT 1 FROM mail_outbox WHERE request_id=? AND participant_id=? AND kind='reminder' AND created_at>?")
    .get(request,participant,Date.now()-60000);
  if (recent) throw new Error('Please wait a minute before sending another reminder.');
  if (!reminder(org,request,participant,'manual:'+randomUUID())) throw new Error('Pending signer not found.');
}
export function completionDelivery(org:string,request:string,draft:string) {
  const c=deliveryDb();
  const s=c.prepare('SELECT sender_email,title,cc_json FROM delivery_settings WHERE request_id=? AND organization_id=?').get(request,org) as {sender_email:string;title:string;cc_json:string}|undefined;
  if (!s) return;
  const invite=c.prepare("SELECT transport,link FROM mail_outbox WHERE request_id=? AND kind='invitation' LIMIT 1").get(request) as {transport:Mode;link:string}|undefined;
  if (!invite) return;
  const origin=new URL(invite.link).origin;
  queue({key:'complete:'+request,org,request,kind:'completion',to:s.sender_email,subject:'Completed: '+s.title,
    body:'All signers have completed "'+s.title+'". Sign in to view the completed document.',link:origin+'/documents/'+draft,mode:invite.transport});
  for (const email of JSON.parse(s.cc_json) as string[]) {
    if (email===s.sender_email) continue;
    queue({key:'cc-complete:'+request+':'+email,org,request,kind:'cc-completion',to:email,subject:'Completed: '+s.title,
      body:'All signers have completed "'+s.title+'".',mode:invite.transport});
  }
}
export function scheduleReminders() {
  const c=deliveryDb(), now=Date.now();
  const due=c.prepare("SELECT s.* FROM delivery_settings s JOIN signing_requests r ON r.id=s.request_id WHERE r.status='sent' AND s.reminder_days>0 AND s.next_reminder_at<=? LIMIT 100")
    .all(now) as {request_id:string;organization_id:string;reminder_days:number;next_reminder_at:number}[];
  for (const s of due) {
    c.exec('BEGIN IMMEDIATE');
    try {
      const current=c.prepare('SELECT next_reminder_at FROM delivery_settings WHERE request_id=?').get(s.request_id) as {next_reminder_at:number};
      if (current.next_reminder_at===s.next_reminder_at) {
        const pending=c.prepare('SELECT id FROM signing_participants WHERE request_id=? AND signed_at IS NULL').all(s.request_id);
        for (const p of pending) reminder(s.organization_id,s.request_id,String(p.id),'auto:'+s.request_id+':'+p.id+':'+s.next_reminder_at);
        c.prepare('UPDATE delivery_settings SET next_reminder_at=? WHERE request_id=?').run(now+s.reminder_days*86400000,s.request_id);
      }
      c.exec('COMMIT');
    } catch(e) {c.exec('ROLLBACK');throw e;}
  }
}
export function deliveryStatus(request:string) {
  const c=deliveryDb();
  const settings=c.prepare('SELECT reminder_days,next_reminder_at FROM delivery_settings WHERE request_id=?').get(request) as {reminder_days:number;next_reminder_at:number|null}|undefined;
  if (!settings) return null;
  const messages=c.prepare('SELECT participant_id,kind,status,created_at,processed_at FROM mail_outbox WHERE request_id=? ORDER BY created_at DESC').all(request)
    .map(m=>({participantId:m.participant_id,kind:m.kind,status:m.status,createdAt:m.created_at,processedAt:m.processed_at}));
  return {reminderDays:settings.reminder_days,nextReminderAt:settings.next_reminder_at,messages};
}
export function previewInbox(org:string) {
  return deliveryDb().prepare("SELECT id,recipient,subject,body,link,kind,created_at,status FROM mail_outbox WHERE organization_id=? AND transport='preview' ORDER BY created_at DESC LIMIT 100").all(org)
    .map(m=>({id:m.id,recipient:m.recipient,subject:m.subject,body:m.body,link:m.link,kind:m.kind,status:m.status,createdAt:m.created_at}));
}

let processing:Promise<void>|undefined;
async function drain() {
  const c=deliveryDb();
  scheduleReminders();
  for (let i=0;i<50;i++) {
    const now=Date.now();
    const row=c.prepare("UPDATE mail_outbox SET status='processing',lease_until=?,attempts=attempts+1 WHERE id=(SELECT id FROM mail_outbox WHERE (status='queued' AND next_attempt_at<=?) OR (status='processing' AND lease_until<=?) ORDER BY created_at LIMIT 1) RETURNING *")
      .get(now+60000,now,now) as Mail|undefined;
    if (!row) break;
    if (row.participant_id && ['invitation','reminder'].includes(row.kind)) {
      const pending=c.prepare("SELECT 1 FROM signing_participants p JOIN signing_requests r ON r.id=p.request_id WHERE p.id=? AND p.signed_at IS NULL AND r.status='sent'").get(row.participant_id);
      if (!pending) {c.prepare("UPDATE mail_outbox SET status='cancelled',processed_at=?,lease_until=NULL WHERE id=?").run(now,row.id);continue;}
    }
    try {
      let providerId:string|null=null;
      if (row.transport==='resend') {
        const cfg=deliveryConfig();
        if (!cfg.key || !cfg.from) throw new Error('Email provider is not configured.');
        const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{
          Authorization:'Bearer '+cfg.key,'Content-Type':'application/json','Idempotency-Key':'easysign/'+row.id
        },body:JSON.stringify({from:cfg.from,to:[row.recipient],subject:row.subject,text:row.body+(row.link?'\n\n'+row.link:'')}),signal:AbortSignal.timeout(15000)});
        if (!response.ok) throw new Error('Email provider returned '+response.status+'.');
        const result=await response.json() as {id?:string};providerId=result.id||null;
      }
      c.prepare('UPDATE mail_outbox SET status=?,processed_at=?,lease_until=NULL,provider_id=?,error=NULL WHERE id=?')
        .run(row.transport==='preview'?'preview':'sent',Date.now(),providerId,row.id);
    } catch {
      const attempts=row.attempts;
      c.prepare('UPDATE mail_outbox SET status=?,next_attempt_at=?,lease_until=NULL,error=? WHERE id=?')
        .run(attempts>=5?'failed':'queued',Date.now()+Math.min(3600000,30000*2**(attempts-1)),'Email delivery failed. Check provider configuration.',row.id);
    }
  }
}
export function processDelivery() {
  if (!processing) processing=drain().finally(()=>{processing=undefined;});
  return processing;
}
export function retryDelivery(org:string,id:string) {
  const result=deliveryDb().prepare("UPDATE mail_outbox SET status='queued',attempts=0,next_attempt_at=?,error=NULL WHERE organization_id=? AND id=? AND status='failed'").run(Date.now(),org,id);
  if (!result.changes) throw new Error('Failed message not found.');
}
export function failedMessages(org:string) {
  return deliveryDb().prepare("SELECT id,recipient,subject FROM mail_outbox WHERE organization_id=? AND status='failed' ORDER BY created_at DESC LIMIT 100").all(org)
    .map(m=>({id:m.id,recipient:m.recipient,subject:m.subject}));
}
