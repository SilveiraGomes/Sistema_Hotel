import { verifyLicenseBundle, parseLicenseBundle, computeLicenseState } from '@kilsystem/license'
import type { LicenseState, EstadoLicenca } from '@kilsystem/license'
import { loadLicenseBundle } from './storage.js'
import { getMachineId } from './fingerprint.js'

const GRACE_PERIOD_DAYS = 7

export async function validateLocalLicense(): Promise<LicenseState> {
  const raw = loadLicenseBundle()

  if (!raw) {
    return makeState('unactivated')
  }

  const bundle = parseLicenseBundle(raw)
  if (!bundle) return makeState('unactivated')

  // 1. Verifica assinatura Ed25519
  const signatureValid = verifyLicenseBundle(bundle)
  if (!signatureValid) return makeState('revoked')

  const { documento: doc } = bundle

  // 2. Verifica machine_id
  const currentMachineId = await getMachineId()
  if (doc.machine_id !== currentMachineId) return makeState('machine_mismatch')

  // 3. Verifica clock tampering (não aceita data do sistema antes da emissão)
  const emitida = new Date(doc.emitida_em).getTime()
  const agora = Date.now()
  if (agora < emitida - 60_000) return makeState('clock_tampered')

  // 4. Verifica expiração
  const { valido, expirado, diasRestantes } = computeLicenseState(doc)

  if (expirado) {
    if (diasRestantes >= -GRACE_PERIOD_DAYS) return makeState('offline_grace', doc, diasRestantes)
    return makeState('expired', doc, diasRestantes)
  }

  const estado: EstadoLicenca = doc.plano === 'demo'
    ? 'demo_active'
    : diasRestantes <= 30
      ? 'expiring'
      : 'paid_active'

  return {
    estado,
    plano: doc.plano,
    expira_em: new Date(doc.expira_em),
    dias_restantes: diasRestantes,
    modulos: doc.modulos,
    max_utilizadores: doc.max_utilizadores,
  }
}

function makeState(estado: EstadoLicenca, doc?: { plano: string; expira_em: string; modulos: string[]; max_utilizadores: number }, dias_restantes = 0): LicenseState {
  return {
    estado,
    plano: doc ? doc.plano as never : null,
    expira_em: doc ? new Date(doc.expira_em) : null,
    dias_restantes,
    modulos: doc?.modulos ?? [],
    max_utilizadores: doc?.max_utilizadores ?? 0,
  }
}
