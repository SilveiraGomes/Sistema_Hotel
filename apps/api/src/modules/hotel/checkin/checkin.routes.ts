import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

const checkinSchema = z.object({ reserva_id: z.string().uuid() })
const checkoutSchema = z.object({ checkin_id: z.string().uuid() })

export async function checkinRoutes(app: FastifyInstance) {
  app.post('/checkin', { onRequest: [app.autenticar, app.autorizar('recepcao', 'adm_hotel', 'gerente', 'administrador')] }, async (req, reply) => {
    const { reserva_id } = checkinSchema.parse(req.body)
    const reserva = await app.prisma.reserva.findFirstOrThrow({
      where: { id: reserva_id, estabelecimento_id: req.utilizador.estab, estado: 'confirmada' },
    })

    const checkin = await app.prisma.$transaction(async (tx) => {
      await tx.reserva.update({ where: { id: reserva.id }, data: { estado: 'checkin' } })
      await tx.quarto.update({ where: { id: reserva.quarto_id }, data: { estado: 'ocupado' } })
      return tx.checkIn.create({
        data: {
          estabelecimento_id: req.utilizador.estab,
          reserva_id: reserva.id,
          hospede_id: reserva.hospede_id,
          quarto_id: reserva.quarto_id,
          data_entrada: new Date(),
          data_saida_prevista: reserva.data_saida,
          num_adultos: reserva.num_adultos,
          num_criancas: reserva.num_criancas,
          feito_por_id: req.utilizador.sub,
        },
      })
    })

    return reply.code(201).send(checkin)
  })

  app.post('/checkout', { onRequest: [app.autenticar, app.autorizar('recepcao', 'caixa', 'adm_hotel', 'gerente', 'administrador')] }, async (req) => {
    const { checkin_id } = checkoutSchema.parse(req.body)
    const checkin = await app.prisma.checkIn.findUniqueOrThrow({ where: { id: checkin_id } })

    const consumos = await app.prisma.consumoQuarto.findMany({ where: { reserva_id: checkin.reserva_id } })
    const total_consumos = consumos.reduce((s, c) => s + Number(c.total), 0)

    const reserva = await app.prisma.reserva.findUniqueOrThrow({ where: { id: checkin.reserva_id } })

    return app.prisma.$transaction(async (tx) => {
      await tx.reserva.update({ where: { id: checkin.reserva_id }, data: { estado: 'checkout' } })
      await tx.quarto.update({ where: { id: checkin.quarto_id }, data: { estado: 'limpeza' } })
      return tx.checkOut.create({
        data: {
          checkin_id,
          data_saida: new Date(),
          total_diarias: reserva.total_previsto,
          total_consumos,
          total_geral: Number(reserva.total_previsto) + total_consumos,
          feito_por_id: req.utilizador.sub,
        },
      })
    })
  })
}
