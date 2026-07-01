import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { format } from 'date-fns'
import { api } from '../../lib/api.js'
import { Button } from '@kilsystem/ui'

interface Reserva {
  id: string
  numero: number
  hospede: { nome: string }
  quarto: { numero: string }
  data_entrada: string
  data_saida: string
  estado: string
}

export function CheckinPage() {
  const qc = useQueryClient()
  const [tab, setTab] = useState<'checkin' | 'checkout'>('checkin')

  const { data: reservas = [] } = useQuery<Reserva[]>({
    queryKey: ['reservas-checkin'],
    queryFn: () => api.get<Reserva[]>('/hotel/reservas?estado=confirmada'),
    refetchInterval: 30_000,
  })

  const checkin = useMutation({
    mutationFn: (reserva_id: string) => api.post('/hotel/checkin', { reserva_id }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reservas-checkin'] }),
  })

  const checkout = useMutation({
    mutationFn: (checkin_id: string) => api.post('/hotel/checkout', { checkin_id }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reservas-checkin'] }),
  })

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-xl font-bold">Check-in / Check-out</h1>

      <div className="flex gap-2 border-b">
        {(['checkin', 'checkout'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors ${
              tab === t ? 'border-primary text-primary' : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            {t === 'checkin' ? 'Fazer Check-in' : 'Fazer Check-out'}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {reservas
          .filter((r) => tab === 'checkin' ? r.estado === 'confirmada' : r.estado === 'checkin')
          .map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between shadow-sm">
              <div>
                <p className="font-semibold">{r.hospede.nome}</p>
                <p className="text-sm text-gray-500">
                  Quarto {r.quarto.numero} · {format(new Date(r.data_entrada), 'dd/MM')} → {format(new Date(r.data_saida), 'dd/MM/yyyy')}
                </p>
              </div>
              <Button
                size="sm"
                onClick={() => tab === 'checkin' ? checkin.mutate(r.id) : checkout.mutate(r.id)}
                loading={tab === 'checkin' ? checkin.isPending : checkout.isPending}
              >
                {tab === 'checkin' ? 'Check-in' : 'Check-out'}
              </Button>
            </div>
          ))}
        {reservas.filter((r) => tab === 'checkin' ? r.estado === 'confirmada' : r.estado === 'checkin').length === 0 && (
          <p className="text-gray-400 text-sm text-center py-8">Sem reservas para {tab}</p>
        )}
      </div>
    </div>
  )
}
