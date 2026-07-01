import type { SyncStatus } from '@kilsystem/types'

interface SyncStatusProps {
  status: SyncStatus
  className?: string
}

export function SyncStatusBadge({ status, className = '' }: SyncStatusProps) {
  if (status.em_curso) {
    return (
      <span className={`inline-flex items-center gap-1 text-xs text-blue-600 ${className}`}>
        <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
        </svg>
        A sincronizar…
      </span>
    )
  }

  if (status.erro_ultimo) {
    return (
      <span className={`inline-flex items-center gap-1 text-xs text-red-600 ${className}`} title={status.erro_ultimo}>
        ⚠ Sem ligação {status.pendentes > 0 && `(${status.pendentes} pendentes)`}
      </span>
    )
  }

  if (status.pendentes > 0) {
    return (
      <span className={`inline-flex items-center gap-1 text-xs text-amber-600 ${className}`}>
        ↑ {status.pendentes} por enviar
      </span>
    )
  }

  return (
    <span className={`inline-flex items-center gap-1 text-xs text-green-600 ${className}`}>
      ✓ Sincronizado
    </span>
  )
}
