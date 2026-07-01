import { createVerify } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { LicenseBundle, LicenseDocument } from './types.js'

let _publicKey: string | null = null

function getPublicKey(): string {
  if (_publicKey) return _publicKey
  // Chave pública embutida no pacote (nunca a privada)
  _publicKey = readFileSync(join(import.meta.dirname ?? __dirname, '..', 'public.key'), 'utf-8')
  return _publicKey
}

export function verifyLicenseBundle(bundle: LicenseBundle): boolean {
  try {
    const verifier = createVerify('Ed25519')
    verifier.update(JSON.stringify(bundle.documento))
    return verifier.verify(getPublicKey(), Buffer.from(bundle.assinatura_b64, 'base64url'))
  } catch {
    return false
  }
}

export function parseLicenseBundle(raw: string): LicenseBundle | null {
  try {
    return JSON.parse(raw) as LicenseBundle
  } catch {
    return null
  }
}

export function computeLicenseState(doc: LicenseDocument): {
  valido: boolean
  expirado: boolean
  diasRestantes: number
} {
  const agora = Date.now()
  const expira = new Date(doc.expira_em).getTime()
  const msRestantes = expira - agora
  const diasRestantes = Math.ceil(msRestantes / (1000 * 60 * 60 * 24))
  return {
    valido: msRestantes > 0,
    expirado: msRestantes <= 0,
    diasRestantes,
  }
}
