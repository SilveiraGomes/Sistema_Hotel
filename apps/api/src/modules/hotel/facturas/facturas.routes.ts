import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

const emitirFacturaSchema = z.object({
  checkin_id: z.string().uuid(),
  meio_pagamento: z.enum(['dinheiro', 'multicaixa_express', 'tpa', 'transferencia', 'credito']),
  nif_cliente: z.string().optional(),
  nome_cliente: z.string().optional(),
  tipo_documento: z.enum(['factura', 'factura_recibo', 'recibo', 'pro_forma', 'nota_debito', 'nota_credito']).default('factura_recibo'),
})

export async function facturasHotelRoutes(app: FastifyInstance) {
  app.get('/', { onRequest: [app.autenticar, app.autorizar('caixa', 'adm_hotel', 'gerente', 'administrador')] }, async (req) => {
    const { data_inicio, data_fim } = req.query as Record<string, string>
    return app.prisma.facturaHotel.findMany({
      where: {
        estabelecimento_id: req.utilizador.estab,
        ...(data_inicio && data_fim && {
          emitida_em: { gte: new Date(data_inicio), lte: new Date(data_fim) },
        }),
      },
      include: { checkin: { include: { hospede: { select: { nome: true } }, quarto: { select: { numero: true } } } } },
      orderBy: { emitida_em: 'desc' },
    })
  })

  app.post('/', { onRequest: [app.autenticar, app.autorizar('caixa', 'adm_hotel', 'gerente', 'administrador')] }, async (req, reply) => {
    const body = emitirFacturaSchema.parse(req.body)

    const checkout = await app.prisma.checkOut.findFirstOrThrow({
      where: { checkin_id: body.checkin_id },
    })
    const checkin = await app.prisma.checkIn.findUniqueOrThrow({
      where: { id: body.checkin_id },
      include: { reserva: true },
    })

    // Último número de factura para gerar série
    const ultimo = await app.prisma.facturaHotel.findFirst({
      where: { estabelecimento_id: req.utilizador.estab },
      orderBy: { emitida_em: 'desc' },
      select: { numero: true },
    })
    const numero = (ultimo?.numero ?? 0) + 1
    const serie = `FH${new Date().getFullYear()}`

    // Base para IVA hotel = 5%
    const base_iva5 = Number(checkout.total_diarias)
    const valor_iva5 = base_iva5 * 0.05
    const base_consumos = Number(checkout.total_consumos)
    const valor_iva14 = base_consumos * 0.14

    const factura = await app.prisma.facturaHotel.create({
      data: {
        estabelecimento_id: req.utilizador.estab,
        checkin_id: body.checkin_id,
        numero,
        serie,
        tipo_documento: body.tipo_documento as never,
        nif_cliente: body.nif_cliente,
        nome_cliente: body.nome_cliente,
        meio_pagamento: body.meio_pagamento as never,
        subtotal: base_iva5 + base_consumos,
        iva_5_base: base_iva5,
        iva_5_valor: valor_iva5,
        iva_14_base: base_consumos,
        iva_14_valor: valor_iva14,
        total: base_iva5 + base_consumos + valor_iva5 + valor_iva14,
        emitida_por_id: req.utilizador.sub,
      },
    })

    return reply.code(201).send(factura)
  })

  app.get('/:id', { onRequest: [app.autenticar, app.autorizar('caixa', 'adm_hotel', 'gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    return app.prisma.facturaHotel.findFirstOrThrow({
      where: { id, estabelecimento_id: req.utilizador.estab },
      include: {
        checkin: { include: { hospede: true, quarto: { include: { tipo_quarto: true } } } },
        emitida_por: { select: { nome: true } },
      },
    })
  })
}
