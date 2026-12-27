import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Versão web: as telas do desktop (src/renderer) com o banco no navegador (src/web). */
export default defineConfig({
  root: resolve(__dirname, 'src/web'),
  envDir: __dirname,
  // só estas variáveis entram no build, que é público: as DESKTOP_* (com o segredo) ficam de fora
  envPrefix: 'WEB_',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared'),
      '@renderer': resolve(__dirname, 'src/renderer/src'),
      'better-sqlite3': resolve(__dirname, 'src/web/sqlite.ts')
    }
  },
  // a porta faz parte da origem autorizada no Google Cloud
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  build: { outDir: resolve(__dirname, 'dist-web'), emptyOutDir: true }
})
