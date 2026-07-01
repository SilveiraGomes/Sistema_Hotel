import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { api } from '../../lib/api.js'
import { Button, Modal, DataTable } from '@kilsystem/ui'
import type { Column } from '@kilsystem/ui'

interface CardapioItem {
  id: string
  nome: string
  categoria: { nome: string }
  preco: number
  taxa_iva: number
  modulo: string
  disponivel: boolean
  ativo: boolean
}

const columns: Column<CardapioItem>[] = [
  { key: 'nome', header: 'Item' },
  { key: 'categoria', header: 'Categoria', render: (r) => r.categoria.nome },
  { key: 'modulo', header: 'Módulo', render: (r) => <span className="capitalize">{r.modulo}</span> },
  {
    key: 'preco',
    header: 'Preço',
    render: (r) => `${Number(r.preco).toLocaleString('pt-AO')} AOA`,
  },
  { key: 'taxa_iva', header: 'IVA', render: (r) => `${r.taxa_iva}%` },
  {
    key: 'disponivel',
    header: 'Disponível',
    render: (r) => (
      <span className={`text-xs px-2 py-0.5 rounded ${r.disponivel ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
        {r.disponivel ? 'Sim' : 'Não'}
      </span>
    ),
  },
]

export function CardapioPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const { register, handleSubmit, reset } = useForm()

  const { data = [], isLoading } = useQuery<CardapioItem[]>({
    queryKey: ['cardapio'],
    queryFn: () => api.get<CardapioItem[]>('/restaurante/cardapio/itens'),
  })

  const criar = useMutation({
    mutationFn: (body: unknown) => api.post('/restaurante/cardapio/itens', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['cardapio'] }); setOpen(false); reset() },
  })

  const toggleDisponivel = useMutation({
    mutationFn: ({ id, disponivel }: { id: string; disponivel: boolean }) =>
      api.patch(`/restaurante/cardapio/itens/${id}`, { disponivel }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cardapio'] }),
  })

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Cardápio</h1>
        <Button onClick={() => setOpen(true)}>Novo item</Button>
      </div>

      <DataTable
        columns={columns}
        data={data}
        keyField="id"
        loading={isLoading}
        emptyMessage="Cardápio vazio"
        onRowClick={(r) => toggleDisponivel.mutate({ id: r.id, disponivel: !r.disponivel })}
      />

      <p className="text-xs text-gray-400">Clique num item para alternar disponibilidade.</p>

      <Modal open={open} onClose={() => setOpen(false)} title="Novo Item" size="lg"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" form="form-item" loading={criar.isPending}>Guardar</Button></>}
      >
        <form id="form-item" onSubmit={handleSubmit((d) => criar.mutate({ ...d, preco: Number(d.preco), taxa_iva: Number(d.taxa_iva), tempo_preparo_min: Number(d.tempo_preparo_min) }))} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-sm font-medium">Nome</label>
              <input {...register('nome', { required: true })} className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">ID da Categoria</label>
              <input {...register('categoria_id', { required: true })} className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Módulo</label>
              <select {...register('modulo')} className="w-full border rounded px-3 py-2 text-sm mt-1">
                <option value="restaurante">Restaurante</option>
                <option value="bar">Bar</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Preço (AOA)</label>
              <input {...register('preco', { required: true })} type="number" step="0.01" className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">IVA (%)</label>
              <select {...register('taxa_iva')} className="w-full border rounded px-3 py-2 text-sm mt-1">
                <option value="14">14% (Bar)</option>
                <option value="5">5% (Hotel)</option>
                <option value="0">0%</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">Tempo preparo (min)</label>
              <input {...register('tempo_preparo_min')} type="number" defaultValue="15" className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
