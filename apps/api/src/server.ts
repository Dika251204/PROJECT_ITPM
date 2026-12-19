import 'dotenv/config'
import { schemaGate } from './modules/shared/storage-integrity'
import { nonOverlapping } from './modules/shared/scheduler'
import { createApp } from './app'
import { database, disconnect } from './db'
import { Router } from 'express'
import { runtimeConfig } from './modules/shared/runtime'
import {assertNotDemo,demoMarker} from './modules/shared/demo-policy'
import { marketplaceRouter } from './modules/marketplace/routes'
import { commerceRouter, expireOrders } from './modules/commerce/routes'
import { printRouter, purgePrintDocuments } from './modules/print/routes'
import { operationsRouter } from './modules/operations/routes'
import { promoRouter } from './modules/promo/routes'
import { businessRouter } from './modules/business/routes'
import { authRouter } from './modules/auth/routes'
const config=runtimeConfig(),{host,port}=config
const checkSchema=schemaGate(database,config.production?async()=>assertNotDemo(true,await database().appSetting.findUnique({where:{key:demoMarker}})):undefined)
const routes=Router().use(async(_req,res,next)=>{try{await checkSchema();next()}catch{res.status(503).json({ok:false,message:'Database belum siap. Hubungi administrator.'})}}).use(authRouter(database)).use(marketplaceRouter(database)).use(commerceRouter(database)).use(printRouter(database)).use(operationsRouter(database)).use(businessRouter(database)).use(promoRouter(database))
const server=createApp(async()=>{await checkSchema();await database().appSetting.count();await database().user.count();await database().product.count();await database().order.count();await database().printService.count();await database().notification.count()},routes,config).listen(port,host,()=>console.log(config.webRoot?`Mercis Web + API: http://${host}:${port}/`:`Mercis API: http://${host}:${port}/api/v1/health`))
const expire=nonOverlapping(async()=>{await checkSchema();const db=database();await expireOrders(db);await purgePrintDocuments(db);await db.session.deleteMany({where:{expiresAt:{lte:new Date()}}});await db.verificationToken.deleteMany({where:{expiresAt:{lte:new Date()}}})},()=>console.warn('Expiry check failed'));const expiryTimer=setInterval(()=>void expire(),60000);expiryTimer.unref();
server.requestTimeout=30000;server.headersTimeout=15000
let stopping=false
const stop=()=>{if(stopping)return;stopping=true;clearInterval(expiryTimer);server.close(()=>{void disconnect().finally(()=>process.exit(0))});const grace=setTimeout(()=>{console.warn('Shutdown timeout');process.exit(1)},30000);grace.unref()}
process.once('SIGINT',stop);process.once('SIGTERM',stop)
