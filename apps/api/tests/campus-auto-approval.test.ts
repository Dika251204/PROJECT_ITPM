import {test} from 'node:test'
import assert from 'node:assert/strict'
import {canAutoApproveCampusBuyer} from '../src/modules/auth/campus-policy'

const buyer = {
  role:'BUYER',
  email:'123456789.mhs@uinmataram.ac.id',
  emailVerifiedAt:null,
  active:true,
  campus:{
    identityType:'NIM',
    identityNumber:'123456789',
    approval:'PENDING'
  }
}

test('Valid campus buyer eligible during first email verification',()=>{
  assert.equal(canAutoApproveCampusBuyer(buyer),true)
})

test('Campus staff buyer eligible during first verification',()=>{
  assert.equal(canAutoApproveCampusBuyer({
    ...buyer,
    email:'pegawai@uinmataram.ac.id',
    campus:{...buyer.campus,identityType:'NIP'}
  }),true)
})

test('External email cannot receive automatic approval',()=>{
  assert.equal(canAutoApproveCampusBuyer({
    ...buyer,email:'buyer@gmail.com'
  }),false)
})

test('Incorrect NIM cannot receive automatic approval',()=>{
  assert.equal(canAutoApproveCampusBuyer({
    ...buyer,
    campus:{...buyer.campus,identityNumber:'987654321'}
  }),false)
})

test('Vendor and admin cannot receive automatic approval',()=>{
  for(const role of ['MERCH_VENDOR','PRINT_VENDOR','ADMIN']){
    assert.equal(canAutoApproveCampusBuyer({...buyer,role}),false)
  }
})

test('Rejected and previously approved accounts remain unchanged',()=>{
  for(const approval of ['REJECTED','APPROVED']){
    assert.equal(canAutoApproveCampusBuyer({
      ...buyer,campus:{...buyer.campus,approval}
    }),false)
  }
})

test('Inactive and previously verified accounts remain unchanged',()=>{
  assert.equal(canAutoApproveCampusBuyer({
    ...buyer,active:false
  }),false)
  assert.equal(canAutoApproveCampusBuyer({
    ...buyer,emailVerifiedAt:new Date()
  }),false)
})
