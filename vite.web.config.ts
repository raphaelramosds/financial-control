import { resolve } from 'node:path'
import { defineConfig } from 'vite'

/** Versão web. Por enquanto só a página do protótipo (src/web/prototipo). */
export default defineConfig({
  root: resolve(__dirname, 'src/web/prototipo'),
  envDir: __dirname,
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared'),
      'better-sqlite3': resolve(__dirname, 'src/web/sqlite.ts')
    }
  },
  // a porta faz parte da origem autorizada no Google Cloud
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
  build: { outDir: resolve(__dirname, 'dist-web'), emptyOutDir: true }
})
