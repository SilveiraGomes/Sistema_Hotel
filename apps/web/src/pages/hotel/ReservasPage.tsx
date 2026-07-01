import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { format } from 'date-fns'
import { api } from '../../lib/api.js'
import { DataTable, Button, Modal } from '@kilsystem/ui'
import type { Column } from '@kilsystem/ui'

interface Reserva {
  id: string
  numero: number
  hospede: { nome: string }
  quarto: { numero: string }
  data_entrada: string
  data_saida: string
  estado: string
  total_previsto: number
}

const columns: Column<Reserva>[] = [
  { key: 'numero', header: '#' },
  { key: 'hospede', header: 'Hóspede', render: (r) => r.hospede.nome },
  { key: 'quarto', header: 'Quarto', render: (r) => r.quarto.numero },
  { key: 'data_entrada', header: 'Entrada', render: (r) => format(new Date(r.data_entrada), 'dd/MM/yyyy') },
  { key: 'data_saida', header: 'Saída', render: (r) => format(new Date(r.data_saida), 'dd/MM/yyyy') },
  {
    key: 'estado',
    header: 'Estado',
    render: (r) => {
      const colors: Record<string, string> = {
        pendente: 'bg-amber-100 text-amber-700',
        confirmada: 'bg-blue-100 text-blue-700',
        checkin: 'bg-green-100 text-green-700',
        checkout: 'bg-gray-100 text-gray-600',
        cancelada: 'bg-red-100 text-red-700',
      }
      return <span className={`px-2 py-0.5 rounded text-xs font-medium ${colors[r.estado] ?? ''}`}>{r.estado}</span>
    },
  },
  {
    key: 'total_previsto',
    header: 'Total',
    render: (r) => new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA', maximumFractionDigits: 0 }).format(r.total_previsto),
  },
]

export function ReservasPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const { data = [], isLoading } = useQuery<Reserva[]>({
    queryKey: ['reservas'],
    queryFn: () => api.get<Reserva[]>('/hotel/reservas'),
  })

  const { register, handleSubmit, reset } = useForm()
  const criar = useMutation({
    mutationFn: (body: unknown) => api.post('/hotel/reservas', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['reservas'] }); setOpen(false); reset() },
  })
  const confirmar = useMutation({
    mutationFn: (id: string) => api.patch(`/hotel/reservas/${id}/confirmar`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reservas'] }),
  })

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Reservas</h1>
          <p className="text-sm text-gray-500">{data.length} reservas</p>
        </div>
        <Button onClick={() => setOpen(true)}>Nova reserva</Button>
      </div>

      <DataTable columns={columns} data={data} keyField="id" loading={isLoading} emptyMessage="Sem reservas" />

      <Modal open={open} onClose={() => setOpen(false)} title="Nova Reserva" size="lg"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" form="form-reserva" loading={criar.isPending}>Guardar</Button></>}
      >
        <form id="form-reserva" onSubmit={handleSubmit((d) => criar.mutate(d))} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">ID do Hóspede</label>
              <input {...register('hospede_id', { required: true })} className="w-full border rounded px-3 py-2 text-sm mt-1" placeholder="UUID do hóspede" />
            </div>
            <div>
              <label className="text-sm font-medium">ID do Quarto</label>
              <input {...register('quarto_id', { required: true })} className="w-full border rounded px-3 py-2 text-sm mt-1" placeholder="UUID do quarto" />
            </div>
            <div>
              <label className="text-sm font-medium">Data entrada</label>
              <input {...register('data_entrada', { required: true })} type="date" className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Data saída</label>
              <input {...register('data_saida', { required: true })} type="date" className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Adultos</label>
              <input {...register('num_adultos', { valueAsNumber: true })} type="number" defaultValue={1} min={1} className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Crianças</label>
              <input {...register('num_criancas', { valueAsNumber: true })} type="number" defaultValue={0} min={0} className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
