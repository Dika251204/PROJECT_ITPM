import 'dotenv/config'
import { defineConfig } from 'prisma/config'
export default defineConfig({schema:'prisma/schema.prisma', migrations:{path:'prisma/migrations'}, datasource:{url:process.env.DATABASE_URL || 'mysql://unused:unused@127.0.0.1:3306/pusat_mercis_uinma'}})
