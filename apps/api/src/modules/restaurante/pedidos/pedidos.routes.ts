import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { PedidosService } from './pedidos.service.js'

const itemSchema = z.object({
  cardapio_item_id: z.string().uuid(),
  quantidade: z.number().int().min(1),
  notas: z.string().optional(),
})

const criarPedidoSchema = z.object({
  tipo: z.enum(['mesa', 'balcao', 'takeaway', 'delivery', 'quarto']).default('mesa'),
  modulo: z.enum(['restaurante', 'bar']).default('restaurante'),
  mesa_id: z.string().uuid().optional(),
  cobrar_ao_quarto: z.boolean().default(false),
  reserva_id: z.string().uuid().optional(),
  endereco_entrega: z.string().optional(),
  notas: z.string().optional(),
  itens: z.array(itemSchema).min(1),
})

const adicionarItemSchema = z.object({
  cardapio_item_id: z.string().uuid(),
  quantidade: z.number().int().min(1),
  notas: z.string().optional(),
})

export async function pedidosRoutes(app: FastifyInstance) {
  const svc = new PedidosService(app.prisma)

  // Listar pedidos activos
  app.get('/', { onRequest: [app.autenticar] }, async (req) => {
    const { modulo, estado, mesa_id } = req.query as Record<string, string>
    return svc.listar(req.utilizador.estab, { modulo, estado, mesa_id })
  })

  // Criar pedido — garçom NÃO recebe preços na resposta
  app.post('/', { onRequest: [app.autenticar, app.autorizar('garcom', 'caixa', 'adm_restaurante', 'gerente', 'administrador')] }, async (req, reply) => {
    const body = criarPedidoSchema.parse(req.body)
    const pedido = await svc.criar(req.utilizador.estab, req.utilizador.sub, body, req.utilizador.ver_precos)
    return reply.code(201).send(pedido)
  })

  // Detalhe
  app.get('/:id', { onRequest: [app.autenticar] }, async (req) => {
    const { id } = req.params as { id: string }
    return svc.buscar(id, req.utilizador.estab, req.utilizador.ver_precos)
  })

  // Adicionar item a pedido existente
  app.post('/:id/itens', { onRequest: [app.autenticar, app.autorizar('garcom', 'caixa', 'adm_restaurante', 'gerente', 'administrador')] }, async (req, reply) => {
    const { id } = req.params as { id: string }
    const body = adicionarItemSchema.parse(req.body)
    return reply.code(201).send(await svc.adicionarItem(id, req.utilizador.estab, body))
  })

  // Cancelar item
  app.delete('/:id/itens/:itemId', { onRequest: [app.autenticar, app.autorizar('caixa', 'adm_restaurante', 'gerente', 'administrador')] }, async (req) => {
    const { id, itemId } = req.params as { id: string; itemId: string }
    return svc.cancelarItem(id, itemId, req.utilizador.estab)
  })

  // Fechar pedido (passa para facturação)
  app.patch('/:id/fechar', { onRequest: [app.autenticar, app.autorizar('caixa', 'adm_restaurante', 'gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    return svc.fechar(id, req.utilizador.estab)
  })
}
