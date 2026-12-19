import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient } from './generated/prisma/client'
import { dbConnection } from './modules/shared/runtime'
let client: PrismaClient | undefined
export function database() {
  if (!client) {
    const adapter = new PrismaMariaDb(dbConnection())
    client = new PrismaClient({adapter})
  }
  return client
}
export async function disconnect(){if(client) await client.$disconnect()}
