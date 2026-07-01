import { validateLocalLicense } from './validator.js'
import type { LicenseState } from '@kilsystem/license'
import { BrowserWindow } from 'electron'

const CHECK_INTERVAL_MS = 4 * 60 * 60 * 1000 // 4 horas

let timer: ReturnType<typeof setInterval> | null = null
let currentState: LicenseState | null = null

export function startLicenseScheduler(win: BrowserWindow): void {
  void checkAndNotify(win)
  timer = setInterval(() => void checkAndNotify(win), CHECK_INTERVAL_MS)
}

export function stopLicenseScheduler(): void {
  if (timer) { clearInterval(timer); timer = null }
}

export function getCachedLicenseState(): LicenseState | null {
  return currentState
}

async function checkAndNotify(win: BrowserWindow): Promise<void> {
  currentState = await validateLocalLicense()
  win.webContents.send('license:state-changed', currentState)

  if (['expired', 'revoked', 'machine_mismatch', 'clock_tampered', 'unactivated'].includes(currentState.estado)) {
    win.webContents.send('license:blocked', { estado: currentState.estado })
  } else if (currentState.estado === 'expiring' && currentState.dias_restantes <= 7) {
    win.webContents.send('license:expiring-soon', { dias: currentState.dias_restantes })
  }
}
