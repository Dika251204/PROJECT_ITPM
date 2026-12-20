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
test('Sprint 6A real MySQL wishlist, verified reviews, private printable invoices and cleanup',async()=>{
 const url=new URL(process.env.DATABASE_URL||'mysql://invalid/invalid');assert.equal(url.pathname,'/pusat_mercis_uinma_test_innodb');assert.ok(['localhost','127.0.0.1'].includes(url.hostname));assert.notEqual(process.env.NODE_ENV,'production')
 const db=database(),ids=Array.from({length:7},()=>randomUUID()),shops=[randomUUID(),randomUUID(),randomUUID()],p=randomUUID(),v=randomUUID(),p2=randomUUID(),v2=randomUUID(),service=randomUUID(),run=randomUUID().slice(0,12)
 const roles=['BUYER','BUYER','MERCH_VENDOR','MERCH_VENDOR','PRINT_VENDOR','BUYER','ADMIN'] as const
 let server:Server|undefined
 try{
  const cookies:string[]=[]
  for(let i=0;i<roles.length;i++){const raw=token(),role=roles[i];await db.user.create({data:{id:ids[i],name:'Business fixture '+i,email:'business-'+i+'-'+run+'@fixture.invalid',passwordHash:'fixture-no-login',role,emailVerifiedAt:new Date(),...(role==='BUYER'?{campus:{create:{identityType:'NIM',identityNumber:run+'-'+i,approval:i===5?'PENDING':'APPROVED'}}}:role!=='ADMIN'?{vendor:{create:{id:shops[i-2],name:'Business shop '+i,address:'Fixture campus location',phone:'08000000000',approval:'APPROVED'}}}:{}),sessions:{create:{tokenHash:hashToken(raw),expiresAt:new Date(Date.now()+600000)}}}});cookies.push('mercis_session='+raw)}
  const [buyer,other,merch,otherVendor,printer,pending,admin]=cookies
  const cat=await db.category.findFirstOrThrow()
  for(const [id,variantId,vendorId] of [[p,v,shops[0]],[p2,v2,shops[1]]])await db.product.create({data:{id,vendorId,categoryId:cat.id,name:'Business fixture '+id.slice(0,6),description:'Fixture only',variants:{create:{id:variantId,name:'Standar',price:10000,stock:5}}}})
  await db.printService.create({data:{id:service,vendorId:shops[2],name:'Fixture print',paper:'A4',pricePerPage:500,bindingFee:2000,active:true}})
  server=createApp(()=>db.appSetting.count(),Router().use(authRouter(database)).use(marketplaceRouter(database)).use(commerceRouter(database)).use(printRouter(database)).use(businessRouter(database))).listen(0,'127.0.0.1')
  await once(server,'listening');const a=server.address();assert.ok(a&&typeof a!=='string');const base='http://127.0.0.1:'+a.port+'/api/v1'
  async function req(path:string,method='GET',body?:unknown,cookie?:string){
   const r=await fetch(base+path,{method,headers:{origin:'http://127.0.0.1:5173',...(method==='GET'?{}:{'Content-Type':'application/json'}),...(cookie?{cookie}:{})},...(method==='GET'?{}:{body:JSON.stringify(body??{})})});return {status:r.status,data:await r.json(),cache:r.headers.get('cache-control')}
  }
  const w='/wishlist/'+p
  assert.equal((await req(w,'PUT',{})).status,401)
  assert.equal((await req(w,'PUT',{},pending)).status,403)
  assert.equal((await req(w,'PUT',{},merch)).status,403)
  assert.equal((await req(w,'PUT',{},buyer)).status,200)
  assert.equal((await req(w,'PUT',{},buyer)).status,200)
  assert.equal(await db.wishlistItem.count({where:{buyerId:ids[0]}}),1)
  assert.equal((await req('/wishlist','GET',undefined,buyer)).data.items[0].product.id,p)
  assert.equal((await req('/wishlist','GET',undefined,other)).data.items.length,0)
  await db.product.update({where:{id:p},data:{active:false}})
  assert.equal((await req('/wishlist','GET',undefined,buyer)).data.items[0].product,null)
  assert.equal((await req('/wishlist/'+p,'DELETE',{},buyer)).status,200)
  await db.product.update({where:{id:p},data:{active:true}})
  assert.equal((await req(w,'PUT',{},buyer)).status,200)
  assert.equal((await req(w,'DELETE',{},other)).status,200)
  assert.equal((await req(w,'GET',undefined,buyer)).data.saved,true)
  assert.equal((await req('/products/'+p+'/reviews')).data.summary.count,0)
  assert.equal((await req('/cart/items/'+v,'PUT',{quantity:2},buyer)).status,200)
  const made=await req('/checkout','POST',{vendorId:shops[0],expectedTotal:20000,items:[{variantId:v,price:10000,quantity:2}],requestKey:randomUUID()},buyer);assert.equal(made.status,201,JSON.stringify(made.data));const id=made.data.order.id,review='/orders/'+id+'/reviews',invoice='/orders/'+id+'/invoice'
  assert.equal((await req(review+'/'+p,'PUT',{rating:5,comment:'Fixture'},buyer)).status,409)
  assert.equal((await req(invoice,'GET',undefined,buyer)).status,409)
  const st='/vendor/orders/'+id+'/status'
  for(const status of ['CONFIRMED','READY','COMPLETED'])assert.equal((await req(st,'PATCH',{status,cashReceived:true},merch)).status,200)
  assert.equal((await req(review,'GET',undefined,other)).status,404)
  assert.equal((await req(review+'/'+p,'PUT',{rating:5,comment:''},other)).status,404)
  assert.equal((await req(review+'/'+p2,'PUT',{rating:5,comment:''},buyer)).status,404)
  assert.equal((await req(review+'/'+p,'PUT',{rating:6},buyer)).status,400)
  assert.equal((await req(review+'/'+p,'PUT',{rating:4,comment:'Baik'},buyer)).status,200)
  assert.equal((await req(review+'/'+p,'PUT',{rating:5,comment:'Sangat baik'},buyer)).status,200)
  assert.equal(await db.productReview.count({where:{orderId:id}}),1)
  const publicResult=await req('/products/'+p+'/reviews');assert.equal(publicResult.data.summary.average,5);assert.equal(publicResult.data.summary.count,1);assert.equal(publicResult.data.items[0].orderId,undefined);assert.equal(publicResult.data.items[0].buyerId,undefined)
  assert.equal((await req(review,'GET',undefined,buyer)).data.targets[0].review.rating,5)
  assert.equal((await req(invoice,'GET',undefined,other)).status,404)
  assert.equal((await req(invoice,'GET',undefined,otherVendor)).status,404)
  assert.equal((await req(invoice,'GET',undefined,admin)).status,403)
  const inv=await req(invoice,'GET',undefined,buyer);assert.equal(inv.status,200);assert.equal(inv.data.invoice.total,20000);assert.equal(inv.data.invoice.lines[0].total,20000);assert.equal(inv.data.invoice.commission,null);assert.match(inv.cache||'',/no-store/);assert.equal((await req(invoice,'GET',undefined,merch)).status,200)
  const pdf=await PDFDocument.create();pdf.addPage()
  const print=await req('/print/orders','POST',{serviceId:service,requestKey:randomUUID(),pages:1,copies:2,binding:true,expectedTotal:5000,filename:'fixture.pdf',pdf:Buffer.from(await pdf.save()).toString('base64')},buyer);assert.equal(print.status,201,JSON.stringify(print.data))
  const pid=print.data.id,printStatus='/print/vendor/orders/'+pid+'/status',printReview='/orders/'+pid+'/reviews/'+service
  assert.equal((await req(printReview,'PUT',{rating:5},buyer)).status,409)
  assert.equal((await req(printStatus,'PATCH',{status:'CONFIRMED',verifiedPages:1},printer)).status,200)
  assert.equal((await req(printStatus,'PATCH',{status:'READY'},printer)).status,200)
  assert.equal((await req(printStatus,'PATCH',{status:'COMPLETED',cashReceived:true},printer)).status,200)
  assert.equal((await req(printReview,'PUT',{rating:4,comment:'Cetak rapi'},buyer)).status,200)
  assert.equal((await req(printReview,'PUT',{rating:4,comment:'Perbarui'},buyer)).status,200)
  assert.equal(await db.printReview.count({where:{orderId:pid}}),1)
  const pr=await req('/print/services/'+service+'/reviews');assert.equal(pr.data.summary.average,4);assert.equal(pr.data.items[0].orderId,undefined)
  const pi=await req('/orders/'+pid+'/invoice','GET',undefined,printer);assert.equal(pi.status,200);assert.equal(pi.data.invoice.total,5000);assert.equal(pi.data.invoice.lines.reduce((n:number,x:{total:number})=>n+x.total,0),5000)
  await db.product.update({where:{id:p},data:{moderated:true}})
  assert.equal((await req('/products/'+p+'/reviews')).status,404)
 }finally{try{if(server)await new Promise<void>((resolve,reject)=>server!.close(e=>e?reject(e):resolve()));await db.cartItem.deleteMany({where:{buyerId:{in:ids}}});await db.order.deleteMany({where:{buyerId:{in:ids}}});await db.inventoryMovement.deleteMany({where:{variantId:{in:[v,v2]}}});await db.productVariant.deleteMany({where:{id:{in:[v,v2]}}});await db.product.deleteMany({where:{id:{in:[p,p2]}}});await db.user.deleteMany({where:{id:{in:ids}}});assert.equal(await db.user.count({where:{id:{in:ids}}}),0);assert.equal(await db.wishlistItem.count({where:{buyerId:{in:ids}}}),0);assert.equal(await db.productReview.count({where:{productId:{in:[p,p2]}}}),0);assert.equal(await db.printReview.count({where:{serviceId:service}}),0);console.log('PASS Sprint 6A fixture cleanup')}finally{await disconnect()}}
})
