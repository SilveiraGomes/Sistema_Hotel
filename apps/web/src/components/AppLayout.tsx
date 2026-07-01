import { Outlet, NavLink, useNavigate } from 'react-router-dom'
import { getUser, logout } from '../lib/auth.js'

const nav = [
  { label: 'Dashboard', path: '/', icon: '🏠' },
  { label: 'Reservas', path: '/hotel/reservas', icon: '📅' },
  { label: 'Quartos', path: '/hotel/quartos', icon: '🛏' },
  { label: 'Hóspedes', path: '/hotel/hospedes', icon: '👤' },
  { label: 'Check-in/out', path: '/hotel/checkin', icon: '🔑' },
  { label: 'Pedidos', path: '/restaurante/pedidos', icon: '🍽' },
  { label: 'Mesas', path: '/restaurante/mesas', icon: '🪑' },
  { label: 'Cardápio', path: '/restaurante/cardapio', icon: '📋' },
  { label: 'Financeiro', path: '/financeiro', icon: '💰' },
  { label: 'Despesas', path: '/financeiro/despesas', icon: '📊' },
]

export function AppLayout() {
  const user = getUser()

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col flex-shrink-0">
        <div className="p-4 border-b border-gray-100">
          <h1 className="text-lg font-bold text-primary">KilSystem</h1>
          <p className="text-xs text-gray-500 truncate">{user?.nome}</p>
        </div>
        <nav className="flex-1 overflow-y-auto py-2">
          {nav.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                  isActive ? 'bg-primary/10 text-primary font-medium' : 'text-gray-600 hover:bg-gray-50'
                }`
              }
            >
              <span className="text-base">{item.icon}</span>
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-gray-100">
          <button
            onClick={() => logout()}
            className="w-full text-left text-sm text-gray-500 hover:text-red-600 px-2 py-1.5 rounded transition-colors"
          >
            Sair
          </button>
        </div>
      </aside>

      {/* Conteúdo */}
      <main className="flex-1 overflow-y-auto bg-gray-50">
        <Outlet />
      </main>
    </div>
  )
}
