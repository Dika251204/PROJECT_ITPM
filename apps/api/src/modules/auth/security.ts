import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
export const token = () => randomBytes(32).toString('hex')
export const hashToken = (value: string) => createHash('sha256').update(value).digest('hex')
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024},(err,key)=>err?reject(err):resolve(key)))
export async function hashPassword(password:string) {
  const salt=randomBytes(16)
  return `scrypt-v1:${salt.toString('hex')}:${(await derive(password,salt)).toString('hex')}`
}
export async function verifyPassword(password:string,stored:string) {
  const [version,salt,key,...extra]=stored.split(':')
  if(version!=='scrypt-v1'||extra.length||!/^[a-f0-9]{32}$/.test(salt||'')||!/^[a-f0-9]{128}$/.test(key||''))return false
  return timingSafeEqual(await derive(password,Buffer.from(salt,'hex')),Buffer.from(key,'hex'))
}
