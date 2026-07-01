import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../lib/api.js'

interface Quarto {
  id: string
  numero: string
  andar: number
  estado: string
  tipo_quarto: { nome: string }
  foto_pos_url: string | null
}

const estadoCores: Record<string, string> = {
  disponivel: 'bg-green-500',
  ocupado: 'bg-red-500',
  limpeza: 'bg-amber-400',
  manutencao: 'bg-gray-500',
  bloqueado: 'bg-gray-800',
}

const estadoLabel: Record<string, string> = {
  disponivel: 'Disponível',
  ocupado: 'Ocupado',
  limpeza: 'Limpeza',
  manutencao: 'Manutenção',
  bloqueado: 'Bloqueado',
}

export function QuartosPage() {
  const qc = useQueryClient()
  const { data: quartos = [], isLoading } = useQuery<Quarto[]>({
    queryKey: ['quartos'],
    queryFn: () => api.get<Quarto[]>('/hotel/quartos'),
    refetchInterval: 30_000,
  })

  const atualizarEstado = useMutation({
    mutationFn: ({ id, estado }: { id: string; estado: string }) =>
      api.patch(`/hotel/quartos/${id}/estado`, { estado }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['quartos'] }),
  })

  if (isLoading) return <div className="flex items-center justify-center h-full text-gray-400 text-sm">A carregar…</div>

  const porAndar = quartos.reduce<Record<number, Quarto[]>>((acc, q) => {
    acc[q.andar] = [...(acc[q.andar] ?? []), q]
    return acc
  }, {})

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold">Quartos</h1>
        <div className="flex gap-4 mt-2 text-xs text-gray-500">
          {Object.entries(estadoCores).map(([e, c]) => (
            <span key={e} className="flex items-center gap-1">
              <span className={`w-3 h-3 rounded-full ${c}`} />{estadoLabel[e]}
            </span>
          ))}
        </div>
      </div>

      {Object.entries(porAndar).sort(([a], [b]) => Number(a) - Number(b)).map(([andar, qs]) => (
        <section key={andar}>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
            {andar === '0' ? 'Rés-do-chão' : `${andar}º Andar`}
          </h2>
          <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-8 gap-3">
            {qs.map((q) => (
              <div key={q.id} className="bg-white rounded-xl border border-gray-200 p-3 text-center shadow-sm">
                <div className={`w-3 h-3 rounded-full mx-auto mb-2 ${estadoCores[q.estado] ?? 'bg-gray-300'}`} />
                <p className="font-bold text-gray-800">{q.numero}</p>
                <p className="text-xs text-gray-400">{q.tipo_quarto.nome}</p>
                <select
                  className="mt-2 w-full text-xs border rounded px-1 py-0.5"
                  value={q.estado}
                  onChange={(e) => atualizarEstado.mutate({ id: q.id, estado: e.target.value })}
                >
                  {Object.keys(estadoLabel).map((e) => (
                    <option key={e} value={e}>{estadoLabel[e]}</option>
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
