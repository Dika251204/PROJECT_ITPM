import { test } from 'node:test'
import assert from 'node:assert/strict'
import { campusIdentityError } from '../src/modules/auth/campus-policy'

test('buyer campus identity restrictions',()=>{
  assert.ok(campusIdentityError('buyer@gmail.com','NIM','123456789'))
  assert.ok(campusIdentityError('buyer@uinmataram.ac.id.invalid','NIM','123456789'))
  assert.ok(campusIdentityError('123456789.mhs@uinmataram.ac.id','NIM','987654321'))
  assert.ok(campusIdentityError('123456789.mhs@uinmataram.ac.id','NIP','123456789'))
  assert.ok(campusIdentityError('123456789.mhs+test@uinmataram.ac.id','NIM','123456789'))
  assert.equal(campusIdentityError('123456789.mhs@uinmataram.ac.id','NIM','123456789'),null)
  assert.equal(campusIdentityError('pegawai@uinmataram.ac.id','NIP','123456789'),null)
})
