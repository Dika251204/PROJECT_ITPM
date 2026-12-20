import { useEffect, useState, useCallback, useRef, type ReactNode, type FormEvent } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Bell, MessageCircle, LifeBuoy, Download, ClipboardList, ArrowLeft, Send, RefreshCw, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../auth/Auth'

const currency=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n)
const date=(s:string)=>new Date(s).toLocaleString('id-ID')
const statuses:Record<string,string>={PENDING:'Menunggu',CONFIRMED:'Diproses',READY:'Siap diterima',COMPLETED:'Selesai',CANCELLED:'Dibatalkan'}
const kinds:Record<string,string>={MERCHANDISE:'Merchandise',PRINT:'Print & Jilid'}
const actions:Record<string,string>={ACCOUNT_REVIEW:'Verifikasi akun',PRODUCT_MODERATION:'Moderasi produk',TICKET_RESOLVED:'Penyelesaian pengaduan'}
const errorText=(e:unknown)=>e instanceof Error?e.message:'Terjadi kesalahan'
async function api<T>(path:string,method='GET',body?:unknown):Promise<T>{
  const r=await fetch('/api/v1/operations'+path,{method,credentials:'same-origin',cache:'no-store',...(method==='GET'?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(body??{})})})
  const d=await r.json().catch(()=>null)
  if(!r.ok||!d?.ok)throw Error(d?.message||'Server tidak dapat diakses')
  return d as T
}
function useLoad<T>(path:string,interval=0){
  const [data,setData]=useState<T|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[version,setVersion]=useState(0)
  const reload=useCallback(()=>setVersion(v=>v+1),[])
  useEffect(()=>{
    let active=true,busy=false
    setData(null);setLoading(true);setError('')
    async function load(){
      if(busy)return
      busy=true
      try{const value=await api<T>(path);if(active){setData(value);setError('')}}catch(e){if(active){setError(errorText(e));setData(null)}}finally{busy=false;if(active)setLoading(false)}
    }
    void load()
    const timer=interval?window.setInterval(()=>void load(),interval):undefined
    return ()=>{active=false;if(timer!==undefined)window.clearInterval(timer)}
  },[path,version,interval])
  return {data,error,loading,reload}
}
function useAction(){
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const locked=useRef(false)
  async function run(fn:()=>Promise<void>){if(locked.current)return;locked.current=true;setBusy(true);setError('');try{await fn()}catch(e){setError(errorText(e))}finally{locked.current=false;setBusy(false)}}
  return {busy,error,run}
}
function ErrorBox({error}:{error:string}){return error?<p role="alert" className="market-error">{error}</p>:null}
function Frame({title,description,children,action}:{title:string;description?:string;children?:ReactNode;action?:ReactNode}){
  return <main id="main" className="shell market-main ops-main"><header className="market-head"><div><h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</header>{children}</main>
}
function Guard({children,level='approved'}:{children:ReactNode;level?:'session'|'verified'|'approved'|'admin'|'participant'}){
  const {user:u,loading,error}=useAuth()
  if(loading)return <Frame title="Memuat akun"/>
  if(!u)return error?<Frame title="Akun tidak tersedia"><ErrorBox error={error}/></Frame>:<Navigate to="/login" replace/>
  const approved=u.role==='ADMIN'||(u.campus||u.vendor)?.approval==='APPROVED'
  if((level!=='session'&&!u.emailVerified)||(level==='admin'&&u.role!=='ADMIN')||((level==='approved'||level==='participant')&&!approved)||(level==='participant'&&u.role==='ADMIN'))
    return <Frame title="Akses terbatas"><p className="auth-muted">Fitur ini membutuhkan akun terverifikasi dan hak akses yang sesuai.</p><Link to={accountPath(u.role)} className="button subtle">Kembali ke akun</Link></Frame>
  return <div key={u.id}>{children}</div>
}
function accountPath(role:string){return role==='BUYER'?'/akun':role==='MERCH_VENDOR'?'/dashboard/merchandise':role==='PRINT_VENDOR'?'/dashboard/print':'/dashboard/admin'}
function orderPath(role:string,kind:string){return role==='BUYER'?(kind==='PRINT'?'/pesanan/cetak':'/pesanan'):kind==='PRINT'?'/dashboard/print/pesanan':'/dashboard/merchandise/pesanan'}
type Page={page:number;pageSize:number;total:number}
function Pager({data,onChange}:{data:Page;onChange:(page:number)=>void}){
  return <nav className="market-pages" aria-label="Halaman data"><button className="button subtle" disabled={data.page<=1} onClick={()=>onChange(data.page-1)}>Sebelumnya</button><span>Halaman {data.page} · {data.total} data</span><button className="button subtle" disabled={data.page*data.pageSize>=data.total} onClick={()=>onChange(data.page+1)}>Berikutnya</button></nav>
}
function Empty({children}:{children:ReactNode}){return <div className="market-empty"><p>{children}</p></div>}
function Refresh({onClick}:{onClick:()=>void}){return <button className="button subtle" onClick={onClick}><RefreshCw size={16}/> Muat ulang</button>}
type Summary={groups:{kind:string;status:string;count:number}[];completed:{kind:string;count:number;subtotal:number;total:number;shipping:number;discount:number;commission:number;net:number|null}[];unread:number;openTickets:number;account:{buyers:number;merchandiseVendors:number;printVendors:number;pendingApplications:number}|null}
function DashboardInner(){
  const {user}=useAuth(),l=useLoad<Summary>('/dashboard')
  const role=user!.role
  const admin=role==='ADMIN',buyer=role==='BUYER',d=l.data
  const items=role==='MERCH_VENDOR'?['MERCHANDISE']:role==='PRINT_VENDOR'?['PRINT']:['MERCHANDISE','PRINT']
  const sum=(field:'count'|'subtotal'|'total'|'shipping'|'commission'|'discount')=>d?.completed.reduce((acc,x)=>acc+x[field],0)??0
  function download(){
    if(!d)return
    const rows=[['Layanan','Menunggu','Diproses','Siap diterima','Selesai','Dibatalkan','Transaksi lunas selesai','Subtotal (Rp)','Diskon (Rp)','Ongkir (Rp)','Total (Rp)',...(!buyer?['Komisi tercatat (Rp)']:[]),...(!buyer&&!admin?['Penerimaan setelah komisi (Rp)']:[])],...items.map(k=>{const c=d.completed.find(v=>v.kind===k);return [kinds[k],...Object.keys(statuses).map(s=>d.groups.find(x=>x.kind===k&&x.status===s)?.count??0),c?.count??0,c?.subtotal??0,c?.discount??0,c?.shipping??0,c?.total??0,...(!buyer?[c?.commission??0]:[]),...(!buyer&&!admin?[c?.net??0]:[])]})]
    const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(row=>row.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
    const a=document.createElement('a');a.href=url;a.download='laporan-mercis.csv';a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  const stats=d?[{label:'Pesanan aktif',value:d.groups.filter(g=>['PENDING','CONFIRMED','READY'].includes(g.status)).reduce((n,g)=>n+g.count,0)},{label:'Transaksi selesai & lunas',value:sum('count')},{label:buyer?'Total belanja selesai':'Nilai transaksi selesai',value:currency(sum('total'))},{label:buyer?'Pengaduan terbuka':'Komisi tercatat',value:buyer?d.openTickets:currency(sum('commission'))},...(buyer?[{label:'Total hemat voucher',value:currency(sum('discount'))}]:admin?[{label:'Diskon transaksi selesai',value:currency(sum('discount'))}]:[{label:'Penerimaan setelah komisi',value:currency(d.completed.reduce((n,c)=>n+(c.net??0),0))}])]:[]
  return <Frame title={admin?'Dashboard administrator':buyer?'Ringkasan akun':'Dashboard toko'} description="Ringkasan seluruh transaksi sesuai hak akses akun." action={<Refresh onClick={l.reload}/>}>
    <ErrorBox error={l.error}/>{l.loading&&<p>Memuat ringkasan...</p>}{d&&<>
    <div className="ops-stats">{stats.map(x=><article key={x.label}><span>{x.label}</span><strong>{x.value}</strong></article>)}</div>
    {d.account&&<section className="account-section"><h2>Akun dan toko</h2><div className="ops-stats compact">{[['Pembeli aktif',d.account.buyers],['Vendor merchandise disetujui',d.account.merchandiseVendors],['Vendor print disetujui',d.account.printVendors],['Pengajuan menunggu',d.account.pendingApplications]].map(([label,value])=><article key={label}><span>{label}</span><strong>{value}</strong></article>)}</div></section>}
    <section className="account-section"><div className="account-heading"><h2>Status pesanan</h2><button className="button subtle" onClick={download}><Download size={17}/> Ekspor CSV</button></div><div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>Layanan</th>{Object.values(statuses).map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{items.map(k=><tr key={k}><th>{kinds[k]}</th>{Object.keys(statuses).map(s=><td key={s}>{d.groups.find(x=>x.kind===k&&x.status===s)?.count??0}</td>)}</tr>)}</tbody></table></div></section>
    <section className="account-section"><h2>Transaksi selesai dan lunas</h2><div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>Layanan</th><th>Subtotal</th><th>Diskon</th><th>Ongkir</th><th>Total</th>{!buyer&&<th>Komisi</th>}{!buyer&&!admin&&<th>Penerimaan setelah komisi</th>}</tr></thead><tbody>{items.map(k=>{const c=d.completed.find(x=>x.kind===k);return <tr key={k}><th>{kinds[k]}</th><td>{currency(c?.subtotal??0)}</td><td>{currency(c?.discount??0)}</td><td>{currency(c?.shipping??0)}</td><td>{currency(c?.total??0)}</td>{!buyer&&<td>{currency(c?.commission??0)}</td>}{!buyer&&!admin&&<td>{currency(c?.net??0)}</td>}</tr>})}</tbody></table></div>{!buyer&&<p className="auth-muted">Komisi merupakan catatan kewajiban transaksi, bukan bukti dana sudah diterima platform.</p>}{!buyer&&!admin&&<p className="auth-muted">Penerimaan setelah komisi = total dibayar (termasuk ongkir) dikurangi komisi. Bukan bukti pencairan atau laba bersih.</p>}</section>
    </>}
  </Frame>
}
export function OperationsDashboard(){return <Guard><DashboardInner/></Guard>}
type Notice={id:string;title:string;body:string;readAt:string|null;createdAt:string;orderId:string|null;ticketId:string|null;order:{kind:string}|null}
function emitNotice(){window.dispatchEvent(new Event('mercis-notifications'))}
export function NotificationLink(){
  const {user}=useAuth()
  const [count,setCount]=useState(0)
  useEffect(()=>{
    setCount(0);if(!user)return
    let alive=true
    async function load(){try{const r=await api<{unread:number}>('/notifications/count');if(alive)setCount(r.unread)}catch{if(alive)setCount(0)}}
    void load()
    const t=window.setInterval(()=>void load(),15000)
    const fn=()=>void load()
    window.addEventListener('mercis-notifications',fn)
    return ()=>{alive=false;window.clearInterval(t);window.removeEventListener('mercis-notifications',fn)}
  },[user?.id])
  if(!user)return null
  return <Link className="icon-button ops-bell" to="/notifikasi" aria-label={'Notifikasi, '+count+' belum dibaca'}><Bell size={20}/>{count>0&&<span aria-hidden="true">{count>99?'99+':count}</span>}</Link>
}
function NoticeInner(){
  const {user}=useAuth(),[page,setPage]=useState(1),l=useLoad<Page&{items:Notice[];unread:number}>('/notifications?page='+page),a=useAction()
  function read(id?:string){void a.run(async()=>{await api(id?'/notifications/'+id+'/read':'/notifications/read-all','PATCH');emitNotice();l.reload()})}
  return <Frame title="Notifikasi" description="Pembaruan akun, pesanan, pembayaran, dan pesan." action={<button className="button subtle" disabled={a.busy||!l.data?.unread} onClick={()=>read()}><CheckCircle2 size={18}/> Tandai semua dibaca</button>}>
    <ErrorBox error={l.error||a.error}/>{l.loading&&<p>Memuat...</p>}{l.data&&<><p className="auth-muted">{l.data.unread} belum dibaca</p>{l.data.items.length===0?<Empty>Belum ada notifikasi.</Empty>:<section className="account-section ops-list">{l.data.items.map(n=><article key={n.id} className={'ops-notice '+(!n.readAt?'unread':'')}><div><h2>{n.title}</h2><p>{n.body}</p><small>{date(n.createdAt)}</small><div className="market-action-row">{n.orderId&&n.order&&<Link className="auth-link" to={n.title==='Pesan baru'?'/pesan/'+n.orderId:orderPath(user!.role,n.order.kind)+'?id='+encodeURIComponent(n.orderId)}>Buka {n.title==='Pesan baru'?'chat':'pesanan'}</Link>}{n.ticketId&&<Link className="auth-link" to={'/bantuan?tiket='+encodeURIComponent(n.ticketId)}>Buka pengaduan</Link>}</div></div>{!n.readAt&&<button className="button subtle" disabled={a.busy} onClick={()=>read(n.id)}>Tandai dibaca</button>}</article>)}</section>}<Pager data={l.data} onChange={setPage}/></>}
  </Frame>
}
export function Notifications(){return <Guard level="session"><NoticeInner/></Guard>}
type Message={id:string;senderId:string;body:string;createdAt:string;sender:{name:string}}
type Conversation={id:string;kind:string;status:string;partner:string;last:Message|null;createdAt:string}
function ConversationsInner(){
  const [page,setPage]=useState(1),l=useLoad<Page&{orders:Conversation[]}>('/conversations?page='+page,15000)
  return <Frame title="Chat pesanan" description="Hubungi pembeli atau toko pada pesanan yang bersangkutan." action={<Refresh onClick={l.reload}/>}>
    <ErrorBox error={l.error}/>{l.loading&&<p>Memuat...</p>}{l.data&&<>{l.data.orders.length===0?<Empty>Belum ada pesanan untuk diajak chat.</Empty>:<section className="account-section ops-list">{l.data.orders.map(o=><Link className="ops-conversation" key={o.id} to={'/pesan/'+o.id}><span className="ops-avatar"><MessageCircle size={22}/></span><div><strong>{o.partner}</strong><p>{kinds[o.kind]} · #{o.id.slice(0,8)} · {statuses[o.status]}</p><p className="ops-preview">{o.last?.body||'Mulai percakapan'}</p></div><small>{date(o.last?.createdAt||o.createdAt)}</small></Link>)}</section>}<Pager data={l.data} onChange={setPage}/></>}
  </Frame>
}
function ChatInner({id}:{id:string}){
  const {user}=useAuth(),[page,setPage]=useState(1),[body,setBody]=useState(''),l=useLoad<Page&{order:Conversation;messages:Message[]}>('/conversations/'+encodeURIComponent(id)+'/messages?page='+page,page===1?8000:0),a=useAction()
  const messagesRef=useRef<HTMLDivElement>(null)
  const lastId=l.data?.messages.at(-1)?.id
  useEffect(()=>{if(page===1&&messagesRef.current)messagesRef.current.scrollTop=messagesRef.current.scrollHeight},[page,lastId])
  function send(e:FormEvent){e.preventDefault();if(!body.trim())return;void a.run(async()=>{await api('/conversations/'+id+'/messages','POST',{body});setBody('');setPage(1);l.reload()})}
  return <Frame title={l.data?.order.partner||'Percakapan'} description={l.data?kinds[l.data.order.kind]+' · #'+id.slice(0,8):undefined} action={<Link to="/pesan" className="button subtle"><ArrowLeft size={17}/> Semua chat</Link>}>
    <ErrorBox error={l.error||a.error}/>{l.loading&&<p>Memuat pesan...</p>}{l.data&&<section className="account-section ops-chat"><div className="ops-chat-tools"><Link className="auth-link" to={orderPath(user!.role,l.data.order.kind)+'?id='+encodeURIComponent(id)}>Lihat pesanan</Link><Refresh onClick={l.reload}/></div><Pager data={l.data} onChange={setPage}/><div ref={messagesRef} className="ops-messages" role="log" aria-label="Percakapan pesanan">{l.data.messages.length===0?<p className="auth-muted">Belum ada pesan. Mulai percakapan dengan sopan.</p>:l.data.messages.map(m=><article key={m.id} className={'ops-message '+(m.senderId===user!.id?'mine':'')}><small>{m.senderId===user!.id?'Anda':m.sender.name} · {date(m.createdAt)}</small><p>{m.body}</p></article>)}</div><form className="ops-send" onSubmit={send}><label className="market-field">Pesan<textarea value={body} onChange={e=>setBody(e.target.value)} maxLength={1000} rows={3} required placeholder="Tulis pesan terkait pesanan..."/></label><button className="button primary" disabled={a.busy||!body.trim()}><Send size={17}/> Kirim</button></form><p className="auth-muted">Pesan teks diperbarui otomatis setiap 8 detik pada halaman terbaru. Jangan kirim kata sandi, PIN, atau informasi sensitif.</p></section>}
  </Frame>
}
export function Conversations(){return <Guard level="participant"><ConversationsInner/></Guard>}
export function ConversationDetail(){const {id}=useParams();return <Guard level="participant">{id?<ChatInner key={id} id={id}/>:<Navigate to="/pesan" replace/>}</Guard>}
type Ticket={id:string;orderId:string|null;subject:string;body:string;status:'OPEN'|'RESOLVED';response:string|null;resolvedAt:string|null;createdAt:string;user:{name:string;role:string}}
function TicketCard({ticket:t,admin,reload}:{ticket:Ticket;admin:boolean;reload:()=>void}){
  const a=useAction(),[response,setResponse]=useState('')
  return <article className="ops-ticket"><div className="commerce-total"><h2>{t.subject}</h2><span className={'ops-state '+(t.status==='OPEN'?'open':'resolved')}>{t.status==='OPEN'?'Menunggu tanggapan':'Selesai'}</span></div><p className="auth-muted">#{t.id.slice(0,8)} · {date(t.createdAt)}{admin?' · '+t.user.name:''}</p>{t.orderId&&<p className="auth-muted">Pesanan #{t.orderId}</p>}<p className="market-description">{t.body}</p>{t.response&&<div className="ops-reply"><strong>Tanggapan administrator</strong><p className="market-description">{t.response}</p>{t.resolvedAt&&<small>{date(t.resolvedAt)}</small>}</div>}{admin&&t.status==='OPEN'&&<form className="market-form" onSubmit={e=>{e.preventDefault();if(!window.confirm('Selesaikan pengaduan dengan tanggapan ini?'))return;void a.run(async()=>{await api('/tickets/'+t.id+'/resolve','PATCH',{response});reload()})}}><label className="market-field">Tanggapan penyelesaian<textarea value={response} onChange={e=>setResponse(e.target.value)} minLength={5} maxLength={2000} required rows={3}/></label><ErrorBox error={a.error}/><button className="button primary" disabled={a.busy||response.trim().length<5}>Kirim dan selesaikan</button></form>}</article>
}
function TicketsInner(){
  const {user}=useAuth(),admin=user!.role==='ADMIN',[page,setPage]=useState(1),[status,setStatus]=useState(''),[params,setParams]=useSearchParams(),orderId=params.get('pesanan'),ticketId=params.get('tiket'),l=useLoad<Page&{tickets:Ticket[]}>('/tickets?page='+(ticketId?1:page)+(status&&!ticketId?'&status='+status:'')+(ticketId?'&id='+encodeURIComponent(ticketId):'')),a=useAction(),[subject,setSubject]=useState(''),[body,setBody]=useState(''),[notice,setNotice]=useState('')
  function submit(e:FormEvent){e.preventDefault();setNotice('');void a.run(async()=>{await api('/tickets','POST',{subject,body,...(orderId?{orderId}:{})});setSubject('');setBody('');setParams({});setPage(1);setStatus('');setNotice('Pengaduan berhasil dikirim.');emitNotice();l.reload()})}
  return <Frame title={admin?'Pengaduan pengguna':'Pusat bantuan'} description={admin?'Tinjau dan tanggapi laporan pengguna.':'Sampaikan masalah akun, transaksi, atau layanan kepada administrator.'} action={<Refresh onClick={l.reload}/>}>
    {!admin&&<section className="account-section"><h2><LifeBuoy size={20}/> Ajukan pengaduan</h2>{orderId&&<p className="market-hint">Terkait pesanan #{orderId.slice(0,8)} <button className="auth-link" onClick={()=>setParams({})}>Lepas tautan</button></p>}<form className="market-form" onSubmit={submit}><label className="market-field">Subjek<input value={subject} onChange={e=>setSubject(e.target.value)} required minLength={3} maxLength={120}/></label><label className="market-field">Ceritakan masalah<textarea value={body} onChange={e=>setBody(e.target.value)} rows={5} required minLength={10} maxLength={2000}/></label><p className="auth-muted">Jangan cantumkan kata sandi, PIN, atau informasi rekening lengkap.</p><ErrorBox error={a.error}/>{notice&&<p role="status" className="market-success">{notice}</p>}<button className="button primary" disabled={a.busy}>Kirim pengaduan</button></form></section>}
    <section className="account-section"><div className="account-heading"><h2>{admin?'Daftar pengaduan':'Pengaduan saya'}</h2>{ticketId&&<button className="button subtle" onClick={()=>{setParams({});setPage(1)}}>Lihat semua pengaduan</button>}<label className="market-field">Status<select value={status} onChange={e=>{setStatus(e.target.value);setPage(1)}}><option value="">Semua</option><option value="OPEN">Terbuka</option><option value="RESOLVED">Selesai</option></select></label></div><ErrorBox error={l.error}/>{l.loading&&<p>Memuat...</p>}{l.data&&<>{l.data.tickets.length===0?<Empty>Belum ada pengaduan pada status ini.</Empty>:l.data.tickets.map(t=><TicketCard key={t.id} ticket={t} admin={admin} reload={l.reload}/>)}<Pager data={l.data} onChange={setPage}/></>}</section>
  </Frame>
}
export function Support(){
  const {user,loading}=useAuth()
  if(!user&&!loading)return <Frame title="Pusat bantuan" description="Butuh bantuan terkait pesanan atau akun?"><section className="account-section"><h2>Hubungi administrator</h2><p>Masuk dan verifikasi email untuk mengajukan pengaduan. Jika lupa password, gunakan menu pemulihan akun.</p><div className="market-action-row"><Link className="button primary" to="/login">Masuk</Link><Link className="button subtle" to="/lupa-password">Lupa password</Link></div></section></Frame>
  return <Guard level="verified"><TicketsInner/></Guard>
}
type Audit={id:string;action:string;detail:string;targetId:string;createdAt:string;actor:{name:string}}
function AuditInner(){
  const [page,setPage]=useState(1),l=useLoad<Page&{entries:Audit[]}>('/audit?page='+page)
  return <Frame title="Audit aktivitas" description="Catatan keputusan verifikasi, moderasi produk, dan penyelesaian pengaduan sejak Sprint 5." action={<Refresh onClick={l.reload}/>}>
    <ErrorBox error={l.error}/>{l.loading&&<p>Memuat...</p>}{l.data&&<section className="account-section">{l.data.entries.length===0?<Empty>Belum ada aktivitas tercatat.</Empty>:<div className="ops-table-wrap"><table className="ops-table"><thead><tr><th>Waktu</th><th>Administrator</th><th>Tindakan</th><th>Target</th><th>Keputusan</th></tr></thead><tbody>{l.data.entries.map(x=><tr key={x.id}><td>{date(x.createdAt)}</td><td>{x.actor.name}</td><td>{actions[x.action]||x.action}</td><td title={x.targetId}>{x.targetId.slice(0,8)}</td><td>{({APPROVED:'Disetujui',REJECTED:'Ditolak',HIDDEN:'Disembunyikan',RESTORED:'Dipulihkan'} as Record<string,string>)[x.detail]||x.detail}</td></tr>)}</tbody></table></div>}<Pager data={l.data} onChange={setPage}/></section>}
  </Frame>
}
export function AuditLog(){return <Guard level="admin"><AuditInner/></Guard>}
