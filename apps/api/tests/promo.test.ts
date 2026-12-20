import {test} from 'node:test'
import assert from 'node:assert/strict'
import {voucherCode,voucherInput,discountFor,discountedTotal,expectedDiscount} from '../src/modules/promo/policy'
import {commissionFor} from '../src/modules/commerce/payment-policy'
const fixed={code:'hemat',kind:'FIXED',amount:2000,minSubtotal:10000,maxUses:5}
test('voucher normalizes shop codes and enforces valid terms',()=>{
 assert.equal(voucherCode('  hemat-10 '),'HEMAT-10')
 assert.equal(voucherCode(null),null)
 for(const code of ['a','bad code','<html>'])assert.throws(()=>voucherCode(code))
 assert.equal(voucherInput(fixed).code,'HEMAT')
 assert.throws(()=>voucherInput({...fixed,amount:10000}))
 assert.throws(()=>voucherInput({...fixed,kind:'PERCENT',amount:100}))
 assert.throws(()=>voucherInput({...fixed,maxUses:0}))
 assert.throws(()=>voucherInput({...fixed,expiresAt:'2020-01-01T00:00:00Z'}))
})
test('discount uses subtotal, minimum spend, floor rounding and bounds',()=>{
 assert.equal(discountFor({kind:'FIXED',amount:2000,minSubtotal:10000},10000),2000)
 assert.equal(discountFor({kind:'PERCENT',amount:10,minSubtotal:1},10001),1000)
 assert.throws(()=>discountFor({kind:'FIXED',amount:2000,minSubtotal:10000},9999))
 assert.throws(()=>discountFor({kind:'PERCENT',amount:10,minSubtotal:1},1))
 assert.throws(()=>discountFor({kind:'FIXED',amount:100,minSubtotal:1},100))
})
test('total and commission apply discounts before shipping and reject client manipulation',()=>{
 assert.equal(discountedTotal(20000,3000,2000),21000)
 assert.equal(commissionFor(20000-2000,500),900)
 assert.throws(()=>discountedTotal(20000,0,20000))
 assert.throws(()=>discountedTotal(2000000000,10,1))
 assert.equal(expectedDiscount(undefined,null),0)
 assert.equal(expectedDiscount(2000,'HEMAT'),2000)
 assert.throws(()=>expectedDiscount(2000,null))
 assert.throws(()=>expectedDiscount(undefined,'HEMAT'))
})
