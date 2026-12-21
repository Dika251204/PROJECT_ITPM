import {test} from 'node:test'
import assert from 'node:assert/strict'
import {assertTransactionalSchema,schemaGate} from '../src/modules/shared/storage-integrity'
import {readdirSync,readFileSync} from 'node:fs'
import {resolve} from 'node:path'

const root=resolve('prisma','migrations')
const sql=readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>readFileSync(resolve(root,d.name,'migration.sql'),'utf8')).join('\n')
const tables=['_prisma_migrations',...Array.from(sql.matchAll(/CREATE TABLE `([A-Za-z0-9_]+)`/g),m=>m[1])]
const keys=Array.from(sql.matchAll(/CONSTRAINT `([A-Za-z0-9_]+)` FOREIGN KEY/g),m=>m[1])
function reader(engine='InnoDB',missing=false,checks=1n){
 return {$queryRaw:async(strings:TemplateStringsArray)=>{
   const query=strings.join('')
   if(query.includes('foreign_key_checks'))return [{globalChecks:checks,sessionChecks:checks}]
   if(query.includes('information_schema.TABLES')){
   assert.ok(query.includes('CAST(TABLE_NAME AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS name'))
   assert.ok(query.includes('CAST(ENGINE AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS engine'))
   return tables.map(name=>({name,engine}))
   }
   assert.ok(query.includes('CAST(CONSTRAINT_NAME AS CHAR CHARACTER SET utf8mb4) COLLATE utf8mb4_unicode_ci AS name'))
   return (missing?keys.slice(1):keys).map(name=>({name}))
 }} as unknown as Parameters<typeof assertTransactionalSchema>[0]
}
test('database gate rejects MyISAM, missing foreign keys and disabled checks',async()=>{
 await assertTransactionalSchema(reader())
 await assert.rejects(assertTransactionalSchema(reader('MyISAM')))
 await assert.rejects(assertTransactionalSchema(reader('InnoDB',true)))
 await assert.rejects(assertTransactionalSchema(reader('InnoDB',false,0n)))
})
test('database gate retries after repair and coalesces concurrent checks',async()=>{
 let calls=0,active=reader('MyISAM')
 const check=schemaGate(()=>{calls++;return active})
 await assert.rejects(check())
 active=reader()
 await Promise.all([check(),check(),check()])
 await check();assert.equal(calls,2)
})
