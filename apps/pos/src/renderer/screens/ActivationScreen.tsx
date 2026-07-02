/**
 * Ecrã de Activação da Licença
 *
 * Mostrado quando a licença não existe, expirou ou foi revogada.
 * O utilizador introduz a chave de licença recebida do KilSystem Angola
 * e o sistema contacta o servidor de licenças para activar.
 *
 * Depois de activar com sucesso, o componente pai (PosRoot) detecta
 * a mudança via onStateChanged e avança para o ecrã de PIN.
 */

import { useState } from 'react'
import type { LicenseState } from '@kilsystem/license'

interface Props {
  licenseState: LicenseState | null
}

// Mensagens amigáveis por estado de licença — em Português Angola
const MENSAGENS: Record<string, { titulo: string; descricao: string }> = {
  unactivated: {
    titulo: 'Sistema não activado',
    descricao: 'Introduza a chave de licença fornecida pelo KilSystem Angola para activar.',
  },
  expired: {
    titulo: 'Licença expirada',
    descricao: 'A sua licença chegou ao fim. Contacte o KilSystem Angola para renovar.',
  },
  revoked: {
    titulo: 'Licença revogada',
    descricao: 'Esta licença foi desactivada. Contacte o suporte.',
  },
  machine_mismatch: {
    titulo: 'Dispositivo não autorizado',
    descricao: 'Esta licença está registada noutro computador. Contacte o suporte.',
  },
  clock_tampered: {
    titulo: 'Data do sistema incorrecta',
    descricao: 'O relógio do computador foi alterado. Corrija a data/hora e reinicie.',
  },
}

export function ActivationScreen({ licenseState }: Props) {
  const [chave, setChave] = useState('')
  const [estabelecimentoId, setEstabelecimentoId] = useState(
    // Tenta ler o ID do estabelecimento das variáveis de ambiente
    // (configurado no installer pelo técnico de instalação)
    (window as Window & { kds?: { config?: { estabelecimentoId?: string } } })
      .kds?.config?.estabelecimentoId ?? '',
  )
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  const estado = licenseState?.estado ?? 'unactivated'
  const msg = MENSAGENS[estado] ?? MENSAGENS['unactivated']

  const activar = async () => {
    setErro('')
    setSucesso('')
    if (!chave.trim()) { setErro('Introduza a chave de licença.'); return }
    if (!estabelecimentoId.trim()) { setErro('ID do estabelecimento em falta.'); return }

    setLoading(true)
    try {
      const resultado = await window.kilsystem.license.activate({
        license_key: chave.trim(),
        estabelecimento_id: estabelecimentoId.trim(),
        // A URL da API é lida do env pelo main process; aqui passamos vazia
        // e o activator.ts usa process.env['KS_API_URL']
        api_url: '',
        jwt_token: '',
      })

      if (resultado.sucesso) {
        setSucesso(`Licença activada com sucesso! Expira em: ${
          resultado.expira_em ? new Date(resultado.expira_em).toLocaleDateString('pt-AO') : '—'
        }`)
        // O scheduler detectará automaticamente a nova licença na próxima verificação
        // e emitirá 'license:state-changed' → PosRoot mudará para 'pin_required'
      } else {
        setErro(resultado.erro ?? 'Falha na activação. Verifique a chave e a ligação.')
      }
    } catch {
      setErro('Sem ligação ao servidor de licenças. Verifique a internet.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-900">
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md mx-4">
        {/* Logo / Marca */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-blue-800">KilSystem</h1>
          <p className="text-sm text-gray-500">Gestão Hotel & Restaurante</p>
        </div>

        {/* Estado actual */}
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-6 text-center">
          <p className="font-semibold text-red-700">{msg.titulo}</p>
          <p className="text-sm text-red-600 mt-1">{msg.descricao}</p>
        </div>

        {/* Formulário de activação — só mostra se faz sentido activar */}
        {['unactivated', 'expired'].includes(estado) && (
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Chave de licença
              </label>
              <input
                value={chave}
                onChange={(e) => setChave(e.target.value)}
                placeholder="XXXX-XXXX-XXXX-XXXX"
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ID do estabelecimento
              </label>
              <input
                value={estabelecimentoId}
                onChange={(e) => setEstabelecimentoId(e.target.value)}
                placeholder="uuid-do-estabelecimento"
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-400 mt-1">
                Fornecido pelo técnico de instalação
              </p>
            </div>

            {erro && <p className="text-red-500 text-sm text-center">{erro}</p>}
            {sucesso && <p className="text-green-600 text-sm text-center">{sucesso}</p>}

            <button
              onClick={activar}
              disabled={loading}
              className="w-full bg-blue-700 hover:bg-blue-800 text-white font-semibold py-3 rounded-xl transition-colors disabled:opacity-50 touch-target"
            >
              {loading ? 'A activar…' : 'Activar licença'}
            </button>
          </div>
        )}

        <p className="text-center text-xs text-gray-400 mt-6">
          Suporte: kilsystemangola.com · +244 XXX XXX XXX
        </p>
      </div>
    </div>
  )
}
