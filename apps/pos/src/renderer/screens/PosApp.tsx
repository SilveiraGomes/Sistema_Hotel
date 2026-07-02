/**
 * Ecrã Principal do POS — Interface de criação de pedidos
 *
 * Layout em 3 colunas (típico de sistemas POS):
 *
 *  ┌─────────────┬───────────────────────┬──────────────┐
 *  │  Categorias │   Itens do Cardápio   │  Pedido      │
 *  │  (sidebar)  │   (grid de botões)    │  actual      │
 *  │             │                       │  + total     │
 *  └─────────────┴───────────────────────┴──────────────┘
 *
 * Decisões de design:
 *  - Botões grandes (touch-friendly, mínimo 80×80px)
 *  - Preços só visíveis se ver_precos=true no JWT
 *  - Total visível só para caixa (ver_precos=true)
 *  - Imagens dos itens em WebP (thumbnail 400×300, gerado pelo sharp na API)
 */

import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import type { LicenseState } from '@kilsystem/license'

interface ActiveSession {
  token: string
  nome: string
  perfil: string
  ver_precos: boolean
  estabelecimento_id: string
}

interface Props {
  session: ActiveSession
  licenseState: LicenseState | null
  onLogout: () => void
}

// ── Tipos de dados ────────────────────────────────────────────────────────────

interface Categoria {
  id: string
  nome: string
  cor: string
}

interface ItemCardapio {
  id: string
  nome: string
  preco?: number      // undefined se ver_precos=false
  taxa_iva?: number
  foto_pos_url: string | null
  tempo_preparo_min: number
  disponivel: boolean
  categoria_id: string
}

interface LinhaCarrinho {
  item: ItemCardapio
  quantidade: number
  notas?: string
}

// ── Hook de chamadas à API ────────────────────────────────────────────────────

const API = 'http://localhost:3000'

function useApi<T>(path: string, token: string) {
  return useQuery<T>({
    queryKey: [path],
    queryFn: async () => {
      const res = await fetch(`${API}/api${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return res.json() as Promise<T>
    },
    // Actualiza o cardápio a cada 2 minutos (disponibilidade pode mudar)
    refetchInterval: 2 * 60 * 1000,
  })
}

// ── Componente principal ──────────────────────────────────────────────────────

export function PosApp({ session, licenseState, onLogout }: Props) {
  const [categoriaActiva, setCategoriaActiva] = useState<string | null>(null)
  const [carrinho, setCarrinho] = useState<LinhaCarrinho[]>([])
  const [mesaId, setMesaId] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState('')
  const [erro, setErro] = useState('')

  const { data: categorias = [] } = useApi<Categoria[]>('/restaurante/cardapio/categorias', session.token)
  const { data: itens = [] } = useApi<ItemCardapio[]>('/restaurante/cardapio/itens?disponivel=true', session.token)
  const { data: mesas = [] } = useApi<Array<{ id: string; numero: number; zona: string }>>('/restaurante/mesas', session.token)

  // Itens filtrados pela categoria seleccionada
  const itensFiltrados = categoriaActiva
    ? itens.filter((i) => i.categoria_id === categoriaActiva)
    : itens

  // Total do carrinho (só calculado se o utilizador puder ver preços)
  const total = session.ver_precos
    ? carrinho.reduce((s, l) => s + (l.item.preco ?? 0) * l.quantidade, 0)
    : null

  // ── Gestão do carrinho ────────────────────────────────────────────────────

  const adicionarItem = (item: ItemCardapio) => {
    setCarrinho((prev) => {
      const existente = prev.find((l) => l.item.id === item.id)
      if (existente) {
        // Incrementa quantidade se já existe no carrinho
        return prev.map((l) =>
          l.item.id === item.id ? { ...l, quantidade: l.quantidade + 1 } : l,
        )
      }
      return [...prev, { item, quantidade: 1 }]
    })
  }

  const removerLinha = (itemId: string) => {
    setCarrinho((prev) => prev.filter((l) => l.item.id !== itemId))
  }

  const alterarQuantidade = (itemId: string, delta: number) => {
    setCarrinho((prev) =>
      prev
        .map((l) => l.item.id === itemId ? { ...l, quantidade: l.quantidade + delta } : l)
        .filter((l) => l.quantidade > 0), // Remove se quantidade chegar a 0
    )
  }

  // ── Envio do pedido ───────────────────────────────────────────────────────

  const enviarPedido = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/api/restaurante/pedidos`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          tipo: 'mesa',
          modulo: 'restaurante',
          mesa_id: mesaId,
          cobrar_ao_quarto: false,
          itens: carrinho.map((l) => ({
            cardapio_item_id: l.item.id,
            quantidade: l.quantidade,
            notas: l.notas,
          })),
        }),
      })
      if (!res.ok) {
        const body = await res.json() as { error?: string }
        throw new Error(body.error ?? `HTTP ${res.status}`)
      }
      return res.json()
    },
    onSuccess: (pedido: { numero: number }) => {
      setSucesso(`Pedido #${pedido.numero} enviado para a cozinha!`)
      setCarrinho([])
      setMesaId(null)
      // Limpa a mensagem de sucesso após 3 segundos
      setTimeout(() => setSucesso(''), 3000)
    },
    onError: (e: Error) => {
      setErro(e.message)
      setTimeout(() => setErro(''), 4000)
    },
  })

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex h-screen bg-gray-100 overflow-hidden">

      {/* ── COLUNA 1: Categorias ─────────────────────────────────────────── */}
      <aside className="w-32 bg-gray-900 flex flex-col py-2 gap-1 overflow-y-auto flex-shrink-0">
        {/* Botão "Todos" */}
        <button
          onClick={() => setCategoriaActiva(null)}
          className={`mx-2 py-3 rounded-xl text-xs font-semibold transition-colors ${
            !categoriaActiva
              ? 'bg-white text-gray-900'
              : 'text-gray-300 hover:bg-gray-800'
          }`}
        >
          Todos
        </button>

        {categorias.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setCategoriaActiva(cat.id)}
            style={{ borderLeftColor: cat.cor }}
            className={`mx-2 py-3 rounded-xl text-xs font-semibold border-l-4 transition-colors text-left px-2 ${
              categoriaActiva === cat.id
                ? 'bg-white text-gray-900'
                : 'text-gray-300 hover:bg-gray-800'
            }`}
          >
            {cat.nome}
          </button>
        ))}

        {/* Botão de logout no fundo da sidebar */}
        <div className="mt-auto px-2 pb-2">
          <button
            onClick={onLogout}
            className="w-full py-2 rounded-xl text-xs text-gray-500 hover:text-red-400 hover:bg-gray-800 transition-colors"
          >
            Sair
          </button>
        </div>
      </aside>

      {/* ── COLUNA 2: Grid de itens ──────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto p-3">
        {/* Barra de contexto */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-600">{session.nome}</span>
            {licenseState?.estado === 'expiring' && (
              <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded">
                Licença expira em {licenseState.dias_restantes} dias
              </span>
            )}
          </div>
          {/* Selector de mesa */}
          <select
            value={mesaId ?? ''}
            onChange={(e) => setMesaId(e.target.value || null)}
            className="text-sm border rounded-lg px-3 py-1.5 bg-white"
          >
            <option value="">Mesa…</option>
            {mesas.map((m) => (
              <option key={m.id} value={m.id}>
                Mesa {m.numero} ({m.zona})
              </option>
            ))}
          </select>
        </div>

        {/* Grid de botões — cada item é um "card" tocável */}
        <div className="grid grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3">
          {itensFiltrados.map((item) => (
            <button
              key={item.id}
              onClick={() => adicionarItem(item)}
              disabled={!item.disponivel}
              className={`bg-white rounded-2xl shadow-sm p-3 text-left transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed hover:shadow-md touch-target flex flex-col`}
            >
              {/* Thumbnail do item */}
              {item.foto_pos_url ? (
                <img
                  src={`${API}${item.foto_pos_url}`}
                  alt={item.nome}
                  className="w-full h-20 object-cover rounded-xl mb-2"
                />
              ) : (
                <div className="w-full h-20 bg-gray-100 rounded-xl mb-2 flex items-center justify-center text-3xl">
                  🍽
                </div>
              )}

              <p className="font-semibold text-sm text-gray-800 leading-tight">{item.nome}</p>

              {/* Preço: só mostra se o utilizador tem permissão */}
              {session.ver_precos && item.preco !== undefined && (
                <p className="text-blue-700 font-bold text-sm mt-1">
                  {item.preco.toLocaleString('pt-AO')} AOA
                </p>
              )}

              {/* Tempo de preparação — sempre visível (útil para o garçom) */}
              <p className="text-xs text-gray-400 mt-auto pt-1">⏱ {item.tempo_preparo_min} min</p>
            </button>
          ))}

          {itensFiltrados.length === 0 && (
            <p className="col-span-full text-center text-gray-400 py-12 text-sm">
              Sem itens disponíveis nesta categoria
            </p>
          )}
        </div>
      </main>

      {/* ── COLUNA 3: Carrinho / Pedido actual ───────────────────────────── */}
      <aside className="w-72 bg-white border-l border-gray-200 flex flex-col flex-shrink-0">
        {/* Cabeçalho */}
        <div className="p-4 border-b border-gray-100">
          <h2 className="font-bold text-gray-800">Pedido actual</h2>
          {mesaId && (
            <p className="text-xs text-gray-500 mt-0.5">
              {mesas.find((m) => m.id === mesaId)
                ? `Mesa ${mesas.find((m) => m.id === mesaId)!.numero}`
                : ''}
            </p>
          )}
        </div>

        {/* Linhas do carrinho */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {carrinho.length === 0 && (
            <p className="text-center text-gray-400 text-sm py-8">
              Toque nos itens para adicionar
            </p>
          )}

          {carrinho.map((linha) => (
            <div key={linha.item.id} className="bg-gray-50 rounded-xl p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-gray-800 flex-1">{linha.item.nome}</p>
                <button
                  onClick={() => removerLinha(linha.item.id)}
                  className="text-gray-300 hover:text-red-400 text-lg leading-none flex-shrink-0"
                >
                  ×
                </button>
              </div>

              {/* Controlo de quantidade */}
              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => alterarQuantidade(linha.item.id, -1)}
                    className="w-8 h-8 rounded-lg bg-gray-200 hover:bg-gray-300 font-bold text-gray-700 flex items-center justify-center"
                  >
                    −
                  </button>
                  <span className="w-6 text-center font-semibold">{linha.quantidade}</span>
                  <button
                    onClick={() => alterarQuantidade(linha.item.id, +1)}
                    className="w-8 h-8 rounded-lg bg-gray-200 hover:bg-gray-300 font-bold text-gray-700 flex items-center justify-center"
                  >
                    +
                  </button>
                </div>

                {/* Subtotal — só visível se ver_precos=true */}
                {session.ver_precos && linha.item.preco !== undefined && (
                  <span className="text-sm font-semibold text-blue-700">
                    {(linha.item.preco * linha.quantidade).toLocaleString('pt-AO')} AOA
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Rodapé: total + botão de envio */}
        <div className="p-4 border-t border-gray-100 space-y-3">
          {/* Total — só para caixa */}
          {session.ver_precos && total !== null && carrinho.length > 0 && (
            <div className="flex justify-between items-center">
              <span className="font-semibold text-gray-700">Total</span>
              <span className="text-xl font-bold text-blue-700">
                {total.toLocaleString('pt-AO')} AOA
              </span>
            </div>
          )}

          {sucesso && (
            <p className="text-green-600 text-sm text-center bg-green-50 rounded-lg py-2">
              {sucesso}
            </p>
          )}
          {erro && (
            <p className="text-red-500 text-sm text-center">{erro}</p>
          )}

          <button
            onClick={() => enviarPedido.mutate()}
            disabled={carrinho.length === 0 || enviarPedido.isPending}
            className="w-full bg-blue-700 hover:bg-blue-800 text-white font-bold py-4 rounded-2xl transition-colors disabled:opacity-40 touch-target text-lg"
          >
            {enviarPedido.isPending ? 'A enviar…' : 'Enviar para cozinha'}
          </button>
        </div>
      </aside>
    </div>
  )
}
