import { fail, number } from '../marketplace/validation'
export const deadline=()=>new Date(Date.now()+24*60*60*1000)
export function commissionFor(subtotal:number,bps:number){return Math.floor(number(subtotal,1,2000000000,'Subtotal')*number(bps,0,10000,'Tarif komisi')/10000)}
export function commissionRate(raw=process.env.COMMISSION_BPS??'0'){if(!/^\d{1,5}$/.test(raw))return fail(503,'Konfigurasi komisi tidak valid');return number(Number(raw),0,10000,'Tarif komisi')}
export function paymentMethod(v:unknown){if(v==='CASH'||v==='BANK_TRANSFER'||v==='QRIS')return v;return fail(400,'Metode pembayaran tidak valid')}
export function fulfillment(v:unknown){if(v==='PICKUP'||v==='DELIVERY')return v;return fail(400,'Metode penerimaan tidak valid')}
export function canCancelPayment(paid:string,proof?:string|null){return paid!=='PAID'&&proof!=='SUBMITTED'&&proof!=='VERIFIED'}

// Only expose bank/QR instructions when a new payment may still be initiated.
export function paymentOpen(o:{status:string;paymentStatus:string;expiresAt:Date|null},proofStatus:string,now=new Date()){
 return o.status==='PENDING'&&o.paymentStatus==='UNPAID'&&['NONE','REJECTED'].includes(proofStatus)&&(!o.expiresAt||o.expiresAt>now)
}
