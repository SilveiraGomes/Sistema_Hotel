/**
 * Entrada do renderer do POS
 *
 * Fluxo de arranque:
 *  1. Verifica o estado da licença via IPC (window.kilsystem.license.getState)
 *  2. Se licença bloqueada → mostra <ActivationScreen>
 *  3. Se válida → mostra <PinLoginScreen> (garçom/caixa introduz PIN)
 *  4. Após login com PIN → mostra <PosApp> (ecrã de pedidos)
 *
 * A separação em 3 ecrãs garante que sem licença válida o utilizador
 * nunca chega ao ecrã de pedidos — nem com tentativas de bypass no URL.
 */

import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ActivationScreen } from './screens/ActivationScreen.js'
import { PinLoginScreen } from './screens/PinLoginScreen.js'
import { PosApp } from './screens/PosApp.js'
import type { LicenseState } from '@kilsystem/license'
import './index.css'

// Estados da sessão POS — progressão linear
type SessionState = 'loading' | 'blocked' | 'pin_required' | 'active'

// Token JWT do utilizador autenticado (garçom/caixa)
interface ActiveSession {
  token: string
  nome: string
  perfil: string
  ver_precos: boolean
  estabelecimento_id: string
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // No POS, dados stale até 1 minuto são aceitáveis
      // (evita chamadas à API quando a rede é instável)
      staleTime: 60_000,
      retry: 1,
    },
  },
})

function PosRoot() {
  const [sessionState, setSessionState] = useState<SessionState>('loading')
  const [licenseState, setLicenseState] = useState<LicenseState | null>(null)
  const [session, setSession] = useState<ActiveSession | null>(null)

  // Lê o estado da licença ao arrancar (via IPC → main process)
  useEffect(() => {
    window.kilsystem.license.getState().then((state) => {
      setLicenseState(state)

      const ESTADOS_BLOQUEADOS = [
        'unactivated', 'expired', 'revoked', 'machine_mismatch', 'clock_tampered',
      ]

      if (!state || ESTADOS_BLOQUEADOS.includes(state.estado)) {
        setSessionState('blocked')
      } else {
        setSessionState('pin_required')
      }
    })

    // Ouve mudanças de estado da licença (scheduler verifica a cada 4h)
    window.kilsystem.license.onStateChanged((state) => {
      setLicenseState(state)
    })

    // Se a licença expirar enquanto o POS está em uso, bloqueia imediatamente
    window.kilsystem.license.onBlocked(() => {
      setSession(null)
      setSessionState('blocked')
    })
  }, [])

  if (sessionState === 'loading') {
    return (
      <div className="flex items-center justify-center h-full bg-gray-900 text-white">
        <p className="text-lg">A verificar licença…</p>
      </div>
    )
  }

  if (sessionState === 'blocked') {
    return <ActivationScreen licenseState={licenseState} />
  }

  if (sessionState === 'pin_required') {
    return (
      <PinLoginScreen
        onLogin={(sess) => {
          setSession(sess)
          setSessionState('active')
        }}
      />
    )
  }

  // sessionState === 'active'
  return (
    <PosApp
      session={session!}
      licenseState={licenseState}
      onLogout={() => {
        setSession(null)
        setSessionState('pin_required')
      }}
    />
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <PosRoot />
    </QueryClientProvider>
  </StrictMode>,
)
