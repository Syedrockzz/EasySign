import { AsyncLocalStorage } from 'node:async_hooks';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Pool, types, type PoolClient } from 'pg';

types.setTypeParser(20, Number);
type Row = Record<string, any>;
type Context = { client?:PoolClient; sqlite?:DatabaseSync };
type State = {
  context:AsyncLocalStorage<Context>; ready?:Promise<void>; pool?:Pool; sqlite?:DatabaseSync;
  tail:Promise<void>;
};
const root=globalThis as typeof globalThis & { easySignDbState?:State };
const state=root.easySignDbState ||= {context:new AsyncLocalStorage<Context>(),tail:Promise.resolve()};

const schema=`
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS organizations (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS memberships (user_id TEXT NOT NULL REFERENCES users(id), organization_id TEXT NOT NULL REFERENCES organizations(id), role TEXT NOT NULL CHECK(role IN ('admin','sender')), PRIMARY KEY(user_id,organization_id));
CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), organization_id TEXT NOT NULL REFERENCES organizations(id), expires_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS auth_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset_at BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS drafts (id TEXT PRIMARY KEY, title TEXT NOT NULL, filename TEXT NOT NULL, size INTEGER NOT NULL, recipients TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, sha256 TEXT NOT NULL, pdf BLOB NOT NULL, organization_id TEXT REFERENCES organizations(id));
CREATE TABLE IF NOT EXISTS field_layouts (draft_id TEXT PRIMARY KEY REFERENCES drafts(id), fields TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS signing_requests (id TEXT PRIMARY KEY, draft_id TEXT NOT NULL UNIQUE REFERENCES drafts(id), organization_id TEXT NOT NULL, fields TEXT NOT NULL, status TEXT NOT NULL, completed_pdf BLOB, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS signing_participants (id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES signing_requests(id), email TEXT NOT NULL, name TEXT NOT NULL, token_hash TEXT UNIQUE, values_json TEXT, signed_at TEXT);
CREATE TABLE IF NOT EXISTS signing_events (id TEXT PRIMARY KEY, request_id TEXT NOT NULL REFERENCES signing_requests(id), event TEXT NOT NULL, participant_id TEXT, occurred_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS signing_templates (id TEXT PRIMARY KEY, organization_id TEXT NOT NULL, name TEXT NOT NULL, filename TEXT NOT NULL, pdf BLOB NOT NULL, fields TEXT NOT NULL, recipients TEXT NOT NULL, created_at TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', allow_field_editing INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS template_draft_settings (draft_id TEXT PRIMARY KEY REFERENCES drafts(id), allow_field_editing INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS delivery_settings (request_id TEXT PRIMARY KEY REFERENCES signing_requests(id), organization_id TEXT NOT NULL, sender_email TEXT NOT NULL, title TEXT NOT NULL, reminder_days INTEGER NOT NULL, next_reminder_at BIGINT, cc_json TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS mail_outbox (id TEXT PRIMARY KEY, dedupe_key TEXT NOT NULL UNIQUE, organization_id TEXT NOT NULL, request_id TEXT NOT NULL REFERENCES signing_requests(id), participant_id TEXT, kind TEXT NOT NULL, recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, link TEXT, transport TEXT NOT NULL, status TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_attempt_at BIGINT NOT NULL, lease_until BIGINT, created_at BIGINT NOT NULL, processed_at BIGINT, provider_id TEXT, error TEXT);
CREATE INDEX IF NOT EXISTS outbox_ready ON mail_outbox(status,next_attempt_at);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
`;

function ready() {
  if (!state.ready) state.ready=(async()=>{
    if (process.env.DATABASE_URL) {
      state.pool=new Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:15000,idleTimeoutMillis:10000});
      const client=await state.pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(714209381)');
        await client.query(schema.replace(/\bBLOB\b/g,'BYTEA'));
        await client.query('CREATE INDEX IF NOT EXISTS drafts_organization ON drafts(organization_id)');
        await client.query('COMMIT');
      } catch(e) {await client.query('ROLLBACK');throw e;}
      finally {client.release();}
    } else {
      if (process.env.RENDER) throw new Error('Set DATABASE_URL to your Neon connection string on Render.');
      const dir=join(process.cwd(),'.data');mkdirSync(dir,{recursive:true,mode:0o700});
      const c=new DatabaseSync(join(dir,'easysign.sqlite'));
      c.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
      c.exec(schema);
      const add=(table:string,name:string,definition:string)=>{
        const columns=c.prepare('PRAGMA table_info('+table+')').all() as {name:string}[];
        if (!columns.some(x=>x.name===name)) c.exec('ALTER TABLE '+table+' ADD COLUMN '+definition);
      };
      add('drafts','organization_id','organization_id TEXT REFERENCES organizations(id)');
      add('signing_templates','description',"description TEXT NOT NULL DEFAULT ''");
      add('signing_templates','allow_field_editing','allow_field_editing INTEGER NOT NULL DEFAULT 1');
      add('delivery_settings','cc_json',"cc_json TEXT NOT NULL DEFAULT '[]'");
      c.exec('CREATE INDEX IF NOT EXISTS drafts_organization ON drafts(organization_id)');
      state.sqlite=c;
    }
  })().catch(e=>{state.ready=undefined;throw e;});
  return state.ready;
}
async function exclusive<T>(fn:()=>Promise<T>|T):Promise<T> {
  const previous=state.tail;
  let release!:()=>void;
  state.tail=new Promise<void>(resolve=>{release=resolve;});
  await previous;
  try{return await fn();}finally{release();}
}
function pgSql(sql:string) {
  let n=0;
  let result=sql.replace(/\?/g,()=>'$'+(++n));
  if (/^INSERT OR IGNORE INTO/i.test(result)) result=result.replace(/^INSERT OR IGNORE INTO/i,'INSERT INTO')+' ON CONFLICT DO NOTHING';
  if (result.startsWith("UPDATE mail_outbox SET status='processing'"))
    result=result.replace('ORDER BY created_at LIMIT 1)','ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED)');
  return result;
}
async function query(sql:string,args:any[],method:'get'|'all'|'run'):Promise<any> {
  await ready();
  const ctx=state.context.getStore();
  if (state.pool) {
    const result=await (ctx?.client || state.pool).query(pgSql(sql),args);
    if (method==='get') return result.rows[0];
    if (method==='all') return result.rows;
    return {changes:result.rowCount||0};
  }
  const execute=()=>{
    const statement=(ctx?.sqlite || state.sqlite!).prepare(sql);
    if (method==='get') return statement.get(...args);
    if (method==='all') return statement.all(...args);
    return statement.run(...args);
  };
  return ctx?.sqlite ? execute() : exclusive(execute);
}
const facade={
  prepare(sql:string) {
    return {
      get:(...args:any[]):Promise<any>=>query(sql,args,'get'),
      all:(...args:any[]):Promise<Row[]>=>query(sql,args,'all'),
      run:(...args:any[]):Promise<{changes:number}>=>query(sql,args,'run')
    };
  }
};
export function db() {return facade;}
export function signingDb() {return facade;}

export async function transaction<T>(fn:()=>Promise<T>):Promise<T> {
  await ready();
  if (state.context.getStore()) throw new Error('Nested transactions are not supported.');
  if (state.pool) {
    const client=await state.pool.connect();
    try {
      await client.query('BEGIN');
      const result=await state.context.run({client},fn);
      await client.query('COMMIT');return result;
    } catch(e) {await client.query('ROLLBACK');throw e;} finally {client.release();}
  }
  return exclusive(async()=>{
    const sqlite=state.sqlite!;
    sqlite.exec('BEGIN IMMEDIATE');
    try {const result=await state.context.run({sqlite},fn);sqlite.exec('COMMIT');return result;}
    catch(e) {sqlite.exec('ROLLBACK');throw e;}
  });
}
