import {Router,type Request} from 'express'
import {randomUUID} from 'node:crypto'
import type {Prisma,PrismaClient} from '../../generated/prisma/client'
import {origin,sessionUser} from '../auth/routes'
import {fail,text} from '../marketplace/validation'
import {orderScope} from '../operations/routes'
import {pageOptions,paged} from '../shared/pagination'
import {isTransactionConflict} from '../shared/transaction-conflict'
import {fulfilled,reviewInput,receiptNumber,reviewSummary} from './policy'
const visibleVendor={approval:'APPROVED',user:{active:true,emailVerifiedAt:{not:null}}} as const
const visibleProduct={active:true,moderated:false,vendor:{...visibleVendor,user:{...visibleVendor.user,role:'MERCH_VENDOR'}},variants:{some:{active:true}}} as const
const visibleService={active:true,vendor:{...visibleVendor,user:{...visibleVendor.user,role:'PRINT_VENDOR'}}} as const
const productSelect={id:true,name:true,vendor:{select:{name:true}},image:{select:{productId:true}},variants:{where:{active:true},select:{price:true,stock:true},orderBy:{price:'asc'}}} as const
const publicReview={rating:true,comment:true,createdAt:true,updatedAt:true} as const
const eligible={status:'COMPLETED',paymentStatus:'PAID'} as const
const identifier=(v:unknown)=>{const id=text(v,36,36,'ID');if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return fail(400,'ID tidak valid');return id.toLowerCase()}
export function businessRouter(db:()=>PrismaClient){
 const r=Router();r.use(origin)
 async function buyer(req:Request){const u=await sessionUser(db,req);if(u.role!=='BUYER'||!u.emailVerifiedAt||u.campus?.approval!=='APPROVED')return fail(403,'Akun pembeli harus terverifikasi dan disetujui');return u}
 async function change<T>(fn:(tx:Prisma.TransactionClient)=>Promise<T>){try{return await db().$transaction(fn,{isolationLevel:'Serializable',timeout:15000})}catch(e){if(isTransactionConflict(e))return fail(409,'Data berubah. Muat ulang dan coba lagi.');throw e}}
 r.get('/wishlist',async(req,res)=>{const u=await buyer(req),p=pageOptions(req.query.page),result=paged(await db().wishlistItem.findMany({where:{buyerId:u.id},orderBy:[{createdAt:'desc'},{productId:'asc'}],skip:p.skip,take:p.take,select:{productId:true,createdAt:true}}),p)
  const visible=await db().product.findMany({where:{id:{in:result.items.map(x=>x.productId)},...visibleProduct},select:productSelect}),map=new Map(visible.map(v=>[v.id,v]))
  res.set('Cache-Control','private, no-store').json({ok:true,...result,items:result.items.map(x=>({...x,product:map.get(x.productId)??null}))})
 })
 r.get('/wishlist/:id',async(req,res)=>{const u=await buyer(req),id=identifier(req.params.id);res.set('Cache-Control','private, no-store').json({ok:true,saved:!!await db().wishlistItem.findUnique({where:{buyerId_productId:{buyerId:u.id,productId:id}}})})})
 r.put('/wishlist/:id',async(req,res)=>{const u=await buyer(req),id=identifier(req.params.id);await change(async tx=>{await tx.$queryRaw`SELECT id FROM users WHERE id=${u.id} FOR UPDATE`;if(!await tx.product.findFirst({where:{id,...visibleProduct},select:{id:true}}))return fail(404,'Produk tidak tersedia');const where={buyerId_productId:{buyerId:u.id,productId:id}};if(await tx.wishlistItem.findUnique({where}))return;if(await tx.wishlistItem.count({where:{buyerId:u.id}})>=200)return fail(409,'Wishlist maksimal 200 produk');await tx.wishlistItem.create({data:{buyerId:u.id,productId:id}})});res.json({ok:true,saved:true})})
 r.delete('/wishlist/:id',async(req,res)=>{const u=await buyer(req),id=identifier(req.params.id);await db().wishlistItem.deleteMany({where:{buyerId:u.id,productId:id}});res.json({ok:true,saved:false})})
 r.get('/products/:id/reviews',async(req,res)=>{const id=identifier(req.params.id),p=pageOptions(req.query.page);const product=await db().product.findFirst({where:{id,...visibleProduct},select:{name:true}});if(!product)return fail(404,'Produk tidak tersedia');const where={productId:id,order:eligible};const [list,stats]=await Promise.all([db().productReview.findMany({where,orderBy:[{createdAt:'desc'},{id:'asc'}],skip:p.skip,take:p.take,select:publicReview}),db().productReview.aggregate({where,_avg:{rating:true},_count:{_all:true}})]);res.json({ok:true,name:product.name,...paged(list,p),summary:reviewSummary(stats._count._all,stats._avg.rating)})})
 r.get('/print/services/:id/reviews',async(req,res)=>{const id=identifier(req.params.id),p=pageOptions(req.query.page);const service=await db().printService.findFirst({where:{id,...visibleService},select:{name:true}});if(!service)return fail(404,'Layanan tidak tersedia');const where={serviceId:id,order:eligible};const [list,stats]=await Promise.all([db().printReview.findMany({where,orderBy:[{createdAt:'desc'},{orderId:'asc'}],skip:p.skip,take:p.take,select:publicReview}),db().printReview.aggregate({where,_avg:{rating:true},_count:{_all:true}})]);res.json({ok:true,name:service.name,...paged(list,p),summary:reviewSummary(stats._count._all,stats._avg.rating)})})
 async function reviewOrder(tx:Prisma.TransactionClient,orderId:string,buyerId:string){
  const o=await tx.order.findFirst({where:{id:orderId,buyerId},select:{kind:true,status:true,paymentStatus:true,vendorId:true,items:{select:{productName:true,variant:{select:{productId:true}}}},printDetail:{select:{serviceId:true,serviceName:true}},productReviews:{select:{productId:true,rating:true,comment:true}},printReview:{select:{rating:true,comment:true}}}})
  if(!o)return fail(404,'Pesanan tidak ditemukan')
  if(!fulfilled(o.status,o.paymentStatus))return fail(409,'Ulasan hanya untuk pesanan selesai dan lunas')
  return o
 }
 r.get('/orders/:id/reviews',async(req,res)=>{const u=await buyer(req),id=identifier(req.params.id),o=await reviewOrder(db(),id,u.id)
  const targets=o.kind==='PRINT'&&o.printDetail?[{id:o.printDetail.serviceId,name:o.printDetail.serviceName,review:o.printReview}]:[...new Map(o.items.map(i=>[i.variant.productId,{id:i.variant.productId,name:i.productName,review:o.productReviews.find(v=>v.productId===i.variant.productId)??null}])).values()]
  res.set('Cache-Control','private, no-store').json({ok:true,kind:o.kind,targets})
 })
 r.put('/orders/:id/reviews/:targetId',async(req,res)=>{const u=await buyer(req),id=identifier(req.params.id),target=identifier(req.params.targetId),data=reviewInput(req.body??{});await change(async tx=>{await tx.$queryRaw`SELECT id FROM orders WHERE id=${id} FOR UPDATE`;const o=await reviewOrder(tx,id,u.id);if(o.kind==='MERCHANDISE'){
    if(!o.items.some(i=>i.variant.productId===target))return fail(404,'Produk bukan bagian pesanan ini')
    await tx.productReview.upsert({where:{orderId_productId:{orderId:id,productId:target}},create:{id:randomUUID(),orderId:id,productId:target,...data},update:data})
   }else{if(o.printDetail?.serviceId!==target||!await tx.printService.findFirst({where:{id:target,vendorId:o.vendorId},select:{id:true}}))return fail(404,'Layanan bukan bagian pesanan ini');await tx.printReview.upsert({where:{orderId:id},create:{orderId:id,serviceId:target,...data},update:data})}
  });res.json({ok:true})
 })
 r.get('/orders/:id/invoice',async(req,res)=>{const u=await sessionUser(db,req),id=identifier(req.params.id),scope=orderScope(u)
  const o=await db().order.findFirst({where:{id,...scope},select:{id:true,kind:true,status:true,paymentStatus:true,paymentMethod:true,fulfillment:true,vendorName:true,pickupAddress:true,deliveryZoneName:true,subtotal:true,shippingFee:true,discountAmount:true,voucherCode:true,total:true,commissionAmount:true,createdAt:true,buyer:{select:{name:true}},items:{select:{productName:true,variantName:true,quantity:true,unitPrice:true,subtotal:true}},printDetail:{select:{serviceName:true,paper:true,pages:true,copies:true,binding:true,pricePerPage:true,bindingFee:true}},history:{where:{status:'COMPLETED'},orderBy:{createdAt:'desc'},take:1,select:{createdAt:true}}}})
  if(!o)return fail(404,'Pesanan tidak ditemukan')
  if(!fulfilled(o.status,o.paymentStatus))return fail(409,'Invoice pelunasan tersedia setelah pesanan selesai')
  const lines=o.kind==='MERCHANDISE'?o.items.map(i=>({name:i.productName+' · '+i.variantName,quantity:i.quantity,unitPrice:i.unitPrice,total:i.subtotal})):o.printDetail?[{name:o.printDetail.serviceName+' · '+o.printDetail.paper,quantity:o.printDetail.pages*o.printDetail.copies,unitPrice:o.printDetail.pricePerPage,total:o.printDetail.pages*o.printDetail.copies*o.printDetail.pricePerPage},...(o.printDetail.binding?[{name:'Jilid',quantity:o.printDetail.copies,unitPrice:o.printDetail.bindingFee,total:o.printDetail.copies*o.printDetail.bindingFee}]:[])]:[]
  res.set('Cache-Control','private, no-store').json({ok:true,invoice:{number:receiptNumber(o.id),orderId:o.id,kind:o.kind,buyerName:o.buyer.name,vendorName:o.vendorName,orderedAt:o.createdAt,completedAt:o.history[0]?.createdAt??null,fulfillment:o.fulfillment,pickupAddress:o.fulfillment==='PICKUP'?o.pickupAddress:null,deliveryZoneName:o.deliveryZoneName,paymentMethod:o.paymentMethod,paymentStatus:o.paymentStatus,subtotal:o.subtotal,shippingFee:o.shippingFee,discountAmount:o.discountAmount,voucherCode:o.voucherCode,total:o.total,commission:u.role==='BUYER'?null:o.commissionAmount,lines}})
 })
 return r
}
