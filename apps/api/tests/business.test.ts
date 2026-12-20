import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fulfilled,reviewInput,reviewSummary,receiptNumber} from '../src/modules/business/policy'
test('reviews and settlement invoice require completed paid orders',()=>{assert.equal(fulfilled('COMPLETED','PAID'),true);for(const state of ['PENDING','CONFIRMED','READY','CANCELLED'])assert.equal(fulfilled(state,'PAID'),false);assert.equal(fulfilled('COMPLETED','UNPAID'),false)})
test('reviews validate integer stars and bounded comment',()=>{assert.deepEqual(reviewInput({rating:5,comment:' Baik '}),{rating:5,comment:'Baik'});for(const rating of [0,6,1.5,'5',null])assert.throws(()=>reviewInput({rating}));assert.throws(()=>reviewInput({rating:3,comment:'x'.repeat(1001)}));assert.deepEqual(reviewSummary(0,null),{count:0,average:null});assert.deepEqual(reviewSummary(3,4.3333),{count:3,average:4.3});assert.equal(receiptNumber('abc-def'),'MRC-ABC-DEF')})
