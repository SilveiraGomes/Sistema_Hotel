/**
 * electron-vite — configuração do POS (Point of Sale)
 *
 * O electron-vite divide o build em 3 partes separadas:
 *
 *  main      → processo principal Node.js do Electron (sem DOM)
 *              Acesso a: ficheiros, hardware, IPC, safeStorage
 *
 *  preload   → ponte segura entre main e renderer
 *              Corre em contexto isolado (contextIsolation: true)
 *              Só expõe o que está em contextBridge — nunca APIs Node directas
 *
 *  renderer  → React UI (como um browser normal)
 *              NÃO tem acesso directo ao Node; usa window.kilsystem (preload)
 *
 * Esta separação é essencial para segurança: o renderer não pode aceder
 * ao sistema de ficheiros nem à licença directamente.
 */

import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  main: {
    // externalizeDepsPlugin: não empacota as dependências nativas (better-sqlite3,
    // systeminformation) no bundle — ficam em node_modules da app instalada
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/main/main.ts') },
      },
    },
  },

  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/main/preload.ts') },
      },
    },
  },

  renderer: {
    // O renderer é uma app React normal — usa Vite como qualquer SPA
    plugins: [react()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/renderer/index.html') },
      },
    },
    // Proxy para a API local em desenvolvimento
    server: {
      proxy: {
        '/api': { target: 'http://localhost:3000', changeOrigin: true },
      },
    },
  },
})
