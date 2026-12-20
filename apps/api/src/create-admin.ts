import 'dotenv/config'
import { randomUUID, randomBytes } from 'node:crypto'
import { database, disconnect } from './db'
import { hashPassword } from './modules/auth/security'
async function main(){const email=(process.argv[2]||'').trim().toLowerCase();if(process.env.NODE_ENV==='production'&&!process.argv.includes('--confirm-production'))throw Error('Production provisioning requires --confirm-production');if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>191)throw Error('Usage: create-admin admin@example.test');if(await database().user.findUnique({where:{email}}))throw Error('Email sudah terdaftar. Tidak diubah.');const password=randomBytes(18).toString('base64url');await database().user.create({data:{id:randomUUID(),name:'Administrator',email,passwordHash:await hashPassword(password),role:'ADMIN',emailVerifiedAt:new Date()}});console.log('Administrator dibuat:',email);console.log('Password (simpan privat, jangan kirim ke chat):',password)}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>disconnect())
