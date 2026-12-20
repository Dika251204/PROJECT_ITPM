import 'dotenv/config'
import {randomUUID,randomBytes} from 'node:crypto'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib'
import {database,disconnect} from './db'
import {dbConnection} from './modules/shared/runtime'
import {assertLocalDemo,demoMarker} from './modules/shared/demo-policy'
import {assertTransactionalSchema} from './modules/shared/storage-integrity'
import {hashPassword} from './modules/auth/security'
import type {Role} from './generated/prisma/enums'
const path=resolve('storage','demo-accounts.json'),pdfPath=resolve('storage','demo-print.pdf'),paymentPath=resolve('storage','demo-payment.jpg')
type DemoAccount={role:Role;label:string;email:string;id:string;password:string;passwordHash:string}
async function demoPdf(){
 const document=await PDFDocument.create(),page=document.addPage([595,842]),font=await document.embedFont(StandardFonts.Helvetica)
 page.drawText('DOKUMEN DEMO PUSAT MERCIS',{x:48,y:770,size:20,font,color:rgb(.1,.34,.21)})
 page.drawText('Satu halaman untuk pengujian layanan cetak dan jilid.',{x:48,y:730,size:12,font})
 page.drawText('File simulasi. Tidak memuat informasi pribadi.',{x:48,y:707,size:12,font})
 await writeFile(pdfPath,await document.save(),{mode:0o600,flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e})
}
async function main(){
 if(!process.argv.includes('--confirm-local-demo'))throw Error('Gunakan --confirm-local-demo untuk membuat akun uji lokal')
 const config=dbConnection();assertLocalDemo(config.host,config.database)
 const db=database();await assertTransactionalSchema(db)
 const existing=await db.appSetting.findUnique({where:{key:demoMarker}})
 if(existing){
  console.log('Data demo sudah tersedia. Tidak ada data atau password yang diubah.')
  console.log('Buka file privat: '+path)
  try{await readFile(path,'utf8')}catch{console.log('File akun demo tidak ditemukan. Gunakan reset password lokal atau laporkan ke pengembang.')}
  return
 }
 // Only create accounts with reserved test addresses; refuse any collision.
 const profiles:[Role,string,string][]=[
  ['BUYER','Pembeli demo','pembeli'],['MERCH_VENDOR','Vendor merchandise demo','merch'],
  ['PRINT_VENDOR','Vendor print demo','print'],['ADMIN','Administrator demo','admin'],
  ['BUYER','Calon pembeli demo (menunggu approval)','pending']
 ]
 const accounts:DemoAccount[]=await Promise.all(profiles.map(async([role,label,alias])=>{
  const password=randomBytes(18).toString('base64url')
  return {role,label,email:`demo.${alias}@mercis.test`,id:randomUUID(),password,passwordHash:await hashPassword(password)}
 }))
 if(await db.user.count({where:{email:{in:accounts.map(a=>a.email)}}}))throw Error('Alamat demo sudah terdaftar tanpa marker. Tidak ada perubahan.')
 if(existsSync(path))throw Error('File kredensial demo sudah ada tanpa marker. Tidak ditimpa; periksa file terlebih dahulu.')
 const merchId=randomUUID(),printId=randomUUID()
 const paymentImage=await readFile(new URL('../fixtures/demo-payment.jpg',import.meta.url))
 await mkdir(resolve('storage'),{recursive:true,mode:0o700})
 // Exclusive create prevents overwriting any earlier credential file.
 const passwordList=accounts.map(({label,role,email,password})=>({label,role,email,password}))
 await db.$transaction(async tx=>{
  const categories=new Set((await tx.category.findMany({select:{id:true}})).map(c=>c.id));if(['cat-aksesori','cat-buku','cat-pakaian'].some(id=>!categories.has(id)))throw Error('Kategori dasar belum tersedia')
  // Insert marker inside the same transaction; concurrent seed requests cannot duplicate fixtures.
  await tx.appSetting.create({data:{key:demoMarker,value:JSON.stringify({createdAt:new Date().toISOString(),users:accounts.map(a=>a.id)})}})
  for(const a of accounts){
    const isPending=a.email==='demo.pending@mercis.test'
    const shop=a.role==='MERCH_VENDOR'?{id:merchId,name:'[DEMO] Toko Merchandise Kampus'}:a.role==='PRINT_VENDOR'?{id:printId,name:'[DEMO] Percetakan Kampus'}:null
    await tx.user.create({data:{id:a.id,name:a.label,email:a.email,passwordHash:a.passwordHash,role:a.role,emailVerifiedAt:new Date(),...(a.role==='BUYER'?{campus:{create:{identityType:'ID_KAMPUS',identityNumber:'DEMO-'+a.id,approval:isPending?'PENDING':'APPROVED'}}}:shop?{vendor:{create:{...shop,address:'Lokasi simulasi kampus (bukan toko nyata)',phone:'0000000',approval:'APPROVED',description:'Toko uji lokal. Tidak menerima transaksi nyata.'}}}:{})}})
  }
  for(const p of [{name:'Tote bag kanvas',price:25000,stock:20,categoryId:'cat-aksesori'},{name:'Buku catatan',price:15000,stock:30,categoryId:'cat-buku'},{name:'Kaos kampus',price:65000,stock:12,categoryId:'cat-pakaian'}]){
   await tx.product.create({data:{id:randomUUID(),vendorId:merchId,categoryId:p.categoryId,name:'[DEMO] '+p.name,description:'Contoh produk untuk pengujian checkout. Bukan barang nyata.',variants:{create:{id:randomUUID(),name:'Standar',price:p.price,stock:p.stock,movements:{create:{id:randomUUID(),delta:p.stock,balance:p.stock,reason:'INITIAL'}}}}}})
  }
  for(const service of [{name:'Cetak A4 hitam putih',pricePerPage:500,bindingFee:2000},{name:'Cetak A4 warna',pricePerPage:1500,bindingFee:3000}]){
   await tx.printService.create({data:{id:randomUUID(),vendorId:printId,name:'[DEMO] '+service.name,paper:'A4',pricePerPage:service.pricePerPage,bindingFee:service.bindingFee}})
  }
  for(const vendorId of [merchId,printId]){
   await tx.vendorCheckoutSettings.create({data:{vendorId,bankInstructions:'SIMULASI lokal. Jangan transfer uang. Unggah bukti dummy untuk pengujian.',qrisInstructions:'SIMULASI lokal. Tidak ada QRIS yang dapat dipindai. Jangan lakukan pembayaran nyata.',qrisImage:new Uint8Array(paymentImage)}})
   await tx.deliveryZone.create({data:{id:randomUUID(),vendorId,name:'[DEMO] Area kampus',fee:5000}})
  }
  await tx.voucher.create({data:{id:randomUUID(),vendorId:merchId,code:'DEMOHEMAT',kind:'FIXED',amount:2000,minSubtotal:10000,maxUses:100}})
  await tx.voucher.create({data:{id:randomUUID(),vendorId:printId,code:'DEMOPRINT',kind:'PERCENT',amount:20,minSubtotal:500,maxUses:100}})
 },{timeout:15000})
 console.log('AKUN DEMO LOKAL DIBUAT. Jangan bagikan password atau gunakan di produksi.')
 console.table(passwordList)
 try{await writeFile(path,JSON.stringify(passwordList,null,2),{mode:0o600,flag:'wx'});console.log('Simpan privat:',path)}catch{console.warn('File kredensial tidak dapat dibuat tanpa menimpa file lama. Simpan hasil tabel di tempat privat.')}
 await demoPdf()
 await writeFile(paymentPath,paymentImage,{mode:0o600,flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e})
 console.log('Gambar bukti dummy:',paymentPath)
 console.log('PDF 1 halaman untuk simulasi:',pdfPath)
 console.log('LOCAL DEMO SEED PASS')
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Seed demo gagal');process.exitCode=1}).finally(disconnect)
