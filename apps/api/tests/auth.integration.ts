import 'dotenv/config'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readdir,readFile,unlink } from 'node:fs/promises'
import { resolve } from 'node:path'
import { once } from 'node:events'
import type { Server } from 'node:http'
import { createApp } from '../src/app'
import { database,disconnect } from '../src/db'
import { authRouter } from '../src/modules/auth/routes'
import { hashPassword } from '../src/modules/auth/security'
test('Sprint 1 real MySQL auth, approvals, access control, reset and cleanup',async()=>{
  const url=new URL(process.env.DATABASE_URL||'mysql://invalid/invalid');assert.equal(url.pathname,'/pusat_mercis_uinma_test_innodb');assert.ok(['127.0.0.1','localhost'].includes(url.hostname));assert.notEqual(process.env.NODE_ENV,'production');
  process.env.SMTP_HOST='';process.env.HOST='127.0.0.1';
  const db=database(),run=randomUUID().slice(0,12),emails=['buyer','merch','print','admin'].map(x=>`${x}-${run}@fixture.invalid`),pass='Fixture-password-2026',outbox=resolve('storage','mail');let server:Server|undefined;
  try{
    await db.user.create({data:{id:randomUUID(),name:'Fixture admin',email:emails[3],role:'ADMIN',passwordHash:await hashPassword(pass),emailVerifiedAt:new Date()}});
    server=createApp(()=>db.appSetting.count(),authRouter(database)).listen(0,'127.0.0.1');await once(server,'listening');const address=server.address();assert.ok(address&&typeof address!=='string');const base=`http://127.0.0.1:${address.port}/api/v1`;
    async function request(path:string,method='GET',body?:unknown,cookie?:string,origin='http://127.0.0.1:5173'){const r=await fetch(base+path,{method,headers:{origin,...(method==='GET'?{}:{'Content-Type':'application/json'}),...(cookie?{cookie}:{})},...(method==='GET'?{}:{body:JSON.stringify(body??{})})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]||''}}
    async function mailToken(email:string,purpose:string){for(const file of (await readdir(outbox)).reverse()){if(!file.endsWith('.json'))continue;const data=JSON.parse(await readFile(resolve(outbox,file),'utf8'));if(data.email===email&&data.purpose===purpose)return new URLSearchParams(new URL(data.link).hash.slice(1)).get('token')}throw Error('Fixture mail not found')}
    const buyer={name:'Fixture buyer',email:emails[0],password:pass,role:'BUYER',identityType:'NIM',identityNumber:'FIX-'+run};assert.equal((await request('/auth/register','POST',buyer,undefined,'https://untrusted.invalid')).status,403);assert.equal((await request('/auth/register','POST',{...buyer,role:'ADMIN'})).status,400);
    for(const payload of [buyer,{name:'Fixture merchandise',email:emails[1],password:pass,role:'MERCH_VENDOR',shopName:'Fixture shop',address:'Fixture campus address',phone:'08000000000'},{name:'Fixture print',email:emails[2],password:pass,role:'PRINT_VENDOR',shopName:'Fixture print',address:'Fixture campus address',phone:'08000000000'}]){assert.equal((await request('/auth/register','POST',payload)).status,201);const v=await mailToken(payload.email,'VERIFY_EMAIL');assert.equal((await request('/auth/verify-email','POST',{token:v})).status,200);assert.equal((await request('/auth/verify-email','POST',{token:v})).status,400)}
    assert.equal((await request('/auth/register','POST',buyer)).status,409);
    assert.equal((await request('/auth/login','POST',{email:emails[0],password:'Wrong-password-123'})).status,401);
    const b=await request('/auth/login','POST',{email:emails[0],password:pass});assert.equal(b.status,200);assert.ok(b.cookie);assert.equal(b.data.user.campus.approval,'PENDING');assert.equal((await request('/admin/applications','GET',undefined,b.cookie)).status,403);
    const a=await request('/auth/login','POST',{email:emails[3],password:pass});assert.equal(a.status,200);assert.equal((await request('/admin/applications','GET',undefined,a.cookie)).status,200);
    const rejected=await db.user.findUniqueOrThrow({where:{email:emails[0]}});assert.equal((await request('/admin/applications/'+rejected.id,'PATCH',{approval:'REJECTED',reason:'Fixture identity mismatch'},a.cookie)).status,200);assert.equal((await request('/users/me/reapply','PATCH',{identityType:'NIM',identityNumber:'FIX-NEW-'+run},b.cookie)).data.user.campus.approval,'PENDING');assert.equal((await request('/users/me/reapply','PATCH',{identityType:'NIM',identityNumber:'FIX-NEW-'+run},b.cookie)).status,409);
    for(const email of emails.slice(0,3)){const u=await db.user.findUniqueOrThrow({where:{email}});assert.equal((await request('/admin/applications/'+u.id,'PATCH',{approval:'APPROVED'},a.cookie)).status,200)}
    assert.equal((await request('/auth/me','GET',undefined,b.cookie)).data.user.campus.approval,'APPROVED');const vendor=await request('/auth/login','POST',{email:emails[1],password:pass});assert.equal(vendor.data.user.vendor.approval,'APPROVED');assert.equal(vendor.data.user.role,'MERCH_VENDOR');const print=await request('/auth/login','POST',{email:emails[2],password:pass});assert.equal(print.data.user.role,'PRINT_VENDOR');assert.equal(print.data.user.vendor.approval,'APPROVED');
    assert.equal((await request('/users/me','PATCH',{name:'Fixture updated'},b.cookie)).data.user.name,'Fixture updated');assert.equal((await request('/auth/forgot-password','POST',{email:emails[0]})).status,200);const reset=await mailToken(emails[0],'RESET_PASSWORD');assert.equal((await request('/auth/reset-password','POST',{token:reset,password:'New-fixture-password-2026'})).status,200);assert.equal((await request('/auth/me','GET',undefined,b.cookie)).status,401);const fresh=await request('/auth/login','POST',{email:emails[0],password:'New-fixture-password-2026'});assert.equal(fresh.status,200);assert.equal((await request('/auth/logout','POST',{},fresh.cookie)).status,200);assert.equal((await request('/auth/me','GET',undefined,fresh.cookie)).status,401);
  }finally{try{if(server)await new Promise<void>((res,rej)=>server!.close(e=>e?rej(e):res()));await db.user.deleteMany({where:{email:{in:emails}}});assert.equal(await db.user.count({where:{email:{in:emails}}}),0);for(const file of await readdir(outbox).catch(()=>[] as string[])){if(!file.endsWith('.json'))continue;const path=resolve(outbox,file);let data;try{data=JSON.parse(await readFile(path,'utf8'))}catch{continue}if(emails.includes(data.email))await unlink(path)}console.log('PASS fixture cleanup')}finally{await disconnect()}}
})
