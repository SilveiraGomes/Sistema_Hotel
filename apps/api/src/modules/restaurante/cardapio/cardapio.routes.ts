import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import sharp from 'sharp'

const criarItemSchema = z.object({
  nome: z.string().min(1),
  descricao: z.string().optional(),
  preco: z.number().positive(),
  categoria_id: z.string().uuid(),
  modulo: z.enum(['restaurante', 'bar']).default('restaurante'),
  taxa_iva: z.number().min(0).max(100).default(14),
  iva_incluido: z.boolean().default(false),
  tempo_preparo_min: z.number().int().min(0).default(15),
  disponivel: z.boolean().default(true),
})

export async function cardapioRoutes(app: FastifyInstance) {
  // Categorias
  app.get('/categorias', { onRequest: [app.autenticar] }, async (req) => {
    return app.prisma.cardapioCategoria.findMany({
      where: { estabelecimento_id: req.utilizador.estab, ativa: true },
      orderBy: { ordem: 'asc' },
    })
  })

  // Itens do cardápio (garçom não vê preços)
  app.get('/itens', { onRequest: [app.autenticar] }, async (req) => {
    const { modulo, categoria_id, disponivel } = req.query as Record<string, string>

    const itens = await app.prisma.cardapioItem.findMany({
      where: {
        estabelecimento_id: req.utilizador.estab,
        ativo: true,
        ...(modulo && { modulo }),
        ...(categoria_id && { categoria_id }),
        ...(disponivel !== undefined && { disponivel: disponivel === 'true' }),
        ...(req.utilizador.ver_precos === false && { visivel_garcom: true }),
      },
      include: { categoria: { select: { nome: true, cor: true } } },
      orderBy: [{ categoria: { ordem: 'asc' } }, { nome: 'asc' }],
    })

    if (req.utilizador.ver_precos) return itens

    // Remove campos de preço para garçom
    return itens.map(({ preco, taxa_iva, iva_incluido, ...item }) => item)
  })

  app.get('/itens/:id', { onRequest: [app.autenticar] }, async (req) => {
    const { id } = req.params as { id: string }
    const item = await app.prisma.cardapioItem.findFirstOrThrow({
      where: { id, estabelecimento_id: req.utilizador.estab },
      include: { categoria: true },
    })
    if (!req.utilizador.ver_precos) {
      const { preco, taxa_iva, iva_incluido, ...resto } = item
      return resto
    }
    return item
  })

  app.post('/itens', { onRequest: [app.autenticar, app.autorizar('adm_restaurante', 'gerente', 'administrador')] }, async (req, reply) => {
    const body = criarItemSchema.parse(req.body)
    const item = await app.prisma.cardapioItem.create({
      data: { ...body, estabelecimento_id: req.utilizador.estab },
    })
    return reply.code(201).send(item)
  })

  app.patch('/itens/:id', { onRequest: [app.autenticar, app.autorizar('adm_restaurante', 'gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    const body = criarItemSchema.partial().parse(req.body)
    return app.prisma.cardapioItem.update({
      where: { id, estabelecimento_id: req.utilizador.estab },
      data: body,
    })
  })

  // Upload de foto do item (gera thumbnail + versão detalhe em WebP via sharp)
  app.post('/itens/:id/foto', { onRequest: [app.autenticar, app.autorizar('adm_restaurante', 'gerente', 'administrador')] }, async (req, reply) => {
    const { id } = req.params as { id: string }
    const data = await req.file()
    if (!data) return reply.code(400).send({ error: 'Ficheiro em falta' })

    const buffer = await data.toBuffer()

    const [detalhe, thumbnail] = await Promise.all([
      sharp(buffer).resize(1200, 800, { fit: 'cover' }).webp({ quality: 85 }).toBuffer(),
      sharp(buffer).resize(400, 300, { fit: 'cover' }).webp({ quality: 75 }).toBuffer(),
    ])

    // TODO: guardar ficheiros em disco/S3 e persistir URLs
    const foto_url = `/uploads/cardapio/${id}/detalhe.webp`
    const foto_pos_url = `/uploads/cardapio/${id}/pos.webp`

    await app.prisma.cardapioItem.update({
      where: { id },
      data: { foto_url, foto_pos_url },
    })

    return { foto_url, foto_pos_url }
  })

  app.delete('/itens/:id', { onRequest: [app.autenticar, app.autorizar('adm_restaurante', 'gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    return app.prisma.cardapioItem.update({
      where: { id, estabelecimento_id: req.utilizador.estab },
      data: { ativo: false },
    })
  })
}
