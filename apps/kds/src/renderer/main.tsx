/**
 * Entrada do renderer do KDS
 *
 * Estrutura deliberadamente simples — o KDS não tem router nem autenticação
 * de utilizador: é um ecrã partilhado na cozinha, sempre ligado.
 * A "autenticação" é feita uma vez pelo main process (variável KS_API_TOKEN).
 */

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { KdsApp } from './KdsApp.js'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <KdsApp />
  </StrictMode>,
)
