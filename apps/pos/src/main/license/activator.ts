import { saveLicenseBundle } from './storage.js'
import { getMachineId } from './fingerprint.js'

interface ActivateOptions {
  license_key: string
  estabelecimento_id: string
  api_url: string
  jwt_token: string
}

interface ActivateResult {
  sucesso: boolean
  expira_em?: string
  plano?: string
  erro?: string
}

export async function activateLicense(opts: ActivateOptions): Promise<ActivateResult> {
  const machine_id = await getMachineId()

  let res: Response
  try {
    res = await fetch(`${opts.api_url}/api/sync/license/activate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${opts.jwt_token}`,
      },
      body: JSON.stringify({
        machine_id,
        license_key: opts.license_key,
        estabelecimento_id: opts.estabelecimento_id,
      }),
    })
  } catch (err) {
    return { sucesso: false, erro: 'Sem ligação ao servidor de licenças' }
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({})) as { error?: string }
    return { sucesso: false, erro: body.error ?? `HTTP ${res.status}` }
  }

  // O servidor retorna o bundle JSON completo (documento + assinatura)
  const bundleRaw = await res.text()
  saveLicenseBundle(bundleRaw)

  const bundle = JSON.parse(bundleRaw) as { documento: { expira_em: string; plano: string } }
  return { sucesso: true, expira_em: bundle.documento.expira_em, plano: bundle.documento.plano }
}
