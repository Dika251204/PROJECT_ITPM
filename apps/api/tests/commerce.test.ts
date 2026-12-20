import { test } from 'node:test'
import assert from 'node:assert/strict'
import { totalOf, allowedTransition } from '../src/modules/commerce/policy'
test('commerce calculates bounded integer totals',()=>{assert.equal(totalOf([{price:25000,quantity:2},{price:10000,quantity:1}]),60000);assert.throws(()=>totalOf([{price:1,quantity:0}]));assert.throws(()=>totalOf([{price:100000000,quantity:99}]));assert.throws(()=>totalOf([{price:1.5,quantity:2}]))})
test('commerce enforces order state transitions',()=>{assert.equal(allowedTransition('PENDING','CANCELLED','buyer'),true);assert.equal(allowedTransition('CONFIRMED','CANCELLED','buyer'),false);assert.equal(allowedTransition('PENDING','COMPLETED','vendor'),false);assert.equal(allowedTransition('READY','COMPLETED','vendor'),true);assert.equal(allowedTransition('COMPLETED','CANCELLED','vendor'),false);assert.equal(allowedTransition('CANCELLED','CANCELLED','vendor'),false)})
