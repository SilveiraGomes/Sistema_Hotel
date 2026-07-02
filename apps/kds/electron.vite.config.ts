/**
 * electron-vite — configuração do KDS (Kitchen Display System)
 *
 * O KDS é mais simples que o POS:
 *  - Não tem licença própria (valida contra a API local)
 *  - Corre em fullscreen sem bordas (modo quiosque)
 *  - Conecta via WebSocket à API para receber pedidos em tempo real
 *  - Fallback REST quando o WebSocket falha (rede instável)
 *
 * Arquitectura de ecrãs:
 *  PC Servidor  →  API (porta 3000)  →  WebSocket  →  KDS (ecrã cozinha)
 *                                   →  POS (tablet balcão)
 *                                   →  Web (PC recepção)
 */

import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  main: {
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
    plugins: [react()],
    build: {
      rollupOptions: {
        input: { index: resolve(__dirname, 'src/renderer/index.html') },
      },
    },
    server: {
      proxy: {
        '/api': { target: 'http://localhost:3000', changeOrigin: true },
      },
    },
  },
})
