import { randomUUID } from 'node:crypto'
import type { Prisma } from '../../generated/prisma/client'

type Target = {orderId?:string;ticketId?:string}
export async function notify(tx:Prisma.TransactionClient,userId:string,title:string,body:string,target:Target={}){
  await tx.notification.create({data:{id:randomUUID(),userId,title,body,...target}})
}
export async function audit(tx:Prisma.TransactionClient,actorId:string,action:string,targetId:string,detail:string){
  await tx.auditEntry.create({data:{id:randomUUID(),actorId,action,targetId,detail}})
}
const labels:Record<string,string>={PENDING:'menunggu konfirmasi',CONFIRMED:'dikonfirmasi',READY:'siap diterima',COMPLETED:'selesai',CANCELLED:'dibatalkan'}
export async function orderEvent(tx:Prisma.TransactionClient,orderId:string,actorId:string,status:string){
  const o=await tx.order.findUniqueOrThrow({where:{id:orderId},select:{buyerId:true,vendor:{select:{userId:true}},kind:true}})
  const label=o.kind==='PRINT'?'Pesanan cetak':'Pesanan merchandise'
  // The actor already knows the change. A system expiry notifies both parties.
  for(const id of new Set([o.buyerId,o.vendor.userId])){
    if(id!==actorId) await notify(tx,id,status==='PENDING'?'Pesanan baru':'Status pesanan berubah',label+' '+(labels[status]??status)+'.',{orderId})
  }
}
