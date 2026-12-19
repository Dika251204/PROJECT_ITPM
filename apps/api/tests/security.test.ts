import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hashPassword,verifyPassword,token,hashToken } from '../src/modules/auth/security'
test('password hashing uses unique salts and verifies correctly',async()=>{const a=await hashPassword('password-for-test'),b=await hashPassword('password-for-test');assert.notEqual(a,b);assert.equal(await verifyPassword('password-for-test',a),true);assert.equal(await verifyPassword('wrong',a),false);assert.equal(await verifyPassword('wrong','invalid'),false)})
test('tokens have 256 bits and are hashed before storage',()=>{const a=token(),b=token();assert.match(a,/^[a-f0-9]{64}$/);assert.notEqual(a,b);assert.notEqual(hashToken(a),a);assert.equal(hashToken(a),hashToken(a))})
