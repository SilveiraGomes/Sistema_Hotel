import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import jwt from '@fastify/jwt'
import rateLimit from '@fastify/rate-limit'
import websocket from '@fastify/websocket'

import { dbPlugin } from './plugins/db.js'
import { authPlugin } from './plugins/auth.js'
import { rbacPlugin } from './plugins/rbac.js'
import { licenseCheckPlugin } from './plugins/license-check.js'
import { errorHandler } from './middlewares/error-handler.js'
import { licenseGuard } from './middlewares/license-guard.js'

import { authRoutes } from './modules/auth/auth.routes.js'
import { quartosRoutes } from './modules/hotel/quartos/quartos.routes.js'
import { reservasRoutes } from './modules/hotel/reservas/reservas.routes.js'
import { hospedesRoutes } from './modules/hotel/hospedes/hospedes.routes.js'
import { checkinRoutes } from './modules/hotel/checkin/checkin.routes.js'
import { facturasHotelRoutes } from './modules/hotel/facturas/facturas.routes.js'
import { dashboardRoutes } from './modules/hotel/dashboard/dashboard.routes.js'
import { pedidosRoutes } from './modules/restaurante/pedidos/pedidos.routes.js'
import { mesasRoutes } from './modules/restaurante/mesas/mesas.routes.js'
import { cardapioRoutes } from './modules/restaurante/cardapio/cardapio.routes.js'
import { kdsRoutes } from './modules/restaurante/kds/kds.routes.js'
import { financeiroRoutes } from './modules/financeiro/financeiro.routes.js'
import { syncRoutes } from './modules/sync/sync.routes.js'

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env['NODE_ENV'] === 'production' ? 'warn' : 'info',
    },
  })

  // ── Segurança & CORS ─────────────────────────────────────
  await app.register(helmet, { contentSecurityPolicy: false })
  await app.register(cors, {
    origin: process.env['NODE_ENV'] === 'production'
      ? [/\.kilsystemangola\.com$/]
      : true,
    credentials: true,
  })
  await app.register(rateLimit, { max: 200, timeWindow: '1 minute' })

  // ── JWT ───────────────────────────────────────────────────
  await app.register(jwt, {
    secret: process.env['JWT_SECRET'] ?? 'dev-secret-change-in-production',
    sign: { expiresIn: process.env['JWT_EXPIRES_IN'] ?? '8h' },
  })

  // ── WebSocket (KDS) ───────────────────────────────────────
  await app.register(websocket)

  // ── Plugins internos ─────────────────────────────────────
  await app.register(dbPlugin)
  await app.register(licenseCheckPlugin)  // verifica licença no arranque
  await app.register(authPlugin)
  await app.register(rbacPlugin)

  // ── Handler de erros global ───────────────────────────────
  app.setErrorHandler(errorHandler)

  // ── Middleware de licença (bloqueia escrita se expirado) ──
  app.addHook('preHandler', licenseGuard)

  // ── Rotas públicas (sem auth) ─────────────────────────────
  await app.register(authRoutes, { prefix: '/api/auth' })
  await app.register(syncRoutes, { prefix: '/api/sync' })

  // ── Rotas protegidas ─────────────────────────────────────
  await app.register(async (api) => {
    // Hotel
    await api.register(quartosRoutes,       { prefix: '/hotel/quartos' })
    await api.register(reservasRoutes,      { prefix: '/hotel/reservas' })
    await api.register(hospedesRoutes,      { prefix: '/hotel/hospedes' })
    await api.register(checkinRoutes,       { prefix: '/hotel/checkin' })
    await api.register(facturasHotelRoutes, { prefix: '/hotel/facturas' })
    await api.register(dashboardRoutes,     { prefix: '/hotel' })

    // Restaurante & Bar
    await api.register(pedidosRoutes,  { prefix: '/restaurante/pedidos' })
    await api.register(mesasRoutes,    { prefix: '/restaurante/mesas' })
    await api.register(cardapioRoutes, { prefix: '/restaurante/cardapio' })
    await api.register(kdsRoutes,      { prefix: '/restaurante/kds' })

    // Financeiro
    await api.register(financeiroRoutes, { prefix: '/financeiro' })
  }, { prefix: '/api' })

  // ── Health check ──────────────────────────────────────────
  app.get('/health', async () => ({ status: 'ok', ts: new Date().toISOString() }))

  return app
}
