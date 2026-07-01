import type { FastifyRequest, FastifyReply } from 'fastify'

const METODOS_ESCRITA = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export async function licenseGuard(req: FastifyRequest, reply: FastifyReply) {
  if (!METODOS_ESCRITA.has(req.method)) return

  // Rotas que sempre funcionam (activação, validação, auth)
  const rotasExcluidas = ['/api/auth', '/api/sync/license', '/health']
  if (rotasExcluidas.some((r) => req.url.startsWith(r))) return

  if (!req.server.isWriteAllowed()) {
    reply.code(403).send({
      error: 'licenca_expirada',
      message: 'Licença expirada ou inválida. Operações de escrita bloqueadas.',
      estado: req.server.licenseState,
    })
  }
}
