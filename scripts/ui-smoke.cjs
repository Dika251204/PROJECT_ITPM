/* Optional browser smoke suite. Uses mock API responses only, never MySQL.
   Run against built Vite preview: node scripts/ui-smoke.cjs
   Requires Playwright installed separately; no application dependency change.
   CHROMIUM_PATH may point to local Chromium, MERCIS_UI_URL to preview. */
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const fs=require('node:fs')
const base=process.env.MERCIS_UI_URL||'http://127.0.0.1:4173'
const category={id:'cat',name:'Perlengkapan',slug:'perlengkapan'}
const vendor={id:'merch-1',name:'Toko Kampus',address:'Kampus 2 UIN Mataram',description:'Merchandise dan alat tulis',user:{role:'MERCH_VENDOR'}}
const printer={id:'print-1',name:'Cetak Kampus',address:'Sekitar kampus',description:'Percetakan dokumen',user:{role:'PRINT_VENDOR'},printServices:[{id:'service-1',vendorId:'print-1',name:'Cetak A4',paper:'A4 hitam putih',pricePerPage:500,bindingFee:2000,active:true}]}
const otherPrinter={...printer,id:'print-2',name:'Toko cetak lainnya',printServices:[]}
const products=['Tote bag kanvas','Buku catatan','Kaos kampus','Paket alat tulis'].map((name,i)=>({id:'p'+i,name,description:'Deskripsi produk untuk pengujian tampilan',category,vendor:{id:vendor.id,name:vendor.name},image:null,variants:[{id:'v'+i,name:'Standar',price:10000+i*5000,stock:20,active:true}]}))
const fixtureUser=(role,verified=true,approved=true)=>({id:'ui-'+role,name:'Akun Pengujian',email:'ui@fixture.invalid',role,emailVerified:verified,campus:role==='BUYER'?{identityType:'NIM',identityNumber:'12345',approval:approved?'APPROVED':'PENDING',reason:null}:null,vendor:role==='MERCH_VENDOR'||role==='PRINT_VENDOR'?{id:role==='MERCH_VENDOR'?vendor.id:printer.id,name:role==='MERCH_VENDOR'?vendor.name:printer.name,address:'Kampus',phone:'0800000000',approval:approved?'APPROVED':'PENDING',reason:null}:null})
const summary={groups:[{kind:'MERCHANDISE',status:'PENDING',count:2}],completed:[{kind:'MERCHANDISE',count:1,subtotal:20000,total:18000,shipping:0,discount:2000,commission:900,net:17100}],unread:2,openTickets:1,account:{buyers:3,merchandiseVendors:1,printVendors:1,pendingApplications:1}}
async function run(){
 const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']})
 let passes=0
 async function context(role=null,viewport={width:1440,height:1000},verified=true,approved=true){
  const user=role?fixtureUser(role,verified,approved):null,ctx=await browser.newContext({viewport,reducedMotion:'reduce'}),errors=[],posts=[]
  let cart=[{variantId:'v0',productId:'p0',productName:products[0].name,variantName:'Standar',vendorId:vendor.id,vendorName:vendor.name,pickupAddress:'Kampus 2',price:10000,stock:20,quantity:2,available:true}]
  let empty=false,fail=false
  await ctx.route('**/api/v1/**',async(route)=>{
   const req=route.request(),u=new URL(req.url()),p=u.pathname.replace('/api/v1',''),method=req.method()
   if(method!=='GET')posts.push({path:p,body:req.postDataJSON()})
   function reply(data,status=200){return route.fulfill({status,contentType:'application/json',body:JSON.stringify(data)})}
   const ok=(data={})=>reply({ok:true,...data})
   if(p==='/auth/me')return user?ok({user}):reply({ok:false,message:'Masuk'},401)
   if(p==='/products')return fail?reply({ok:false,message:'Uji gagal memuat katalog'},503):ok({products:empty?[]:products.filter(x=>!u.searchParams.get('q')||x.name.toLowerCase().includes(u.searchParams.get('q').toLowerCase())),total:empty?0:products.length,page:1,pageSize:12})
   if(p.startsWith('/products/')&&!p.endsWith('/reviews'))return ok({product:products[0]})
   if(p==='/categories')return ok({categories:[category]})
   if(p==='/vendors')return ok({vendors:[vendor,printer],total:2,page:1,pageSize:12})
   if(p==='/print/shops')return ok({shops:[printer,otherPrinter]})
   if(p.startsWith('/checkout/options/'))return ok({methods:['CASH'],zones:[]})
   if(p==='/cart')return ok({items:cart})
   if(p==='/checkout/discount')return ok({voucherCode:'HEMAT',discountAmount:2000,subtotal:20000})
   if(p==='/checkout'){cart=[];return ok({order:{id:'test'}})}
   if(p==='/print/quote')return ok({total:900,discountAmount:100})
   if(p==='/print/orders'&&method==='POST')return ok({id:'test-print'})
   if(p==='/orders'||p==='/print/orders'||p==='/vendor/orders'||p==='/print/vendor/orders')return ok({orders:[],hasMore:false,page:1})
   if(p==='/operations/dashboard')return ok({...summary,account:role==='ADMIN'?summary.account:null})
   if(p==='/operations/notifications/count')return ok({unread:2})
   if(p==='/admin/applications')return ok({users:[],hasMore:false,page:1})
   if(p==='/admin/commission')return ok({bps:500,configured:true})
   if(p==='/vendor/vouchers')return ok({items:[],page:1,hasMore:false})
   if(p==='/vendor/commission')return ok({bps:500})
   if(p==='/wishlist')return ok({items:[],hasMore:false})
   if(p.endsWith('/reviews'))return ok({items:[],summary:{average:null,count:0},hasMore:false})
   return reply({ok:false,message:'Fixture tidak tersedia: '+p},404)
  })
  const page=await ctx.newPage()
  page.on('pageerror',e=>errors.push(e.message))
  return {ctx,page,errors,posts,empty:()=>empty=true,fail:()=>fail=true}
 }
 async function checkLayout(c,label){
  await c.page.evaluate(()=>document.fonts.ready)
  const metrics=await c.page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth}))
  assert.ok(metrics.scroll<=metrics.width+1,label+': horizontal overflow '+JSON.stringify(metrics))
  assert.deepEqual(c.errors,[],label+': uncaught JS errors')
  console.log('PASS '+label);passes++
 }
 try{
  const visitor=await context()
  await visitor.page.goto(base);await visitor.page.getByRole('heading',{name:'Kebutuhan kampus, lebih mudah.'}).waitFor()
  await visitor.page.getByRole('heading',{name:products[0].name}).waitFor()
  assert.ok(await visitor.page.locator('.home-hero-visual img').evaluate(el=>el.complete&&el.naturalWidth>0))
  await checkLayout(visitor,'public desktop with catalog')
  if(process.env.MERCIS_UI_SCREENSHOTS){fs.mkdirSync(process.env.MERCIS_UI_SCREENSHOTS,{recursive:true});await visitor.page.screenshot({path:path.join(process.env.MERCIS_UI_SCREENSHOTS,'home-desktop.png'),fullPage:true})}
  await visitor.page.getByRole('textbox',{name:'Cari merchandise'}).fill('Tote')
  await visitor.page.getByRole('button',{name:'Cari',exact:true}).click()
  await visitor.page.waitForURL('**/katalog?q=Tote')
  await visitor.page.getByRole('heading',{name:'Tote bag kanvas'}).waitFor()
  await visitor.page.getByRole('button',{name:'Reset filter'}).click()
  await visitor.page.waitForURL('**/katalog')
  await checkLayout(visitor,'catalog query and filter reset')
  await visitor.page.goto(base+'/login')
  await visitor.page.getByLabel('Password',{exact:true}).fill('dummy-test')
  await visitor.page.getByRole('button',{name:'Tampilkan password'}).click()
  assert.equal(await visitor.page.locator('input[name=password]').getAttribute('type'),'text')
  await visitor.page.getByRole('button',{name:'Sembunyikan password'}).click()
  assert.equal(await visitor.page.locator('input[name=password]').getAttribute('type'),'password')
  await checkLayout(visitor,'login password visibility')
  await visitor.ctx.close()
  for(const width of [320,375,768]){
   const c=await context(null,{width,height:812})
   await c.page.goto(base);await c.page.getByRole('heading',{name:products[0].name}).waitFor()
   await c.page.getByRole('button',{name:'Buka menu'}).click()
   await c.page.getByRole('navigation',{name:'Navigasi seluler'}).waitFor()
   await c.page.keyboard.press('Escape')
   assert.equal(await c.page.getByRole('navigation',{name:'Navigasi seluler'}).count(),0)
   await c.page.getByRole('button',{name:'Gunakan tema gelap'}).click()
   assert.equal(await c.page.locator('html').getAttribute('class'),'dark')
   await checkLayout(c,'public responsive '+width+' dark')
   if(width===375&&process.env.MERCIS_UI_SCREENSHOTS){await c.page.getByRole('button',{name:'Gunakan tema terang'}).click();await c.page.screenshot({path:path.join(process.env.MERCIS_UI_SCREENSHOTS,'home-mobile.png'),fullPage:true})}
   await c.ctx.close()
  }
  const empty=await context();empty.empty();await empty.page.goto(base);await empty.page.getByText('Belum ada merchandise',{exact:true}).waitFor();await checkLayout(empty,'empty catalog');await empty.ctx.close()
  const failed=await context();failed.fail();await failed.page.goto(base);await failed.page.getByText('Katalog belum dapat dimuat').waitFor();await checkLayout(failed,'catalog failure state');await failed.ctx.close()
  for(const role of ['BUYER','MERCH_VENDOR','PRINT_VENDOR','ADMIN']){
   const c=await context(role)
   await c.page.goto(base+'/dashboard/ringkasan')
   await c.page.getByRole('navigation',{name:/Menu /}).waitFor()
   await c.page.getByText('Pesanan aktif',{exact:true}).waitFor()
   assert.equal(await c.page.locator('.workspace-nav-link[aria-current=page]').count(),1)
   assert.equal(await c.page.locator('.workspace-nav-link[aria-current=page]').innerText(),'Ringkasan')
   const links=await c.page.locator('.workspace-nav-link').allTextContents()
   assert.equal(links.includes('Tarif komisi'),role==='ADMIN')
   assert.equal(links.includes('Voucher'),role==='MERCH_VENDOR'||role==='PRINT_VENDOR')
   assert.equal(links.includes('Keranjang'),role==='BUYER')
   await checkLayout(c,'workspace '+role)
   if(role==='MERCH_VENDOR'&&process.env.MERCIS_UI_SCREENSHOTS)await c.page.screenshot({path:path.join(process.env.MERCIS_UI_SCREENSHOTS,'vendor-desktop.png'),fullPage:true})
   await c.ctx.close()
  }
  const buyer=await context('BUYER',{width:375,height:812})
  await buyer.page.goto(base+'/akun');await buyer.page.getByRole('button',{name:'Profil akun',exact:true}).click()
  await buyer.page.locator('.workspace-nav').getByRole('link',{name:'Keranjang',exact:true}).click()
  await buyer.page.getByRole('heading',{name:'Keranjang belanja'}).waitFor()
  await buyer.page.getByLabel(/Kode voucher toko/).fill('HEMAT')
  await buyer.page.getByRole('button',{name:'Terapkan voucher'}).click()
  await buyer.page.getByText(/Diskon voucher/).waitFor()
  assert.ok(await buyer.page.locator('.commerce-total').last().innerText().then(t=>t.includes('18.000')))
  await checkLayout(buyer,'mobile buyer cart discount')
  buyer.page.once('dialog',dialog=>dialog.accept())
  await buyer.page.getByRole('button',{name:'Checkout toko ini'}).click()
  await buyer.page.getByRole('heading',{name:'Keranjang kosong'}).waitFor()
  const checkout=buyer.posts.find(p=>p.path==='/checkout')
  assert.equal(checkout.body.expectedTotal,18000);assert.equal(checkout.body.voucherCode,'HEMAT');assert.equal(checkout.body.expectedDiscount,2000)
  await buyer.page.goto(base+'/print?vendor=print-1')
  await buyer.page.getByRole('button',{name:'Pilih Cetak A4 dari Cetak Kampus'}).click()
  await buyer.page.getByRole('region',{name:'Konfigurasi pesanan cetak'}).waitFor()
  assert.equal(await buyer.page.locator('.print-shop').count(),1)
  assert.ok(await buyer.page.locator('.print-checkout').evaluate(e=>document.activeElement===e||e.contains(document.activeElement)))
  await buyer.page.locator('input[type=file]').setInputFiles({name:'fixture.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 UI fixture only')})
  await buyer.page.getByLabel('Jumlah halaman').fill('2')
  await buyer.page.getByLabel(/Kode voucher toko/).fill('HEMAT')
  await buyer.page.getByRole('button',{name:'Periksa tarif'}).click()
  await buyer.page.getByText(/Diskon voucher/).waitFor()
  await checkLayout(buyer,'mobile print quote and selected shop')
  await buyer.page.getByRole('button',{name:'Pesan cetak',exact:true}).click()
  await buyer.page.getByText('Pesanan cetak dibuat.').waitFor()
  assert.equal(buyer.posts.find(p=>p.path==='/print/orders').body.expectedTotal,900)
  await buyer.ctx.close()
  const pending=await context('BUYER',{width:320,height:812},true,false)
  await pending.page.goto(base+'/akun')
  await pending.page.getByText('Menunggu verifikasi',{exact:true}).waitFor()
  await pending.page.getByRole('button',{name:'Profil akun',exact:true}).click()
  assert.equal(await pending.page.locator('.workspace-nav-link').filter({hasText:'Keranjang'}).count(),0)
  await checkLayout(pending,'pending account restricted navigation')
  await pending.ctx.close()
  console.log('UI SMOKE PASS: '+passes+' layout and flow checks (mock API)')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
