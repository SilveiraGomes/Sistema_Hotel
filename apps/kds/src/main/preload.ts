/**
 * Preload do KDS — ponte entre o processo main (Node) e o renderer (React)
 *
 * Regra de ouro: só expõe o MÍNIMO necessário via contextBridge.
 * O renderer nunca deve ter acesso directo ao ipcRenderer ou a APIs Node.
 *
 * O KDS só precisa de:
 *  - config: URL da API e ID do estabelecimento (lidos de env/ficheiro)
 *  - onPedidoNovo: callback para quando a API emite um novo pedido via IPC
 *    (útil quando o main process actua como proxy do WebSocket)
 */

import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('kds', {
  /** Configuração injectada pelo main process */
  config: {
    apiUrl: process.env['KS_API_URL'] ?? 'http://localhost:3000',
    apiWsUrl: process.env['KS_API_WS_URL'] ?? 'ws://localhost:3000',
    estabelecimentoId: process.env['KS_ESTABELECIMENTO_ID'] ?? '',
  },

  /**
   * Regista um listener para quando o main process receber um novo pedido
   * via IPC (alternativa ao WebSocket directo do renderer).
   * Retorna uma função de cleanup para cancelar o listener.
   */
  onPedidoNovo: (cb: (pedido: unknown) => void) => {
    const handler = (_: unknown, pedido: unknown) => cb(pedido)
    ipcRenderer.on('kds:pedido-novo', handler)
    return () => ipcRenderer.removeListener('kds:pedido-novo', handler)
  },
})
