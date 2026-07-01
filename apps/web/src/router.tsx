import { createBrowserRouter } from 'react-router-dom'
import { AuthGuard } from './components/AuthGuard.js'
import { AppLayout } from './components/AppLayout.js'
import { LoginPage } from './pages/LoginPage.js'
import { DashboardPage } from './pages/DashboardPage.js'
import { ReservasPage } from './pages/hotel/ReservasPage.js'
import { QuartosPage } from './pages/hotel/QuartosPage.js'
import { HospedesPage } from './pages/hotel/HospedesPage.js'
import { CheckinPage } from './pages/hotel/CheckinPage.js'
import { PedidosPage } from './pages/restaurante/PedidosPage.js'
import { CardapioPage } from './pages/restaurante/CardapioPage.js'
import { MesasPage } from './pages/restaurante/MesasPage.js'
import { FinanceiroDespesasPage } from './pages/financeiro/DespesasPage.js'
import { FinanceiroDashboardPage } from './pages/financeiro/DashboardPage.js'

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: <AuthGuard><AppLayout /></AuthGuard>,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'hotel/reservas', element: <ReservasPage /> },
      { path: 'hotel/quartos', element: <QuartosPage /> },
      { path: 'hotel/hospedes', element: <HospedesPage /> },
      { path: 'hotel/checkin', element: <CheckinPage /> },
      { path: 'restaurante/pedidos', element: <PedidosPage /> },
      { path: 'restaurante/cardapio', element: <CardapioPage /> },
      { path: 'restaurante/mesas', element: <MesasPage /> },
      { path: 'financeiro', element: <FinanceiroDashboardPage /> },
      { path: 'financeiro/despesas', element: <FinanceiroDespesasPage /> },
    ],
  },
])
