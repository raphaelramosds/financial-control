import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Gera o sw.js com a lista de tudo o que o app precisa para abrir sem internet. */
function serviceWorker(): Plugin {
  return {
    name: 'service-worker',
    apply: 'build',
    writeBundle({ dir }) {
      const pasta = dir!
      const arquivos = readdirSync(pasta, { recursive: true, encoding: 'utf8' })
        .map((f) => f.replaceAll('\\', '/'))
        .filter((f) => statSync(join(pasta, f)).isFile() && !['_headers', 'assets/404.html', 'sw.js'].includes(f))
        .sort()
      const fonte = readFileSync(resolve(__dirname, 'src/web/sw.js'), 'utf8')
      const versao = createHash('sha256').update(fonte)
      for (const f of arquivos) versao.update(f).update(readFileSync(join(pasta, f)))
      // o Cloudflare redireciona /index.html para /, e o navegador recusa redirecionamentos guardados
      const urls = arquivos.map((f) => (f === 'index.html' ? '/' : `/${f}`))
      writeFileSync(join(pasta, 'sw.js'), fonte.replace('__VERSAO__', versao.digest('hex').slice(0, 12)).replace("['__ARQUIVOS__']", JSON.stringify(urls)))
    }
  }
}

if (process.env.CF_PAGES && !process.env.WEB_GOOGLE_CLIENT_ID) {
  throw new Error('Falta WEB_GOOGLE_CLIENT_ID nas variáveis do projeto no Cloudflare Pages: sem ela, o app publicado ficaria sem login.')
}

/** Versão web: as telas do desktop (src/renderer) com o banco no navegador (src/web). */
export default defineConfig({
  root: resolve(__dirname, 'src/web'),
  envDir: __dirname,
  // só estas variáveis entram no build, que é público: as DESKTOP_* (com o segredo) ficam de fora
  envPrefix: 'WEB_',
  plugins: [react(), tailwindcss(), serviceWorker()],
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared'),
      '@renderer': resolve(__dirname, 'src/renderer/src'),
      'better-sqlite3': resolve(__dirname, 'src/web/sqlite.ts')
    }
  },
  // a porta faz parte da origem autorizada no Google Cloud
  server: { port: 5173, strictPort: true },
  // outra porta: o service worker do build ficaria no lugar do servidor de desenvolvimento
  preview: { port: 4173, strictPort: true },
  build: { outDir: resolve(__dirname, 'dist-web'), emptyOutDir: true }
})
