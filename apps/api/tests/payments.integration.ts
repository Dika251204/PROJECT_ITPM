import { fixtureJpeg } from './fixtures'
import 'dotenv/config'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { Server } from 'node:http'
import { Router } from 'express'
import { database, disconnect } from '../src/db'
import { createApp } from '../src/app'
import { authRouter } from '../src/modules/auth/routes'
import { hashPassword } from '../src/modules/auth/security'
import { marketplaceRouter } from '../src/modules/marketplace/routes'
import { commerceRouter, expireOrders } from '../src/modules/commerce/routes'
test('Sprint 3B real MySQL payment isolation, shipping, proof verification, commission, expiry and cleanup',async()=>{
 const url=new URL(process.env.DATABASE_URL||'mysql://invalid/invalid');assert.equal(url.pathname,'/pusat_mercis_uinma_test_innodb');assert.ok(['127.0.0.1','localhost'].includes(url.hostname));assert.notEqual(process.env.NODE_ENV,'production');
 const db=database(),ids=Array.from({length:5},()=>randomUUID()),shops=[randomUUID(),randomUUID()],products=[randomUUID(),randomUUID()],variants=[randomUUID(),randomUUID()],run=randomUUID().slice(0,12),emails=ids.map((_,i)=>`payment-${i}-${run}@fixture.invalid`),password='Fixture-password-2026';let server:Server|undefined;const originalRate=process.env.COMMISSION_BPS;process.env.COMMISSION_BPS='500';
 try{const passwordHash=await hashPassword(password);for(let i=0;i<5;i++){await db.user.create({data:{id:ids[i],name:'Commerce fixture '+i,email:emails[i],passwordHash,emailVerifiedAt:new Date(),role:i<2?'MERCH_VENDOR':'BUYER',...(i<2?{vendor:{create:{id:shops[i],name:'Fixture shop '+run,address:'Fixture campus address',phone:'08000000000',approval:'APPROVED'}}}:{campus:{create:{identityType:'NIM',identityNumber:run+'-'+i,approval:i===4?'PENDING':'APPROVED'}}})}})}const category=await db.category.findFirstOrThrow();for(let i=0;i<2;i++)await db.product.create({data:{id:products[i],vendorId:shops[i],categoryId:category.id,name:'Fixture product '+run,description:'Fixture merchandise',variants:{create:{id:variants[i],name:'Standar',price:25000,stock:i===0?2:1}}}});
 server=createApp(()=>db.appSetting.count(),Router().use(authRouter(database)).use(marketplaceRouter(database)).use(commerceRouter(database))).listen(0,'127.0.0.1');await once(server,'listening');const a=server.address();assert.ok(a&&typeof a!=='string');const base=`http://127.0.0.1:${a.port}/api/v1`;
 async function req(path:string,method='GET',body?:unknown,cookie?:string){const r=await fetch(base+path,{method,headers:{origin:'http://127.0.0.1:5173',...(method==='GET'?{}:{'Content-Type':'application/json'}),...(cookie?{cookie}:{})},...(method==='GET'?{}:{body:JSON.stringify(body??{})})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]||''}}
 const cookies:string[]=[];for(const email of emails){const l=await req('/auth/login','POST',{email,password});assert.equal(l.status,200);cookies.push(l.cookie)}const [vendor,other,buyer,second,pending]=cookies;
 const item='/cart/items/'+variants[0],zoneId=randomUUID(),jpeg='data:image/jpeg;base64,AAAA';
 assert.equal((await req('/vendor/checkout-settings','PUT',{bankInstructions:'Bank fixture, rekening dummy',qrisInstructions:'',qrisImage:null},vendor)).status,200);
 assert.equal((await req('/vendor/delivery-zones/'+zoneId,'PUT',{name:'Zona fixture',fee:5000,active:true},vendor)).status,200);
 assert.equal((await req('/vendor/delivery-zones/'+zoneId,'PUT',{name:'Zona lain',fee:0,active:true},other)).status,404);
 const options=await req('/checkout/options/'+shops[0],'GET',undefined,buyer);assert.equal(options.status,200);assert.ok(options.data.methods.includes('BANK_TRANSFER'));assert.equal(options.data.zones[0].fee,5000);
 assert.equal((await req(item,'PUT',{quantity:1},buyer)).status,200);
 const checkout={vendorId:shops[0],requestKey:randomUUID(),expectedTotal:30000,items:[{variantId:variants[0],price:25000,quantity:1}],paymentMethod:'BANK_TRANSFER',fulfillment:'DELIVERY',zoneId,deliveryAddress:'Alamat fixture kampus'};
 assert.equal((await req('/checkout','POST',{...checkout,expectedTotal:25000},buyer)).status,409);
 const created=await req('/checkout','POST',checkout,buyer);assert.equal(created.status,201,JSON.stringify(created.data));const o=created.data.order,id=o.id;assert.equal(o.shippingFee,5000);assert.equal(o.subtotal,25000);assert.equal(o.total,30000);assert.equal(o.commissionBps,500);assert.equal(o.commissionAmount,0);assert.equal((await req('/checkout','POST',checkout,buyer)).data.order.id,id);
 assert.equal((await req('/orders/'+id+'/payment','GET',undefined,second)).status,404);assert.equal((await req('/orders/'+id+'/payment','GET',undefined,other)).status,404);assert.equal((await req('/orders/'+id+'/payment','GET',undefined,buyer)).data.instructions,'Bank fixture, rekening dummy');
 const status='/vendor/orders/'+id+'/status',proof='/orders/'+id+'/payment/proof',review='/vendor/orders/'+id+'/payment';
 assert.equal((await req(status,'PATCH',{status:'CONFIRMED'},vendor)).status,409);
 // Real decodable JPEG fixture.
 const image=fixtureJpeg;
 assert.equal((await req(proof,'PUT',{image:jpeg},buyer)).status,400);assert.equal((await req(proof,'PUT',{image},second)).status,404);assert.equal((await req(proof,'PUT',{image},buyer)).status,200);
 assert.equal((await req('/orders/'+id+'/cancel','PATCH',{},buyer)).status,409);await expireOrders(db,new Date(Date.now()+48*3600000),id);assert.equal((await db.order.findUniqueOrThrow({where:{id}})).status,'PENDING');
 const first=(await db.orderPayment.findUniqueOrThrow({where:{orderId:id}})).proofRevision;assert.ok(first);assert.equal((await req(review,'PATCH',{approve:false,reason:'Fixture belum cocok',proofRevision:first},vendor)).status,200);assert.equal((await req(proof,'PUT',{image},buyer)).status,200);const latest=(await db.orderPayment.findUniqueOrThrow({where:{orderId:id}})).proofRevision;assert.ok(latest&&first!==latest);assert.equal((await req(review,'PATCH',{approve:true,proofRevision:first},vendor)).status,409);assert.equal((await req(review,'PATCH',{approve:true,proofRevision:latest},other)).status,404);assert.equal((await req(review,'PATCH',{approve:true,proofRevision:latest},vendor)).status,200);assert.equal(await db.paymentSubmission.count({where:{orderId:id}}),2);
 assert.equal((await req('/orders/'+id+'/cancel','PATCH',{},buyer)).status,409);assert.equal((await req(status,'PATCH',{status:'CONFIRMED'},vendor)).status,200);assert.equal((await req(status,'PATCH',{status:'READY'},vendor)).status,200);const done=await req(status,'PATCH',{status:'COMPLETED'},vendor);assert.equal(done.status,200);assert.equal(done.data.order.commissionAmount,1250);assert.equal(done.data.order.paymentStatus,'PAID');assert.equal((await req('/orders/'+id+'/payment','GET',undefined,buyer)).data.instructions,'');
 assert.equal((await req(item,'PUT',{quantity:1},buyer)).status,200);const pendingOrder=await req('/checkout','POST',{vendorId:shops[0],requestKey:randomUUID(),expectedTotal:25000,items:[{variantId:variants[0],price:25000,quantity:1}]},buyer);assert.equal(pendingOrder.status,201);const pendingId=pendingOrder.data.order.id;assert.equal((await db.productVariant.findUniqueOrThrow({where:{id:variants[0]}})).stock,0);await expireOrders(db,new Date(Date.now()+48*3600000),pendingId);await expireOrders(db,new Date(Date.now()+48*3600000),pendingId);assert.equal((await db.order.findUniqueOrThrow({where:{id:pendingId}})).status,'CANCELLED');assert.equal((await db.productVariant.findUniqueOrThrow({where:{id:variants[0]}})).stock,1);
 }finally{try{if(server)await new Promise<void>((resolve,reject)=>server!.close(e=>e?reject(e):resolve()));await db.cartItem.deleteMany({where:{buyerId:{in:ids}}});await db.order.deleteMany({where:{buyerId:{in:ids}}});await db.inventoryMovement.deleteMany({where:{variantId:{in:variants}}});await db.productVariant.deleteMany({where:{id:{in:variants}}});await db.product.deleteMany({where:{id:{in:products}}});await db.user.deleteMany({where:{id:{in:ids}}});assert.equal(await db.user.count({where:{id:{in:ids}}}),0);console.log('PASS payment fixture cleanup')}finally{if(originalRate===undefined)delete process.env.COMMISSION_BPS;else process.env.COMMISSION_BPS=originalRate;await disconnect()}}
})
