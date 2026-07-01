import type { SyncQueueItem } from '@kilsystem/types'

export type ConflictResolution = 'local_wins' | 'server_wins' | 'merge'

export interface ConflictContext {
  local: SyncQueueItem
  server: Record<string, unknown>
}

// Estratégia padrão: "last write wins" por timestamp updated_at
export function resolveConflict(ctx: ConflictContext): ConflictResolution {
  const localTs = ctx.local.payload['atualizado_em'] as string | undefined
  const serverTs = ctx.server['atualizado_em'] as string | undefined

  if (!localTs || !serverTs) return 'server_wins'

  return new Date(localTs) > new Date(serverTs) ? 'local_wins' : 'server_wins'
}
