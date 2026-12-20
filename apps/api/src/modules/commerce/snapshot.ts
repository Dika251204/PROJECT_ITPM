import { fail, number, text } from '../marketplace/validation'
export type CartSnapshotLine={variantId:string;quantity:number;price:number}
export function cartSnapshot(value:unknown){
 if(!Array.isArray(value)||value.length<1||value.length>30)return fail(400,'Konfirmasi isi keranjang diperlukan')
 const lines=value.map(v=>({variantId:text(v?.variantId,1,36,'Varian'),quantity:number(v?.quantity,1,99,'Jumlah'),price:number(v?.price,1,100000000,'Harga')}))
 if(new Set(lines.map(v=>v.variantId)).size!==lines.length)return fail(400,'Varian checkout duplikat')
 return JSON.stringify(lines.sort((a,b)=>a.variantId.localeCompare(b.variantId)))
}
export function requireSameCart(expected:string,actual:CartSnapshotLine[]){if(expected!==cartSnapshot(actual))return fail(409,'Isi keranjang berubah. Periksa dan konfirmasi ulang.')}
