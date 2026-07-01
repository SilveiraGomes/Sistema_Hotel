import type { FastifyError, FastifyRequest, FastifyReply } from 'fastify'

export function errorHandler(error: FastifyError, req: FastifyRequest, reply: FastifyReply) {
  req.log.error({ err: error, url: req.url, method: req.method })

  if (error.validation) {
    return reply.code(400).send({
      error: 'dados_invalidos',
      message: 'Os dados enviados são inválidos.',
      detalhes: error.validation,
    })
  }

  if (error.statusCode === 401) {
    return reply.code(401).send({ error: 'nao_autenticado', message: 'Sessão expirada. Faça login novamente.' })
  }

  if (error.statusCode === 403) {
    return reply.code(403).send({ error: 'sem_permissao', message: 'Sem permissão para esta operação.' })
  }

  if (error.statusCode === 404) {
    return reply.code(404).send({ error: 'nao_encontrado', message: 'Recurso não encontrado.' })
  }

  // Erros de constraint da base de dados
  if ('code' in error && error.code === 'P2002') {
    return reply.code(409).send({ error: 'duplicado', message: 'Já existe um registo com estes dados.' })
  }

  reply.code(500).send({
    error: 'erro_interno',
    message: 'Ocorreu um erro interno. Tente novamente.',
  })
}
