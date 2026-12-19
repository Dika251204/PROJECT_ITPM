import { PDFDocument, PDFName, PDFDict } from 'pdf-lib'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { printTotal, pdfDocument, maxPdf } from '../src/modules/print/policy'
test('print total includes binding per copy and rejects invalid counts',()=>{assert.equal(printTotal(500,2000,10,2,true),14000);assert.equal(printTotal(500,2000,10,2,false),10000);assert.throws(()=>printTotal(500,0,0,2,false));assert.throws(()=>printTotal(500,0,1,101,false));assert.throws(()=>printTotal(1000000,1000000,500,100,true));assert.throws(()=>printTotal(500,0,1,1,'true'))})
test('PDF parsing, real page count, filename and size validation',async()=>{const pdf=await PDFDocument.create();pdf.addPage();const data=Buffer.from(await pdf.save());const b=data.toString('base64'),v=await pdfDocument('fixture.pdf',b);assert.equal(v.pages,1);assert.equal(v.size,data.length);assert.equal(v.sha256.length,64);assert.deepEqual(Buffer.from(v.data),data);for(const name of ['../file.pdf','file.exe'])await assert.rejects(pdfDocument(name,b));for(const bad of ['AAAA',Buffer.alloc(maxPdf+1).toString('base64'),Buffer.from('%PDF-1.4\nno terminator').toString('base64'),Buffer.from('%PDF-1.4\nfixture\n%%EOF\n').toString('base64')])await assert.rejects(pdfDocument('file.pdf',bad))})

test('PDF rejects nested active content',async()=>{const pdf=await PDFDocument.create();pdf.addPage();pdf.catalog.set(PDFName.of('Custom'),pdf.context.obj({AA:{}}) as PDFDict);await assert.rejects(pdfDocument('fixture.pdf',Buffer.from(await pdf.save()).toString('base64')))})
