import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

const syncPushSchema = z.object({
  itens: z.array(z.object({
    id: z.string().uuid(),
    tabela: z.string(),
    operacao: z.enum(['INSERT', 'UPDATE', 'DELETE']),
    payload: z.record(z.unknown()),
    versao_local: z.number().int(),
    criado_em_local: z.string().datetime(),
  })),
})

const licenseActivateSchema = z.object({
  machine_id: z.string().min(1),
  license_key: z.string().min(1),
  estabelecimento_id: z.string().uuid(),
})

export async function syncRoutes(app: FastifyInstance) {
  // ═══ SINCRONIZAÇÃO SQLite → PostgreSQL ═══

  // Recebe lote de mutações do cliente local
  app.post('/push', { onRequest: [app.autenticar] }, async (req, reply) => {
    const { itens } = syncPushSchema.parse(req.body)
    const estab = req.utilizador.estab
    const resultados: Array<{ id: string; estado: 'ok' | 'erro' | 'conflito'; mensagem?: string }> = []

    for (const item of itens) {
      try {
        // Verifica se já foi processado (idempotência)
        const existente = await app.prisma.syncQueue.findUnique({ where: { id: item.id } })
        if (existente?.processado) {
          resultados.push({ id: item.id, estado: 'ok' })
          continue
        }

        await app.prisma.syncQueue.upsert({
          where: { id: item.id },
          create: {
            id: item.id,
            estabelecimento_id: estab,
            tabela: item.tabela,
            operacao: item.operacao,
            payload: JSON.stringify(item.payload),
            versao_local: item.versao_local,
            criado_em_local: new Date(item.criado_em_local),
            processado: false,
          },
          update: {},
        })

        resultados.push({ id: item.id, estado: 'ok' })
      } catch (err) {
        resultados.push({ id: item.id, estado: 'erro', mensagem: String(err) })
      }
    }

    return reply.send({ resultados, timestamp_servidor: new Date().toISOString() })
  })

  // Busca mutações do servidor para aplicar no cliente local
  app.get('/pull', { onRequest: [app.autenticar] }, async (req) => {
    const { desde } = req.query as { desde?: string }
    const estab = req.utilizador.estab

    const desde_dt = desde ? new Date(desde) : new Date(0)

    // Retorna registos de auditoria para o cliente reconstruir o estado
    const logs = await app.prisma.auditLog.findMany({
      where: {
        estabelecimento_id: estab,
        criado_em: { gt: desde_dt },
      },
      orderBy: { criado_em: 'asc' },
      take: 500,
    })

    return {
      logs,
      timestamp_servidor: new Date().toISOString(),
      tem_mais: logs.length === 500,
    }
  })

  // ═══ LICENCIAMENTO ═══

  // Activação de licença (chamado pelo Electron na primeira instalação ou renovação)
  app.post('/license/activate', async (req, reply) => {
    const { machine_id, license_key, estabelecimento_id } = licenseActivateSchema.parse(req.body)

    // Delega para o servidor de licenciamento externo (kilsystemangola.com)
    const licenseApiUrl = process.env['LICENSE_API_URL']
    if (!licenseApiUrl) return reply.code(503).send({ error: 'Servidor de licenças não configurado' })

    const resposta = await fetch(`${licenseApiUrl}/api/activate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ machine_id, license_key, estabelecimento_id }),
    })

    if (!resposta.ok) {
      const erro = await resposta.json() as { error: string }
      return reply.code(resposta.status).send(erro)
    }

    const licenseDoc = await resposta.json() as {
      documento: string
      assinatura: string
      expira_em: string
      plano: string
      estado: string
    }

    // Guarda cópia local da licença verificada
    await app.prisma.licencaLocal.upsert({
      where: { estabelecimento_id },
      create: {
        estabelecimento_id,
        machine_id,
        plano: licenseDoc.plano as never,
        estado: 'paid_active',
        expira_em: new Date(licenseDoc.expira_em),
        documento_json: JSON.stringify(licenseDoc),
        assinatura_b64: licenseDoc.assinatura,
      },
      update: {
        machine_id,
        plano: licenseDoc.plano as never,
        estado: 'paid_active',
        expira_em: new Date(licenseDoc.expira_em),
        documento_json: JSON.stringify(licenseDoc),
        assinatura_b64: licenseDoc.assinatura,
        ultima_verificacao: new Date(),
      },
    })

    return reply.send({ sucesso: true, expira_em: licenseDoc.expira_em, plano: licenseDoc.plano })
  })

  // Verificação periódica do estado da licença
  app.get('/license/status', async (req, reply) => {
    const { estabelecimento_id } = req.query as { estabelecimento_id?: string }
    if (!estabelecimento_id) return reply.code(400).send({ error: 'estabelecimento_id obrigatório' })

    const licenca = await app.prisma.licencaLocal.findUnique({
      where: { estabelecimento_id },
      select: { estado: true, expira_em: true, plano: true, ultima_verificacao: true },
    })

    if (!licenca) return reply.send({ estado: 'unactivated' })

    const hoje = new Date()
    const diasRestantes = Math.ceil((licenca.expira_em.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24))

    return {
      estado: licenca.estado,
      plano: licenca.plano,
      expira_em: licenca.expira_em,
      dias_restantes: diasRestantes,
      ultima_verificacao: licenca.ultima_verificacao,
    }
  })
}
