import { fixtureJpeg } from './fixtures'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { variantInput, imageData, text, bool } from '../src/modules/marketplace/validation'
test('marketplace validation accepts integer rupiah and nonnegative stock',()=>{const data={name:'Standar',price:25000,stock:5,active:true};assert.deepEqual(variantInput(data),data);for(const price of [0,-1,1.2,NaN,'100'])assert.throws(()=>variantInput({...data,price}));for(const stock of [-1,1.2,'2'])assert.throws(()=>variantInput({...data,stock}));assert.throws(()=>bool('true','Status'));assert.throws(()=>text(' ',1,10,'Nama'))})
test('image validation rejects unsupported MIME, oversize, and wrong JPEG signatures',()=>{for(const data of ['data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,AAAA','data:image/jpeg;base64,'+'A'.repeat(205000),null])assert.throws(()=>imageData(data));assert.throws(()=>imageData('data:image/jpeg;base64,/9j/2Q=='));assert.deepEqual(Buffer.from(imageData(fixtureJpeg)),Buffer.from(fixtureJpeg.slice(23),'base64'))})
