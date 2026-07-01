import type { LicenseState } from '@kilsystem/license'
import { getCachedLicenseState } from './scheduler.js'

const WRITE_BLOCKED_STATES = ['expired', 'revoked', 'machine_mismatch', 'clock_tampered', 'unactivated'] as const

export function isWriteAllowed(): boolean {
  const state = getCachedLicenseState()
  if (!state) return false
  return !WRITE_BLOCKED_STATES.includes(state.estado as never)
}

export function getLicenseState(): LicenseState | null {
  return getCachedLicenseState()
}
