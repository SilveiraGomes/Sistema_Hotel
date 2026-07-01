import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { format } from 'date-fns'
import { api } from '../../lib/api.js'
import { Button, Modal, DataTable } from '@kilsystem/ui'
import type { Column } from '@kilsystem/ui'

interface Despesa {
  id: string
  descricao: string
  valor: number
  data_vencimento: string
  pago: boolean
  plano_conta: { nome: string }
  fornecedor?: { nome: string }
}

const columns: Column<Despesa>[] = [
  { key: 'plano_conta', header: 'Conta', render: (r) => r.plano_conta.nome },
  { key: 'descricao', header: 'Descrição' },
  { key: 'fornecedor', header: 'Fornecedor', render: (r) => r.fornecedor?.nome ?? '—' },
  { key: 'data_vencimento', header: 'Vencimento', render: (r) => format(new Date(r.data_vencimento), 'dd/MM/yyyy') },
  { key: 'valor', header: 'Valor', render: (r) => `${Number(r.valor).toLocaleString('pt-AO')} AOA` },
  {
    key: 'pago',
    header: 'Estado',
    render: (r) => (
      <span className={`text-xs px-2 py-0.5 rounded font-medium ${r.pago ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
        {r.pago ? 'Pago' : 'Pendente'}
      </span>
    ),
  },
]

export function FinanceiroDespesasPage() {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const { register, handleSubmit, reset } = useForm()

  const { data = [], isLoading } = useQuery<Despesa[]>({
    queryKey: ['despesas'],
    queryFn: () => api.get<Despesa[]>('/financeiro/despesas'),
  })

  const criar = useMutation({
    mutationFn: (body: unknown) => api.post('/financeiro/despesas', body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['despesas'] }); setOpen(false); reset() },
  })

  const pagar = useMutation({
    mutationFn: (id: string) => api.patch(`/financeiro/despesas/${id}/pagar`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['despesas'] }),
  })

  const total = data.reduce((s, d) => s + Number(d.valor), 0)
  const pendente = data.filter((d) => !d.pago).reduce((s, d) => s + Number(d.valor), 0)

  return (
    <div className="p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Despesas</h1>
          <p className="text-sm text-gray-500">
            Total: {total.toLocaleString('pt-AO')} AOA · Pendente: {pendente.toLocaleString('pt-AO')} AOA
          </p>
        </div>
        <Button onClick={() => setOpen(true)}>Nova despesa</Button>
      </div>

      <DataTable
        columns={columns}
        data={data}
        keyField="id"
        loading={isLoading}
        emptyMessage="Sem despesas registadas"
        onRowClick={(r) => !r.pago && pagar.mutate(r.id)}
      />
      <p className="text-xs text-gray-400">Clique numa despesa pendente para marcar como paga.</p>

      <Modal open={open} onClose={() => setOpen(false)} title="Nova Despesa" size="lg"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button><Button type="submit" form="form-despesa" loading={criar.isPending}>Guardar</Button></>}
      >
        <form id="form-despesa" onSubmit={handleSubmit((d) => criar.mutate({ ...d, valor: Number(d.valor) }))} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-sm font-medium">Descrição</label>
              <input {...register('descricao', { required: true })} className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Valor (AOA)</label>
              <input {...register('valor', { required: true })} type="number" step="0.01" className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
            <div>
              <label className="text-sm font-medium">Data vencimento</label>
              <input {...register('data_vencimento', { required: true })} type="datetime-local" className="w-full border rounded px-3 py-2 text-sm mt-1" />
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium">ID da Conta (Plano de Contas)</label>
              <input {...register('plano_conta_id', { required: true })} className="w-full border rounded px-3 py-2 text-sm mt-1" placeholder="UUID" />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  )
}
