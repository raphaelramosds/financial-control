import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const caminho = (p: string): string => fileURLToPath(new URL(p, import.meta.url))
const shared = { '@shared': caminho('./src/shared') }

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias: shared },
        test: { name: 'desktop', include: ['tests/**/*.test.ts'], exclude: ['tests/sqljs.test.ts', 'tests/web.test.ts'], environment: 'node' }
      },
      {
        // os mesmos testes de banco, com o SQLite do navegador no lugar do better-sqlite3
        resolve: { alias: { ...shared, 'better-sqlite3': caminho('./src/web/sqlite.ts') } },
        test: {
          name: 'web',
          include: ['tests/repositorios.test.ts', 'tests/extratos.test.ts', 'tests/extratos-bb.test.ts', 'tests/cores.test.ts', 'tests/demo.test.ts', 'tests/xlsx.test.ts', 'tests/sqljs.test.ts', 'tests/web.test.ts'],
          setupFiles: ['tests/preparar-sqljs.ts'],
          environment: 'node'
        }
      }
    ]
  }
})
