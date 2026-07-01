import si from 'systeminformation'
import { createHash } from 'node:crypto'

interface FingerprintComponents {
  cpu_id: string
  baseboard_serial: string
  os_hostname: string
  disk_serial: string
}

export async function getMachineFingerprint(): Promise<string> {
  const [cpu, baseboard, osInfo, disks] = await Promise.all([
    si.cpu(),
    si.baseboard(),
    si.osInfo(),
    si.diskLayout(),
  ])

  const components: FingerprintComponents = {
    cpu_id: cpu.brand + cpu.speed,
    baseboard_serial: baseboard.serial ?? 'unknown',
    os_hostname: osInfo.hostname,
    disk_serial: disks[0]?.serialNum ?? 'unknown',
  }

  const raw = JSON.stringify(components)
  return createHash('sha256').update(raw).digest('hex')
}

export async function getMachineId(): Promise<string> {
  const fp = await getMachineFingerprint()
  // Trunca para 32 chars como identificador legível
  return fp.slice(0, 32)
}
