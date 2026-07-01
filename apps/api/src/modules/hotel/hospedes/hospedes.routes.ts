import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

const criarHospedeSchema = z.object({
  nome: z.string().min(2),
  email: z.string().email().optional(),
  telefone: z.string().optional(),
  telefone_whatsapp: z.string().optional(),
  nacionalidade: z.string().optional(),
  empresa: z.string().optional(),
  nif: z.string().optional(),
  morada: z.string().optional(),
})

export async function hospedesRoutes(app: FastifyInstance) {
  app.get('/', { onRequest: [app.autenticar] }, async (req) => {
    const { q } = req.query as { q?: string }
    return app.prisma.hospede.findMany({
      where: {
        estabelecimento_id: req.utilizador.estab,
        ...(q && { nome: { contains: q, mode: 'insensitive' } }),
      },
      include: { documentos: true },
      orderBy: { nome: 'asc' },
    })
  })

  app.post('/', { onRequest: [app.autenticar, app.autorizar('recepcao', 'adm_hotel', 'gerente', 'administrador')] }, async (req, reply) => {
    const body = criarHospedeSchema.parse(req.body)
    const hospede = await app.prisma.hospede.create({
      data: { ...body, estabelecimento_id: req.utilizador.estab },
    })
    return reply.code(201).send(hospede)
  })

  app.get('/:id', { onRequest: [app.autenticar] }, async (req) => {
    const { id } = req.params as { id: string }
    return app.prisma.hospede.findFirstOrThrow({
      where: { id, estabelecimento_id: req.utilizador.estab },
      include: { documentos: true, reservas: { orderBy: { criado_em: 'desc' }, take: 5 } },
    })
  })
}
