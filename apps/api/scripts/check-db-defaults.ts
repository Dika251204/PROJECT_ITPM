import 'dotenv/config'
import {PrismaMariaDb} from '@prisma/adapter-mariadb'
import {PrismaClient} from '../src/generated/prisma/client'
import {dbConnection} from '../src/modules/shared/runtime'
// Read only. Connect to information_schema so a fresh target database need not exist yet.
async function main(){
 const config=dbConnection(),db=new PrismaClient({adapter:new PrismaMariaDb({...config,database:'information_schema'})})
 try{
  const [state]=await db.$queryRaw<{globalEngine:string;sessionEngine:string;globalChecks:bigint;sessionChecks:bigint}[]> `SELECT @@GLOBAL.default_storage_engine AS globalEngine, @@SESSION.default_storage_engine AS sessionEngine, @@GLOBAL.foreign_key_checks AS globalChecks, @@SESSION.foreign_key_checks AS sessionChecks`
  if(!state||state.globalEngine.toLowerCase()!=='innodb'||state.sessionEngine.toLowerCase()!=='innodb'||Number(state.globalChecks)!==1||Number(state.sessionChecks)!==1)throw Error('Migration blocked: set MySQL default engine to InnoDB and enforce foreign keys before migrating. Do not reset data.')
  console.log('DATABASE DEFAULTS VERIFIED: InnoDB and foreign keys enabled')
 }finally{await db.$disconnect()}
}
main().catch(e=>{console.error(e instanceof Error?e.message:'Database preflight failed');process.exitCode=1})
