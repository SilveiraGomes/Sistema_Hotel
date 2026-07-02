# KilSystem — Documentação para Claude Code

## O que é este projecto

Sistema de gestão Hotel & Restaurante distribuível para Angola.
**NÃO é um sistema fixo para um único hotel** — é um produto vendido a múltiplos
clientes (hotéis/restaurantes) em todo o país, com licenciamento por máquina.

Fabricante: KilSystem Angola (kilsystemangola.com)
Stack: Turborepo + pnpm monorepo

---

## Arquitectura em 30 segundos

```
Internet instável (Angola)
       │
       ▼
[PC Servidor local — Windows 10]
  ├── API Node.js (Fastify) porta 3000
  ├── SQLite local (offline-first)
  └── Redis (cache + filas)
       │
       ├── React PWA (recepção, gerência) — browser
       ├── Electron POS (balcão, bar) — teclado touch
       └── Electron KDS (cozinha) — ecrã fullscreen
       │
       ▼ (quando há internet)
[VPS — PostgreSQL central]
  └── Sync bidirecional via SyncQueue
```

---

## Regras de negócio críticas (NÃO alterar sem confirmação)

| Regra | Onde está implementada |
|---|---|
| Garçom NUNCA vê preços (`ver_precos: false`) | JWT payload + `omitirPrecos()` em `pedidos.service.ts` |
| IVA misto: Hotel 5%, Bar 14% | `taxa_iva` por item + colunas separadas nas facturas |
| Licença bloqueada → só leitura | `licenseGuard` middleware + `isWriteAllowed()` no Electron |
| Cada estabelecimento tem dados isolados | `estabelecimento_id` em TODAS as tabelas |
| Multi-tenant | hierarquia `clientes → estabelecimentos → licencas_local` |
| PIN para POS, senha para escritório | `auth.service.ts` aceita ambos |

---

## Estrutura de pastas

```
kilsystem-hotel/
├── apps/
│   ├── api/          Fastify 4 + Prisma 5 (Node.js)
│   ├── web/          React 18 PWA + Vite + Tailwind
│   ├── pos/          Electron POS (touch, PIN login)
│   └── kds/          Electron KDS (cozinha, fullscreen)
├── packages/
│   ├── database/     schemas Prisma + seed + migrações
│   ├── types/        tipos TypeScript partilhados
│   ├── license/      verify Ed25519 + computeLicenseState
│   ├── sync/         SyncSender + InMemoryQueue
│   └── ui/           Button, Modal, DataTable, PinPad, SyncStatusBadge
├── licensing-server/ PHP (kilsystemangola.com) — emite licenças
└── docker/           compose VPS + compose local por cliente
```

---

## Comandos úteis

```bash
# Instalar todas as dependências
pnpm install

# Arrancar todos os serviços em dev
pnpm dev

# Só a API
pnpm --filter @kilsystem/api dev

# Só a web
pnpm --filter @kilsystem/web dev

# Migrar base de dados (PostgreSQL)
pnpm --filter @kilsystem/database migrate:dev

# Popular dados iniciais
pnpm --filter @kilsystem/database seed

# Abrir Prisma Studio
pnpm --filter @kilsystem/database studio
```

---

## Estados da licença (9 estados)

```
unactivated   → nunca activada (instalação nova)
demo_active   → demo 30 dias a correr
paid_active   → licença paga válida
expiring      → expira em ≤ 30 dias (aviso ao utilizador)
offline_grace → expirada há ≤ 7 dias sem internet (grace period)
expired       → expirada e grace period esgotado → só leitura
revoked       → revogada pelo suporte → só leitura
machine_mismatch → chave usada noutro computador → bloqueado
clock_tampered   → relógio do PC alterado para trás → bloqueado
```

---

## Variáveis de ambiente necessárias

Ver `.env.example` na raiz.
As críticas:
- `DATABASE_URL` — PostgreSQL do VPS central
- `JWT_SECRET` — mínimo 32 caracteres, gerado com `openssl rand -base64 32`
- `LICENSE_API_URL` — https://kilsystemangola.com
- `ESTABELECIMENTO_ID` + `CLIENTE_ID` — definidos no installer

---

## O que ainda falta (próximas fases)

**MVP em curso (Fase 1):**
- [ ] Substituir inputs UUID por selects com autocomplete (Reservas, Despesas)
- [ ] `FacturaRestaurante` routes + página web
- [ ] `Utilizador` CRUD (admin criar contas)
- [ ] `Caixa` (abertura/fecho e movimentos)
- [ ] Impressão ESC/POS (`node-thermal-printer`)

**Fase 2:**
- [ ] Módulo de Stock (ProdutoStock, MovimentoStock, OrdemCompra)
- [ ] Módulo RH (Funcionario, FolhaPagamento, SalarioPagamento)
- [ ] Módulo Lavandaria (LavandariaPedido)
- [ ] Módulo Manutenção (OrdemManutencao)
- [ ] Housekeeping (TarefaHousekeeping)
- [ ] Relatórios avançados com gráficos (recharts já instalado)

**Fase 3:**
- [ ] WhatsApp Business (Meta Cloud API) — `NotificacaoLog`
- [ ] SMS Angola (Africa's Talking — Unitel/Africell)
- [ ] Integração AGT / e-Factura
- [ ] CCTV (visual only)
- [ ] App móvel para proprietário (PWA já funciona)

---

## Convenções de código

- Comentários apenas quando o PORQUÊ não é óbvio
- Português para: nomes de tabelas, campos, perfis, mensagens de erro da API
- TypeScript estrito (tsconfig.base.json herda `strict: true`)
- Sem `any` — usar `unknown` + type guards
- Sem `console.log` em produção — usar o logger do Fastify (`req.log`)
- Prisma: usar `select` para omitir campos, nunca `include: { campo: false }`
