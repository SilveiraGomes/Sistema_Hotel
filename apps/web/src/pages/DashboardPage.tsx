import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api.js'
import type { DashboardResumo } from '@kilsystem/types'

function StatCard({ label, value, sub, color = 'blue' }: { label: string; value: string | number; sub?: string; color?: string }) {
  return (
    <div className={`bg-white rounded-xl border border-gray-200 p-5 shadow-sm`}>
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`text-3xl font-bold mt-1 text-${color}-600`}>{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  )
}

export function DashboardPage() {
  const { data, isLoading } = useQuery<DashboardResumo>({
    queryKey: ['dashboard'],
    queryFn: () => api.get<DashboardResumo>('/hotel/dashboard'),
    refetchInterval: 60_000,
  })

  const fmt = (n: number) =>
    new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA', maximumFractionDigits: 0 }).format(n)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        A carregar dashboard…
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500">Visão geral do dia</p>
      </div>

      {/* Hotel */}
      <section>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Hotel</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Quartos disponíveis" value={data?.quartos_disponiveis ?? 0} color="green" />
          <StatCard label="Quartos ocupados" value={data?.quartos_ocupados ?? 0} color="blue" />
          <StatCard label="Em limpeza" value={data?.quartos_limpeza ?? 0} color="amber" />
          <StatCard
            label="Taxa de ocupação"
            value={`${data?.taxa_ocupacao ?? 0}%`}
            sub="quartos ocupados / total"
            color="indigo"
          />
        </div>
      </section>

      {/* Movimento do dia */}
      <section>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Movimento de hoje</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Check-ins hoje" value={data?.checkins_hoje ?? 0} color="blue" />
          <StatCard label="Check-outs hoje" value={data?.checkouts_hoje ?? 0} color="gray" />
          <StatCard label="Reservas pendentes" value={data?.reservas_pendentes ?? 0} color="amber" />
          <StatCard label="Pedidos activos" value={data?.pedidos_ativos ?? 0} color="orange" />
        </div>
      </section>

      {/* Financeiro */}
      <section>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Financeiro</h2>
        <div className="grid grid-cols-2 gap-4">
          <StatCard label="Receita hoje" value={fmt(data?.receita_hoje ?? 0)} color="green" />
          <StatCard label="Receita do mês" value={fmt(data?.receita_mes ?? 0)} color="green" />
        </div>
      </section>
    </div>
  )
}
