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
  const provider=env.MAIL_PROVIDER
  if(provider&&provider!=='smtp'&&provider!=='gmail-api')throw unavailable()
  if(local&&!provider&&!env.SMTP_HOST)return {mode:'local' as const,origin:localAppOrigin(env)}
  let origin:URL
  try{origin=new URL(env.APP_ORIGIN||'')}catch{throw unavailable()}
  if(provider==='gmail-api'){
    if(origin.protocol!=='https:'||origin.origin!==env.APP_ORIGIN||
       !env.GMAIL_CLIENT_ID||!env.GMAIL_CLIENT_SECRET||
       !env.GMAIL_REFRESH_TOKEN||!env.GMAIL_FROM)throw unavailable()
    const config:GmailConfig={
      mode:'gmail-api',
      origin:origin.origin,
      clientId:env.GMAIL_CLIENT_ID,
      clientSecret:env.GMAIL_CLIENT_SECRET,
      refreshToken:env.GMAIL_REFRESH_TOKEN,
      from:env.GMAIL_FROM
    }
    return config
  }
  const port=Number(env.SMTP_PORT||587)
  if(origin.protocol!=='https:'||origin.origin!==env.APP_ORIGIN||!env.SMTP_HOST||![465,587].includes(port)||!env.SMTP_USER||!env.SMTP_PASSWORD||!env.SMTP_FROM)throw unavailable()
  return {mode:'smtp' as const,origin:origin.origin,host:env.SMTP_HOST,port,user:env.SMTP_USER,password:env.SMTP_PASSWORD,from:env.SMTP_FROM}
}
type GmailConfig={
  mode:'gmail-api'
  origin:string
  clientId:string
  clientSecret:string
  refreshToken:string
  from:string
}

type MailMessage={
  to:string
  subject:string
  text:string
}

export async function sendGmailMail(
  config:GmailConfig,
  message:MailMessage,
  request:typeof fetch=fetch
){
  try{
    const tokenResponse=await request(
      'https://oauth2.googleapis.com/token',
      {
        method:'POST',
        body:new URLSearchParams({
          client_id:config.clientId,
          client_secret:config.clientSecret,
          refresh_token:config.refreshToken,
          grant_type:'refresh_token'
        }),
        redirect:'error',
        signal:AbortSignal.timeout(15000)
      }
    )

    if(!tokenResponse.ok)throw unavailable()

    const token=await tokenResponse.json() as {
      access_token?:string
    }

    if(typeof token.access_token!=='string'||
       !token.access_token)throw unavailable()

    const transport=nodemailer.createTransport({
      streamTransport:true,
      buffer:true,
      newline:'windows',
      disableFileAccess:true,
      disableUrlAccess:true
    })

    const mime=await transport.sendMail({
      from:config.from,
      ...message
    })

    if(!Buffer.isBuffer(mime.message))throw unavailable()

    const response=await request(
      'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
      {
        method:'POST',
        headers:{
          Authorization:'Bearer '+token.access_token,
          'Content-Type':'application/json'
        },
        body:JSON.stringify({
          raw:mime.message.toString('base64url')
        }),
        redirect:'error',
        signal:AbortSignal.timeout(20000)
      }
    )

    if(!response.ok)throw unavailable()

    const result=await response.json() as {id?:string}
    if(!result.id)throw unavailable()
  }catch{
    throw unavailable()
  }
}

export function assertLocalMail(){mailConfig()}
export async function sendLocalMail(email:string,purpose:Purpose,value:string){
  const config=mailConfig(),path=purpose==='VERIFY_EMAIL'?'/verifikasi-email':'/reset-password',link=config.origin+path+'#token='+value
  if(config.mode==='local'){
    const dir=resolve('storage','mail');await mkdir(dir,{recursive:true,mode:0o700})
    await writeFile(resolve(dir,`${Date.now()}-${randomUUID()}.json`),JSON.stringify({email,purpose,link,createdAt:new Date().toISOString()},null,2),{mode:0o600,flag:'wx'})
    return
  }
  const message={
    to:email,
    subject:purpose==='VERIFY_EMAIL'?'Verifikasi email Pusat Mercis':'Reset password Pusat Mercis',
    text:'Buka tautan berikut untuk melanjutkan:\n'+link+'\n\nAbaikan pesan ini jika bukan permintaan Anda.'
  }

  if(config.mode==='gmail-api'){
    await sendGmailMail(config,message)
    return
  }

  const transport=nodemailer.createTransport({host:config.host,port:config.port,secure:config.port===465,requireTLS:config.port!==465,auth:{user:config.user,pass:config.password},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:20000,tls:{minVersion:'TLSv1.2',rejectUnauthorized:true}})
  try{await transport.sendMail({from:config.from,...message})}catch{throw unavailable()}finally{transport.close()}
}
