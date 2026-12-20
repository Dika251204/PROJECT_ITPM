import type {Prisma} from '../../generated/prisma/client'
import {fail} from '../marketplace/validation'
import {commissionRate} from '../commerce/payment-policy'
import {discountFor} from './policy'
export async function currentCommissionRate(tx:Prisma.TransactionClient){const setting=await tx.appSetting.findUnique({where:{key:'commission_bps'},select:{value:true}});return setting?commissionRate(setting.value):commissionRate()}
export async function voucherDiscount(tx:Prisma.TransactionClient,vendorId:string,buyerId:string,code:string|null,subtotal:number,lock=false){
 if(!code)return {voucherId:null,voucherCode:null,discountAmount:0}
 if(lock)await tx.$queryRaw`SELECT id FROM vouchers WHERE vendor_id=${vendorId} AND code=${code} FOR UPDATE`
 const v=await tx.voucher.findUnique({where:{vendorId_code:{vendorId,code}}})
 if(!v||!v.active||v.expiresAt&&v.expiresAt<=new Date())return fail(409,'Voucher tidak tersedia atau sudah kedaluwarsa')
 const where={voucherId:v.id,status:{not:'CANCELLED' as const}}
 if(await tx.order.count({where})>=v.maxUses)return fail(409,'Kuota voucher sudah habis')
 if(await tx.order.count({where:{...where,buyerId}}))return fail(409,'Voucher sudah digunakan akun ini')
 return {voucherId:v.id,voucherCode:v.code,discountAmount:discountFor(v,subtotal)}
}
