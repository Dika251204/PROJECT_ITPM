import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {Router} from 'express'
import {createApp} from '../src/app'
import {dbConnection,runtimeConfig} from '../src/modules/shared/runtime'
import {allowedAppOrigins,localAppOrigin,mailConfig} from '../src/modules/auth/mail'
import {assertLocalDemo,assertNotDemo} from '../src/modules/shared/demo-policy'
import {imageData} from '../src/modules/marketplace/validation'
import {readFile} from 'node:fs/promises'

const prod={NODE_ENV:'production',APP_ORIGIN:'https://mercis.example',SMTP_HOST:'smtp.example',SMTP_PORT:'587',SMTP_USER:'sender',SMTP_PASSWORD:'fixture',SMTP_FROM:'sender@example.invalid',DATABASE_URL:'mysql://mercis:fixture@127.0.0.1:3306/mercis'}
test('release requires real HTTPS origin, mail configuration and non-root production DB',async()=>{
 const root=await mkdtemp(join(tmpdir(),'mercis-runtime-'))
 try{
  await writeFile(join(root,'index.html'),'<title>Mercis</title>')
  assert.equal(runtimeConfig(prod,root).webRoot,root)
  assert.throws(()=>runtimeConfig({...prod,APP_ORIGIN:'http://mercis.example'},root))
  assert.throws(()=>runtimeConfig({...prod,SMTP_PASSWORD:''},root))
  assert.throws(()=>runtimeConfig({...prod,DATABASE_URL:'mysql://root:x@localhost/mercis'},root))
  assert.throws(()=>runtimeConfig({...prod,DATABASE_URL:'mysql://mercis:@localhost/mercis'},root))
  assert.throws(()=>runtimeConfig({...prod,DATABASE_URL:'mysql://mercis:x@localhost/mercis_test'},root))
  assert.throws(()=>runtimeConfig({...prod,SERVE_WEB:'0'},root))
  assert.throws(()=>runtimeConfig(prod,join(root,'missing')))
  assert.throws(()=>runtimeConfig({...prod,PORT:'0'},root))
  assert.equal(runtimeConfig({...prod,TRUST_PROXY:'loopback'},root).trustProxy,'loopback')
  assert.throws(()=>runtimeConfig({...prod,HOST:'0.0.0.0',TRUST_PROXY:'loopback'},root))
 }finally{await rm(root,{recursive:true,force:true})}
})
test('MySQL connection preserves local use and requires verified TLS for remote production',()=>{
 assert.equal(dbConnection({DATABASE_URL:'mysql://root:@127.0.0.1:3306/pusat_mercis_uinma_innodb'}).password,'')
 assert.equal(dbConnection({DATABASE_URL:'mysql://u:p%40%3A@localhost/mercis'}).password,'p@:')
 const remote={...prod,DATABASE_URL:'mysql://mercis:fixture@database.example/mercis'}
 assert.throws(()=>dbConnection(remote))
 assert.deepEqual(dbConnection({...remote,DB_TLS:'1'}).ssl,{rejectUnauthorized:true})
 assert.throws(()=>dbConnection({...remote,DB_TLS:'ignore'}))
})
test('local release email and origin use loopback app; foreign origins are excluded',()=>{
 const local={SERVE_WEB:'1',APP_ORIGIN:'http://127.0.0.1:3001',HOST:'127.0.0.1'}
 assert.equal(localAppOrigin(local),'http://127.0.0.1:3001')
 assert.equal(mailConfig(local).origin,'http://127.0.0.1:3001')
 assert.ok(allowedAppOrigins(local).includes('http://127.0.0.1:3001'))
 assert.ok(!allowedAppOrigins(local).includes('https://evil.example'))
 assert.deepEqual(allowedAppOrigins(prod),['https://mercis.example'])
 assert.throws(()=>localAppOrigin({APP_ORIGIN:'http://evil.example'}))
})
test('local demo fixture cannot be created in test, remote or production databases',async()=>{
 assert.doesNotThrow(()=>assertLocalDemo('127.0.0.1','pusat_mercis_uinma_innodb',{}))
 assert.throws(()=>assertLocalDemo('db.example','pusat_mercis_uinma_innodb',{}))
 assert.throws(()=>assertLocalDemo('localhost','pusat_mercis_uinma_test_innodb',{}))
 assert.throws(()=>assertLocalDemo('localhost','pusat_mercis_uinma_innodb',{NODE_ENV:'production'}))
 assert.throws(()=>assertNotDemo(true,{key:'local_demo_fixture_v1'}))
 assert.doesNotThrow(()=>assertNotDemo(false,{key:'local_demo_fixture_v1'}))
 const jpeg=await readFile(new URL('../fixtures/demo-payment.jpg',import.meta.url))
 assert.ok(imageData('data:image/jpeg;base64,'+jpeg.toString('base64')).length>0)
})
test('single-origin release serves SPA routes, immutable assets and private API responses',async()=>{
 const root=await mkdtemp(join(tmpdir(),'mercis-static-'))
 await mkdir(join(root,'assets'));await mkdir(join(root,'images'))
 await writeFile(join(root,'index.html'),'<html><title>Mercis fixture</title></html>')
 await writeFile(join(root,'assets','main-abc.js'),'console.log("fixture")')
 await writeFile(join(root,'images','hero.webp'),'image fixture')
 await writeFile(join(root,'.env'),'secret fixture')
 const router=Router().get('/fixture',(_req,res)=>res.json({ok:true}))
 const server=createApp(async()=>1,router,{webRoot:root,production:false}).listen(0,'127.0.0.1')
 try{
  await once(server,'listening');const addr=server.address();assert.ok(addr&&typeof addr!=='string')
  const base='http://127.0.0.1:'+addr.port,html={headers:{Accept:'text/html'}}
  for(const pathname of ['/','/katalog/product-id','/dashboard/print/pesanan','/reset-password']){
   const response=await fetch(base+pathname,html);assert.equal(response.status,200);assert.match(await response.text(),/Mercis fixture/);assert.match(response.headers.get('cache-control')||'',/no-store/);assert.equal(response.headers.get('strict-transport-security'),null)
  }
  const asset=await fetch(base+'/assets/main-abc.js');assert.equal(asset.status,200);assert.match(asset.headers.get('cache-control')||'',/immutable/)
  const image=await fetch(base+'/images/hero.webp');assert.equal(image.status,200)
  const api=await fetch(base+'/api/v1/fixture');assert.equal(api.status,200);assert.match(api.headers.get('cache-control')||'',/no-store/);assert.equal((await api.json()).ok,true)
  for(const p of ['/api/v1/not-an-endpoint','/assets/missing.js','/.env','/images/missing.webp']){const r=await fetch(base+p,html);assert.equal(r.status,404,p);assert.doesNotMatch(await r.text(),/Mercis fixture|secret fixture/)}
  const method=await fetch(base+'/katalog',{method:'POST',headers:{Accept:'text/html'}});assert.equal(method.status,404)
 }finally{await new Promise<void>(r=>server.close(()=>r()));await rm(root,{recursive:true,force:true})}
})
