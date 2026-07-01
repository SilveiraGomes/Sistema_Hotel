import fp from 'fastify-plugin'
import type { FastifyRequest, FastifyReply } from 'fastify'

export interface JwtPayload {
  sub: string          // utilizador id
  estab: string        // estabelecimento_id
  cliente: string      // cliente_id
  perfil: string
  ver_precos: boolean
}

declare module 'fastify' {
  interface FastifyInstance {
    autenticar: (req: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
  interface FastifyRequest {
    utilizador: JwtPayload
  }
}

export const authPlugin = fp(async (app) => {
  app.decorate('autenticar', async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      const payload = await req.jwtVerify<JwtPayload>()
      req.utilizador = payload
    } catch {
      reply.code(401).send({ error: 'Não autenticado' })
    }
  })
})
