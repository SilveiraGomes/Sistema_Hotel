import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

const criarMesaSchema = z.object({
  numero: z.number().int().min(1),
  zona: z.string().optional(),
  capacidade: z.number().int().min(1).default(4),
})

const updateEstadoSchema = z.object({
  estado: z.enum(['livre', 'ocupada', 'reservada', 'limpeza']),
})

export async function mesasRoutes(app: FastifyInstance) {
  app.get('/', { onRequest: [app.autenticar] }, async (req) => {
    return app.prisma.mesa.findMany({
      where: { estabelecimento_id: req.utilizador.estab, ativa: true },
      include: {
        pedidos_ativos: {
          where: { estado: { in: ['pendente', 'em_preparacao', 'pronto'] } },
          select: { id: true, numero: true, estado: true, criado_em: true },
        },
      },
      orderBy: [{ zona: 'asc' }, { numero: 'asc' }],
    })
  })

  app.post('/', { onRequest: [app.autenticar, app.autorizar('adm_restaurante', 'gerente', 'administrador')] }, async (req, reply) => {
    const body = criarMesaSchema.parse(req.body)
    const mesa = await app.prisma.mesa.create({
      data: { ...body, estabelecimento_id: req.utilizador.estab, estado: 'livre' },
    })
    return reply.code(201).send(mesa)
  })

  app.patch('/:id/estado', { onRequest: [app.autenticar, app.autorizar('garcom', 'caixa', 'adm_restaurante', 'gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    const { estado } = updateEstadoSchema.parse(req.body)
    return app.prisma.mesa.update({ where: { id }, data: { estado: estado as never } })
  })

  app.delete('/:id', { onRequest: [app.autenticar, app.autorizar('adm_restaurante', 'gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    return app.prisma.mesa.update({ where: { id }, data: { ativa: false } })
  })
}
