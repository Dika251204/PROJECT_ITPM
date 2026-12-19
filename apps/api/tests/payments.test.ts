import { test } from 'node:test'
import assert from 'node:assert/strict'
import { commissionFor, commissionRate, paymentMethod, fulfillment, canCancelPayment } from '../src/modules/commerce/payment-policy'
test('commission excludes shipping, integer rounding and rate defaults',()=>{assert.equal(commissionFor(25000,500),1250);assert.equal(commissionFor(99,500),4);assert.equal(commissionFor(25000,0),0);assert.equal(commissionRate('0'),0);assert.throws(()=>commissionRate('-1'));assert.throws(()=>commissionRate('10001'))})
test('payment method and fulfillment validation',()=>{assert.equal(paymentMethod('QRIS'),'QRIS');assert.equal(fulfillment('DELIVERY'),'DELIVERY');assert.throws(()=>paymentMethod('CARD'));assert.throws(()=>fulfillment('OTHER'))})
test('paid and pending proofs cannot cancel',()=>{assert.equal(canCancelPayment('UNPAID','SUBMITTED'),false);assert.equal(canCancelPayment('PAID','VERIFIED'),false);assert.equal(canCancelPayment('UNPAID','REJECTED'),true);assert.equal(canCancelPayment('UNPAID'),true)})
