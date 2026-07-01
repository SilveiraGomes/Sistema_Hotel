import type { PrismaClient } from '@prisma/client'

interface CriarPedidoInput {
  tipo: string
  modulo: string
  mesa_id?: string
  cobrar_ao_quarto: boolean
  reserva_id?: string
  endereco_entrega?: string
  notas?: string
  itens: Array<{ cardapio_item_id: string; quantidade: number; notas?: string }>
}

export class PedidosService {
  constructor(private prisma: PrismaClient) {}

  // Filtra preços se o utilizador for garçom
  private omitirPrecos<T extends object>(obj: T, verPrecos: boolean): T {
    if (verPrecos) return obj
    const copia = { ...obj } as Record<string, unknown>
    delete copia['preco_unitario']
    delete copia['subtotal']
    delete copia['iva_valor']
    delete copia['total']
    if (Array.isArray(copia['itens'])) {
      copia['itens'] = (copia['itens'] as object[]).map((i) => this.omitirPrecos(i, false))
    }
    return copia as T
  }

  async listar(estabelecimento_id: string, filtros: { modulo?: string; estado?: string; mesa_id?: string }) {
    return this.prisma.pedido.findMany({
      where: {
        estabelecimento_id,
        ...(filtros.modulo && { modulo: filtros.modulo }),
        ...(filtros.estado && { estado: filtros.estado as never }),
        ...(filtros.mesa_id && { mesa_id: filtros.mesa_id }),
        estado: { not: 'cancelado' },
      },
      include: {
        mesa: { select: { numero: true, zona: true } },
        itens: {
          include: { cardapio_item: { select: { nome: true, foto_url: true, tempo_preparo_min: true } } },
        },
      },
      orderBy: { criado_em: 'desc' },
    })
  }

  async criar(estabelecimento_id: string, criado_por_id: string, input: CriarPedidoInput, verPrecos: boolean) {
    // Busca itens e calcula totais
    const itensCardapio = await this.prisma.cardapioItem.findMany({
      where: {
        id: { in: input.itens.map((i) => i.cardapio_item_id) },
        estabelecimento_id,
        disponivel: true,
        ativo: true,
      },
    })

    if (itensCardapio.length !== input.itens.length) {
      throw Object.assign(new Error('Um ou mais itens não estão disponíveis'), { statusCode: 422 })
    }

    // Próximo número de pedido
    const ultimo = await this.prisma.pedido.findFirst({
      where: { estabelecimento_id },
      orderBy: { numero: 'desc' },
      select: { numero: true },
    })
    const numero = (ultimo?.numero ?? 0) + 1

    const pedido = await this.prisma.pedido.create({
      data: {
        estabelecimento_id,
        criado_por_id,
        numero,
        tipo: input.tipo as never,
        modulo: input.modulo,
        mesa_id: input.mesa_id,
        cobrar_ao_quarto: input.cobrar_ao_quarto,
        reserva_id: input.reserva_id,
        endereco_entrega: input.endereco_entrega,
        notas: input.notas,
        estado: 'pendente',
        itens: {
          create: input.itens.map((i) => {
            const item = itensCardapio.find((c) => c.id === i.cardapio_item_id)!
            const preco = Number(item.preco)
            const subtotal = preco * i.quantidade
            const iva_valor = item.iva_incluido ? subtotal - subtotal / (1 + Number(item.taxa_iva) / 100) : subtotal * Number(item.taxa_iva) / 100
            return {
              cardapio_item_id: i.cardapio_item_id,
              quantidade: i.quantidade,
              preco_unitario: preco,
              taxa_iva: item.taxa_iva,
              subtotal,
              notas: i.notas,
              estado: 'pendente',
            }
          }),
        },
      },
      include: {
        itens: { include: { cardapio_item: { select: { nome: true, foto_url: true } } } },
        mesa: { select: { numero: true } },
      },
    })

    // Emite evento WebSocket para KDS
    // app.io.emit('kds:novo_pedido', { pedido_id: pedido.id, estabelecimento_id })

    return this.omitirPrecos(pedido, verPrecos)
  }

  async buscar(id: string, estabelecimento_id: string, verPrecos: boolean) {
    const pedido = await this.prisma.pedido.findFirstOrThrow({
      where: { id, estabelecimento_id },
      include: {
        itens: { include: { cardapio_item: { select: { nome: true, foto_url: true, tempo_preparo_min: true } } } },
        mesa: true,
        criado_por: { select: { nome: true, perfil: true } },
      },
    })
    return this.omitirPrecos(pedido, verPrecos)
  }

  async adicionarItem(pedido_id: string, estabelecimento_id: string, input: { cardapio_item_id: string; quantidade: number; notas?: string }) {
    const pedido = await this.prisma.pedido.findFirstOrThrow({
      where: { id: pedido_id, estabelecimento_id, estado: { in: ['pendente', 'em_preparacao'] } },
    })

    const item = await this.prisma.cardapioItem.findFirstOrThrow({
      where: { id: input.cardapio_item_id, estabelecimento_id, disponivel: true },
    })

    const preco = Number(item.preco)
    const subtotal = preco * input.quantidade

    return this.prisma.pedidoItem.create({
      data: {
        pedido_id: pedido.id,
        cardapio_item_id: item.id,
        quantidade: input.quantidade,
        preco_unitario: preco,
        taxa_iva: item.taxa_iva,
        subtotal,
        notas: input.notas,
        estado: 'pendente',
      },
    })
  }

  async cancelarItem(pedido_id: string, item_id: string, estabelecimento_id: string) {
    await this.prisma.pedido.findFirstOrThrow({ where: { id: pedido_id, estabelecimento_id } })
    return this.prisma.pedidoItem.update({
      where: { id: item_id },
      data: { estado: 'cancelado' },
    })
  }

  async fechar(pedido_id: string, estabelecimento_id: string) {
    return this.prisma.pedido.update({
      where: { id: pedido_id, estabelecimento_id },
      data: { estado: 'entregue', fechado_em: new Date() },
    })
  }
}
