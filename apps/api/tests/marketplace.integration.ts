import { fixtureJpeg } from './fixtures'
import 'dotenv/config'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import { Router } from 'express'
import { database,disconnect } from '../src/db'
import { createApp } from '../src/app'
import { authRouter } from '../src/modules/auth/routes'
import { hashPassword } from '../src/modules/auth/security'
import { marketplaceRouter } from '../src/modules/marketplace/routes'
test('Sprint 2 real MySQL marketplace visibility, owner isolation, stock, photo, moderation and cleanup',async()=>{
 const url=new URL(process.env.DATABASE_URL||'mysql://invalid/invalid');assert.equal(url.pathname,'/pusat_mercis_uinma_test_innodb');assert.ok(['127.0.0.1','localhost'].includes(url.hostname));assert.notEqual(process.env.NODE_ENV,'production');
 const db=database(),run=randomUUID().slice(0,12),password='Fixture-password-2026',roles=['MERCH_VENDOR','MERCH_VENDOR','PRINT_VENDOR','MERCH_VENDOR','BUYER','ADMIN'] as const,ids=roles.map(()=>randomUUID()),vendorIds=roles.slice(0,4).map(()=>randomUUID()),emails=roles.map((_,i)=>`market-${i}-${run}@fixture.invalid`);let server:Server|undefined;
 try{
  const passwordHash=await hashPassword(password);for(let i=0;i<roles.length;i++){await db.user.create({data:{id:ids[i],name:'Market fixture '+i,email:emails[i],role:roles[i],passwordHash,emailVerifiedAt:new Date(),...(i<4?{vendor:{create:{id:vendorIds[i],name:'Fixture shop '+run+' '+i,address:'Fixture campus address',phone:'08000000000',approval:i===3?'PENDING':'APPROVED'}}}:{})}})}
  server=createApp(()=>db.appSetting.count(),Router().use(authRouter(database)).use(marketplaceRouter(database))).listen(0,'127.0.0.1');await once(server,'listening');const a=server.address();assert.ok(a&&typeof a!=='string');const base=`http://127.0.0.1:${a.port}/api/v1`;
  async function req(path:string,method='GET',body?:unknown,cookie?:string,origin='http://127.0.0.1:5173'){const r=await fetch(base+path,{method,headers:{origin,...(method==='GET'?{}:{'Content-Type':'application/json'}),...(cookie?{cookie}:{})},...(method==='GET'?{}:{body:JSON.stringify(body??{})})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]||''}}
  const cookies:string[]=[];for(const email of emails){const login=await req('/auth/login','POST',{email,password});assert.equal(login.status,200);cookies.push(login.cookie)}const [owner,other,print,pending,buyer,admin]=cookies;
  assert.equal((await req('/vendor/me','PATCH',{name:'Fixture updated '+run,address:'Fixture updated campus',phone:'08000000000',description:'Fixture description'},owner)).status,200);
  const cats=await req('/categories');assert.equal(cats.status,200);assert.ok(cats.data.categories.length>=6);const product={name:'Fixture product '+run,description:'Fixture merchandise',categoryId:cats.data.categories[0].id,active:true,variant:{name:'Standar',price:25000,stock:5,active:true}};
  for(const cookie of [print,pending,buyer,admin])assert.equal((await req('/vendor/products','POST',product,cookie)).status,403);assert.equal((await req('/vendor/products','POST',product)).status,401);assert.equal((await req('/vendor/products','POST',product,owner,'https://invalid.example')).status,403);
  assert.equal((await req('/vendor/products','POST',{...product,variant:{...product.variant,stock:-1}},owner)).status,400);
  const created=await req('/vendor/products','POST',product,owner);assert.equal(created.status,201);const id=created.data.id,publicPath='/products/'+id,ownerPath='/vendor/products/'+id;assert.equal((await req(publicPath)).status,200);assert.equal((await req('/products?q='+run)).data.products.length,1);assert.equal((await req('/products?category='+product.categoryId+'&vendor='+vendorIds[0])).data.products.length,1);
  assert.equal((await req(ownerPath,'PATCH',product,other)).status,404);assert.equal((await req(ownerPath,'GET',undefined,other)).status,404);
  const v=(await req(ownerPath,'GET',undefined,owner)).data.product.variants[0];assert.equal((await req(ownerPath+'/variants/'+v.id,'PATCH',{...product.variant,stock:8,version:v.version},owner)).status,200);assert.equal((await req(ownerPath+'/variants/'+v.id,'PATCH',{...product.variant,stock:9,version:v.version},owner)).status,409);assert.equal(await db.inventoryMovement.count({where:{variantId:v.id}}),2);assert.equal((await req(publicPath)).data.product.variants[0].stock,8);
  assert.equal((await req(ownerPath+'/variants','POST',{...product.variant,name:'Besar',stock:2},owner)).status,201);assert.equal((await req(ownerPath+'/variants','POST',product.variant,owner)).status,409);
  assert.equal((await req(ownerPath+'/image','PUT',{image:'data:image/svg+xml;base64,AAAA'},owner)).status,400);assert.equal((await req(ownerPath+'/image','PUT',{image:fixtureJpeg},owner)).status,200);const image=await fetch(base+publicPath+'/image');assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/jpeg');await image.arrayBuffer();
  assert.equal((await req('/admin/products/'+id+'/moderation','PATCH',{moderated:true,reason:'Fixture moderation'},buyer)).status,403);assert.equal((await req('/admin/products/'+id+'/moderation','PATCH',{moderated:true,reason:'Fixture moderation'},admin)).status,200);assert.equal((await req(publicPath)).status,404);assert.equal((await fetch(base+publicPath+'/image')).status,404);assert.equal((await req(ownerPath,'PATCH',product,owner)).status,200);assert.equal((await req(publicPath)).status,404);assert.equal((await req('/admin/products/'+id+'/moderation','PATCH',{moderated:false},admin)).status,200);assert.equal((await req(publicPath)).status,200);assert.equal((await req(ownerPath,'PATCH',{...product,active:false},owner)).status,200);assert.equal((await req(publicPath)).status,404);
  assert.equal((await req(ownerPath+'/image','DELETE',{},owner)).status,200);
 }finally{try{if(server)await new Promise<void>((res,rej)=>server!.close(e=>e?rej(e):res()));await db.inventoryMovement.deleteMany({where:{variant:{product:{vendorId:{in:vendorIds}}}}});await db.productVariant.deleteMany({where:{product:{vendorId:{in:vendorIds}}}});await db.product.deleteMany({where:{vendorId:{in:vendorIds}}});await db.user.deleteMany({where:{id:{in:ids}}});assert.equal(await db.user.count({where:{id:{in:ids}}}),0);console.log('PASS marketplace fixture cleanup')}finally{await disconnect()}}
})
