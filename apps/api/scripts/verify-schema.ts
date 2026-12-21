import 'dotenv/config'
import {readdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {database,disconnect} from '../src/db'
import {assertTransactionalSchema} from '../src/modules/shared/storage-integrity'
import {dbConnection} from '../src/modules/shared/runtime'
import {assertNotDemo,demoMarker} from '../src/modules/shared/demo-policy'
async function main(){
 const url=new URL(process.env.DATABASE_URL||'mysql://invalid/invalid')
 const production=process.argv.includes('--production')
 if(production){if(process.env.NODE_ENV!=='production')throw Error('Production verification requires NODE_ENV=production');dbConnection()}
 else if(url.protocol!=='mysql:'||!['localhost','127.0.0.1'].includes(url.hostname)||!['/pusat_mercis_uinma_innodb','/pusat_mercis_uinma_test_innodb'].includes(url.pathname)||process.env.NODE_ENV==='production')throw Error('Expected recovered local InnoDB schema')
 const db=database()
 if(process.argv[2]==='--preflight'){
  if(url.pathname!=='/pusat_mercis_uinma_innodb')throw Error('Expected active recovered application database')
  const [flags]=await db.$queryRaw<{globalChecks:bigint;sessionChecks:bigint}[]>`SELECT @@GLOBAL.foreign_key_checks AS globalChecks, @@SESSION.foreign_key_checks AS sessionChecks`
  const tables=await db.$queryRaw<{engine:string}[]>`SELECT CAST(ENGINE AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS engine FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE() AND TABLE_TYPE='BASE TABLE'`
  const [keys]=await db.$queryRaw<{n:bigint}[]>`SELECT COUNT(*) AS n FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE()`
  const [migrations]=await db.$queryRaw<{n:bigint}[]>`SELECT COUNT(*) AS n FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`
  if(Number(flags?.globalChecks)!==1||Number(flags?.sessionChecks)!==1||tables.length!==30||tables.some(t=>t.engine!=='InnoDB')||Number(keys.n)!==37||Number(migrations.n)!==10)throw Error('Expected verified Sprint 6A InnoDB baseline')
  console.log('MAIN INNODB BASELINE VERIFIED')
  return
 }
 await assertTransactionalSchema(db)
 if(production)assertNotDemo(true,await db.appSetting.findUnique({where:{key:demoMarker}}))
 const migrations=(await readdir(resolve('prisma','migrations'),{withFileTypes:true})).filter(d=>d.isDirectory()).map(d=>d.name)
 const rows=await db.$queryRaw<{migration_name:string}[]>`SELECT CAST(migration_name AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`
 if(rows.length!==migrations.length||migrations.some(name=>!rows.some(r=>r.migration_name===name)))throw Error('Migration manifest mismatch')
 const [stats]=await db.$queryRaw<{n:bigint}[]>`SELECT COUNT(*) AS n FROM information_schema.REFERENTIAL_CONSTRAINTS WHERE CONSTRAINT_SCHEMA=DATABASE()`
 console.log('SCHEMA VERIFIED:',url.pathname.slice(1),migrations.length+' migrations, '+String(stats.n)+' foreign keys, InnoDB only')
}
main().catch(e=>{console.error(e instanceof Error?e.message.replace(/mysql:\/\/[^\s]+/gi,'[redacted]'):e);process.exitCode=1}).finally(disconnect)
