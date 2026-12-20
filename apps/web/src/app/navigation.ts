/** Shared navigation policy. UI visibility is not an authorization boundary. */
export type Role='BUYER'|'MERCH_VENDOR'|'PRINT_VENDOR'|'ADMIN'
export type IconName='chart'|'cart'|'heart'|'package'|'printer'|'shield'|'receipt'|'tag'|'wallet'|'store'|'settings'|'clipboard'|'user'|'message'|'bell'|'help'
type Person={role:Role;emailVerified:boolean;campus?:{approval:string}|null;vendor?:{approval:string}|null}
export type Item={label:string;to:string;icon:IconName;exact:boolean}
export type Section={label:string;items:Item[]}
const item=(label:string,to:string,icon:IconName,exact=false):Item=>({label,to,icon,exact})
export function accountPath(role:Role){return role==='BUYER'?'/akun':role==='ADMIN'?'/dashboard/admin':role==='PRINT_VENDOR'?'/dashboard/print':'/dashboard/merchandise'}
export const isWorkspacePath=(path:string)=>/^\/(akun|dashboard|keranjang|wishlist|pesanan|invoice|notifikasi|pesan|bantuan)(\/|$)/.test(path)
export function navigationFor(user:Person){
 const role=user.role,admin=role==='ADMIN',buyer=role==='BUYER',printer=role==='PRINT_VENDOR',account=accountPath(role)
 const verified=user.emailVerified,approved=verified&&(admin||(user.campus||user.vendor)?.approval==='APPROVED')
 const sections:Section[]=[]
 if(approved){
  sections.push({label:'Utama',items:[item('Ringkasan','/dashboard/ringkasan','chart',true),...(buyer?[item('Keranjang','/keranjang','cart',true),item('Wishlist','/wishlist','heart',true),item('Pesanan merchandise','/pesanan','package'),item('Pesanan cetak','/pesanan/cetak','printer')]:admin?[item('Persetujuan akun',account,'shield',true),item('Moderasi produk','/dashboard/admin/produk','package')]:[item(printer?'Layanan cetak':'Produk toko',account+(printer?'/layanan':'/produk'),printer?'printer':'package'),item('Pesanan masuk',account+'/pesanan','receipt'),item('Voucher','/dashboard/voucher','tag'),item('Pembayaran & pengiriman',account+'/pembayaran','wallet'),item('Profil toko','/dashboard/toko','store',true)])]})
  if(admin)sections.push({label:'Pengelolaan',items:[item('Tarif komisi','/dashboard/admin/komisi','settings'),item('Audit aktivitas','/dashboard/admin/audit','clipboard')]})
 }
 sections.push({label:'Akun & bantuan',items:[...(!admin||!approved?[item('Profil akun',account,'user',true)]:[]),...(approved&&!admin?[item('Chat pesanan','/pesan','message')]:[]),...(verified?[item('Notifikasi','/notifikasi','bell'),item('Pengaduan','/bantuan','help')]:[item('Bantuan','/bantuan','help')])]})
 return {account,roleLabel:buyer?'Pembeli':admin?'Administrator':printer?'Vendor Print & Jilid':'Vendor Merchandise',sections}
}
export function currentNav(path:string,sections:Section[]){
 return sections.flatMap(s=>s.items).filter(i=>path===i.to||(!i.exact&&path.startsWith(i.to+'/'))).sort((a,b)=>b.to.length-a.to.length)[0]
}
