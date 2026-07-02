/**
 * Seed — dados iniciais do KilSystem
 *
 * QUANDO executar:
 *  - Na primeira instalação num cliente novo
 *  - Em ambiente de desenvolvimento para ter dados de teste
 *  - NÃO executar em produção com dados reais já existentes
 *
 * COMO executar:
 *  pnpm --filter @kilsystem/database seed
 *  (ou: cd packages/database && npx tsx prisma/seed.ts)
 *
 * O script é idempotente: usa upsert em vez de create, por isso pode
 * ser executado múltiplas vezes sem duplicar dados.
 *
 * Estrutura criada:
 *  1. Cliente (o hotel que comprou a licença)
 *  2. Estabelecimento (unidade física)
 *  3. Configuração do sistema (white-label)
 *  4. Utilizadores iniciais (admin + perfis de exemplo)
 *  5. Tipos de quarto
 *  6. Quartos (25 quartos, 3 andares)
 *  7. Categorias do cardápio
 *  8. Itens do cardápio (restaurante + bar)
 *  9. Plano de contas financeiro básico
 * 10. Centros de custo
 */

import { PrismaClient } from '@prisma/client'
import { createHash } from 'node:crypto'

const prisma = new PrismaClient()

// Funções de hash usadas também pelo auth.service.ts
const hashPassword = (pw: string) => createHash('sha256').update(pw).digest('hex')
const hashPin      = (pin: string) => createHash('sha256').update(pin).digest('hex')

async function main() {
  console.log('🌱 A iniciar seed do KilSystem…\n')

  // ─────────────────────────────────────────────────────────────────────────
  // 1. CLIENTE (tenant — o hotel que comprou o sistema)
  // ─────────────────────────────────────────────────────────────────────────
  console.log('1/10 Cliente…')
  const cliente = await prisma.cliente.upsert({
    where: { email: 'demo@kilsystem.ao' },
    update: {},
    create: {
      nome:     'Hotel Demo KilSystem',
      email:    'demo@kilsystem.ao',
      telefone: '+244 900 000 000',
      nif:      '5000000001',
      pais:     'Angola',
    },
  })

  // ─────────────────────────────────────────────────────────────────────────
  // 2. ESTABELECIMENTO (unidade física — Luanda sede)
  // ─────────────────────────────────────────────────────────────────────────
  console.log('2/10 Estabelecimento…')
  const estab = await prisma.estabelecimento.upsert({
    where: { id: 'estab-luanda-001' },
    update: {},
    create: {
      id:          'estab-luanda-001',
      cliente_id:  cliente.id,
      nome:        'Hotel Demo — Luanda',
      tipo:        'hotel_restaurante',
      moeda:       'AOA',
      fuso_horario:'Africa/Luanda',
      telefone:    '+244 900 000 001',
      email:       'luanda@hoteldemo.ao',
      cidade:      'Luanda',
      pais:        'Angola',
    },
  })

  // ─────────────────────────────────────────────────────────────────────────
  // 3. CONFIGURAÇÃO DO SISTEMA (white-label)
  // ─────────────────────────────────────────────────────────────────────────
  console.log('3/10 Configuração do sistema…')
  await prisma.configuracaoSistema.upsert({
    where: { estabelecimento_id: estab.id },
    update: {},
    create: {
      estabelecimento_id: estab.id,
      nome_sistema:       'Hotel Demo',   // Nome que aparece no topo da sidebar
      cor_primaria:       '#1e40af',      // Azul corporativo
      cor_secundaria:     '#0369a1',
      moeda:              'AOA',
      simbolo_moeda:      'Kz',
      fuso_horario:       'Africa/Luanda',
    },
  })

  // ─────────────────────────────────────────────────────────────────────────
  // 4. UTILIZADORES INICIAIS
  //
  // Senhas e PINs de exemplo — MUDAR antes de ir para produção!
  // Admin: password = "Admin@2025"
  // Garçom João: PIN = 1234
  // Caixa Maria: PIN = 5678
  // ─────────────────────────────────────────────────────────────────────────
  console.log('4/10 Utilizadores…')

  const utilizadores = [
    {
      username:      'admin',
      nome:          'Administrador',
      perfil:        'administrador',
      password_hash: hashPassword('Admin@2025'),
      ver_precos:    true,
    },
    {
      username:      'gerente',
      nome:          'Gerente Geral',
      perfil:        'gerente',
      password_hash: hashPassword('Gerente@2025'),
      ver_precos:    true,
    },
    {
      username:      'recepcao1',
      nome:          'Ana Recepção',
      perfil:        'recepcao',
      password_hash: hashPassword('Recepcao@2025'),
      pin_hash:      hashPin('1111'),
      ver_precos:    true,
    },
    {
      username:      'joao.garcom',
      nome:          'João Garçom',
      perfil:        'garcom',
      pin_hash:      hashPin('1234'),
      // Garçom NÃO vê preços — conforme requisito do sistema
      ver_precos:    false,
    },
    {
      username:      'maria.caixa',
      nome:          'Maria Caixa',
      perfil:        'caixa',
      pin_hash:      hashPin('5678'),
      ver_precos:    true,
    },
    {
      username:      'pedro.cozinha',
      nome:          'Pedro Cozinheiro',
      perfil:        'cozinheiro',
      pin_hash:      hashPin('9999'),
      ver_precos:    false,
    },
  ]

  for (const u of utilizadores) {
    await prisma.utilizador.upsert({
      where: {
        username_estabelecimento_id: {
          username:          u.username,
          estabelecimento_id: estab.id,
        },
      },
      update: {},
      create: {
        ...u,
        estabelecimento_id: estab.id,
        perfil:             u.perfil as never,
      },
    })
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 5. TIPOS DE QUARTO
  // ─────────────────────────────────────────────────────────────────────────
  console.log('5/10 Tipos de quarto…')

  const tiposQuarto = [
    { nome: 'Standard',      preco_base: 15_000, capacidade: 2, descricao: 'Quarto standard com cama de casal' },
    { nome: 'Superior',      preco_base: 22_000, capacidade: 2, descricao: 'Quarto superior com vista jardim' },
    { nome: 'Duplo Twin',    preco_base: 18_000, capacidade: 2, descricao: 'Quarto com duas camas individuais' },
    { nome: 'Suite Junior',  preco_base: 35_000, capacidade: 2, descricao: 'Suite júnior com sala de estar' },
    { nome: 'Suite Deluxe',  preco_base: 55_000, capacidade: 4, descricao: 'Suite completa com terraço privado' },
  ]

  const tiposCriados: Record<string, string> = {}

  for (const t of tiposQuarto) {
    const tipo = await prisma.tipoQuarto.upsert({
      where: {
        nome_estabelecimento_id: {
          nome:               t.nome,
          estabelecimento_id: estab.id,
        },
      },
      update: {},
      create: { ...t, estabelecimento_id: estab.id },
    })
    tiposCriados[t.nome] = tipo.id
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 6. QUARTOS (25 quartos — 3 estrelas, como informado na entrevista)
  //
  // Distribuição:
  //  Piso 0 (R/C): Recepção, não tem quartos
  //  Piso 1: Quartos 101–110 (10 quartos Standard/Superior)
  //  Piso 2: Quartos 201–210 (10 quartos Superior/Twin)
  //  Piso 3: Quartos 301–305 (5 quartos Suite)
  // ─────────────────────────────────────────────────────────────────────────
  console.log('6/10 Quartos…')

  const configQuartos = [
    // Piso 1
    { numero: '101', andar: 1, tipo: 'Standard'  },
    { numero: '102', andar: 1, tipo: 'Standard'  },
    { numero: '103', andar: 1, tipo: 'Standard'  },
    { numero: '104', andar: 1, tipo: 'Standard'  },
    { numero: '105', andar: 1, tipo: 'Duplo Twin'},
    { numero: '106', andar: 1, tipo: 'Duplo Twin'},
    { numero: '107', andar: 1, tipo: 'Superior'  },
    { numero: '108', andar: 1, tipo: 'Superior'  },
    { numero: '109', andar: 1, tipo: 'Superior'  },
    { numero: '110', andar: 1, tipo: 'Superior'  },
    // Piso 2
    { numero: '201', andar: 2, tipo: 'Standard'  },
    { numero: '202', andar: 2, tipo: 'Standard'  },
    { numero: '203', andar: 2, tipo: 'Standard'  },
    { numero: '204', andar: 2, tipo: 'Duplo Twin'},
    { numero: '205', andar: 2, tipo: 'Duplo Twin'},
    { numero: '206', andar: 2, tipo: 'Superior'  },
    { numero: '207', andar: 2, tipo: 'Superior'  },
    { numero: '208', andar: 2, tipo: 'Superior'  },
    { numero: '209', andar: 2, tipo: 'Superior'  },
    { numero: '210', andar: 2, tipo: 'Superior'  },
    // Piso 3 — Suites
    { numero: '301', andar: 3, tipo: 'Suite Junior' },
    { numero: '302', andar: 3, tipo: 'Suite Junior' },
    { numero: '303', andar: 3, tipo: 'Suite Junior' },
    { numero: '304', andar: 3, tipo: 'Suite Deluxe' },
    { numero: '305', andar: 3, tipo: 'Suite Deluxe' },
  ]

  for (const q of configQuartos) {
    await prisma.quarto.upsert({
      where: {
        numero_estabelecimento_id: {
          numero:             q.numero,
          estabelecimento_id: estab.id,
        },
      },
      update: {},
      create: {
        numero:             q.numero,
        andar:              q.andar,
        estado:             'disponivel',
        estabelecimento_id: estab.id,
        tipo_quarto_id:     tiposCriados[q.tipo]!,
      },
    })
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 7. CATEGORIAS DO CARDÁPIO
  // ─────────────────────────────────────────────────────────────────────────
  console.log('7/10 Categorias do cardápio…')

  const categorias = [
    { nome: 'Entradas',        cor: '#f59e0b', ordem: 1, modulo: 'restaurante' },
    { nome: 'Pratos Principais',cor: '#ef4444', ordem: 2, modulo: 'restaurante' },
    { nome: 'Sobremesas',      cor: '#ec4899', ordem: 3, modulo: 'restaurante' },
    { nome: 'Bebidas (Rest.)', cor: '#3b82f6', ordem: 4, modulo: 'restaurante' },
    { nome: 'Cocktails',       cor: '#8b5cf6', ordem: 1, modulo: 'bar'         },
    { nome: 'Cervejas',        cor: '#f59e0b', ordem: 2, modulo: 'bar'         },
    { nome: 'Vinhos',          cor: '#991b1b', ordem: 3, modulo: 'bar'         },
    { nome: 'Sumos & Água',    cor: '#10b981', ordem: 4, modulo: 'bar'         },
  ]

  const catIds: Record<string, string> = {}

  for (const c of categorias) {
    const cat = await prisma.cardapioCategoria.upsert({
      where: {
        nome_estabelecimento_id: {
          nome:               c.nome,
          estabelecimento_id: estab.id,
        },
      },
      update: {},
      create: { ...c, estabelecimento_id: estab.id },
    })
    catIds[c.nome] = cat.id
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 8. ITENS DO CARDÁPIO
  //
  // Preços em Kwanza (AOA) — valores ilustrativos para Angola 2025
  // IVA: restaurante = 14%, hotel = 5% (conforme entrevista)
  // ─────────────────────────────────────────────────────────────────────────
  console.log('8/10 Itens do cardápio…')

  const itens = [
    // Entradas (restaurante, IVA 14%)
    { nome: 'Camarão Grelhado',    cat: 'Entradas',         preco: 3500,  iva: 14, modulo: 'restaurante', tempo: 15 },
    { nome: 'Salada Mista',        cat: 'Entradas',         preco: 1500,  iva: 14, modulo: 'restaurante', tempo: 5  },
    { nome: 'Sopa do Dia',         cat: 'Entradas',         preco: 1200,  iva: 14, modulo: 'restaurante', tempo: 8  },
    // Pratos principais
    { nome: 'Frango à Africana',   cat: 'Pratos Principais',preco: 4500,  iva: 14, modulo: 'restaurante', tempo: 25 },
    { nome: 'Peixe Grelhado',      cat: 'Pratos Principais',preco: 5500,  iva: 14, modulo: 'restaurante', tempo: 20 },
    { nome: 'Bife de Vitela',      cat: 'Pratos Principais',preco: 6500,  iva: 14, modulo: 'restaurante', tempo: 20 },
    { nome: 'Muamba de Galinha',   cat: 'Pratos Principais',preco: 4000,  iva: 14, modulo: 'restaurante', tempo: 30 },
    { nome: 'Arroz de Bacalhau',   cat: 'Pratos Principais',preco: 5000,  iva: 14, modulo: 'restaurante', tempo: 25 },
    // Sobremesas
    { nome: 'Mousse de Chocolate', cat: 'Sobremesas',       preco: 1200,  iva: 14, modulo: 'restaurante', tempo: 5  },
    { nome: 'Salada de Fruta',     cat: 'Sobremesas',       preco: 900,   iva: 14, modulo: 'restaurante', tempo: 5  },
    // Bebidas restaurante
    { nome: 'Água Mineral 0.5L',   cat: 'Bebidas (Rest.)', preco: 400,   iva: 14, modulo: 'restaurante', tempo: 1  },
    { nome: 'Sumo Natural',        cat: 'Bebidas (Rest.)', preco: 1200,  iva: 14, modulo: 'restaurante', tempo: 5  },
    { nome: 'Refrigerante',        cat: 'Bebidas (Rest.)', preco: 600,   iva: 14, modulo: 'restaurante', tempo: 1  },
    // Bar (IVA 14%)
    { nome: 'Cuca (33cl)',         cat: 'Cervejas',         preco: 600,   iva: 14, modulo: 'bar',         tempo: 1  },
    { nome: 'Tigra (33cl)',        cat: 'Cervejas',         preco: 550,   iva: 14, modulo: 'bar',         tempo: 1  },
    { nome: 'Cristal (33cl)',      cat: 'Cervejas',         preco: 650,   iva: 14, modulo: 'bar',         tempo: 1  },
    { nome: 'Mojito',              cat: 'Cocktails',        preco: 2500,  iva: 14, modulo: 'bar',         tempo: 5  },
    { nome: 'Caipirinha',          cat: 'Cocktails',        preco: 2200,  iva: 14, modulo: 'bar',         tempo: 5  },
    { nome: 'Gin Tónico',          cat: 'Cocktails',        preco: 2800,  iva: 14, modulo: 'bar',         tempo: 3  },
    { nome: 'Vinho Tinto (copo)',  cat: 'Vinhos',           preco: 1800,  iva: 14, modulo: 'bar',         tempo: 1  },
    { nome: 'Vinho Branco (copo)', cat: 'Vinhos',           preco: 1800,  iva: 14, modulo: 'bar',         tempo: 1  },
    { nome: 'Água com Gás 0.5L',  cat: 'Sumos & Água',     preco: 450,   iva: 14, modulo: 'bar',         tempo: 1  },
    { nome: 'Sumo de Manga',       cat: 'Sumos & Água',     preco: 900,   iva: 14, modulo: 'bar',         tempo: 3  },
  ]

  for (const item of itens) {
    await prisma.cardapioItem.upsert({
      where: {
        nome_estabelecimento_id: {
          nome:               item.nome,
          estabelecimento_id: estab.id,
        },
      },
      update: {},
      create: {
        nome:               item.nome,
        preco:              item.preco,
        taxa_iva:           item.iva,
        iva_incluido:       false,     // IVA calculado por fora do preço
        modulo:             item.modulo,
        tempo_preparo_min:  item.tempo,
        disponivel:         true,
        visivel_garcom:     true,
        estabelecimento_id: estab.id,
        categoria_id:       catIds[item.cat]!,
      },
    })
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 9. PLANO DE CONTAS FINANCEIRO (estrutura básica PCG adaptada a Angola)
  //
  // Estrutura em árvore: conta pai → contas filhas
  // Código segue o Plano Geral de Contabilidade angolano (simplificado)
  // ─────────────────────────────────────────────────────────────────────────
  console.log('9/10 Plano de contas…')

  const contasPai = [
    { codigo: '1', nome: 'Activos',             tipo: 'ativo'      },
    { codigo: '2', nome: 'Passivos',            tipo: 'passivo'    },
    { codigo: '3', nome: 'Património Líquido',  tipo: 'patrimonio' },
    { codigo: '4', nome: 'Receitas',            tipo: 'receita'    },
    { codigo: '5', nome: 'Despesas',            tipo: 'despesa'    },
  ]

  const contasPaiIds: Record<string, string> = {}

  for (const c of contasPai) {
    const conta = await prisma.financeiroPlanoConta.upsert({
      where: {
        codigo_estabelecimento_id: {
          codigo:             c.codigo,
          estabelecimento_id: estab.id,
        },
      },
      update: {},
      create: { ...c, tipo: c.tipo as never, estabelecimento_id: estab.id },
    })
    contasPaiIds[c.codigo] = conta.id
  }

  // Contas de receita (grupo 4)
  const contasReceita = [
    { codigo: '4.1', nome: 'Receita de Hospedagem',  tipo: 'receita' },
    { codigo: '4.2', nome: 'Receita de Restaurante', tipo: 'receita' },
    { codigo: '4.3', nome: 'Receita de Bar',         tipo: 'receita' },
    { codigo: '4.4', nome: 'Receita de Lavandaria',  tipo: 'receita' },
    { codigo: '4.9', nome: 'Outras Receitas',        tipo: 'receita' },
  ]

  // Contas de despesa (grupo 5)
  const contasDespesa = [
    { codigo: '5.1', nome: 'Salários e Encargos',     tipo: 'despesa' },
    { codigo: '5.2', nome: 'Fornecedores / Compras',  tipo: 'despesa' },
    { codigo: '5.3', nome: 'Energia Eléctrica',       tipo: 'despesa' },
    { codigo: '5.4', nome: 'Água',                    tipo: 'despesa' },
    { codigo: '5.5', nome: 'Telecomunicações',        tipo: 'despesa' },
    { codigo: '5.6', nome: 'Arrendamento',            tipo: 'despesa' },
    { codigo: '5.7', nome: 'Manutenção e Reparações', tipo: 'despesa' },
    { codigo: '5.8', nome: 'Marketing e Publicidade', tipo: 'despesa' },
    { codigo: '5.9', nome: 'Outras Despesas',         tipo: 'despesa' },
  ]

  for (const c of [...contasReceita, ...contasDespesa]) {
    const grupoPai = c.codigo.split('.')[0]!
    await prisma.financeiroPlanoConta.upsert({
      where: {
        codigo_estabelecimento_id: {
          codigo:             c.codigo,
          estabelecimento_id: estab.id,
        },
      },
      update: {},
      create: {
        ...c,
        tipo:               c.tipo as never,
        estabelecimento_id: estab.id,
        conta_pai_id:       contasPaiIds[grupoPai],
      },
    })
  }

  // ─────────────────────────────────────────────────────────────────────────
  // 10. CENTROS DE CUSTO
  // ─────────────────────────────────────────────────────────────────────────
  console.log('10/10 Centros de custo…')

  const centros = [
    { codigo: 'CC-HOT', nome: 'Hospedagem' },
    { codigo: 'CC-RES', nome: 'Restaurante' },
    { codigo: 'CC-BAR', nome: 'Bar' },
    { codigo: 'CC-LAV', nome: 'Lavandaria' },
    { codigo: 'CC-MAN', nome: 'Manutenção' },
    { codigo: 'CC-ADM', nome: 'Administração' },
  ]

  for (const cc of centros) {
    await prisma.financeiroCentroCusto.upsert({
      where: {
        codigo_estabelecimento_id: {
          codigo:             cc.codigo,
          estabelecimento_id: estab.id,
        },
      },
      update: {},
      create: { ...cc, estabelecimento_id: estab.id },
    })
  }

  // ─────────────────────────────────────────────────────────────────────────
  // RESUMO
  // ─────────────────────────────────────────────────────────────────────────
  console.log('\n✅ Seed concluído com sucesso!\n')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('  Credenciais de acesso:')
  console.log('  Admin:    admin       / Admin@2025')
  console.log('  Gerente:  gerente     / Gerente@2025')
  console.log('  Recepção: recepcao1   / Recepcao@2025  (PIN: 1111)')
  console.log('  Garçom:   joao.garcom / PIN: 1234  (sem preços)')
  console.log('  Caixa:    maria.caixa / PIN: 5678')
  console.log('  Cozinha:  pedro.cozinha / PIN: 9999')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('  ⚠  Altere as senhas antes de ir para produção!')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
}

main()
  .catch((e) => { console.error('❌ Erro no seed:', e); process.exit(1) })
  .finally(() => prisma.$disconnect())
