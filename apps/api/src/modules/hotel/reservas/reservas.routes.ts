import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { ReservasService } from './reservas.service.js'

const criarReservaSchema = z.object({
  hospede_id: z.string().uuid(),
  quarto_id: z.string().uuid(),
  data_entrada: z.string().date(),
  data_saida: z.string().date(),
  num_adultos: z.number().int().min(1).default(1),
  num_criancas: z.number().int().min(0).default(0),
  canal_origem: z.enum(['balcao', 'telefone', 'whatsapp', 'email']).default('balcao'),
  notas_cliente: z.string().optional(),
  telefone_contato: z.string().optional(),
})

export async function reservasRoutes(app: FastifyInstance) {
  const svc = new ReservasService(app.prisma)

  // Listar (com filtros de data e estado)
  app.get('/', { onRequest: [app.autenticar] }, async (req) => {
    const { data_entrada, data_saida, estado } = req.query as Record<string, string>
    return svc.listar(req.utilizador.estab, { data_entrada, data_saida, estado })
  })

  // Criar
  app.post('/', { onRequest: [app.autenticar, app.autorizar('recepcao', 'adm_hotel', 'gerente', 'administrador')] }, async (req, reply) => {
    const body = criarReservaSchema.parse(req.body)
    const reserva = await svc.criar(req.utilizador.estab, req.utilizador.sub, body)
    return reply.code(201).send(reserva)
  })

  // Detalhe
  app.get('/:id', { onRequest: [app.autenticar] }, async (req) => {
    const { id } = req.params as { id: string }
    return svc.buscar(id, req.utilizador.estab)
  })

  // Confirmar
  app.patch('/:id/confirmar', { onRequest: [app.autenticar, app.autorizar('recepcao', 'adm_hotel', 'gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    return svc.confirmar(id, req.utilizador.estab)
  })

  // Cancelar
  app.patch('/:id/cancelar', { onRequest: [app.autenticar, app.autorizar('recepcao', 'adm_hotel', 'gerente', 'administrador')] }, async (req) => {
    const { id } = req.params as { id: string }
    return svc.cancelar(id, req.utilizador.estab)
  })

  // Disponibilidade de quartos
  app.get('/disponibilidade', { onRequest: [app.autenticar] }, async (req) => {
    const { data_entrada, data_saida } = req.query as Record<string, string>
    return svc.verificarDisponibilidade(req.utilizador.estab, data_entrada, data_saida)
  })
}
