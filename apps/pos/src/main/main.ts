import { app, BrowserWindow, ipcMain } from 'electron'
import { join } from 'node:path'
import { startLicenseScheduler, stopLicenseScheduler } from './license/scheduler.js'
import { activateLicense } from './license/activator.js'
import { getLicenseState, isWriteAllowed } from './license/state.js'

let mainWindow: BrowserWindow | null = null

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    fullscreen: process.env['NODE_ENV'] === 'production',
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  if (process.env['VITE_DEV_SERVER_URL']) {
    mainWindow.loadURL(process.env['VITE_DEV_SERVER_URL'])
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  startLicenseScheduler(mainWindow)
  mainWindow.on('closed', () => { mainWindow = null })
}

app.whenReady().then(createWindow)
app.on('window-all-closed', () => { stopLicenseScheduler(); if (process.platform !== 'darwin') app.quit() })
app.on('activate', () => { if (!mainWindow) createWindow() })

// IPC — Licença
ipcMain.handle('license:get-state', () => getLicenseState())
ipcMain.handle('license:is-write-allowed', () => isWriteAllowed())
ipcMain.handle('license:activate', async (_, opts) => activateLicense(opts))
