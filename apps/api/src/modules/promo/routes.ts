import {Router,type Request} from 'express'
import {randomUUID} from 'node:crypto'
import type {PrismaClient,Prisma} from '../../generated/prisma/client'
import {origin,sessionUser} from '../auth/routes'
import {audit} from '../operations/events'
import {fail,number,bool,text} from '../marketplace/validation'
import {pageOptions,paged} from '../shared/pagination'
import {isTransactionConflict} from '../shared/transaction-conflict'
import {voucherInput} from './policy'
import {currentCommissionRate} from './service'
export function promoRouter(db:()=>PrismaClient){
 const r=Router();r.use(origin)
 async function vendor(req:Request){const u=await sessionUser(db,req);if(!u.emailVerifiedAt||!u.vendor||u.vendor.approval!=='APPROVED'||!['MERCH_VENDOR','PRINT_VENDOR'].includes(u.role))return fail(403,'Vendor harus disetujui dan terverifikasi');return u.vendor}
 async function admin(req:Request){const u=await sessionUser(db,req);if(u.role!=='ADMIN'||!u.emailVerifiedAt)return fail(403,'Akses administrator diperlukan');return u}
 async function change<T>(fn:(tx:Prisma.TransactionClient)=>Promise<T>){try{return await db().$transaction(fn,{isolationLevel:'Serializable',timeout:15000})}catch(e){if(isTransactionConflict(e))return fail(409,'Kode sudah digunakan atau data berubah. Muat ulang.');throw e}}
 r.get('/vendor/vouchers',async(req,res)=>{const shop=await vendor(req),p=pageOptions(req.query.page);const result=paged(await db().voucher.findMany({where:{vendorId:shop.id},orderBy:[{createdAt:'desc'},{id:'desc'}],skip:p.skip,take:p.take}),p);const grouped=await db().order.groupBy({by:['voucherId'],where:{voucherId:{in:result.items.map(x=>x.id)},status:{not:'CANCELLED'}},_count:{_all:true}}),map=new Map(grouped.map(g=>[g.voucherId,g._count._all]));res.json({ok:true,...result,items:result.items.map(x=>({...x,used:map.get(x.id)??0}))})})
 r.post('/vendor/vouchers',async(req,res)=>{const shop=await vendor(req),data=voucherInput(req.body??{});await change(async tx=>{await tx.$queryRaw`SELECT id FROM vendors WHERE id=${shop.id} FOR UPDATE`;if(await tx.voucher.count({where:{vendorId:shop.id}})>=100)return fail(409,'Maksimal 100 voucher per toko');await tx.voucher.create({data:{id:randomUUID(),vendorId:shop.id,...data}})});res.status(201).json({ok:true})})
 r.patch('/vendor/vouchers/:id',async(req,res)=>{const shop=await vendor(req),id=text(req.params.id,36,36,'ID voucher'),active=bool(req.body?.active,'Status');await change(async tx=>{const result=await tx.voucher.updateMany({where:{id,vendorId:shop.id},data:{active}});if(!result.count)return fail(404,'Voucher tidak ditemukan')});res.json({ok:true})})
 r.get('/admin/commission',async(req,res)=>{await admin(req);res.json({ok:true,bps:await currentCommissionRate(db()),configured:!!await db().appSetting.findUnique({where:{key:'commission_bps'}})})})
 r.put('/admin/commission',async(req,res)=>{const u=await admin(req),bps=number(req.body?.bps,0,10000,'Tarif komisi');await change(async tx=>{await tx.appSetting.upsert({where:{key:'commission_bps'},create:{key:'commission_bps',value:String(bps)},update:{value:String(bps)}});await audit(tx,u.id,'COMMISSION_RATE','commission_bps',String(bps))});res.json({ok:true,bps})})
 r.get('/vendor/commission',async(req,res)=>{await vendor(req);res.json({ok:true,bps:await currentCommissionRate(db())})})
 return r
}
