import { Router, type Request } from 'express'
import { randomUUID } from 'node:crypto'
import type { Prisma, PrismaClient } from '../../generated/prisma/client'
import { origin, sessionUser } from '../auth/routes'
import { fail, text } from '../marketplace/validation'
import { audit, notify } from './events'

type Actor = Awaited<ReturnType<typeof sessionUser>>
type ScopeActor = Pick<Actor,'id'|'role'|'emailVerifiedAt'> & {campus:{approval:string}|null;vendor:{id:string;approval:string}|null}
export function isApproved(u:ScopeActor){
  return Boolean(u.emailVerifiedAt && (u.role==='ADMIN'||(u.role==='BUYER'?u.campus?.approval==='APPROVED':u.vendor?.approval==='APPROVED')))
}
export function orderScope(u:ScopeActor):Prisma.OrderWhereInput {
  if(!isApproved(u)) return fail(403,'Verifikasi akun dan persetujuan diperlukan')
  if(u.role==='BUYER') return {buyerId:u.id}
  if((u.role==='MERCH_VENDOR'||u.role==='PRINT_VENDOR')&&u.vendor) return {vendorId:u.vendor.id,kind:u.role==='MERCH_VENDOR'?'MERCHANDISE':'PRINT'}
  return fail(403,'Akses peserta pesanan diperlukan')
}
function pageOf(v:unknown){
  if(v===undefined)return 1
  if(typeof v!=='string'||!/^\d{1,5}$/.test(v)||Number(v)<1)return fail(400,'Halaman tidak valid')
  return Number(v)
}
const pageSize=50
const sort=[{createdAt:'desc' as const},{id:'desc' as const}]
const orderSelect={id:true,kind:true,status:true,vendorName:true,buyer:{select:{name:true}},buyerId:true,vendor:{select:{userId:true}},createdAt:true} as const
const messageSelect={id:true,senderId:true,body:true,createdAt:true,sender:{select:{name:true}}} as const
export function operationsRouter(db:()=>PrismaClient){
  const r=Router()
  r.use(origin)
  const user=(req:Request)=>sessionUser(db,req)
  async function verified(req:Request){
    const u=await user(req)
    if(!u.emailVerifiedAt)return fail(403,'Verifikasi email diperlukan')
    return u
  }
  async function admin(req:Request){
    const u=await verified(req)
    if(u.role!=='ADMIN')return fail(403,'Akses administrator diperlukan')
    return u
  }
  const findOrder=async(tx:Prisma.TransactionClient,u:Actor,id:string)=>{
    const o=await tx.order.findFirst({where:{id,...orderScope(u)},select:orderSelect})
    if(!o)return fail(404,'Pesanan tidak ditemukan')
    return o
  }
  r.get('/operations/dashboard',async(req,res)=>{
    const u=await verified(req)
    const where:Prisma.OrderWhereInput=u.role==='ADMIN'?{}:orderScope(u)
    const d=db()
    const [groups,completed,unread,openTickets]=await Promise.all([
      d.order.groupBy({by:['kind','status'],where,_count:{_all:true}}),
      d.order.groupBy({by:['kind'],where:{...where,status:'COMPLETED',paymentStatus:'PAID'},_count:{_all:true},_sum:{subtotal:true,total:true,shippingFee:true,discountAmount:true,commissionAmount:true}}),
      d.notification.count({where:{userId:u.id,readAt:null}}),
      d.supportTicket.count({where:{status:'OPEN',...(u.role==='ADMIN'?{}:{userId:u.id})}})
    ])
    const account=u.role==='ADMIN'?{
      buyers:await d.user.count({where:{role:'BUYER',active:true}}),
      merchandiseVendors:await d.vendor.count({where:{approval:'APPROVED',user:{role:'MERCH_VENDOR',active:true,emailVerifiedAt:{not:null}}}}),
      printVendors:await d.vendor.count({where:{approval:'APPROVED',user:{role:'PRINT_VENDOR',active:true,emailVerifiedAt:{not:null}}}}),
      pendingApplications:await d.user.count({where:{active:true,emailVerifiedAt:{not:null},OR:[{campus:{approval:'PENDING'}},{vendor:{approval:'PENDING'}}]}})
    }:null
    res.json({ok:true,groups:groups.map(g=>({kind:g.kind,status:g.status,count:g._count._all})),completed:completed.map(c=>({kind:c.kind,count:c._count._all,subtotal:c._sum.subtotal??0,total:c._sum.total??0,shipping:c._sum.shippingFee??0,discount:c._sum.discountAmount??0,commission:u.role==='BUYER'?0:c._sum.commissionAmount??0,net:u.role==='MERCH_VENDOR'||u.role==='PRINT_VENDOR'?(c._sum.total??0)-(c._sum.commissionAmount??0):null})),unread,openTickets,account})
  })
  r.get('/operations/notifications',async(req,res)=>{
    const u=await user(req),page=pageOf(req.query.page)
    const where={userId:u.id}
    const [items,total,unread]=await Promise.all([
      db().notification.findMany({where,orderBy:sort,skip:(page-1)*pageSize,take:pageSize,select:{id:true,title:true,body:true,readAt:true,createdAt:true,orderId:true,ticketId:true,order:{select:{kind:true}}}}),
      db().notification.count({where}),db().notification.count({where:{...where,readAt:null}})
    ])
    res.json({ok:true,items,total,unread,page,pageSize})
  })
  r.get('/operations/notifications/count',async(req,res)=>{
    const u=await user(req)
    res.json({ok:true,unread:await db().notification.count({where:{userId:u.id,readAt:null}})})
  })
  r.patch('/operations/notifications/read-all',async(req,res)=>{
    const u=await user(req)
    await db().notification.updateMany({where:{userId:u.id,readAt:null},data:{readAt:new Date()}})
    res.json({ok:true})
  })
  r.patch('/operations/notifications/:id/read',async(req,res)=>{
    const u=await user(req)
    const result=await db().notification.updateMany({where:{id:String(req.params.id),userId:u.id},data:{readAt:new Date()}})
    if(!result.count)return fail(404,'Notifikasi tidak ditemukan')
    res.json({ok:true})
  })
  r.get('/operations/conversations',async(req,res)=>{
    const u=await verified(req),page=pageOf(req.query.page),where=orderScope(u)
    const [orders,total]=await Promise.all([
      db().order.findMany({where,orderBy:sort,skip:(page-1)*pageSize,take:pageSize,select:{...orderSelect,messages:{orderBy:sort,take:1,select:messageSelect}}}),
      db().order.count({where})
    ])
    res.json({ok:true,orders:orders.map(o=>({id:o.id,kind:o.kind,status:o.status,createdAt:o.createdAt,partner:u.role==='BUYER'?o.vendorName:o.buyer.name,last:o.messages[0]??null})),page,pageSize,total})
  })
  r.get('/operations/conversations/:id/messages',async(req,res)=>{
    const u=await verified(req),id=String(req.params.id),page=pageOf(req.query.page)
    const o=await findOrder(db(),u,id)
    const [messages,total]=await Promise.all([
      db().orderMessage.findMany({where:{orderId:id},orderBy:sort,skip:(page-1)*pageSize,take:pageSize,select:messageSelect}),
      db().orderMessage.count({where:{orderId:id}})
    ])
    res.json({ok:true,order:{id:o.id,kind:o.kind,status:o.status,partner:u.role==='BUYER'?o.vendorName:o.buyer.name},messages:messages.reverse(),total,page,pageSize})
  })
  r.post('/operations/conversations/:id/messages',async(req,res)=>{
    const u=await verified(req),id=String(req.params.id),body=text(req.body?.body,1,1000,'Pesan')
    const message=await db().$transaction(async tx=>{
      const o=await findOrder(tx,u,id)
      // Serialize sends per order before checking the short-window rate limit.
      await tx.$queryRaw`SELECT id FROM orders WHERE id=${id} FOR UPDATE`
      if(await tx.orderMessage.count({where:{orderId:id,senderId:u.id,createdAt:{gte:new Date(Date.now()-60000)}}})>=15)return fail(429,'Terlalu banyak pesan. Tunggu satu menit.')
      const m=await tx.orderMessage.create({data:{id:randomUUID(),orderId:id,senderId:u.id,body},select:messageSelect})
      await notify(tx,u.role==='BUYER'?o.vendor.userId:o.buyerId,'Pesan baru','Ada pesan baru terkait pesanan Anda.',{orderId:id})
      return m
    },{isolationLevel:'ReadCommitted'})
    res.status(201).json({ok:true,message})
  })
  r.get('/operations/tickets',async(req,res)=>{
    const u=await verified(req),page=pageOf(req.query.page)
    const where:Prisma.SupportTicketWhereInput=u.role==='ADMIN'?{}:{userId:u.id};if(req.query.id!==undefined){where.id=text(req.query.id,36,36,'ID pengaduan')}
    if(req.query.status!==undefined){
      if(req.query.status!=='OPEN'&&req.query.status!=='RESOLVED')return fail(400,'Status tidak valid')
      where.status=req.query.status
    }
    const [tickets,total]=await Promise.all([
      db().supportTicket.findMany({where,orderBy:sort,skip:(page-1)*pageSize,take:pageSize,select:{id:true,orderId:true,subject:true,body:true,status:true,response:true,resolvedAt:true,createdAt:true,user:{select:{name:true,role:true}}}}),
      db().supportTicket.count({where})
    ])
    res.json({ok:true,tickets,total,page,pageSize})
  })
  r.post('/operations/tickets',async(req,res)=>{
    const u=await verified(req)
    if(u.role==='ADMIN')return fail(403,'Administrator menangani pengaduan dari pengguna')
    const subject=text(req.body?.subject,3,120,'Subjek'),body=text(req.body?.body,10,2000,'Pengaduan')
    const orderId=req.body?.orderId?text(req.body.orderId,1,36,'Pesanan'):null
    const id=randomUUID()
    await db().$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM users WHERE id=${u.id} FOR UPDATE`
      if(orderId)await findOrder(tx,u,orderId)
      if(await tx.supportTicket.count({where:{userId:u.id,status:'OPEN'}})>=5)return fail(409,'Maksimal 5 pengaduan terbuka. Tunggu tanggapan administrator.')
      await tx.supportTicket.create({data:{id,userId:u.id,orderId,subject,body}})
      // Requester gets acknowledgement; admins see open tickets on their dashboard.
      await notify(tx,u.id,'Pengaduan diterima','Administrator akan meninjau pengaduan Anda.',{ticketId:id})
    },{isolationLevel:'ReadCommitted'})
    res.status(201).json({ok:true,id})
  })
  r.patch('/operations/tickets/:id/resolve',async(req,res)=>{
    const u=await admin(req),id=String(req.params.id),response=text(req.body?.response,5,2000,'Tanggapan')
    await db().$transaction(async tx=>{
      const t=await tx.supportTicket.findUnique({where:{id},select:{userId:true}})
      if(!t)return fail(404,'Pengaduan tidak ditemukan')
      const result=await tx.supportTicket.updateMany({where:{id,status:'OPEN'},data:{status:'RESOLVED',response,resolvedAt:new Date()}})
      if(!result.count)return fail(409,'Pengaduan sudah diselesaikan')
      await notify(tx,t.userId,'Pengaduan ditanggapi','Administrator telah memberikan tanggapan.',{ticketId:id})
      await audit(tx,u.id,'TICKET_RESOLVED',id,'Pengaduan diselesaikan')
    })
    res.json({ok:true})
  })
  r.get('/operations/audit',async(req,res)=>{
    await admin(req)
    const page=pageOf(req.query.page)
    const [entries,total]=await Promise.all([
      db().auditEntry.findMany({orderBy:sort,skip:(page-1)*pageSize,take:pageSize,select:{id:true,action:true,detail:true,targetId:true,createdAt:true,actor:{select:{name:true}}}}),
      db().auditEntry.count()
    ])
    res.json({ok:true,entries,total,page,pageSize})
  })
  return r
}
