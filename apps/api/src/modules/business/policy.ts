import {fail,number,text} from '../marketplace/validation'
export function fulfilled(status:string,paymentStatus:string){return status==='COMPLETED'&&paymentStatus==='PAID'}
export function reviewInput(b:Record<string,unknown>){return {rating:number(b.rating,1,5,'Rating'),comment:text(b.comment??'',0,1000,'Ulasan')}}
export function receiptNumber(id:string){return 'MRC-'+id.toUpperCase()}
export function reviewSummary(count:number,average:number|null){return {count,average:count&&average!==null?Math.round(average*10)/10:null}}
