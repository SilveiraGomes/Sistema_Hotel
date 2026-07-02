/**
 * Dashboard do Hotel — GET /api/hotel/dashboard
 *
 * Agrega métricas operacionais do dia numa única chamada para minimizar
 * round-trips da PWA (importante em ligações lentas de Angola).
 *
 * Todas as queries correm em paralelo com Promise.all — o tempo total
 * de resposta é o da query mais lenta, não a soma de todas.
 *
 * Métricas devolvidas:
 *  - Ocupação de quartos (disponível / ocupado / limpeza / manutenção)
 *  - Taxa de ocupação percentual
 *  - Check-ins e check-outs de hoje
 *  - Reservas confirmadas ainda não feitas check-in
 *  - Pedidos de restaurante activos (cozinha ainda a preparar)
 *  - Receita do dia e do mês (somatório de facturas emitidas)
 */

import type { FastifyInstance } from 'fastify'

export async function dashboardRoutes(app: FastifyInstance) {
  app.get(
    '/dashboard',
    {
      onRequest: [
        app.autenticar,
        // Dashboard é visível a todos os perfis de escritório
        app.autorizar('adm_hotel', 'adm_restaurante', 'gerente', 'administrador', 'proprietario'),
      ],
    },
    async (req) => {
      const estab = req.utilizador.estab

      // Fronteiras temporais do dia de hoje (hora local Angola = UTC+1)
      const agora = new Date()
      const inicio_hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 0, 0, 0)
      const fim_hoje    = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 23, 59, 59)
      const inicio_mes  = new Date(agora.getFullYear(), agora.getMonth(), 1)

      /*
       * Todas as queries correm em paralelo.
       * Nomeadas por desestruturação para clareza.
       */
      const [
        estadosQuartos,
        checkins_hoje,
        checkouts_hoje,
        reservas_pendentes,
        pedidos_ativos,
        receita_hoje,
        receita_mes,
      ] = await Promise.all([

        // 1. Contagem de quartos por estado
        app.prisma.quarto.groupBy({
          by: ['estado'],
          where: { estabelecimento_id: estab, ativo: true },
          _count: { id: true },
        }),

        // 2. Check-ins realizados hoje
        app.prisma.checkIn.count({
          where: {
            estabelecimento_id: estab,
            data_entrada: { gte: inicio_hoje, lte: fim_hoje },
          },
        }),

        // 3. Check-outs realizados hoje
        app.prisma.checkOut.count({
          where: {
            checkin: { estabelecimento_id: estab },
            data_saida: { gte: inicio_hoje, lte: fim_hoje },
          },
        }),

        // 4. Reservas confirmadas aguardando check-in
        app.prisma.reserva.count({
          where: {
            estabelecimento_id: estab,
            estado: 'confirmada',
            data_entrada: { lte: fim_hoje }, // só as que já deveriam ter feito check-in
          },
        }),

        // 5. Pedidos activos no restaurante/bar (não entregues nem cancelados)
        app.prisma.pedido.count({
          where: {
            estabelecimento_id: estab,
            estado: { in: ['pendente', 'em_preparacao', 'pronto'] },
          },
        }),

        // 6. Receita do dia (soma de facturas do hotel + restaurante emitidas hoje)
        Promise.all([
          app.prisma.facturaHotel.aggregate({
            where: { estabelecimento_id: estab, emitida_em: { gte: inicio_hoje, lte: fim_hoje } },
            _sum: { total: true },
          }),
          app.prisma.facturaRestaurante.aggregate({
            where: { estabelecimento_id: estab, emitida_em: { gte: inicio_hoje, lte: fim_hoje } },
            _sum: { total: true },
          }),
        ]).then(([fh, fr]) =>
          Number(fh._sum.total ?? 0) + Number(fr._sum.total ?? 0),
        ),

        // 7. Receita do mês corrente
        Promise.all([
          app.prisma.facturaHotel.aggregate({
            where: { estabelecimento_id: estab, emitida_em: { gte: inicio_mes } },
            _sum: { total: true },
          }),
          app.prisma.facturaRestaurante.aggregate({
            where: { estabelecimento_id: estab, emitida_em: { gte: inicio_mes } },
            _sum: { total: true },
          }),
        ]).then(([fh, fr]) =>
          Number(fh._sum.total ?? 0) + Number(fr._sum.total ?? 0),
        ),
      ])

      // Mapeia contagens por estado para acesso rápido
      const porEstado = Object.fromEntries(
        estadosQuartos.map((e) => [e.estado, e._count.id]),
      ) as Record<string, number>

      const total_quartos =
        (porEstado['disponivel'] ?? 0) +
        (porEstado['ocupado']    ?? 0) +
        (porEstado['limpeza']    ?? 0) +
        (porEstado['manutencao'] ?? 0) +
        (porEstado['bloqueado']  ?? 0)

      const taxa_ocupacao = total_quartos > 0
        ? Math.round(((porEstado['ocupado'] ?? 0) / total_quartos) * 100)
        : 0

      return {
        // Quartos
        quartos_total:       total_quartos,
        quartos_disponiveis: porEstado['disponivel'] ?? 0,
        quartos_ocupados:    porEstado['ocupado']    ?? 0,
        quartos_limpeza:     porEstado['limpeza']    ?? 0,
        quartos_manutencao:  porEstado['manutencao'] ?? 0,
        taxa_ocupacao,

        // Movimento do dia
        checkins_hoje,
        checkouts_hoje,
        reservas_pendentes,
        pedidos_ativos,

        // Financeiro
        receita_hoje,
        receita_mes,

        // Timestamp para o cliente saber quando os dados foram gerados
        gerado_em: agora.toISOString(),
      }
    },
  )
}
