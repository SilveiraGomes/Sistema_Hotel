/**
 * Ecrã de Login por PIN — POS
 *
 * Por que PIN e não password?
 *  - Garçons e caixas trabalham em pé, às vezes com luvas ou mãos sujas
 *  - Teclado numérico grande é mais rápido e menos sujeito a erros
 *  - O PIN é por utilizador (4 dígitos), não partilhado
 *  - O JWT resultante tem `ver_precos` no payload — a API rejeita
 *    qualquer tentativa de ver preços se o perfil não o permitir
 *
 * Fluxo:
 *  1. Utilizador toca no seu nome na lista
 *  2. Introduz PIN de 4 dígitos no teclado
 *  3. App chama POST /api/auth/login com {pin, estabelecimento_id}
 *  4. Recebe JWT → passa para PosApp via onLogin callback
 */

import { useState } from 'react'
import { PinPad } from '@kilsystem/ui'

interface ActiveSession {
  token: string
  nome: string
  perfil: string
  ver_precos: boolean
  estabelecimento_id: string
}

interface Props {
  onLogin: (session: ActiveSession) => void
}

// URL da API local (sempre localhost no POS instalado)
const API = 'http://localhost:3000'

// ID do estabelecimento — injectado pelo instalador nas variáveis de ambiente
const ESTAB_ID = (window as Window & { kilsystem?: { config?: { estabelecimentoId?: string } } })
  .kilsystem?.config?.estabelecimentoId
  ?? import.meta.env['VITE_ESTABELECIMENTO_ID']
  ?? ''

export function PinLoginScreen({ onLogin }: Props) {
  const [username, setUsername] = useState<string | null>(null)
  const [erro, setErro] = useState('')
  const [loading, setLoading] = useState(false)

  /**
   * Chamado pelo PinPad assim que o utilizador introduz os 4 dígitos.
   * O PinPad limpa-se automaticamente após chamar onConfirm.
   */
  const handlePin = async (pin: string) => {
    if (!username) return
    setErro('')
    setLoading(true)

    try {
      const res = await fetch(`${API}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username,
          pin,
          estabelecimento_id: ESTAB_ID,
        }),
      })

      const data = await res.json() as {
        token?: string
        utilizador?: ActiveSession
        error?: string
      }

      if (!res.ok || !data.token) {
        // Mensagem genérica — não revela se o username ou o PIN está errado
        setErro('PIN incorrecto. Tente novamente.')
        setUsername(null) // Força a voltar à lista de utilizadores
        return
      }

      // Guarda o token para chamadas futuras à API (cardápio, pedidos, etc.)
      sessionStorage.setItem('ks_pos_token', data.token)

      onLogin(data.utilizador!)
    } catch {
      setErro('Sem ligação à API local. Verifique o servidor.')
    } finally {
      setLoading(false)
    }
  }

  // Se ainda não selecionou o utilizador, mostra lista de atalhos
  if (!username) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 gap-6 p-6">
        <div className="text-center text-white mb-4">
          <h1 className="text-3xl font-bold">KilSystem POS</h1>
          <p className="text-gray-400 mt-1">Quem está a trabalhar?</p>
        </div>

        {erro && (
          <div className="bg-red-900/50 border border-red-500 text-red-200 rounded-xl px-6 py-3 text-sm">
            {erro}
          </div>
        )}

        {/*
          Lista de utilizadores frequentes — em produção seria carregada
          da API (GET /api/utilizadores?perfil=garcom,caixa).
          Por agora o utilizador escreve o nome manualmente.
        */}
        <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-2xl">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Nome de utilizador
          </label>
          <input
            autoFocus
            className="w-full border rounded-xl px-4 py-3 text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="ex: joao.silva"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.target as HTMLInputElement).value.trim()) {
                setUsername((e.target as HTMLInputElement).value.trim())
              }
            }}
          />
          <p className="text-xs text-gray-400 mt-2">Prima Enter para continuar</p>
        </div>
      </div>
    )
  }

  // Utilizador selecionado — mostra o teclado PIN
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gray-900 gap-8 p-6">
      <div className="text-center text-white">
        <h2 className="text-2xl font-semibold">{username}</h2>
        <p className="text-gray-400 text-sm mt-1">Introduza o seu PIN</p>
      </div>

      {/* PinPad do @kilsystem/ui — reutilizável em qualquer ecrã */}
      <div className="bg-white rounded-2xl p-8 shadow-2xl">
        <PinPad
          onConfirm={handlePin}
          onCancel={() => { setUsername(null); setErro('') }}
          loading={loading}
          error={erro}
          digits={4}
        />
      </div>
    </div>
  )
}
