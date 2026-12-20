import 'dotenv/config'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import type {Server} from 'node:http'
import {Router} from 'express'
import {PDFDocument} from 'pdf-lib'
import {database,disconnect} from '../src/db'
import {createApp} from '../src/app'
import {hashToken,token} from '../src/modules/auth/security'
import {authRouter} from '../src/modules/auth/routes'
import {marketplaceRouter} from '../src/modules/marketplace/routes'
import {commerceRouter} from '../src/modules/commerce/routes'
import {printRouter} from '../src/modules/print/routes'
import {businessRouter} from '../src/modules/business/routes'
import {promoRouter} from '../src/modules/promo/routes'
import {operationsRouter} from '../src/modules/operations/routes'
test('Sprint 6B real MySQL voucher isolation, quota, cancellation, snapshot commission, print, invoices and cleanup',async()=>{
 const url=new URL(process.env.DATABASE_URL||'mysql://invalid/invalid');assert.equal(url.pathname,'/pusat_mercis_uinma_test_innodb');assert.ok(['localhost','127.0.0.1'].includes(url.hostname));assert.notEqual(process.env.NODE_ENV,'production')
 const db=database(),ids=Array.from({length:7},()=>randomUUID()),shops=[randomUUID(),randomUUID(),randomUUID()],p=randomUUID(),v=randomUUID(),p2=randomUUID(),v2=randomUUID(),service=randomUUID(),run=randomUUID().slice(0,12)
 const roles=['BUYER','BUYER','MERCH_VENDOR','MERCH_VENDOR','PRINT_VENDOR','BUYER','ADMIN'] as const
 let server:Server|undefined
 const previous=await db.appSetting.findUnique({where:{key:"commission_bps"}})
 try{
  const cookies:string[]=[]
  for(let i=0;i<roles.length;i++){const raw=token(),role=roles[i];await db.user.create({data:{id:ids[i],name:'Business fixture '+i,email:'business-'+i+'-'+run+'@fixture.invalid',passwordHash:'fixture-no-login',role,emailVerifiedAt:new Date(),...(role==='BUYER'?{campus:{create:{identityType:'NIM',identityNumber:run+'-'+i,approval:i===5?'PENDING':'APPROVED'}}}:role!=='ADMIN'?{vendor:{create:{id:shops[i-2],name:'Business shop '+i,address:'Fixture campus location',phone:'08000000000',approval:'APPROVED'}}}:{}),sessions:{create:{tokenHash:hashToken(raw),expiresAt:new Date(Date.now()+600000)}}}});cookies.push('mercis_session='+raw)}
  const [buyer,other,merch,otherVendor,printer,pending,admin]=cookies
  const cat=await db.category.findFirstOrThrow()
  for(const [id,variantId,vendorId] of [[p,v,shops[0]],[p2,v2,shops[1]]])await db.product.create({data:{id,vendorId,categoryId:cat.id,name:'Business fixture '+id.slice(0,6),description:'Fixture only',variants:{create:{id:variantId,name:'Standar',price:10000,stock:20}}}})
  await db.printService.create({data:{id:service,vendorId:shops[2],name:'Fixture print',paper:'A4',pricePerPage:500,bindingFee:2000,active:true}})
  server=createApp(()=>db.appSetting.count(),Router().use(authRouter(database)).use(marketplaceRouter(database)).use(commerceRouter(database)).use(printRouter(database)).use(businessRouter(database)).use(operationsRouter(database)).use(promoRouter(database))).listen(0,'127.0.0.1')
  await once(server,'listening');const a=server.address();assert.ok(a&&typeof a!=='string');const base='http://127.0.0.1:'+a.port+'/api/v1'
  async function req(path:string,method='GET',body?:unknown,cookie?:string){
   const r=await fetch(base+path,{method,headers:{origin:'http://127.0.0.1:5173',...(method==='GET'?{}:{'Content-Type':'application/json'}),...(cookie?{cookie}:{})},...(method==='GET'?{}:{body:JSON.stringify(body??{})})});const result={status:r.status,data:await r.json(),cache:r.headers.get('cache-control')};if(result.status===500)console.error('Unexpected response',method,path,result.data);return result
  }
  const route='/vendor/vouchers',adminRate='/admin/commission'
  const terms={code:'HEMAT',kind:'FIXED',amount:2000,minSubtotal:10000,maxUses:2}
  assert.equal((await req(route,'POST',terms,buyer)).status,403)
  assert.equal((await req(route,'POST',terms,pending)).status,403)
  assert.equal((await req(adminRate,'PUT',{bps:500},merch)).status,403)
  assert.equal((await req(adminRate,'PUT',{bps:500},admin)).status,200)
  assert.equal((await req('/vendor/commission','GET',undefined,merch)).data.bps,500)
  assert.equal((await req(route,'POST',terms,merch)).status,201)
  assert.equal((await req(route,'POST',terms,merch)).status,409)
  const promo=(await req(route,'GET',undefined,merch)).data.items[0]
  assert.equal(promo.code,'HEMAT')
  assert.equal((await req(route,'GET',undefined,otherVendor)).data.items.length,0)
  assert.equal((await req(route+'/'+promo.id,'PATCH',{active:false},otherVendor)).status,404)
  async function put(cookie:string,variantId=v,quantity=2){assert.equal((await req('/cart/items/'+variantId,'PUT',{quantity},cookie)).status,200)}
  const items=[{variantId:v,quantity:2,price:10000}]
  const checkout=(code='HEMAT',discount=2000)=>({vendorId:shops[0],items,requestKey:randomUUID(),expectedTotal:20000-discount,voucherCode:code,expectedDiscount:discount})
  await put(buyer);await put(other)
  await put(buyer,v2)
  assert.equal((await req('/checkout/discount','POST',{vendorId:shops[1],items:[{variantId:v2,quantity:2,price:10000}],voucherCode:'HEMAT'},buyer)).status,409)
  const q=await req('/checkout/discount','POST',{vendorId:shops[0],items,voucherCode:'hemat'},buyer)
  assert.equal(q.status,200,JSON.stringify(q.data));assert.equal(q.data.discountAmount,2000)
  assert.equal((await req('/checkout','POST',checkout('HEMAT',1999),buyer)).status,409)
  assert.equal((await db.productVariant.findUniqueOrThrow({where:{id:v}})).stock,20)
  const attempt=checkout(),order=await req('/checkout','POST',attempt,buyer)
  assert.equal(order.status,201,JSON.stringify(order.data))
  const id=order.data.order.id
  assert.equal(order.data.order.discountAmount,2000);assert.equal(order.data.order.commissionBps,500);assert.equal(order.data.order.total,18000)
  assert.equal((await req(route+'/'+promo.id,'PATCH',{active:false},merch)).status,200)
  assert.equal((await req('/checkout','POST',attempt,buyer)).status,200)
  assert.equal((await req('/checkout','POST',{...attempt,voucherCode:'OTHER'},buyer)).status,409)
  assert.equal((await req(route+'/'+promo.id,'PATCH',{active:true},merch)).status,200)
  await put(buyer)
  assert.equal((await req('/checkout','POST',checkout(),buyer)).status,409)
  const otherOrder=await req('/checkout','POST',checkout(),other)
  assert.equal(otherOrder.status,201,JSON.stringify(otherOrder.data))
  assert.equal((await req(route,'GET',undefined,merch)).data.items[0].used,2)
  assert.equal((await req('/orders/'+otherOrder.data.order.id+'/cancel','PATCH',{},other)).status,200)
  assert.equal((await req(route,'GET',undefined,merch)).data.items[0].used,1)
  await put(other)
  const replacement=await req('/checkout','POST',checkout(),other)
  assert.equal(replacement.status,201,JSON.stringify(replacement.data))
  assert.equal((await req(adminRate,'PUT',{bps:1000},admin)).status,200)
  const status='/vendor/orders/'+id+'/status'
  for(const state of ['CONFIRMED','READY','COMPLETED'])assert.equal((await req(status,'PATCH',{status:state,cashReceived:true},merch)).status,200)
  assert.equal((await db.order.findUniqueOrThrow({where:{id}})).commissionAmount,900)
  const invoice=await req('/orders/'+id+'/invoice','GET',undefined,buyer)
  assert.equal(invoice.status,200);assert.equal(invoice.data.invoice.discountAmount,2000);assert.equal(invoice.data.invoice.voucherCode,'HEMAT');assert.equal(invoice.data.invoice.commission,null)
  const dash=await req('/operations/dashboard','GET',undefined,merch)
  assert.equal(dash.status,200,JSON.stringify(dash.data));assert.equal(dash.data.completed[0].net,17100);assert.equal(dash.data.completed[0].discount,2000)
  const buyerDash=await req('/operations/dashboard','GET',undefined,buyer);assert.equal(buyerDash.data.completed[0].net,null);assert.equal(buyerDash.data.completed[0].commission,0)
  assert.equal((await req(route,'POST',{...terms,code:'PRINT20',kind:'PERCENT',amount:20,minSubtotal:1000},printer)).status,201)
  const printTerms={serviceId:service,pages:1,copies:2,binding:true,voucherCode:'PRINT20'}
  const quote=await req('/print/quote','POST',printTerms,buyer)
  assert.equal(quote.status,200,JSON.stringify(quote.data));assert.equal(quote.data.total,4000);assert.equal(quote.data.discountAmount,1000)
  const pdf=await PDFDocument.create();pdf.addPage()
  const print=await req('/print/orders','POST',{...printTerms,requestKey:randomUUID(),expectedTotal:4000,expectedDiscount:1000,filename:'fixture.pdf',pdf:Buffer.from(await pdf.save()).toString('base64')},buyer)
  assert.equal(print.status,201,JSON.stringify(print.data))
  const pid=print.data.id,printStatus='/print/vendor/orders/'+pid+'/status'
  for(const state of ['CONFIRMED','READY','COMPLETED'])assert.equal((await req(printStatus,'PATCH',{status:state,verifiedPages:1,cashReceived:true},printer)).status,200)
  const po=await db.order.findUniqueOrThrow({where:{id:pid}});assert.equal(po.commissionBps,1000);assert.equal(po.commissionAmount,400)
  const pi=await req('/orders/'+pid+'/invoice','GET',undefined,printer);assert.equal(pi.data.invoice.discountAmount,1000);assert.equal(pi.data.invoice.total,4000)
  // Separate code with one remaining slot. Both buyers have independent carts.
  assert.equal((await req(route,'POST',{...terms,code:'LAST',maxUses:1},merch)).status,201)
  await put(other)
  const concurrent=await Promise.all([req('/checkout','POST',checkout('LAST'),buyer),req('/checkout','POST',checkout('LAST'),other)])
  assert.deepEqual(concurrent.map(x=>x.status).sort(),[201,409],JSON.stringify(concurrent))
  assert.equal(await db.order.count({where:{vendorId:shops[0],voucherCode:'LAST',status:{not:'CANCELLED'}}}),1)
  assert.equal((await req(route,'POST',{...terms,code:'EXPIRED',expiresAt:new Date(Date.now()+60000).toISOString()},merch)).status,201)
  await db.voucher.update({where:{vendorId_code:{vendorId:shops[0],code:'EXPIRED'}},data:{expiresAt:new Date(Date.now()-1000)}})
  const loser=concurrent[0].status===409?buyer:other
  assert.equal((await req('/checkout/discount','POST',{vendorId:shops[0],items,voucherCode:'EXPIRED'},loser)).status,409)
 }finally{try{
   if(server)await new Promise<void>((resolve,reject)=>server!.close(e=>e?reject(e):resolve()))
   if(previous)await db.appSetting.upsert({where:{key:previous.key},create:previous,update:{value:previous.value,updatedAt:previous.updatedAt}})
   else await db.appSetting.deleteMany({where:{key:'commission_bps'}})
   await db.cartItem.deleteMany({where:{buyerId:{in:ids}}});await db.order.deleteMany({where:{buyerId:{in:ids}}})
   await db.inventoryMovement.deleteMany({where:{variantId:{in:[v,v2]}}});await db.productVariant.deleteMany({where:{id:{in:[v,v2]}}})
   await db.product.deleteMany({where:{id:{in:[p,p2]}}});await db.user.deleteMany({where:{id:{in:ids}}})
   assert.equal(await db.user.count({where:{id:{in:ids}}}),0)
   assert.equal(await db.voucher.count({where:{vendorId:{in:shops}}}),0)
   console.log('PASS Sprint 6B fixture cleanup')
 }finally{await disconnect()}}
})
