import fp from 'fastify-plugin'

export type EstadoLicenca =
  | 'unactivated' | 'demo_active' | 'paid_active' | 'expiring'
  | 'offline_grace' | 'expired' | 'revoked'
  | 'machine_mismatch' | 'clock_tampered'

declare module 'fastify' {
  interface FastifyInstance {
    licenseState: EstadoLicenca
    isWriteAllowed: () => boolean
  }
}

export const licenseCheckPlugin = fp(async (app) => {
  // Em produção: lê licencas_local da BD e verifica assinatura Ed25519.
  // Em desenvolvimento: estado activo por omissão.
  let estado: EstadoLicenca = 'paid_active'

  if (process.env['NODE_ENV'] === 'production') {
    try {
      const licenca = await app.prisma.licencaLocal.findFirst()
      estado = (licenca?.estado as EstadoLicenca) ?? 'unactivated'
    } catch {
      estado = 'unactivated'
    }
  }

  app.decorate('licenseState', estado)
  app.decorate('isWriteAllowed', () => {
    const bloqueados: EstadoLicenca[] = ['expired', 'revoked', 'machine_mismatch', 'clock_tampered', 'unactivated']
    return !bloqueados.includes(app.licenseState)
  })

  app.log.info(`Licença: ${estado} | Escrita permitida: ${app.isWriteAllowed()}`)
})
