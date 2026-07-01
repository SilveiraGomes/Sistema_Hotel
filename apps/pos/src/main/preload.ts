import { contextBridge, ipcRenderer } from 'electron'
import type { LicenseState } from '@kilsystem/license'

contextBridge.exposeInMainWorld('kilsystem', {
  license: {
    getState: (): Promise<LicenseState | null> => ipcRenderer.invoke('license:get-state'),
    isWriteAllowed: (): Promise<boolean> => ipcRenderer.invoke('license:is-write-allowed'),
    activate: (opts: unknown): Promise<{ sucesso: boolean; erro?: string }> => ipcRenderer.invoke('license:activate', opts),
    onStateChanged: (cb: (state: LicenseState) => void) => {
      ipcRenderer.on('license:state-changed', (_, state) => cb(state))
    },
    onBlocked: (cb: (info: { estado: string }) => void) => {
      ipcRenderer.on('license:blocked', (_, info) => cb(info))
    },
    onExpiringSoon: (cb: (info: { dias: number }) => void) => {
      ipcRenderer.on('license:expiring-soon', (_, info) => cb(info))
    },
  },
})
