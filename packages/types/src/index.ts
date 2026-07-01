// ═══════════════════════════════════════════
// @kilsystem/types — tipos partilhados entre apps
// ═══════════════════════════════════════════

export type Perfil =
  | 'administrador'
  | 'gerente'
  | 'adm_hotel'
  | 'adm_restaurante'
  | 'recepcao'
  | 'caixa'
  | 'garcom'
  | 'cozinheiro'
  | 'camareira'
  | 'manutencao'
  | 'estoquista'

export type EstadoQuarto = 'disponivel' | 'ocupado' | 'limpeza' | 'manutencao' | 'bloqueado'
export type EstadoReserva = 'pendente' | 'confirmada' | 'checkin' | 'checkout' | 'cancelada' | 'no_show'
export type EstadoPedido = 'pendente' | 'em_preparacao' | 'pronto' | 'entregue' | 'cancelado'
export type EstadoItemPedido = 'pendente' | 'em_preparacao' | 'pronto' | 'entregue' | 'cancelado'
export type MeioPagamento = 'dinheiro' | 'multicaixa_express' | 'tpa' | 'transferencia' | 'credito'
export type TipoDocumento = 'factura' | 'factura_recibo' | 'recibo' | 'pro_forma' | 'nota_debito' | 'nota_credito'
export type ModuloPedido = 'restaurante' | 'bar'
export type TipoPedido = 'mesa' | 'balcao' | 'takeaway' | 'delivery' | 'quarto'
export type PlanoLicenca = 'demo' | '1ano' | '2anos' | '3anos'

export type EstadoLicenca =
  | 'unactivated'
  | 'demo_active'
  | 'paid_active'
  | 'expiring'
  | 'offline_grace'
  | 'expired'
  | 'revoked'
  | 'machine_mismatch'
  | 'clock_tampered'

// JWT payload
export interface JwtPayload {
  sub: string          // utilizador id
  estab: string        // estabelecimento id
  cliente: string      // cliente (tenant) id
  perfil: Perfil
  ver_precos: boolean
  iat?: number
  exp?: number
}

// Documento de licença assinado (Ed25519)
export interface LicenseDocument {
  version: number
  license_key: string
  estabelecimento_id: string
  machine_id: string
  plano: PlanoLicenca
  emitida_em: string   // ISO-8601
  expira_em: string    // ISO-8601
  max_utilizadores: number
  modulos: string[]
  cliente_nome: string
}

export interface LicenseBundle {
  documento: LicenseDocument
  assinatura_b64: string  // base64url Ed25519 signature
}

// Estado em memória da licença (usado pelo Electron)
export interface LicenseState {
  estado: EstadoLicenca
  plano: PlanoLicenca | null
  expira_em: Date | null
  dias_restantes: number
  modulos: string[]
  max_utilizadores: number
}

// Item da fila de sincronização
export interface SyncQueueItem {
  id: string
  tabela: string
  operacao: 'INSERT' | 'UPDATE' | 'DELETE'
  payload: Record<string, unknown>
  versao_local: number
  criado_em_local: string
  tentativas?: number
}

export interface SyncStatus {
  pendentes: number
  ultimo_envio: Date | null
  em_curso: boolean
  erro_ultimo: string | null
}

// Configuração visual do sistema (white-label)
export interface ConfiguracaoSistema {
  nome_sistema: string
  logo_url: string | null
  cor_primaria: string
  cor_secundaria: string
  moeda: string
  simbolo_moeda: string
  fuso_horario: string
}

// Resumo para dashboard
export interface DashboardResumo {
  quartos_disponiveis: number
  quartos_ocupados: number
  quartos_limpeza: number
  taxa_ocupacao: number
  checkins_hoje: number
  checkouts_hoje: number
  reservas_pendentes: number
  pedidos_ativos: number
  receita_hoje: number
  receita_mes: number
}

// Resposta paginada genérica
export interface Paginated<T> {
  data: T[]
  total: number
  pagina: number
  por_pagina: number
  total_paginas: number
}
