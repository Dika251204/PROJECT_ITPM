import { fail, number } from '../marketplace/validation'
export const maxLines=30
export const maxTotal=2000000000
export function totalOf(lines:{price:number;quantity:number}[]){let total=0;for(const l of lines){total+=number(l.price,1,100000000,'Harga')*number(l.quantity,1,99,'Jumlah');if(total>maxTotal)return fail(400,'Total pesanan melebihi batas transaksi')}return total}
export type Status='PENDING'|'CONFIRMED'|'READY'|'COMPLETED'|'CANCELLED'
export function allowedTransition(status:Status,next:unknown,actor:'buyer'|'vendor'){
 if(actor==='buyer')return status==='PENDING'&&next==='CANCELLED'
 return (status==='PENDING'&&(next==='CONFIRMED'||next==='CANCELLED'))||(status==='CONFIRMED'&&(next==='READY'||next==='CANCELLED'))||(status==='READY'&&(next==='COMPLETED'||next==='CANCELLED'))
}
