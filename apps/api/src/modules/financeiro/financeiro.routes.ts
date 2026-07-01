import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

const despesaSchema = z.object({
  descricao: z.string().min(1),
  valor: z.number().positive(),
  data_vencimento: z.string().datetime(),
  data_pagamento: z.string().datetime().optional(),
  plano_conta_id: z.string().uuid(),
  centro_custo_id: z.string().uuid().optional(),
  conta_bancaria_id: z.string().uuid().optional(),
  fornecedor_id: z.string().uuid().optional(),
  funcionario_id: z.string().uuid().optional(),
  recorrente: z.boolean().default(false),
  periodicidade: z.enum(['diario', 'semanal', 'mensal', 'trimestral', 'anual']).optional(),
  notas: z.string().optional(),
  comprovativo_url: z.string().url().optional(),
})

const receitaSchema = z.object({
  descricao: z.string().min(1),
  valor: z.number().positive(),
  data: z.string().datetime(),
  plano_conta_id: z.string().uuid(),
  centro_custo_id: z.string().uuid().optional(),
  conta_bancaria_id: z.string().uuid().optional(),
  notas: z.string().optional(),
})

const contaSchema = z.object({
  codigo: z.string().min(1),
  nome: z.string().min(1),
  tipo: z.enum(['receita', 'despesa', 'ativo', 'passivo', 'patrimonio']),
  conta_pai_id: z.string().uuid().optional(),
})

const orcamentoSchema = z.object({
  nome: z.string().min(1),
  ano: z.number().int().min(2020),
  mes: z.number().int().min(1).max(12).optional(),
  plano_conta_id: z.string().uuid(),
  valor_previsto: z.number().positive(),
})

export async function financeiroRoutes(app: FastifyInstance) {
  const ESCRITORIO = ['adm_hotel', 'adm_restaurante', 'gerente', 'administrador'] as const

  // ═══ PLANO DE CONTAS ═══
  app.get('/contas', { onRequest: [app.autenticar, app.autorizar(...ESCRITORIO)] }, async (req) => {
    return app.prisma.financeiroPlanoConta.findMany({
      where: { estabelecimento_id: req.utilizador.estab, ativa: true },
      include: { filhas: true },
      orderBy: { codigo: 'asc' },
    })
  })

  app.post('/contas', { onRequest: [app.autenticar, app.autorizar('gerente', 'administrador')] }, async (req, reply) => {
    const body = contaSchema.parse(req.body)
    const conta = await app.prisma.financeiroPlanoConta.create({
      data: { ...body, estabelecimento_id: req.utilizador.estab },
    })
    return reply.code(201).send(conta)
  })

  // ═══ DESPESAS ═══
  app.get('/despesas', { onRequest: [app.autenticar, app.autorizar(...ESCRITORIO)] }, async (req) => {
    const { data_inicio, data_fim, plano_conta_id, pago } = req.query as Record<string, string>
    return app.prisma.financeiroDespesa.findMany({
      where: {
        estabelecimento_id: req.utilizador.estab,
        ...(data_inicio && data_fim && {
          data_vencimento: { gte: new Date(data_inicio), lte: new Date(data_fim) },
        }),
        ...(plano_conta_id && { plano_conta_id }),
        ...(pago !== undefined && { pago: pago === 'true' }),
      },
      include: {
        plano_conta: { select: { codigo: true, nome: true } },
        centro_custo: { select: { nome: true } },
        fornecedor: { select: { nome: true } },
        funcionario: { select: { nome: true } },
      },
      orderBy: { data_vencimento: 'asc' },
    })
  })

  app.post('/despesas', { onRequest: [app.autenticar, app.autorizar(...ESCRITORIO)] }, async (req, reply) => {
    const body = despesaSchema.parse(req.body)
    const despesa = await app.prisma.financeiroDespesa.create({
      data: {
        ...body,
        estabelecimento_id: req.utilizador.estab,
        registado_por_id: req.utilizador.sub,
        data_vencimento: new Date(body.data_vencimento),
        data_pagamento: body.data_pagamento ? new Date(body.data_pagamento) : undefined,
        pago: !!body.data_pagamento,
      },
    })
    return reply.code(201).send(despesa)
  })

  app.patch('/despesas/:id/pagar', { onRequest: [app.autenticar, app.autorizar(...ESCRITORIO)] }, async (req) => {
    const { id } = req.params as { id: string }
    const { conta_bancaria_id } = req.body as { conta_bancaria_id?: string }
    return app.prisma.financeiroDespesa.update({
      where: { id, estabelecimento_id: req.utilizador.estab },
      data: { pago: true, data_pagamento: new Date(), conta_bancaria_id },
    })
  })

  app.delete('/despesas/:id', { onRequest: [app.autenticar, app.autorizar('gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    return app.prisma.financeiroDespesa.delete({ where: { id, estabelecimento_id: req.utilizador.estab } })
  })

  // ═══ OUTRAS RECEITAS ═══
  app.get('/receitas', { onRequest: [app.autenticar, app.autorizar(...ESCRITORIO)] }, async (req) => {
    const { data_inicio, data_fim } = req.query as Record<string, string>
    return app.prisma.financeiroOutraReceita.findMany({
      where: {
        estabelecimento_id: req.utilizador.estab,
        ...(data_inicio && data_fim && {
          data: { gte: new Date(data_inicio), lte: new Date(data_fim) },
        }),
      },
      include: { plano_conta: { select: { codigo: true, nome: true } } },
      orderBy: { data: 'desc' },
    })
  })

  app.post('/receitas', { onRequest: [app.autenticar, app.autorizar(...ESCRITORIO)] }, async (req, reply) => {
    const body = receitaSchema.parse(req.body)
    const receita = await app.prisma.financeiroOutraReceita.create({
      data: {
        ...body,
        estabelecimento_id: req.utilizador.estab,
        registado_por_id: req.utilizador.sub,
        data: new Date(body.data),
      },
    })
    return reply.code(201).send(receita)
  })

  // ═══ ORÇAMENTOS ═══
  app.get('/orcamentos', { onRequest: [app.autenticar, app.autorizar(...ESCRITORIO)] }, async (req) => {
    const { ano } = req.query as { ano?: string }
    return app.prisma.financeiroOrcamento.findMany({
      where: {
        estabelecimento_id: req.utilizador.estab,
        ...(ano && { ano: Number(ano) }),
      },
      include: { plano_conta: { select: { codigo: true, nome: true } } },
      orderBy: [{ ano: 'desc' }, { mes: 'asc' }],
    })
  })

  app.post('/orcamentos', { onRequest: [app.autenticar, app.autorizar('gerente', 'administrador')] }, async (req, reply) => {
    const body = orcamentoSchema.parse(req.body)
    const orc = await app.prisma.financeiroOrcamento.create({
      data: { ...body, estabelecimento_id: req.utilizador.estab },
    })
    return reply.code(201).send(orc)
  })

  // ═══ CONTAS BANCÁRIAS ═══
  app.get('/contas-bancarias', { onRequest: [app.autenticar, app.autorizar(...ESCRITORIO)] }, async (req) => {
    return app.prisma.financeiroContaBancaria.findMany({
      where: { estabelecimento_id: req.utilizador.estab, ativa: true },
      orderBy: { nome: 'asc' },
    })
  })

  // ═══ DASHBOARD FINANCEIRO ═══
  app.get('/dashboard', { onRequest: [app.autenticar, app.autorizar(...ESCRITORIO)] }, async (req) => {
    const hoje = new Date()
    const inicio_mes = new Date(hoje.getFullYear(), hoje.getMonth(), 1)
    const fim_mes = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0, 23, 59, 59)
    const estab = req.utilizador.estab

    const [despesas_mes, receitas_mes, despesas_vencidas, orcamentos] = await Promise.all([
      app.prisma.financeiroDespesa.aggregate({
        where: { estabelecimento_id: estab, data_vencimento: { gte: inicio_mes, lte: fim_mes } },
        _sum: { valor: true },
        _count: true,
      }),
      app.prisma.financeiroOutraReceita.aggregate({
        where: { estabelecimento_id: estab, data: { gte: inicio_mes, lte: fim_mes } },
        _sum: { valor: true },
        _count: true,
      }),
      app.prisma.financeiroDespesa.findMany({
        where: { estabelecimento_id: estab, pago: false, data_vencimento: { lt: hoje } },
        include: { plano_conta: { select: { nome: true } } },
        orderBy: { data_vencimento: 'asc' },
        take: 10,
      }),
      app.prisma.financeiroOrcamento.findMany({
        where: { estabelecimento_id: estab, ano: hoje.getFullYear(), mes: hoje.getMonth() + 1 },
        include: { plano_conta: { select: { nome: true } } },
      }),
    ])

    return {
      mes: `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`,
      total_despesas_mes: despesas_mes._sum.valor ?? 0,
      total_receitas_mes: receitas_mes._sum.valor ?? 0,
      saldo_mes: Number(receitas_mes._sum.valor ?? 0) - Number(despesas_mes._sum.valor ?? 0),
      despesas_vencidas,
      orcamentos,
    }
  })
}
