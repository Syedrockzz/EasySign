import { json,readJson } from '@/lib/http';
import { sameOrigin } from '@/lib/auth';
import { participant,sign } from '@/lib/signing';
import type { SigningField } from '@/lib/signing-types';
export async function GET(_:Request,{params}:{params:Promise<{token:string}>}){
  const p=(await participant((await params).token));
  if(!p || p.signed_at || p.status!=='sent')return json({error:'Link unavailable.'},404);
  return json({name:p.name,fields:(JSON.parse(p.fields) as SigningField[]).filter(f=>f.signer===p.email)});
}
export async function POST(req:Request,{params}:{params:Promise<{token:string}>}){
  if(!sameOrigin(req))return json({error:'Access denied.'},403);
  try {
    // Drawn signatures may exceed the normal account JSON limit.
    if(Number(req.headers.get('content-length')||0)>2000000)return json({error:'Too large.'},413);
    const body=await req.json();
    if(body.consent!==true || !body.values || typeof body.values!=='object')throw new Error('Consent and fields are required.');
    await sign((await params).token,body.values,body.signatureImage);
    return json({ok:true});
  }catch(e){return json({error:e instanceof Error?e.message:'Signing failed.'},400);}
}
