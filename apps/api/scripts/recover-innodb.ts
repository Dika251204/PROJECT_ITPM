// Local development recovery only. Never drops, updates, or deletes from the legacy database.
import 'dotenv/config'
import {readFile,writeFile,copyFile,rename} from 'node:fs/promises'
import {constants} from 'node:fs'
import {resolve} from 'node:path'
import {parse} from 'dotenv'
import {database,disconnect} from '../src/db'
import type {Prisma} from '../src/generated/prisma/client'

const OLD='pusat_mercis_uinma', NEW='pusat_mercis_uinma_innodb', TEST='pusat_mercis_uinma_test_innodb'
const tables=['app_settings','users','campus_profiles','vendors','sessions','verification_tokens','categories','products','product_images','product_variants','inventory_movements','cart_items','orders','order_items','order_status_histories','vendor_checkout_settings','delivery_zones','order_payments','print_services','print_order_details','print_documents','order_messages','support_tickets','notifications','audit_entries','payment_submissions']
type Sql=Pick<Prisma.TransactionClient,'$queryRawUnsafe'|'$executeRawUnsafe'>
type Row={n:bigint}
type ForeignKey={child:string;columnName:string;parent:string;parentColumn:string;constraintName:string}
const ident=(s:string)=>{if(!/^[a-zA-Z0-9_]+$/.test(s))throw Error('Invalid identifier');return '\x60'+s+'\x60'}
const full=(db:string,t:string)=>ident(db)+'.'+ident(t)
async function count(q:Sql,table:string,where=''){const [r]=await q.$queryRawUnsafe<Row[]>('SELECT COUNT(*) AS n FROM '+table+where);return BigInt(r.n)}
async function metadata(q:Sql,schema:string){
 const rows=await q.$queryRawUnsafe<{tableName:string;engine:string}[]>('SELECT TABLE_NAME AS tableName, ENGINE AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_TYPE=\'BASE TABLE\'',schema)
 return new Map(rows.map(r=>[r.tableName,r.engine]))
}
async function foreignKeys(q:Sql,schema:string){
 return q.$queryRawUnsafe<ForeignKey[]>('SELECT TABLE_NAME AS child,COLUMN_NAME AS columnName,REFERENCED_TABLE_NAME AS parent,REFERENCED_COLUMN_NAME AS parentColumn,CONSTRAINT_NAME AS constraintName FROM information_schema.KEY_COLUMN_USAGE WHERE TABLE_SCHEMA=? AND REFERENCED_TABLE_SCHEMA=? AND REFERENCED_TABLE_NAME IS NOT NULL',schema,schema)
}
async function columns(q:Sql,schema:string,t:string){
 return (await q.$queryRawUnsafe<{name:string}[]>('SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=? AND TABLE_NAME=? ORDER BY ORDINAL_POSITION',schema,t)).map(r=>r.name)
}
async function expectedForeignKeys(){
 const {readdir}=await import('node:fs/promises')
 const root=resolve('prisma','migrations'),names=new Set<string>()
 for(const dir of await readdir(root,{withFileTypes:true}))if(dir.isDirectory()){
   const sql=await readFile(resolve(root,dir.name,'migration.sql'),'utf8')
   for(const m of sql.matchAll(/CONSTRAINT `([A-Za-z0-9_]+)` FOREIGN KEY/g))names.add(m[1])
 }
 if(names.size!==31)throw Error('Unexpected Sprint 5.1 foreign key manifest')
 return names
}
async function verify(q:Sql,schema:string){
 const meta=await metadata(q,schema),expected=new Set([...tables,'_prisma_migrations'])
 if(meta.size!==expected.size||[...expected].some(t=>meta.get(t)!=='InnoDB'))throw Error('Missing or non-InnoDB table in '+schema)
 const keys=await foreignKeys(q,schema),names=await expectedForeignKeys()
 if(keys.length!==names.size||keys.some(k=>!names.has(k.constraintName)))throw Error('Unexpected or missing foreign keys in '+schema)
 const [checks]=await q.$queryRawUnsafe<{globalChecks:bigint;sessionChecks:bigint}[]>('SELECT @@GLOBAL.foreign_key_checks AS globalChecks, @@SESSION.foreign_key_checks AS sessionChecks')
 if(Number(checks.globalChecks)!==1||Number(checks.sessionChecks)!==1)throw Error('Foreign key checks must be enabled')
 const n=await count(q,full(schema,'_prisma_migrations')," WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL")
 if(n!==9n)throw Error('Expected nine successful migrations for Sprint 5.1')
 console.log(schema+': 27 InnoDB tables, 31 foreign keys, 9 migrations verified')
 return keys
}
async function main(){
 const mode=process.argv[2],url=new URL(process.env.DATABASE_URL||'mysql://invalid/invalid')
 if(url.protocol!=='mysql:'||!['localhost','127.0.0.1'].includes(url.hostname)||process.env.NODE_ENV==='production')throw Error('Expected a local development database; no changes made')
 if(mode==='verify-active'){if(!['/'+NEW,'/'+TEST].includes(url.pathname))throw Error('Expected recovered InnoDB database');await verify(database(),url.pathname.slice(1));return}
 if(url.pathname!=='/'+OLD)throw Error('Expected the original local Mercis database; no changes made')
 const db=database()
 const [current]=await db.$queryRawUnsafe<{name:string}[]>('SELECT DATABASE() AS name')
 if(current.name!==OLD)throw Error('Unexpected original database')
 if(mode==='prepare'||mode==='prepare-resume'){
   const existing=await db.$queryRawUnsafe<{name:string}[]>('SELECT SCHEMA_NAME AS name FROM information_schema.SCHEMATA WHERE SCHEMA_NAME IN (?,?)',NEW,TEST)
   if(mode==='prepare-resume'){
     if(existing.length!==1||existing[0].name!==TEST)throw Error('Resume requires the existing test schema only; leave all databases intact')
     await verify(db,TEST)
     for(const t of tables)if(!['categories','app_settings'].includes(t)&&await count(db,full(TEST,t))!==0n)throw Error('Test fixture cleanup incomplete: '+t+'; leave existing data intact')
   }else if(existing.length)throw Error('Recovery target already exists. Leave it intact and request review before retry.')
   const source=await metadata(db,OLD)
   if(source.size!==26||tables.filter(t=>t!=='payment_submissions').some(t=>!source.has(t)))throw Error('Original database does not match Sprint 5')
   const oldMigrations=await count(db,full(OLD,'_prisma_migrations')," WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL")
   if(oldMigrations!==8n)throw Error('Expected eight successful legacy migrations')
   const [checks]=await db.$queryRawUnsafe<{v:bigint}[]>('SELECT @@GLOBAL.foreign_key_checks AS v')
   if(Number(checks.v)!==1)throw Error('Global foreign key checks disabled; stop and review')
   // Server default only: this does not convert or modify existing tables.
   if(mode==='prepare')await db.$executeRawUnsafe("SET PERSIST default_storage_engine = 'InnoDB'")
   const [engine]=await db.$queryRawUnsafe<{engine:string}[]>('SELECT @@GLOBAL.default_storage_engine AS engine')
   if(engine.engine!=='InnoDB')throw Error('Unable to set persisted default InnoDB')
   console.log(mode==='prepare-resume'?'RESUME VERIFIED; test schema clean and InnoDB default active':'INNODB DEFAULT PERSISTED; legacy database unchanged')
 }else if(mode==='verify-test'){
   await verify(db,TEST)
 }else if(mode==='copy'){
   const keys=await verify(db,NEW),source=await metadata(db,OLD)
   if(!source.has('users'))throw Error('Original database missing')
   const legacyTables=tables.filter(t=>t!=='payment_submissions')
   const report:{table:string;original:string;copied:string;retainedOnlyInLegacy:string}[]=[]
   await db.$transaction(async tx=>{
     // Double check the transaction's own connection, never disable constraints.
     const [c]=await tx.$queryRawUnsafe<{enabled:bigint}[]>('SELECT @@SESSION.foreign_key_checks AS enabled')
     if(Number(c.enabled)!==1)throw Error('Foreign key checks are off')
     for(const t of tables)if(t!=='categories'&&await count(tx,full(NEW,t))!==0n)throw Error('New target is not empty: '+t)
     if(await count(tx,full(NEW,'categories'))!==6n)throw Error('New target has unexpected category seed')
     // Only the freshly migrated target has six generated seed categories. Replace them with the exact source categories.
     await tx.$executeRawUnsafe('DELETE FROM '+full(NEW,'categories'))
     const completed=new Set<string>(),pending=new Set(legacyTables)
     while(pending.size){
       const t=[...pending].find(name=>keys.filter(k=>k.child===name).every(k=>completed.has(k.parent)))
       if(!t)throw Error('Unexpected foreign key dependency cycle')
       const srcCols=await columns(tx,OLD,t),dstCols=await columns(tx,NEW,t)
       if(srcCols.length===0||srcCols.some(c=>!dstCols.includes(c))||dstCols.filter(c=>!srcCols.includes(c)).some(c=>t!=='order_payments'||c!=='proof_revision'))throw Error('Column mismatch for '+t)
       const refs=keys.filter(k=>k.child===t)
       const where=refs.length?' WHERE '+refs.map(k=>'(s.'+ident(k.columnName)+' IS NULL OR EXISTS (SELECT 1 FROM '+full(NEW,k.parent)+' p WHERE p.'+ident(k.parentColumn)+'=s.'+ident(k.columnName)+'))').join(' AND '):''
       const original=await count(tx,full(OLD,t)),eligible=await count(tx,full(OLD,t)+' s',where)
       await tx.$executeRawUnsafe('INSERT INTO '+full(NEW,t)+' ('+srcCols.map(ident).join(',')+') SELECT '+srcCols.map(c=>'s.'+ident(c)).join(',')+' FROM '+full(OLD,t)+' s'+where)
       const copied=await count(tx,full(NEW,t))
       if(copied!==eligible||copied>original)throw Error('Unexpected copy row count for '+t)
       report.push({table:t,original:original.toString(),copied:copied.toString(),retainedOnlyInLegacy:(original-copied).toString()})
       completed.add(t);pending.delete(t)
     }
     // The original schema predates proof revisions; preserve the latest valid proof as the new migration would.
     await tx.$executeRawUnsafe('UPDATE '+full(NEW,'order_payments')+' SET proof_revision=UUID() WHERE proof IS NOT NULL')
     await tx.$executeRawUnsafe('INSERT INTO '+full(NEW,'payment_submissions')+' (id,order_id,proof,status,submitted_at,reviewed_at,rejection_reason) SELECT proof_revision,order_id,proof,proof_status,COALESCE(submitted_at,CURRENT_TIMESTAMP(3)),verified_at,rejection_reason FROM '+full(NEW,'order_payments')+' WHERE proof_revision IS NOT NULL')
     // A full account copy is required. No source data is deleted regardless of this check.
     if(await count(tx,full(OLD,'users'))!==await count(tx,full(NEW,'users')))throw Error('User row count mismatch')
   },{maxWait:10000,timeout:120000})
   console.table(report)
   console.log('VALID DATA COPIED; excluded orphan rows remain in '+OLD)
 }else if(mode==='activate'){
   await verify(db,NEW)
   const oldUsers=await count(db,full(OLD,'users')),newUsers=await count(db,full(NEW,'users'))
   if(oldUsers!==newUsers||oldUsers===0n)throw Error('User copy is not verified')
   const path=resolve('.env'),backup=resolve('.env.pre-innodb'),temp=resolve('.env.innodb-new')
   const original=await readFile(path,'utf8')
   const config=parse(original),oldUrl=new URL(config.DATABASE_URL||'mysql://invalid/invalid')
   if(oldUrl.toString()!==url.toString()||oldUrl.pathname!=='/'+OLD)throw Error('Private .env differs from the active original connection')
   const matches=original.match(/^\s*DATABASE_URL\s*=.*$/gm)
   if(matches?.length!==1)throw Error('Expected a single DATABASE_URL line')
   oldUrl.pathname='/'+NEW
   const revised=original.replace(/^([ \t]*DATABASE_URL[ \t]*=)[^\r\n]*/m,(_,prefix:string)=>prefix+'"'+oldUrl.toString()+'"')
   // Verify all configuration except the DB name remains identical.
   const next=parse(revised)
   if(next.DATABASE_URL!==oldUrl.toString()||Object.keys(config).some(k=>k!=='DATABASE_URL'&&config[k]!==next[k])||Object.keys(config).length!==Object.keys(next).length)throw Error('Unexpected .env change')
   await copyFile(path,backup,constants.COPYFILE_EXCL)
   await writeFile(temp,revised,{flag:'wx',mode:0o600})
   await rename(temp,path)
   console.log('ACTIVATED '+NEW+'; .env.pre-innodb is your private original configuration')
 }else throw Error('Unknown recovery operation')
}
main().catch(e=>{console.error('RECOVERY STOPPED:',e instanceof Error?e.message.replace(/mysql:\/\/[^\s]+/gi,'[redacted database URL]'):'Unexpected failure');process.exitCode=1}).finally(disconnect)
