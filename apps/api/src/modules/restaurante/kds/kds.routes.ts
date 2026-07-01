import type { FastifyInstance } from 'fastify'
import type { WebSocket } from '@fastify/websocket'

export async function kdsRoutes(app: FastifyInstance) {
  // WebSocket — KDS (Kitchen Display System) em tempo real
  app.get('/ws', { websocket: true }, (socket: WebSocket, req) => {
    const { estab, modulo } = req.query as { estab: string; modulo?: string }

    socket.on('message', async (raw) => {
      const msg = JSON.parse(raw.toString()) as { tipo: string; pedido_item_id?: string; estado?: string }

      if (msg.tipo === 'atualizar_item' && msg.pedido_item_id && msg.estado) {
        const item = await app.prisma.pedidoItem.update({
          where: { id: msg.pedido_item_id },
          data: { estado: msg.estado as never },
          include: { pedido: { select: { id: true, numero: true, mesa_id: true, estado: true } } },
        })

        // Se todos os itens do pedido estão prontos, atualiza pedido para 'pronto'
        const pendentes = await app.prisma.pedidoItem.count({
          where: { pedido_id: item.pedido_id, estado: { in: ['pendente', 'em_preparacao'] } },
        })

        if (pendentes === 0) {
          await app.prisma.pedido.update({ where: { id: item.pedido_id }, data: { estado: 'pronto' } })
        }

        // Rebroadcast para todos os clientes KDS do mesmo estabelecimento
        socket.send(JSON.stringify({ tipo: 'item_atualizado', item }))
      }
    })

    socket.on('error', () => socket.terminate())
  })

  // REST: buscar pedidos pendentes/em_preparacao para cozinha (fallback offline)
  app.get('/pedidos', { onRequest: [app.autenticar] }, async (req) => {
    const { modulo } = req.query as { modulo?: string }
    return app.prisma.pedido.findMany({
      where: {
        estabelecimento_id: req.utilizador.estab,
        estado: { in: ['pendente', 'em_preparacao'] },
        ...(modulo && { modulo }),
      },
      include: {
        itens: {
          where: { estado: { in: ['pendente', 'em_preparacao'] } },
          include: { cardapio_item: { select: { nome: true, foto_pos_url: true, tempo_preparo_min: true } } },
        },
        mesa: { select: { numero: true, zona: true } },
      },
      orderBy: { criado_em: 'asc' },
    })
  })

  // Atualizar estado de item (REST para quando WebSocket falha)
  app.patch('/itens/:id/estado', { onRequest: [app.autenticar, app.autorizar('cozinheiro', 'adm_restaurante', 'gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    const { estado } = req.body as { estado: string }
    return app.prisma.pedidoItem.update({
      where: { id },
      data: { estado: estado as never },
    })
  })
}
