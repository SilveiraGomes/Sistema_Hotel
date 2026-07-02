import type { PrismaClient } from '@prisma/client'

interface CriarReservaInput {
  hospede_id: string
  quarto_id: string
  data_entrada: string
  data_saida: string
  num_adultos: number
  num_criancas: number
  canal_origem: string
  notas_cliente?: string
  telefone_contato?: string
}

export class ReservasService {
  constructor(private prisma: PrismaClient) {}

  async listar(estabelecimento_id: string, filtros: { data_entrada?: string; data_saida?: string; estado?: string }) {
    return this.prisma.reserva.findMany({
      where: {
        estabelecimento_id,
        ...(filtros.estado && { estado: filtros.estado as never }),
        ...(filtros.data_entrada && { data_entrada: { gte: new Date(filtros.data_entrada) } }),
        ...(filtros.data_saida && { data_saida: { lte: new Date(filtros.data_saida) } }),
      },
      include: {
        hospede: { select: { id: true, nome: true, telefone: true, telefone_whatsapp: true } },
        quarto: { select: { id: true, numero: true, andar: true, tipo_quarto: { select: { nome: true } } } },
      },
      orderBy: { data_entrada: 'asc' },
    })
  }

  async criar(estabelecimento_id: string, criado_por_id: string, input: CriarReservaInput) {
    const entrada = new Date(input.data_entrada)
    const saida = new Date(input.data_saida)

    // Verificar conflito de quarto
    const conflito = await this.prisma.reserva.findFirst({
      where: {
        quarto_id: input.quarto_id,
        estado: { in: ['pendente', 'confirmada', 'checkin'] },
        AND: [
          { data_entrada: { lt: saida } },
          { data_saida: { gt: entrada } },
        ],
      },
    })

    if (conflito) throw Object.assign(new Error('Quarto não disponível nesse período'), { statusCode: 409 })

    const quarto = await this.prisma.quarto.findUniqueOrThrow({
      where: { id: input.quarto_id },
      include: { tipo_quarto: true },
    })

    const noites = Math.ceil((saida.getTime() - entrada.getTime()) / 86_400_000)
    const total_previsto = Number(quarto.tipo_quarto.preco_base) * noites

    return this.prisma.reserva.create({
      data: {
        estabelecimento_id,
        criado_por_id,
        quarto_id: input.quarto_id,
        hospede_id: input.hospede_id,
        data_entrada: entrada,
        data_saida: saida,
        num_adultos: input.num_adultos,
        num_criancas: input.num_criancas,
        preco_diaria: quarto.tipo_quarto.preco_base,
        total_previsto,
        canal_origem: input.canal_origem,
        notas_cliente: input.notas_cliente,
        telefone_contato: input.telefone_contato,
        estado: 'pendente',
      },
    })
  }

  async buscar(id: string, estabelecimento_id: string) {
    return this.prisma.reserva.findFirstOrThrow({
      where: { id, estabelecimento_id },
      include: {
        hospede: { include: { documentos: true } },
        quarto: { include: { tipo_quarto: true, fotos: true } },
        consumos: true,
      },
    })
  }

  async confirmar(id: string, estabelecimento_id: string) {
    return this.prisma.reserva.update({
      where: { id, estabelecimento_id },
      data: { estado: 'confirmada' },
    })
  }

  async cancelar(id: string, estabelecimento_id: string) {
    return this.prisma.reserva.update({
      where: { id, estabelecimento_id },
      data: { estado: 'cancelada' },
    })
  }

  async verificarDisponibilidade(estabelecimento_id: string, data_entrada: string, data_saida: string) {
    const entrada = new Date(data_entrada)
    const saida = new Date(data_saida)

    /*
     * REGRA PRISMA: `include` só aceita relações (chaves estrangeiras).
     * Campos escalares (ex: foto_pos_url) são sempre incluídos — não há como
     * os excluir num `include`. Para omitir campos escalares use `select` em
     * vez de `include`, listando explicitamente o que quer.
     *
     * Aqui usamos `select` para:
     *  - devolver apenas os campos úteis para a grelha de disponibilidade
     *  - incluir as reservas sobrepostas (para calcular `disponivel`)
     *  - excluir naturalmente foto_pos_url (imagem grande, desnecessária aqui)
     */
    const quartos = await this.prisma.quarto.findMany({
      where: { estabelecimento_id, ativo: true },
      select: {
        id: true,
        numero: true,
        andar: true,
        estado: true,
        foto_pos_url: true,          // thumbnail pequeno — útil na grelha de escolha
        tipo_quarto: {
          select: { id: true, nome: true, preco_base: true, capacidade: true },
        },
        // Busca reservas que se sobrepõem ao período pedido.
        // Lógica: A reserva existente sobrepõe-se se começou antes da saída
        // pedida E acaba depois da entrada pedida (intervalo de interseção).
        reservas: {
          where: {
            estado: { in: ['pendente', 'confirmada', 'checkin'] },
            AND: [
              { data_entrada: { lt: saida } },
              { data_saida: { gt: entrada } },
            ],
          },
          select: { id: true },
        },
      },
    })

    // Transforma o resultado: `disponivel` é true se não houver sobreposições
    return quartos.map(({ reservas, ...quarto }) => ({
      ...quarto,
      disponivel: reservas.length === 0,
    }))
  }
}
