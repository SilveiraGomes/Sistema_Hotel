import type { PrismaClient } from '@prisma/client'
import { createHash } from 'node:crypto'

interface LoginInput {
  username: string
  password?: string
  pin?: string
  estabelecimento_id: string
}

function hashPin(pin: string): string {
  return createHash('sha256').update(pin).digest('hex')
}

function hashPassword(pw: string): string {
  return createHash('sha256').update(pw).digest('hex')
}

export class AuthService {
  constructor(private prisma: PrismaClient) {}

  async login(input: LoginInput) {
    const user = await this.prisma.utilizador.findFirst({
      where: {
        username: input.username,
        estabelecimento_id: input.estabelecimento_id,
        ativo: true,
      },
      include: {
        estabelecimento: { select: { cliente_id: true } },
      },
    })

    if (!user) throw Object.assign(new Error('Credenciais inválidas'), { statusCode: 401 })

    const valido = input.pin
      ? user.pin_hash === hashPin(input.pin)
      : user.password_hash === hashPassword(input.password ?? '')

    if (!valido) throw Object.assign(new Error('Credenciais inválidas'), { statusCode: 401 })

    await this.prisma.utilizador.update({
      where: { id: user.id },
      data: { ultimo_login: new Date() },
    })

    return {
      id: user.id,
      nome: user.nome,
      perfil: user.perfil,
      ver_precos: user.ver_precos,
      estabelecimento_id: user.estabelecimento_id,
      cliente_id: user.estabelecimento.cliente_id,
    }
  }

  async getMe(id: string) {
    return this.prisma.utilizador.findUniqueOrThrow({
      where: { id },
      select: {
        id: true, nome: true, email: true, username: true,
        perfil: true, ver_precos: true, foto_url: true,
        estabelecimento_id: true,
        estabelecimento: {
          select: {
            nome: true, cidade: true, provincia: true,
            cliente: { select: { nome_fantasia: true, logo_url: true, cor_primaria: true, cor_secundaria: true } },
          },
        },
      },
    })
  }
}
