import {useEffect,useState,type ReactNode} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {Bell,ChartNoAxesCombined,ChevronDown,ClipboardList,Heart,LifeBuoy,MessagesSquare,Package,Printer,ReceiptText,Settings,ShieldCheck,ShoppingCart,Store,Tag,UserRound,WalletCards,type LucideIcon} from 'lucide-react'
import {useAuth} from '../features/auth/Auth'
import {navigationFor,currentNav,isWorkspacePath,type IconName} from './navigation'
const icons:Record<IconName,LucideIcon>={chart:ChartNoAxesCombined,cart:ShoppingCart,heart:Heart,package:Package,printer:Printer,shield:ShieldCheck,receipt:ReceiptText,tag:Tag,wallet:WalletCards,store:Store,settings:Settings,clipboard:ClipboardList,user:UserRound,message:MessagesSquare,bell:Bell,help:LifeBuoy}

/** Only navigation and layout; the existing page guards and server permissions remain authoritative. */
export function Workspace({children}:{children:ReactNode}){
 const {user}=useAuth(),{pathname}=useLocation(),[open,setOpen]=useState(false)
 useEffect(()=>setOpen(false),[pathname])
 if(!user||!isWorkspacePath(pathname))return <>{children}</>
 const {account,roleLabel,sections}=navigationFor(user)
 const current=currentNav(pathname,sections)
 return <div className="workspace-layout shell">
  <aside className="workspace-sidebar">
   <Link className="workspace-identity" to={account}><span className="workspace-avatar" aria-hidden="true">{user.name.trim().slice(0,1).toUpperCase()||'U'}</span><span><strong>{user.vendor?.name||user.name}</strong><small>{roleLabel}</small></span></Link>
   <button className="workspace-mobile-menu button subtle" type="button" aria-expanded={open} aria-controls="workspace-navigation" onClick={()=>setOpen(v=>!v)}><span>{current?.label||'Menu akun'}</span><ChevronDown size={19} className={open?'expanded':''}/></button>
   <nav id="workspace-navigation" aria-label={'Menu '+roleLabel} className={'workspace-nav'+(open?' is-open':'')}>{sections.map(s=><div className="workspace-nav-section" key={s.label}><h2>{s.label}</h2>{s.items.map(i=>{const Icon=icons[i.icon];return <Link to={i.to} key={i.to} className={'workspace-nav-link'+(current?.to===i.to?' selected':'')} aria-current={current?.to===i.to?'page':undefined} onClick={()=>setOpen(false)}><Icon size={19} strokeWidth={1.8} aria-hidden="true"/><span>{i.label}</span></Link>})}</div>)}</nav>
  </aside>
  <div className="workspace-content">{children}</div>
 </div>
}
