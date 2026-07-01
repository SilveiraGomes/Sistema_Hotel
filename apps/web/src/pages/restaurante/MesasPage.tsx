import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api.js'

interface Mesa {
  id: string
  numero: number
  zona: string
  capacidade: number
  estado: 'livre' | 'ocupada' | 'reservada' | 'limpeza'
  pedidos_ativos: Array<{ id: string; numero: number; estado: string }>
}

const cores: Record<string, string> = {
  livre: 'bg-green-100 border-green-300 text-green-800',
  ocupada: 'bg-red-100 border-red-300 text-red-800',
  reservada: 'bg-blue-100 border-blue-300 text-blue-800',
  limpeza: 'bg-amber-100 border-amber-300 text-amber-800',
}

export function MesasPage() {
  const qc = useQueryClient()
  const { data: mesas = [], isLoading } = useQuery<Mesa[]>({
    queryKey: ['mesas'],
    queryFn: () => api.get<Mesa[]>('/restaurante/mesas'),
    refetchInterval: 15_000,
  })

  const atualizarEstado = useMutation({
    mutationFn: ({ id, estado }: { id: string; estado: string }) =>
      api.patch(`/restaurante/mesas/${id}/estado`, { estado }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['mesas'] }),
  })

  if (isLoading) return <div className="flex items-center justify-center h-full text-gray-400 text-sm">A carregar…</div>

  const zonas = [...new Set(mesas.map((m) => m.zona ?? 'Geral'))]

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-xl font-bold">Mesas</h1>

      {zonas.map((zona) => (
        <section key={zona}>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">{zona}</h2>
          <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-3">
            {mesas.filter((m) => (m.zona ?? 'Geral') === zona).map((m) => (
              <div key={m.id} className={`rounded-xl border-2 p-3 text-center cursor-pointer transition-all ${cores[m.estado]}`}>
                <p className="text-xl font-bold">{m.numero}</p>
                <p className="text-xs opacity-70">{m.capacidade} lug.</p>
                {m.pedidos_ativos.length > 0 && (
                  <span className="text-xs font-semibold">({m.pedidos_ativos.length} ped.)</span>
                )}
                <select
                  className="mt-2 w-full text-xs border rounded px-1 py-0.5 bg-white/70"
                  value={m.estado}
                  onChange={(e) => atualizarEstado.mutate({ id: m.id, estado: e.target.value })}
                >
                  {['livre', 'ocupada', 'reservada', 'limpeza'].map((e) => (
                    <option key={e} value={e}>{e.charAt(0).toUpperCase() + e.slice(1)}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
