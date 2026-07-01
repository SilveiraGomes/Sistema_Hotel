import { useState, useEffect, useCallback } from 'react'
import { format } from 'date-fns'
import type { EstadoItemPedido } from '@kilsystem/types'

interface KdsItem {
  id: string
  cardapio_item: { nome: string; tempo_preparo_min: number; foto_pos_url: string | null }
  quantidade: number
  estado: EstadoItemPedido
  notas?: string
}

interface KdsPedido {
  id: string
  numero: number
  mesa?: { numero: number; zona: string }
  tipo: string
  itens: KdsItem[]
  criado_em: string
}

const estadoCor: Record<EstadoItemPedido, string> = {
  pendente: 'bg-amber-500',
  em_preparacao: 'bg-blue-500',
  pronto: 'bg-green-500',
  entregue: 'bg-gray-400',
  cancelado: 'bg-red-400',
}

export function KdsApp() {
  const [pedidos, setPedidos] = useState<KdsPedido[]>([])
  const [ws, setWs] = useState<WebSocket | null>(null)

  const connect = useCallback(() => {
    const apiUrl = (window as Window & { KS_API_WS?: string }).KS_API_WS ?? 'ws://localhost:3000'
    const sock = new WebSocket(`${apiUrl}/api/restaurante/kds/ws`)

    sock.onopen = () => {
      // Pede pedidos pendentes ao abrir
      void fetch('/api/restaurante/kds/pedidos')
        .then((r) => r.json())
        .then((data) => setPedidos(data as KdsPedido[]))
    }

    sock.onmessage = (e) => {
      const msg = JSON.parse(e.data as string) as { tipo: string; item?: KdsItem }
      if (msg.tipo === 'item_atualizado' && msg.item) {
        setPedidos((prev) =>
          prev.map((p) => ({
            ...p,
            itens: p.itens.map((i) => (i.id === msg.item!.id ? { ...i, estado: msg.item!.estado } : i)),
          }))
        )
      }
    }

    sock.onclose = () => setTimeout(connect, 3000)
    setWs(sock)
    return sock
  }, [])

  useEffect(() => {
    const sock = connect()
    return () => sock.close()
  }, [connect])

  const atualizarItem = (pedido_id: string, item_id: string, estado: EstadoItemPedido) => {
    ws?.send(JSON.stringify({ tipo: 'atualizar_item', pedido_item_id: item_id, estado }))
  }

  const ativos = pedidos.filter((p) => p.itens.some((i) => ['pendente', 'em_preparacao'].includes(i.estado)))

  return (
    <div className="min-h-screen bg-gray-900 text-white p-4">
      <header className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-amber-400">KilSystem KDS — Cozinha</h1>
        <p className="text-gray-400 text-sm">{format(new Date(), 'HH:mm:ss')}</p>
      </header>

      <div className="grid grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
        {ativos.map((p) => (
          <div key={p.id} className="bg-gray-800 rounded-xl p-4 border border-gray-700">
            <div className="flex justify-between items-center mb-3">
              <div>
                <span className="text-xl font-bold text-amber-400">#{p.numero}</span>
                {p.mesa && <span className="ml-2 text-sm text-gray-300">Mesa {p.mesa.numero}</span>}
              </div>
              <span className="text-xs text-gray-400">{format(new Date(p.criado_em), 'HH:mm')}</span>
            </div>

            <ul className="space-y-2">
              {p.itens
                .filter((i) => ['pendente', 'em_preparacao', 'pronto'].includes(i.estado))
                .map((item) => (
                  <li key={item.id} className="flex items-center gap-3">
                    <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${estadoCor[item.estado]}`} />
                    <span className="flex-1 text-sm">
                      <strong>{item.quantidade}×</strong> {item.cardapio_item.nome}
                      {item.notas && <span className="block text-xs text-amber-300">{item.notas}</span>}
                    </span>
                    {item.estado === 'pendente' && (
                      <button
                        onClick={() => atualizarItem(p.id, item.id, 'em_preparacao')}
                        className="text-xs bg-blue-600 hover:bg-blue-700 px-2 py-1 rounded"
                      >
                        Iniciar
                      </button>
                    )}
                    {item.estado === 'em_preparacao' && (
                      <button
                        onClick={() => atualizarItem(p.id, item.id, 'pronto')}
                        className="text-xs bg-green-600 hover:bg-green-700 px-2 py-1 rounded"
                      >
                        Pronto
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          </div>
        ))}

        {ativos.length === 0 && (
          <div className="col-span-full flex items-center justify-center h-64 text-gray-500 text-lg">
            Sem pedidos pendentes
          </div>
        )}
      </div>
    </div>
  )
}
