import {existsSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {mailConfig} from '../auth/mail'
type Env=NodeJS.ProcessEnv
const loopback=(host:string)=>['127.0.0.1','localhost','::1','[::1]'].includes(host)
const fail=(message:string):never=>{throw Error(message)}
export function dbConnection(env:Env=process.env){
 let url:URL
 try{url=new URL(env.DATABASE_URL||'')}catch{return fail('DATABASE_URL tidak valid atau belum disetel')}
 if(url.protocol!=='mysql:'||!url.hostname||!url.username||url.pathname.length<2||url.hash)return fail('DATABASE_URL harus berbentuk URL MySQL')
 const host=url.hostname.replace(/^\[|\]$/g,''),port=Number(url.port||3306),user=decodeURIComponent(url.username),password=decodeURIComponent(url.password),database=decodeURIComponent(url.pathname.slice(1))
 if(!Number.isInteger(port)||port<1||port>65535||!database||database.includes('/'))return fail('Konfigurasi database tidak valid')
 if(env.DB_TLS!==undefined&&!['0','1'].includes(env.DB_TLS))return fail('DB_TLS harus 0 atau 1')
 const tls=env.DB_TLS==='1'
 if(env.DB_TLS_CA_FILE&&!tls)return fail('DB_TLS_CA_FILE memerlukan DB_TLS=1')
 if(env.NODE_ENV==='production'){
  if(user.toLowerCase()==='root'||!password)return fail('Produksi memerlukan akun database non-root dengan password')
  if(database.toLowerCase().includes('_test')||database==='information_schema'||database==='mysql')return fail('Database produksi tidak boleh memakai schema test/sistem')
  if(!loopback(host)&&!tls)return fail('Database produksi jarak jauh memerlukan DB_TLS=1')
 }
 return {host,port,user,password,database,connectionLimit:5,connectTimeout:3000,...(tls?{ssl:{rejectUnauthorized:true,...(env.DB_TLS_CA_FILE?{ca:readFileSync(resolve(env.DB_TLS_CA_FILE),'utf8')}:{})}}:{})}
}
export function runtimeConfig(env:Env=process.env,webRoot=fileURLToPath(new URL('../../../../web/dist/',import.meta.url))){
 const production=env.NODE_ENV==='production',host=env.HOST||'127.0.0.1',port=Number(env.PORT||3001)
 if(!Number.isInteger(port)||port<1||port>65535)return fail('PORT tidak valid')
 if(env.SERVE_WEB!==undefined&&!['0','1'].includes(env.SERVE_WEB))return fail('SERVE_WEB harus 0 atau 1')
 if(env.TRUST_PROXY!==undefined&&!['none','loopback'].includes(env.TRUST_PROXY))return fail('TRUST_PROXY harus none atau loopback')
 if(production){
  dbConnection(env)
  mailConfig(env) // fail fast instead of serving a deployment that cannot verify email
  if(env.SERVE_WEB==='0')return fail('Produksi Mercis menggunakan satu origin; SERVE_WEB tidak boleh 0')
  if(env.TRUST_PROXY==='loopback'&&!loopback(host))return fail('TRUST_PROXY=loopback memerlukan API bind loopback')
 }
 const serveWeb=production||env.SERVE_WEB==='1'
 if(serveWeb&&!existsSync(resolve(webRoot,'index.html')))return fail('Frontend belum dibangun. Jalankan pnpm build terlebih dahulu.')
 if(serveWeb&&!production&&!loopback(host))return fail('Pratinjau lokal hanya boleh bind ke loopback')
 return {production,host,port,webRoot:serveWeb?webRoot:undefined,trustProxy:production&&env.TRUST_PROXY==='loopback'?'loopback' as const:false as const}
}
