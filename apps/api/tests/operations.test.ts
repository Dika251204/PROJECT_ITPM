import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orderScope,isApproved } from '../src/modules/operations/routes'
type Actor=Parameters<typeof orderScope>[0]
const buyer:Actor={id:'buyer-id',role:'BUYER',emailVerifiedAt:new Date(),campus:{approval:'APPROVED'},vendor:null}
const vendor:Actor={id:'vendor-user',role:'MERCH_VENDOR',emailVerifiedAt:new Date(),campus:null,vendor:{id:'shop-id',approval:'APPROVED'}}
test('operations restricts order scope to approved buyer or own vendor and order kind',()=>{
  assert.deepEqual(orderScope(buyer),{buyerId:'buyer-id'})
  assert.deepEqual(orderScope(vendor),{vendorId:'shop-id',kind:'MERCHANDISE'})
  assert.deepEqual(orderScope({...vendor,role:'PRINT_VENDOR'}),{vendorId:'shop-id',kind:'PRINT'})
  assert.throws(()=>orderScope({...buyer,role:'ADMIN'}),{status:403})
})
test('operations rejects pending, rejected, missing or unverified identities',()=>{
  for(const u of [{...buyer,campus:{approval:'PENDING'}},{...buyer,campus:{approval:'REJECTED'}},{...buyer,campus:null},{...buyer,emailVerifiedAt:null},{...vendor,vendor:null},{...vendor,vendor:{id:'shop-id',approval:'REJECTED'}}]){
    assert.equal(isApproved(u),false)
    assert.throws(()=>orderScope(u),{status:403})
  }
})
