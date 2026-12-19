import 'dotenv/config'
import {dbConnection} from './modules/shared/runtime'
if(process.env.NODE_ENV==='production')throw Error('start:local tidak dapat digunakan pada konfigurasi produksi')
const db=dbConnection()
if(!['localhost','127.0.0.1','::1'].includes(db.host)||db.database!=='pusat_mercis_uinma_innodb')throw Error('Pratinjau lokal hanya mengizinkan database lokal pusat_mercis_uinma_innodb')
if(process.env.SMTP_HOST)throw Error('Pratinjau lokal menggunakan mail dev, jangan gunakan konfigurasi SMTP produksi')
process.env.HOST='127.0.0.1'
process.env.PORT='3001'
process.env.SERVE_WEB='1'
process.env.APP_ORIGIN='http://127.0.0.1:3001'
await import('./server')
