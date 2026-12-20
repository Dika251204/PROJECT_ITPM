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
import { token, hashToken } from '../src/modules/auth/security'
import { marketplaceRouter } from '../src/modules/marketplace/routes'
import { commerceRouter } from '../src/modules/commerce/routes'
import { operationsRouter } from '../src/modules/operations/routes'

test('Sprint 5 local MySQL dashboard, notifications, order chat, ticket and audit access control',async()=>{
  const url=new URL(process.env.DATABASE_URL||'mysql://invalid/invalid')
  assert.equal(url.pathname,'/pusat_mercis_uinma_test_innodb')
  assert.ok(['127.0.0.1','localhost'].includes(url.hostname))
  assert.notEqual(process.env.NODE_ENV,'production')
  const db=database(),ids=Array.from({length:6},()=>randomUUID()),shops=[randomUUID(),randomUUID()],run=randomUUID().slice(0,12)
  const productId=randomUUID(),variantId=randomUUID()
  let server:Server|undefined
  try{
    const cookies:string[]=[]
    for(let i=0;i<ids.length;i++){
      const role=i<2?'MERCH_VENDOR':i===5?'ADMIN':'BUYER',raw=token()
      await db.user.create({data:{id:ids[i],name:'Operations fixture '+i,email:'ops-'+i+'-'+run+'@fixture.invalid',passwordHash:'fixture-no-login',role,emailVerifiedAt:new Date(),...(i<2?{vendor:{create:{id:shops[i],name:'Operations shop '+i,address:'Fixture campus address',phone:'08000000000',approval:'APPROVED'}}}:i<5?{campus:{create:{identityType:'NIM',identityNumber:run+'-'+i,approval:i===4?'PENDING':'APPROVED'}}}:{}),sessions:{create:{tokenHash:hashToken(raw),expiresAt:new Date(Date.now()+600000)}}}})
      cookies.push('mercis_session='+raw)
    }
    // Confirm actual database enforcement (not only application-level checks).
    const orphanId=randomUUID()
    await assert.rejects(db.notification.create({data:{id:orphanId,userId:randomUUID(),title:'Invalid fixture',body:'Missing recipient'}}))
    assert.equal(await db.notification.count({where:{id:orphanId}}),0)
    const rollbackId=randomUUID()
    await assert.rejects(db.$transaction(async tx=>{await tx.notification.create({data:{id:rollbackId,userId:ids[2],title:'Rollback fixture',body:'This insert must roll back'}});throw Error('rollback fixture')}),/rollback fixture/)
    assert.equal(await db.notification.count({where:{id:rollbackId}}),0)
    const [vendor,other,buyer,second,pending,admin]=cookies
    const cat=await db.category.findFirstOrThrow()
    await db.product.create({data:{id:productId,vendorId:shops[0],categoryId:cat.id,name:'Operations test product',description:'Fixture only',variants:{create:{id:variantId,name:'Standar',price:10000,stock:10}}}})
    server=createApp(()=>db.appSetting.count(),Router().use(authRouter(database)).use(marketplaceRouter(database)).use(commerceRouter(database)).use(operationsRouter(database))).listen(0,'127.0.0.1')
    await once(server,'listening');const addr=server.address();assert.ok(addr&&typeof addr!=='string')
    const base='http://127.0.0.1:'+addr.port+'/api/v1'
    async function req(path:string,method='GET',body?:unknown,cookie?:string,origin='http://127.0.0.1:5173'){
      const r=await fetch(base+path,{method,headers:{origin,...(cookie?{cookie}:{}),...(method==='GET'?{}:{'Content-Type':'application/json'})},...(method==='GET'?{}:{body:JSON.stringify(body??{})})})
      return {status:r.status,data:await r.json()}
    }
    const ops='/operations'
    assert.equal((await req(ops+'/dashboard')).status,401)
    assert.equal((await req(ops+'/dashboard','GET',undefined,pending)).status,403)
    assert.equal((await req('/cart/items/'+variantId,'PUT',{quantity:2},buyer)).status,200)
    const checkout={vendorId:shops[0],requestKey:randomUUID(),expectedTotal:20000,items:[{variantId,price:10000,quantity:2}]}
    const made=await req('/checkout','POST',checkout,buyer);assert.equal(made.status,201)
    const id=made.data.order.id
    assert.equal((await req('/checkout','POST',checkout,buyer)).status,200)
    assert.equal(await db.notification.count({where:{userId:ids[0],orderId:id,title:'Pesanan baru'}}),1)
    assert.equal((await req('/orders?id='+id,'GET',undefined,buyer)).data.orders[0].id,id);assert.equal((await req('/orders?id='+id,'GET',undefined,second)).data.orders.length,0);
    const conversation=ops+'/conversations/'+id+'/messages'
    assert.equal((await req(ops+'/conversations','GET',undefined,buyer)).data.orders[0].id,id)
    assert.equal((await req(ops+'/conversations','GET',undefined,other)).data.total,0)
    assert.equal((await req(conversation,'GET',undefined,other)).status,404)
    assert.equal((await req(conversation,'POST',{body:'Unauthorized'},second)).status,404)
    assert.equal((await req(conversation,'GET',undefined,admin)).status,403)
    assert.equal((await req(conversation,'POST',{body:'Unauthorized'},pending)).status,403)
    assert.equal((await req(conversation,'POST',{body:'  '},buyer)).status,400)
    assert.equal((await req(conversation,'POST',{body:'Origin'},buyer,'https://untrusted.invalid')).status,403)
    assert.equal((await req(conversation,'POST',{body:'Kapan dapat diambil?'},buyer)).status,201)
    assert.equal((await req(conversation,'POST',{body:'Setelah kami konfirmasi.'},vendor)).status,201)
    const chat=await req(conversation,'GET',undefined,buyer)
    assert.equal(chat.data.total,2);assert.equal(chat.data.messages[0].senderId,ids[2])
    assert.equal(chat.data.messages[1].senderId,ids[0])
    assert.equal(chat.data.messages[1].sender.passwordHash,undefined)
    const unread=await req(ops+'/notifications','GET',undefined,vendor)
    assert.equal(unread.data.unread,2)
    const noticeId=unread.data.items[0].id
    assert.equal((await req(ops+'/notifications/'+noticeId+'/read','PATCH',{},buyer)).status,404)
    assert.equal((await req(ops+'/notifications/'+noticeId+'/read','PATCH',{},vendor)).status,200)
    assert.equal((await req(ops+'/notifications/count','GET',undefined,vendor)).data.unread,1)
    assert.equal((await req(ops+'/notifications/read-all','PATCH',{},vendor)).status,200)
    assert.equal((await req(ops+'/notifications/count','GET',undefined,vendor)).data.unread,0)
    const status='/vendor/orders/'+id+'/status'
    for(const s of ['CONFIRMED','READY','COMPLETED'])assert.equal((await req(status,'PATCH',{status:s,cashReceived:true},vendor)).status,200)
    assert.equal(await db.notification.count({where:{userId:ids[2],orderId:id,title:'Status pesanan berubah'}}),3)
    const dash=await req(ops+'/dashboard','GET',undefined,vendor)
    assert.equal(dash.data.completed[0].subtotal,20000)
    assert.equal(dash.data.groups[0].status,'COMPLETED')
    assert.equal((await req(ops+'/dashboard','GET',undefined,other)).data.completed.length,0)
    assert.equal((await req(ops+'/dashboard','GET',undefined,buyer)).data.completed[0].total,20000)
    assert.equal((await req(ops+'/dashboard','GET',undefined,admin)).status,200)
    const ticket={subject:'Kendala pengambilan',body:'Mohon bantuan terkait pesanan fixture.',orderId:id}
    assert.equal((await req(ops+'/tickets','POST',ticket,second)).status,404)
    const opened=await req(ops+'/tickets','POST',ticket,buyer);assert.equal(opened.status,201)
    const tid=opened.data.id
    const resolution=ops+'/tickets/'+tid+'/resolve'
    assert.equal((await req(ops+'/tickets','GET',undefined,second)).data.total,0)
    assert.equal((await req(ops+'/tickets','GET',undefined,buyer)).data.tickets[0].id,tid)
    assert.equal((await req(resolution,'PATCH',{response:'Sudah kami tangani.'},buyer)).status,403)
    assert.equal((await req(resolution,'PATCH',{response:'Sudah kami tangani.'},admin)).status,200)
    assert.equal((await req(resolution,'PATCH',{response:'Sudah kami tangani.'},admin)).status,409)
    assert.equal((await req(ops+'/tickets?status=RESOLVED','GET',undefined,buyer)).data.tickets[0].response,'Sudah kami tangani.')
    assert.equal(await db.notification.count({where:{userId:ids[2],ticketId:tid}}),2)
    assert.equal((await req('/admin/applications/'+ids[4],'PATCH',{approval:'APPROVED'},admin)).status,200)
    assert.equal((await req('/admin/products/'+productId+'/moderation','PATCH',{moderated:true,reason:'Fixture moderation'},admin)).status,200)
    assert.equal((await req(ops+'/audit','GET',undefined,vendor)).status,403)
    assert.equal((await req(ops+'/audit','GET',undefined,admin)).status,200)
    const audit=await db.auditEntry.findMany({where:{actorId:ids[5]}})
    assert.deepEqual(audit.map(a=>a.action).sort(),['ACCOUNT_REVIEW','PRODUCT_MODERATION','TICKET_RESOLVED'])
  }finally{
    try{
      if(server)await new Promise<void>((resolve,reject)=>server!.close(e=>e?reject(e):resolve()))
      await db.cartItem.deleteMany({where:{buyerId:{in:ids}}})
      await db.order.deleteMany({where:{buyerId:{in:ids}}})
      await db.inventoryMovement.deleteMany({where:{variantId}})
      await db.productVariant.deleteMany({where:{id:variantId}})
      await db.product.deleteMany({where:{id:productId}})
      await db.user.deleteMany({where:{id:{in:ids}}})
      assert.equal(await db.user.count({where:{id:{in:ids}}}),0)
      assert.equal(await db.notification.count({where:{userId:{in:ids}}}),0)
      assert.equal(await db.auditEntry.count({where:{actorId:{in:ids}}}),0)
      console.log('PASS operations fixture cleanup')
    }finally{await disconnect()}
  }
})
