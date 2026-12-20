import {fail,number,text} from '../marketplace/validation'
export function voucherCode(value:unknown):string|null{
 if(value===undefined||value===null||value==='')return null
 const code=text(value,3,30,'Kode voucher').toUpperCase()
 if(!/^[A-Z0-9][A-Z0-9_-]{2,29}$/.test(code))return fail(400,'Kode voucher hanya huruf, angka, garis bawah dan strip')
 return code
}
export function voucherInput(b:Record<string,unknown>,now=new Date()){
 const code=voucherCode(b.code);if(!code)return fail(400,'Kode voucher diperlukan')
 const kind=b.kind;if(kind!=='FIXED'&&kind!=='PERCENT')return fail(400,'Jenis diskon tidak valid')
 const amount=number(b.amount,1,kind==='PERCENT'?90:100000000,'Diskon')
 const minSubtotal=number(b.minSubtotal,1,2000000000,'Minimum belanja')
 if(kind==='FIXED'&&minSubtotal<=amount)return fail(400,'Minimum belanja harus lebih besar dari potongan')
 const maxUses=number(b.maxUses,1,100000,'Kuota')
 let expiresAt:Date|null=null
 if(b.expiresAt!==undefined&&b.expiresAt!==null&&b.expiresAt!==''){
  if(typeof b.expiresAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(b.expiresAt))return fail(400,'Tanggal kedaluwarsa tidak valid')
  expiresAt=new Date(b.expiresAt)
  if(!Number.isFinite(expiresAt.getTime())||expiresAt<=now||expiresAt.getTime()>now.getTime()+366*86400000)return fail(400,'Batas promo harus dalam satu tahun ke depan')
 }
 return {code,kind:kind as 'FIXED'|'PERCENT',amount,minSubtotal,maxUses,expiresAt}
}
export function discountFor(v:{kind:'FIXED'|'PERCENT';amount:number;minSubtotal:number},subtotal:number){
 number(subtotal,1,2000000000,'Subtotal')
 if(subtotal<v.minSubtotal)return fail(409,'Subtotal belum memenuhi minimum voucher')
 const amount=v.kind==='FIXED'?v.amount:Math.floor(subtotal*v.amount/100)
 if(!Number.isSafeInteger(amount)||amount<1||amount>=subtotal)return fail(409,'Voucher tidak dapat diterapkan pada subtotal ini')
 return amount
}
export function discountedTotal(subtotal:number,shipping:number,discount:number){
 number(subtotal,1,2000000000,'Subtotal');number(discount,0,subtotal-1,'Diskon');number(shipping,0,2000000000,'Ongkir')
 const total=subtotal-discount+shipping;if(total>2000000000)return fail(400,'Total terlalu besar');return total
}
export function expectedDiscount(raw:unknown,code:string|null){return code?number(raw,1,1999999999,'Diskon konfirmasi'):number(raw??0,0,0,'Diskon konfirmasi')}
