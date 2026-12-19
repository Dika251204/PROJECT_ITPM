import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {navigationFor,currentNav,isWorkspacePath,accountPath} from '../apps/web/src/app/navigation.ts'
const pathsFor=(role,verified=true,approval='APPROVED')=>navigationFor({role,emailVerified:verified,campus:role==='BUYER'?{approval}:null,vendor:role.endsWith('VENDOR')?{approval}:null}).sections
const flatten=sections=>sections.flatMap(s=>s.items.map(i=>i.to))
test('approved account navigation includes only role-related management destinations',()=>{
 const buyer=flatten(pathsFor('BUYER')),merch=flatten(pathsFor('MERCH_VENDOR')),print=flatten(pathsFor('PRINT_VENDOR')),admin=flatten(pathsFor('ADMIN'))
 for(const list of [buyer,merch,print,admin])assert.ok(list.includes('/dashboard/ringkasan'))
 assert.ok(buyer.includes('/keranjang')&&buyer.includes('/pesanan/cetak'))
 assert.ok(!buyer.includes('/dashboard/voucher')&&!buyer.includes('/dashboard/admin/komisi'))
 assert.ok(merch.includes('/dashboard/merchandise/produk')&&!merch.includes('/dashboard/print/layanan'))
 assert.ok(print.includes('/dashboard/print/layanan')&&!print.includes('/dashboard/merchandise/produk'))
 assert.ok(merch.includes('/dashboard/voucher')&&print.includes('/dashboard/voucher'))
 assert.ok(admin.includes('/dashboard/admin/komisi')&&!admin.includes('/keranjang')&&!admin.includes('/dashboard/voucher'))
})
test('unverified and pending accounts retain profile and appropriate support only',()=>{
 for(const role of ['BUYER','MERCH_VENDOR','PRINT_VENDOR','ADMIN']){
  const list=flatten(pathsFor(role,false));assert.deepEqual(list,[accountPath(role),'/bantuan'])
 }
 assert.deepEqual(flatten(pathsFor('BUYER',true,'PENDING')),['/akun','/notifikasi','/bantuan'])
 assert.deepEqual(flatten(pathsFor('MERCH_VENDOR',true,'REJECTED')),['/dashboard/merchandise','/notifikasi','/bantuan'])
})
test('nested paths select specific links and public pages do not display workspace',()=>{
 const buyer=pathsFor('BUYER'),merch=pathsFor('MERCH_VENDOR')
 assert.equal(currentNav('/pesanan/cetak',buyer).to,'/pesanan/cetak')
 assert.equal(currentNav('/pesanan/order-id/ulasan',buyer).to,'/pesanan')
 assert.equal(currentNav('/dashboard/merchandise/produk/id',merch).to,'/dashboard/merchandise/produk')
 for(const path of ['/','/katalog','/print','/print/ulasan/id','/login','/vendor/daftar','/pesananx'])assert.ok(!isWorkspacePath(path))
 for(const path of ['/akun','/dashboard/print','/keranjang','/pesanan/cetak','/invoice/id','/pesan/id','/bantuan'])assert.ok(isWorkspacePath(path))
})
test('every generated menu destination exists in the React route table',()=>{
 const app=readFileSync(new URL('../apps/web/src/app/App.tsx',import.meta.url),'utf8')
 for(const role of ['BUYER','MERCH_VENDOR','PRINT_VENDOR','ADMIN'])for(const to of flatten(pathsFor(role)))assert.ok(app.includes('path="'+to+'"'),'Missing route '+to)
})
