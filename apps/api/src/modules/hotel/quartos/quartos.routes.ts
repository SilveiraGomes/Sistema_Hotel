import type { FastifyInstance } from 'fastify'

export async function quartosRoutes(app: FastifyInstance) {
  app.get('/', { onRequest: [app.autenticar] }, async (req) => {
    return app.prisma.quarto.findMany({
      where: { estabelecimento_id: req.utilizador.estab, ativo: true },
      include: { tipo_quarto: true, fotos: { orderBy: { ordem: 'asc' } } },
      orderBy: { numero: 'asc' },
    })
  })

  app.get('/:id', { onRequest: [app.autenticar] }, async (req) => {
    const { id } = req.params as { id: string }
    return app.prisma.quarto.findFirstOrThrow({
      where: { id, estabelecimento_id: req.utilizador.estab },
      include: { tipo_quarto: true, fotos: { orderBy: { ordem: 'asc' } } },
    })
  })

  app.get('/estado', { onRequest: [app.autenticar] }, async (req) => {
    return app.prisma.quarto.findMany({
      where: { estabelecimento_id: req.utilizador.estab, ativo: true },
      select: { id: true, numero: true, andar: true, estado: true, foto_pos_url: true, tipo_quarto: { select: { nome: true } } },
    })
  })

  app.patch('/:id/estado', { onRequest: [app.autenticar, app.autorizar('recepcao', 'adm_hotel', 'gerente', 'administrador', 'camareira')] }, async (req) => {
    const { id } = req.params as { id: string }
    const { estado } = req.body as { estado: string }
    return app.prisma.quarto.update({ where: { id }, data: { estado: estado as never } })
  })
}
