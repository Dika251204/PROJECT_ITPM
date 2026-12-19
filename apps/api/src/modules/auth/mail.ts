import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { randomUUID } from 'node:crypto'
import nodemailer from 'nodemailer'
type Purpose='VERIFY_EMAIL'|'RESET_PASSWORD'
const unavailable=()=>Object.assign(new Error('Pengiriman email belum tersedia. Coba kembali nanti.'),{status:503})
export function localAppOrigin(env:NodeJS.ProcessEnv=process.env){
 const raw=env.APP_ORIGIN||'http://127.0.0.1:5173'
 let origin:URL
 try{origin=new URL(raw)}catch{throw unavailable()}
 if(origin.origin!==raw||origin.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(origin.hostname))throw unavailable()
 return raw
}
export function allowedAppOrigins(env:NodeJS.ProcessEnv=process.env){
 if(env.NODE_ENV==='production')return env.APP_ORIGIN?[env.APP_ORIGIN]:[]
 return [...new Set(['http://127.0.0.1:5173','http://localhost:5173',...(env.APP_ORIGIN&&env.SERVE_WEB==='1'?[localAppOrigin(env)]:[])])]
}
export function mailConfig(env:NodeJS.ProcessEnv=process.env){
  const local=env.NODE_ENV!=='production'&&['127.0.0.1','localhost'].includes(env.HOST||'127.0.0.1')
  if(local&&!env.SMTP_HOST)return {mode:'local' as const,origin:localAppOrigin(env)}
  let origin:URL
  try{origin=new URL(env.APP_ORIGIN||'')}catch{throw unavailable()}
  const port=Number(env.SMTP_PORT||587)
  if(origin.protocol!=='https:'||origin.origin!==env.APP_ORIGIN||!env.SMTP_HOST||![465,587].includes(port)||!env.SMTP_USER||!env.SMTP_PASSWORD||!env.SMTP_FROM)throw unavailable()
  return {mode:'smtp' as const,origin:origin.origin,host:env.SMTP_HOST,port,user:env.SMTP_USER,password:env.SMTP_PASSWORD,from:env.SMTP_FROM}
}
export function assertLocalMail(){mailConfig()}
export async function sendLocalMail(email:string,purpose:Purpose,value:string){
  const config=mailConfig(),path=purpose==='VERIFY_EMAIL'?'/verifikasi-email':'/reset-password',link=config.origin+path+'#token='+value
  if(config.mode==='local'){
    const dir=resolve('storage','mail');await mkdir(dir,{recursive:true,mode:0o700})
    await writeFile(resolve(dir,`${Date.now()}-${randomUUID()}.json`),JSON.stringify({email,purpose,link,createdAt:new Date().toISOString()},null,2),{mode:0o600,flag:'wx'})
    return
  }
  const transport=nodemailer.createTransport({host:config.host,port:config.port,secure:config.port===465,requireTLS:config.port!==465,auth:{user:config.user,pass:config.password},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,tls:{minVersion:'TLSv1.2',rejectUnauthorized:true}})
  try{await transport.sendMail({from:config.from,to:email,subject:purpose==='VERIFY_EMAIL'?'Verifikasi email Pusat Mercis':'Reset password Pusat Mercis',text:'Buka tautan berikut untuk melanjutkan:\n'+link+'\n\nAbaikan pesan ini jika bukan permintaan Anda.'})}catch{throw unavailable()}finally{transport.close()}
}
