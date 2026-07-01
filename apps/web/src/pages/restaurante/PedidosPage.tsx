import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { format } from 'date-fns'
import { api } from '../../lib/api.js'
import { Button } from '@kilsystem/ui'
import { getUser } from '../../lib/auth.js'

interface PedidoItem {
  id: string
  cardapio_item: { nome: string }
  quantidade: number
  preco_unitario?: number
  subtotal?: number
  estado: string
}

interface Pedido {
  id: string
  numero: number
  tipo: string
  modulo: string
  estado: string
  mesa?: { numero: number; zona: string }
  itens: PedidoItem[]
  criado_em: string
  total?: number
}

const estadoCor: Record<string, string> = {
  pendente: 'border-l-amber-400',
  em_preparacao: 'border-l-blue-400',
  pronto: 'border-l-green-400',
  entregue: 'border-l-gray-300',
}

export function PedidosPage() {
  const qc = useQueryClient()
  const user = getUser()
  const [modulo, setModulo] = useState<'restaurante' | 'bar'>('restaurante')

  const { data: pedidos = [], isLoading } = useQuery<Pedido[]>({
    queryKey: ['pedidos', modulo],
    queryFn: () => api.get<Pedido[]>(`/restaurante/pedidos?modulo=${modulo}`),
    refetchInterval: 15_000,
  })

  const fechar = useMutation({
    mutationFn: (id: string) => api.patch(`/restaurante/pedidos/${id}/fechar`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pedidos'] }),
  })

  const ativos = pedidos.filter((p) => !['entregue', 'cancelado'].includes(p.estado))

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Pedidos</h1>
        <div className="flex gap-2">
          {(['restaurante', 'bar'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setModulo(m)}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${
                modulo === m ? 'bg-primary text-white' : 'bg-white border border-gray-200 text-gray-600'
              }`}
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p className="text-gray-400 text-sm">A carregar…</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {ativos.map((p) => (
          <div key={p.id} className={`bg-white rounded-xl border border-gray-200 border-l-4 ${estadoCor[p.estado]} shadow-sm p-4 space-y-3`}>
            <div className="flex items-start justify-between">
              <div>
                <p className="font-bold text-lg">Pedido #{p.numero}</p>
                {p.mesa && <p className="text-sm text-gray-500">Mesa {p.mesa.numero} · {p.mesa.zona}</p>}
              </div>
              <span className={`text-xs px-2 py-1 rounded font-medium capitalize ${
                p.estado === 'pronto' ? 'bg-green-100 text-green-700' :
                p.estado === 'em_preparacao' ? 'bg-blue-100 text-blue-700' :
                'bg-amber-100 text-amber-700'
              }`}>{p.estado.replace('_', ' ')}</span>
            </div>

            <ul className="text-sm space-y-1">
              {p.itens.map((i) => (
                <li key={i.id} className="flex justify-between">
                  <span>{i.quantidade}× {i.cardapio_item.nome}</span>
                  {user?.ver_precos && i.subtotal !== undefined && (
                    <span className="text-gray-500">{i.subtotal.toLocaleString('pt-AO')} AOA</span>
                  )}
                </li>
              ))}
            </ul>

            {user?.ver_precos && p.total !== undefined && (
              <p className="font-semibold text-right text-sm border-t pt-2">
                Total: {p.total.toLocaleString('pt-AO')} AOA
              </p>
            )}

            <p className="text-xs text-gray-400">{format(new Date(p.criado_em), 'HH:mm')}</p>

            {p.estado === 'pronto' && (
              <Button size="sm" onClick={() => fechar.mutate(p.id)} loading={fechar.isPending} className="w-full">
                Entregar & Fechar
              </Button>
            )}
          </div>
        ))}

        {!isLoading && ativos.length === 0 && (
          <p className="text-gray-400 text-sm col-span-full text-center py-8">Sem pedidos activos</p>
        )}
      </div>
    </div>
  )
}
