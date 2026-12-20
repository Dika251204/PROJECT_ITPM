import { PDFDocument, PDFDict, PDFArray, PDFStream, PDFObject } from 'pdf-lib'
import { createHash } from 'node:crypto'
import { fail, number, bool, text } from '../marketplace/validation'
export const maxPdf=5*1024*1024
export function printTotal(rate:number,fee:number,pages:unknown,copies:unknown,binding:unknown){
 const p=number(pages,1,500,'Halaman'),c=number(copies,1,100,'Salinan'),b=bool(binding,'Jilid');
 const total=(number(rate,1,1000000,'Tarif')*p+(b?number(fee,0,1000000,'Biaya jilid'):0))*c;
 if(total>2000000000)return fail(400,'Total melebihi batas transaksi');return total
}
export async function pdfDocument(filename:unknown,encoded:unknown){
 const name=text(filename,5,150,'Nama dokumen');if(!/\.pdf$/i.test(name)||/[\x00-\x1f\x7f/\\]/.test(name))return fail(400,'Nama dokumen tidak valid');
 if(typeof encoded!=='string'||encoded.length>Math.ceil(maxPdf/3)*4||!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)||encoded.length%4!==0)return fail(400,'PDF maksimal 5 MB');
 const data=Buffer.from(encoded,'base64');if(data.length>maxPdf||data.length<16||!/^%PDF-[12]\.[0-9]/.test(data.subarray(0,8).toString('ascii'))||!/%%EOF\s*$/.test(data.subarray(-1024).toString('latin1')))return fail(400,'Format PDF tidak valid');
 let pages:number;try{const pdf=await PDFDocument.load(data,{throwOnInvalidObject:true,updateMetadata:false});pages=pdf.getPageCount();if(pages<1||pages>500)throw Error('pages');const forbidden=new Set(['JS','JavaScript','AA','OpenAction','Launch','EmbeddedFiles','RichMedia','XFA']);const stack:PDFObject[]=pdf.context.enumerateIndirectObjects().map(([,obj])=>obj),seen=new Set<PDFObject>();while(stack.length){const obj=stack.pop()!;if(seen.has(obj))continue;seen.add(obj);if(seen.size>150000)throw Error('too complex');if(obj instanceof PDFDict){for(const [key,value] of obj.entries()){if(forbidden.has(key.decodeText()))throw Error('active content');stack.push(value)}}else if(obj instanceof PDFArray){for(let i=0;i<obj.size();i++)stack.push(obj.get(i))}else if(obj instanceof PDFStream)stack.push(obj.dict)} }catch{return fail(400,'PDF rusak, terenkripsi, mengandung fitur aktif, atau tidak memenuhi batas halaman')}
 return {pages,filename:name,size:data.length,sha256:createHash('sha256').update(data).digest('hex'),data:new Uint8Array(data)}
}
