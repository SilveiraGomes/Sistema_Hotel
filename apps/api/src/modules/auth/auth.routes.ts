import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { AuthService } from './auth.service.js'

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().optional(),
  pin: z.string().length(4).optional(),
  estabelecimento_id: z.string().uuid(),
}).refine((d) => d.password !== undefined || d.pin !== undefined, {
  message: 'Forneça password ou PIN',
})

export async function authRoutes(app: FastifyInstance) {
  const svc = new AuthService(app.prisma)

  app.post('/login', async (req, reply) => {
    const body = loginSchema.parse(req.body)
    const resultado = await svc.login(body)
    const token = app.jwt.sign({
      sub: resultado.id,
      estab: resultado.estabelecimento_id,
      cliente: resultado.cliente_id,
      perfil: resultado.perfil,
      ver_precos: resultado.ver_precos,
    })
    return reply.send({ token, utilizador: resultado })
  })

  app.post('/logout', { onRequest: [app.autenticar] }, async (req, reply) => {
    // JWT stateless — no cliente limpa o token em memória
    return reply.send({ ok: true })
  })

  app.get('/me', { onRequest: [app.autenticar] }, async (req) => {
    return svc.getMe(req.utilizador.sub)
  })
}
