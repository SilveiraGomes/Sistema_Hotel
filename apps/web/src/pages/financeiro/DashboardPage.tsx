import { useQuery } from '@tanstack/react-query'
import { api } from '../../lib/api.js'
import { DataTable } from '@kilsystem/ui'
import type { Column } from '@kilsystem/ui'
import { format } from 'date-fns'

interface FinanceiroDashboard {
  mes: string
  total_despesas_mes: number
  total_receitas_mes: number
  saldo_mes: number
  despesas_vencidas: Array<{
    id: string
    descricao: string
    valor: number
    data_vencimento: string
    plano_conta: { nome: string }
  }>
}

const columns: Column<FinanceiroDashboard['despesas_vencidas'][0]>[] = [
  { key: 'plano_conta', header: 'Conta', render: (r) => r.plano_conta.nome },
  { key: 'descricao', header: 'Descrição' },
  { key: 'data_vencimento', header: 'Vencimento', render: (r) => format(new Date(r.data_vencimento), 'dd/MM/yyyy') },
  { key: 'valor', header: 'Valor', render: (r) => `${Number(r.valor).toLocaleString('pt-AO')} AOA` },
]

const fmt = (n: number) =>
  new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA', maximumFractionDigits: 0 }).format(n)

export function FinanceiroDashboardPage() {
  const { data, isLoading } = useQuery<FinanceiroDashboard>({
    queryKey: ['financeiro-dashboard'],
    queryFn: () => api.get<FinanceiroDashboard>('/financeiro/dashboard'),
    refetchInterval: 60_000,
  })

  if (isLoading) return <div className="flex items-center justify-center h-full text-gray-400 text-sm">A carregar…</div>

  const saldo = data?.saldo_mes ?? 0

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold">Financeiro</h1>
        <p className="text-sm text-gray-500">Mês: {data?.mes}</p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border p-5 shadow-sm">
          <p className="text-sm text-gray-500">Receitas do mês</p>
          <p className="text-2xl font-bold text-green-600 mt-1">{fmt(data?.total_receitas_mes ?? 0)}</p>
        </div>
        <div className="bg-white rounded-xl border p-5 shadow-sm">
          <p className="text-sm text-gray-500">Despesas do mês</p>
          <p className="text-2xl font-bold text-red-600 mt-1">{fmt(data?.total_despesas_mes ?? 0)}</p>
        </div>
        <div className="bg-white rounded-xl border p-5 shadow-sm">
          <p className="text-sm text-gray-500">Saldo do mês</p>
          <p className={`text-2xl font-bold mt-1 ${saldo >= 0 ? 'text-green-600' : 'text-red-600'}`}>{fmt(saldo)}</p>
        </div>
      </div>

      {(data?.despesas_vencidas.length ?? 0) > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-red-600 uppercase tracking-wide mb-3">
            ⚠ Despesas vencidas ({data?.despesas_vencidas.length})
          </h2>
          <DataTable
            columns={columns}
            data={data?.despesas_vencidas ?? []}
            keyField="id"
          />
        </div>
      )}
    </div>
  )
}
