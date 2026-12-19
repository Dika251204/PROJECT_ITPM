import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../src/app'
async function request(path:string, check:()=>Promise<unknown>){const server=createApp(check).listen(0,'127.0.0.1');await once(server,'listening');try{const addr=server.address();if(!addr||typeof addr==='string')throw Error('server');const res=await fetch(`http://127.0.0.1:${addr.port}${path}`);return {status:res.status,body:await res.json()}}finally{await new Promise<void>((resolve,reject)=>server.close(e=>e?reject(e):resolve()))}}
test('health is available independently of database',async()=>{const r=await request('/api/v1/health',async()=>{throw Error('offline')});assert.equal(r.status,200);assert.equal(r.body.ok,true)})
test('readiness succeeds only if database check succeeds',async()=>{const r=await request('/api/v1/ready',async()=>1);assert.equal(r.status,200);assert.equal(r.body.database,'connected')})
test('readiness failure hides internal errors',async()=>{const r=await request('/api/v1/ready',async()=>{throw Error('secret')});assert.equal(r.status,503);assert.equal(r.body.database,'unavailable');assert.ok(!JSON.stringify(r.body).includes('secret'))})
test('unknown path is 404',async()=>{assert.equal((await request('/missing',async()=>1)).status,404)})
