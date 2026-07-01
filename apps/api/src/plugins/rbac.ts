import fp from 'fastify-plugin'
import type { FastifyRequest, FastifyReply } from 'fastify'
import type { JwtPayload } from './auth.js'

export type Perfil =
  | 'proprietario' | 'administrador' | 'gerente'
  | 'adm_hotel' | 'adm_restaurante'
  | 'recepcao' | 'caixa' | 'garcom'
  | 'cozinheiro' | 'camareira' | 'manutencao' | 'estoquista'

declare module 'fastify' {
  interface FastifyInstance {
    autorizar: (...perfis: Perfil[]) => (req: FastifyRequest, reply: FastifyReply) => Promise<void>
  }
}

export const rbacPlugin = fp(async (app) => {
  app.decorate('autorizar', (...perfisPermitidos: Perfil[]) => {
    return async (req: FastifyRequest, reply: FastifyReply) => {
      const user = req.utilizador as JwtPayload | undefined
      if (!user) {
        return reply.code(401).send({ error: 'Não autenticado' })
      }
      if (!perfisPermitidos.includes(user.perfil as Perfil)) {
        return reply.code(403).send({ error: 'Sem permissão para esta operação' })
      }
    }
  })
})
