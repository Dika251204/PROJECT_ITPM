import express from 'express'
import helmet from 'helmet'
import type { Router } from 'express'
import { resolve } from 'node:path'
type AppOptions={webRoot?:string;production?:boolean;trustProxy?:false|'loopback'}
export function createApp(checkDatabase: () => Promise<unknown>, routes?: Router, options:AppOptions={}) {
  const app=express()
  app.disable('x-powered-by')
  app.set('trust proxy',options.trustProxy||false)
  const production=options.production??process.env.NODE_ENV==='production'
  app.use(helmet({strictTransportSecurity:production?{maxAge:15552000}:false,contentSecurityPolicy:{directives:{'upgrade-insecure-requests':production?[]:null}}}))
  app.use('/api',(_req,res,next)=>{res.set('Cache-Control','private, no-store');next()})
  const smallJson=express.json({limit:'256kb'})
  app.use((req,res,next)=>{if(req.method==='POST'&&req.path==='/api/v1/print/orders')return next();smallJson(req,res,next)})
  app.get('/api/v1/health', (_req,res)=>{res.json({ok:true,service:'pusat-mercis-api',version:'0.1.0'})})
  app.get('/api/v1/ready', async (_req,res)=>{try{await checkDatabase();res.json({ok:true,database:'connected'})}catch{res.status(503).json({ok:false,database:'unavailable'})}})
  if(routes) app.use('/api/v1',routes)
  const notFound:express.RequestHandler=(_req,res)=>{res.status(404).json({ok:false,message:'Endpoint tidak ditemukan'})}
  // Never return the HTML shell for an unknown API path.
  app.use('/api',notFound)
  if(options.webRoot){
    app.use('/assets',express.static(resolve(options.webRoot,'assets'),{dotfiles:'deny',index:false,immutable:true,maxAge:'1y',fallthrough:true}))
    app.use('/images',express.static(resolve(options.webRoot,'images'),{dotfiles:'deny',index:false,maxAge:'1h',fallthrough:true}))
    app.use((req,res,next)=>{
      if(!['GET','HEAD'].includes(req.method)||(req.path!=='/'&&!/(?:text\/html|application\/xhtml\+xml)/i.test(req.get('accept')||''))||!/^\/[a-zA-Z0-9_/-]*$/.test(req.path)||/^\/(assets|images)(\/|$)/.test(req.path))return next()
      res.set('Cache-Control','no-store');res.sendFile(resolve(options.webRoot!,'index.html'))
    })
  }
  app.use(notFound)
  const errors: express.ErrorRequestHandler = (err,_req,res,_next)=>{const status=[400,401,403,404,409,413,415,429,503].includes(err?.status)?err.status:500;res.status(status).json({ok:false,message:status===500?'Terjadi kesalahan server':status===413?'Request terlalu besar':status===400&&err instanceof SyntaxError?'Request tidak valid':err.message||'Request tidak valid'})}
  app.use(errors)
  return app
}
