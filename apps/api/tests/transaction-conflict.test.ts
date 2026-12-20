import {test} from 'node:test'
import assert from 'node:assert/strict'
import {isTransactionConflict} from '../src/modules/shared/transaction-conflict'

test('raw query deadlocks and lock wait timeouts wrapped by Prisma 7 are conflicts',()=>{
 for(const originalCode of ['1213','1205']){
  assert.equal(isTransactionConflict({code:'P2010',meta:{driverAdapterError:{cause:{originalCode,kind:'mysql'}}}}),true)
 }
 assert.equal(isTransactionConflict({code:'P2010',meta:{driverAdapterError:{cause:{kind:'TransactionWriteConflict'}}}}),true)
 assert.equal(isTransactionConflict({code:'P2034'}),true)
 assert.equal(isTransactionConflict({code:'P2010',meta:{code:'1213'}}),true)
})
test('unrelated SQL failures are not reported as checkout conflicts',()=>{
 for(const code of ['1064','1452','1054'])assert.equal(isTransactionConflict({code:'P2010',meta:{driverAdapterError:{cause:{originalCode:code}}}}),false)
 assert.equal(isTransactionConflict(new Error('deadlock mentioned in unrelated text')),false)
 assert.equal(isTransactionConflict({code:'P2003'}),false)
})
