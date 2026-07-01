import type { SyncQueueStore } from './queue.js'
import type { SyncStatus } from '@kilsystem/types'

export class SyncSender {
  private status: SyncStatus = {
    pendentes: 0,
    ultimo_envio: null,
    em_curso: false,
    erro_ultimo: null,
  }
  private timer: ReturnType<typeof setInterval> | null = null

  constructor(
    private readonly queue: SyncQueueStore,
    private readonly apiUrl: string,
    private readonly getToken: () => Promise<string>,
    private readonly intervalMs = 30_000,
  ) {}

  start() {
    if (this.timer) return
    this.timer = setInterval(() => this.flush(), this.intervalMs)
    void this.flush()
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  getStatus(): SyncStatus {
    return { ...this.status }
  }

  async flush(): Promise<void> {
    if (this.status.em_curso) return
    const pendentes = await this.queue.getPending(100)
    this.status.pendentes = pendentes.length

    if (pendentes.length === 0) return

    this.status.em_curso = true
    try {
      const token = await this.getToken()
      const res = await fetch(`${this.apiUrl}/api/sync/push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ itens: pendentes }),
      })

      if (!res.ok) throw new Error(`HTTP ${res.status}`)

      const { resultados } = await res.json() as { resultados: Array<{ id: string; estado: string }> }

      const processados = resultados.filter((r) => r.estado === 'ok').map((r) => r.id)
      await this.queue.markProcessed(processados)

      for (const r of resultados.filter((r) => r.estado === 'erro')) {
        await this.queue.incrementRetry(r.id)
      }

      this.status.ultimo_envio = new Date()
      this.status.erro_ultimo = null
      this.status.pendentes = await this.queue.count()
    } catch (err) {
      this.status.erro_ultimo = String(err)
    } finally {
      this.status.em_curso = false
    }
  }
}
