import type { SyncQueueItem } from '@kilsystem/types'

export interface SyncQueueStore {
  push(item: Omit<SyncQueueItem, 'tentativas'>): Promise<void>
  getPending(limit?: number): Promise<SyncQueueItem[]>
  markProcessed(ids: string[]): Promise<void>
  incrementRetry(id: string): Promise<void>
  clear(): Promise<void>
  count(): Promise<number>
}

// Implementação em memória (usada em testes; Electron usa SQLite via better-sqlite3)
export class InMemoryQueue implements SyncQueueStore {
  private items: SyncQueueItem[] = []

  async push(item: Omit<SyncQueueItem, 'tentativas'>) {
    if (this.items.some((i) => i.id === item.id)) return
    this.items.push({ ...item, tentativas: 0 })
  }

  async getPending(limit = 100) {
    return this.items.filter((i) => (i.tentativas ?? 0) < 5).slice(0, limit)
  }

  async markProcessed(ids: string[]) {
    this.items = this.items.filter((i) => !ids.includes(i.id))
  }

  async incrementRetry(id: string) {
    const item = this.items.find((i) => i.id === id)
    if (item) item.tentativas = (item.tentativas ?? 0) + 1
  }

  async clear() {
    this.items = []
  }

  async count() {
    return this.items.length
  }
}
