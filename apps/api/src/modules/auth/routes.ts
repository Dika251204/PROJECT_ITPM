import { Router, type Request, type Response, type NextFunction } from 'express'
import { pageOptions, orderBy, paged } from '../shared/pagination'
import { audit, notify } from '../operations/events'
import { randomUUID } from 'node:crypto'
import type { PrismaClient } from '../../generated/prisma/client'
import { hashPassword, verifyPassword, token, hashToken } from './security'
import { campusIdentityError, canAutoApproveCampusBuyer } from './campus-policy'

function assertCampusPolicy(email:string, type:string, number:string) {
  if(process.env.NODE_ENV !== 'production') return
  const error = campusIdentityError(email,type,number)
  if(error) fail(400,error)
}
import { assertLocalMail, sendLocalMail, allowedAppOrigins } from './mail'
const cookieName='mercis_session'
const lifetime=7*24*60*60*1000
const fail=(status:number,message:string):never=>{throw Object.assign(new Error(message),{status})}
const input=(value:unknown,min:number,max:number,label:string)=>{if(typeof value!=='string'||value.trim().length<min||value.trim().length>max) return fail(400,`${label} tidak valid`);return value.trim()}
const emailInput=(value:unknown)=>{const s=input(value,3,191,'Email').toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))fail(400,'Email tidak valid');return s}
const passwordInput=(value:unknown)=>{if(typeof value!=='string'||value.length<10||Buffer.byteLength(value)>128)return fail(400,'Password minimal 10 karakter, maksimal 128 byte');return value}
const getCookie=(req:Request)=>{const cookies=(req.headers.cookie||'').split(';').map(v=>v.trim());const v=cookies.find(c=>c.startsWith(cookieName+'='))?.slice(cookieName.length+1);return v&&/^[a-f0-9]{64}$/.test(v)?v:undefined}
const cookieOptions=()=>({httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/'})
const include={campus:true,vendor:true} as const
const publicUser=(u:{id:string;name:string;email:string;role:string;emailVerifiedAt:Date|null;campus:{identityType:string;identityNumber:string;approval:string;reason:string|null}|null;vendor:{id:string;name:string;address:string;phone:string;approval:string;reason:string|null}|null})=>({id:u.id,name:u.name,email:u.email,role:u.role,emailVerified:Boolean(u.emailVerifiedAt),campus:u.campus&&{identityType:u.campus.identityType,identityNumber:u.campus.identityNumber,approval:u.campus.approval,reason:u.campus.reason},vendor:u.vendor&&{id:u.vendor.id,name:u.vendor.name,address:u.vendor.address,phone:u.vendor.phone,approval:u.vendor.approval,reason:u.vendor.reason}})
const limits=new Map<string,{count:number;until:number}>()
function limit(req:Request,res:Response,next:NextFunction){const now=Date.now();for(const [k,v] of limits)if(v.until<=now)limits.delete(k);const key=req.ip||'local';if(!limits.has(key)&&limits.size>=10000)return next(Object.assign(new Error('Terlalu banyak percobaan'),{status:429}));const v=limits.get(key)||{count:0,until:now+15*60*1000};if(v.count>=30){res.set('Retry-After',String(Math.ceil((v.until-now)/1000)));return next(Object.assign(new Error('Terlalu banyak percobaan, coba kembali nanti'),{status:429}))}v.count++;limits.set(key,v);next()}
export function origin(req:Request,_res:Response,next:NextFunction){if(['GET','HEAD','OPTIONS'].includes(req.method))return next();const allowed=allowedAppOrigins();if(!req.headers.origin||!allowed.includes(req.headers.origin))return next(Object.assign(new Error('Origin tidak diizinkan'),{status:403}));if(!req.is('application/json'))return next(Object.assign(new Error('Gunakan JSON'),{status:415}));next()}
export async function sessionUser(db:()=>PrismaClient,req:Request){const raw=getCookie(req);if(!raw)return fail(401,'Silakan masuk');const s=await db().session.findUnique({where:{tokenHash:hashToken(raw)},include:{user:{include}}});if(!s||s.expiresAt<=new Date()||!s.user.active)return fail(401,'Sesi tidak berlaku');return s.user}
export function authRouter(db:()=>PrismaClient){
  const router=Router();router.use((_req,res,next)=>{res.set("Cache-Control","no-store");next()});router.use(origin)
  const session=(req:Request)=>sessionUser(db,req)
  async function admin(req:Request){const u=await session(req);if(u.role!=='ADMIN'||!u.emailVerifiedAt)fail(403,'Akses administrator diperlukan');return u}
  async function issue(userId:string,email:string,purpose:'VERIFY_EMAIL'|'RESET_PASSWORD') {const raw=token();await db().verificationToken.create({data:{tokenHash:hashToken(raw),userId,purpose,expiresAt:new Date(Date.now()+(purpose==='VERIFY_EMAIL'?24*60:30)*60*1000)}});try{await sendLocalMail(email,purpose,raw)}catch(e){await db().verificationToken.deleteMany({where:{tokenHash:hashToken(raw)}});throw e}}
  router.post('/auth/register',limit,async(req,res)=>{
    assertLocalMail();const b=req.body||{};const name=input(b.name,2,120,'Nama'),email=emailInput(b.email);const role=b.role;
    if(role!=='BUYER'&&role!=='MERCH_VENDOR'&&role!=='PRINT_VENDOR')return fail(400,'Jenis akun tidak valid');
    const campus=role==='BUYER'?{identityType:input(b.identityType,2,20,'Jenis identitas'),identityNumber:input(b.identityNumber,3,50,'Nomor identitas')}:undefined;
    if(campus&&!['NIM','NIP','ID_KAMPUS'].includes(campus.identityType))return fail(400,'Jenis identitas tidak valid');
    if(campus) assertCampusPolicy(email,campus.identityType,campus.identityNumber);
    const password=passwordInput(b.password);
    const id=randomUUID();const passwordHash=await hashPassword(password);
    const vendor=role!=='BUYER'?{id:randomUUID(),name:input(b.shopName,2,120,'Nama toko'),address:input(b.address,5,255,'Alamat'),phone:input(b.phone,7,30,'Nomor telepon')}:undefined;
    try{await db().user.create({data:{id,name,email,passwordHash,role,...(campus?{campus:{create:campus}}:{}),...(vendor?{vendor:{create:vendor}}:{})}})}catch(e){if((e as {code?:string}).code==='P2002')return fail(409,'Email atau identitas sudah terdaftar');throw e}
    await issue(id,email,'VERIFY_EMAIL');res.status(201).json({ok:true,message:'Pendaftaran berhasil. Periksa email verifikasi.'})
  })
  router.post('/auth/login',limit,async(req,res)=>{const b=req.body||{};const email=emailInput(b.email),password=passwordInput(b.password);const u=await db().user.findUnique({where:{email},include});const dummy='scrypt-v1:'+'0'.repeat(32)+':'+'0'.repeat(128);const valid=await verifyPassword(password,u?.passwordHash||dummy);if(!u||!valid||!u.active)return fail(401,'Email atau password tidak sesuai');const raw=token();const old=getCookie(req);await db().$transaction(async tx=>{if(old)await tx.session.deleteMany({where:{tokenHash:hashToken(old)}});await tx.session.create({data:{tokenHash:hashToken(raw),userId:u.id,expiresAt:new Date(Date.now()+lifetime)}})});res.cookie(cookieName,raw,{...cookieOptions(),maxAge:lifetime});res.json({ok:true,user:publicUser(u)})})
  router.get('/auth/me',async(req,res)=>{res.json({ok:true,user:publicUser(await session(req))})})
  router.post('/auth/logout',async(req,res)=>{const raw=getCookie(req);if(raw)await db().session.deleteMany({where:{tokenHash:hashToken(raw)}});res.clearCookie(cookieName,cookieOptions());res.json({ok:true})})
  router.post('/auth/resend-verification',limit,async(req,res)=>{assertLocalMail();const u=await session(req);if(!u.emailVerifiedAt)await issue(u.id,u.email,'VERIFY_EMAIL');res.json({ok:true,message:'Permintaan verifikasi diproses.'})})
  router.post('/auth/forgot-password',limit,async(req,res)=>{assertLocalMail();const email=emailInput(req.body?.email);const u=await db().user.findUnique({where:{email}});if(u?.active&&u.emailVerifiedAt)await issue(u.id,u.email,'RESET_PASSWORD');res.json({ok:true,message:'Jika akun memenuhi syarat, tautan reset akan dikirim.'})})
  async function consume(raw:unknown,purpose:'VERIFY_EMAIL'|'RESET_PASSWORD',newPassword?:string){const value=input(raw,64,64,'Token');if(!/^[a-f0-9]{64}$/.test(value))return fail(400,'Token tidak valid');const key=hashToken(value);const passwordHash=newPassword?await hashPassword(newPassword):undefined;
    await db().$transaction(async tx=>{const t=await tx.verificationToken.findUnique({where:{tokenHash:key},include:{user:{include:{campus:true}}}});if(!t||t.purpose!==purpose||t.expiresAt<=new Date()||!t.user.active)return fail(400,'Token tidak berlaku atau sudah digunakan');const removed=await tx.verificationToken.deleteMany({where:{tokenHash:key,purpose,expiresAt:{gt:new Date()}}});if(removed.count!==1)return fail(400,'Token sudah digunakan');if(purpose==='VERIFY_EMAIL'){await tx.user.update({
      where:{id:t.userId},
      data:{emailVerifiedAt:t.user.emailVerifiedAt||new Date()}
    });
    const campus=t.user.campus;
    if(campus&&canAutoApproveCampusBuyer(t.user)){
      const approved=await tx.campusProfile.updateMany({
        where:{
          userId:t.userId,
          approval:'PENDING',
          identityType:campus.identityType,
          identityNumber:campus.identityNumber
        },
        data:{approval:'APPROVED',reason:null}
      });
      if(approved.count===1){
        await notify(tx,t.userId,
          'Akun pembeli disetujui',
          'Email dan identitas kampus telah diverifikasi. Akun Anda sudah aktif.');
      }
    }}else{await tx.user.update({where:{id:t.userId},data:{passwordHash}});await tx.session.deleteMany({where:{userId:t.userId}});await tx.verificationToken.deleteMany({where:{userId:t.userId,purpose}})}})
  }
  router.post('/auth/verify-email',limit,async(req,res)=>{await consume(req.body?.token,'VERIFY_EMAIL');res.json({ok:true,message:'Email terverifikasi.'})})
  router.post('/auth/reset-password',limit,async(req,res)=>{await consume(req.body?.token,'RESET_PASSWORD',passwordInput(req.body?.password));res.clearCookie(cookieName,cookieOptions());res.json({ok:true,message:'Password diperbarui. Silakan masuk kembali.'})})
  router.patch('/users/me',async(req,res)=>{const u=await session(req);const name=input(req.body?.name,2,120,'Nama');const next=await db().user.update({where:{id:u.id},data:{name},include});res.json({ok:true,user:publicUser(next)})})
  router.get('/admin/applications',async(req,res)=>{await admin(req);const p=pageOptions(req.query.page);const result=paged(await db().user.findMany({where:{role:{not:'ADMIN'}},include,orderBy,skip:p.skip,take:p.take}),p);res.json({ok:true,users:result.items.map(publicUser),page:result.page,hasMore:result.hasMore})})
  router.patch('/users/me/reapply',limit,async(req,res)=>{const u=await session(req);if(u.role==='ADMIN'||!u.emailVerifiedAt)return fail(403,'Verifikasi email diperlukan');const b=req.body??{};try{await db().$transaction(async tx=>{
    if(u.role==='BUYER'&&u.campus){const identityType=input(b.identityType,2,20,'Jenis identitas'),identityNumber=input(b.identityNumber,3,50,'Identitas');if(!['NIM','NIP','ID_KAMPUS'].includes(identityType))return fail(400,'Jenis identitas tidak valid');
      assertCampusPolicy(u.email,identityType,identityNumber);
      const r=await tx.campusProfile.updateMany({where:{userId:u.id,approval:'REJECTED'},data:{identityType,identityNumber,approval:'PENDING',reason:null}});if(!r.count)return fail(409,'Pengajuan hanya bisa dilakukan ulang setelah ditolak')}
    else if(u.vendor){const name=input(b.shopName,2,120,'Nama toko'),address=input(b.address,5,255,'Alamat'),phone=input(b.phone,7,30,'Telepon');const r=await tx.vendor.updateMany({where:{userId:u.id,approval:'REJECTED'},data:{name,address,phone,approval:'PENDING',reason:null}});if(!r.count)return fail(409,'Pengajuan hanya bisa dilakukan ulang setelah ditolak')}
    else return fail(403,'Profil tidak tersedia')
    await notify(tx,u.id,'Pengajuan ulang diterima','Administrator akan meninjau kembali data Anda.')
  })}catch(e){if((e as {code?:string}).code==='P2002')return fail(409,'Identitas sudah terdaftar');throw e}res.json({ok:true,user:publicUser(await db().user.findUniqueOrThrow({where:{id:u.id},include}))})})
  router.patch('/admin/applications/:id',async(req,res)=>{const actor=await admin(req);const approval=req.body?.approval;if(approval!=='APPROVED'&&approval!=='REJECTED')return fail(400,'Keputusan tidak valid');const reason=approval==='REJECTED'?input(req.body?.reason,3,255,'Alasan'):null;const u=await db().user.findUnique({where:{id:String(req.params.id)},include});if(!u||u.role==='ADMIN'||!u.emailVerifiedAt)return fail(409,'Akun tidak dapat diproses sebelum verifikasi email');
    if(approval==='APPROVED'&&u.campus) {
      assertCampusPolicy(u.email,u.campus.identityType,u.campus.identityNumber)
    }
    await db().$transaction(async tx=>{if(u.campus){const r=await tx.campusProfile.updateMany({where:{userId:u.id,approval:'PENDING'},data:{approval,reason}});if(!r.count)return fail(409,'Pengajuan sudah diproses')}else if(u.vendor){const r=await tx.vendor.updateMany({where:{userId:u.id,approval:'PENDING'},data:{approval,reason}});if(!r.count)return fail(409,'Pengajuan sudah diproses')}else return fail(404,'Pengajuan tidak ditemukan');await audit(tx,actor.id,'ACCOUNT_REVIEW',u.id,approval);await notify(tx,u.id,'Status pengajuan berubah',approval==='APPROVED'?'Pengajuan akun disetujui.':'Pengajuan akun ditolak. Periksa profil Anda.')});res.json({ok:true})})
  return router
}
