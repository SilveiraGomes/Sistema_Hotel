import { safeStorage } from 'electron'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { app } from 'electron'

const LICENSE_FILE = join(app.getPath('userData'), 'license.enc')

export function saveLicenseBundle(raw: string): void {
  if (safeStorage.isEncryptionAvailable()) {
    const encrypted = safeStorage.encryptString(raw)
    writeFileSync(LICENSE_FILE, encrypted)
  } else {
    // Fallback: ficheiro simples (sem DPAPI disponível — dev mode)
    writeFileSync(LICENSE_FILE + '.plain', raw, 'utf-8')
  }
}

export function loadLicenseBundle(): string | null {
  try {
    if (safeStorage.isEncryptionAvailable() && existsSync(LICENSE_FILE)) {
      const encrypted = readFileSync(LICENSE_FILE)
      return safeStorage.decryptString(encrypted)
    }
    const plain = LICENSE_FILE + '.plain'
    if (existsSync(plain)) return readFileSync(plain, 'utf-8')
    return null
  } catch {
    return null
  }
}

export function clearLicenseBundle(): void {
  try {
    if (existsSync(LICENSE_FILE)) require('node:fs').unlinkSync(LICENSE_FILE)
    if (existsSync(LICENSE_FILE + '.plain')) require('node:fs').unlinkSync(LICENSE_FILE + '.plain')
  } catch { /* ignorar */ }
}
