import fp from 'fastify-plugin'
import { PrismaClient } from '@prisma/client'

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient
  }
}

export const dbPlugin = fp(async (app) => {
  const prisma = new PrismaClient({
    log: app.log.level === 'info'
      ? ['query', 'warn', 'error']
      : ['warn', 'error'],
  })

  await prisma.$connect()

  app.decorate('prisma', prisma)

  app.addHook('onClose', async () => {
    await prisma.$disconnect()
  })
})
