// Gera resources/demo.db: um banco do Controle Financeiro com dados fictícios, só para demonstração.
// Os dados vêm de src/core/db/demo.ts, os mesmos do tour guiado.
// Uso: pnpm demo                (semente padrão; sempre gera os mesmos dados)
//      pnpm demo -- --semente 7 (outra variação)
// Para abrir no app: Configurações → Restaurar backup… → resources/demo.db
import Database from 'better-sqlite3'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { preencherDemo, SEMENTE_PADRAO } from '../src/core/db/demo.ts'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const pastaMigracoes = join(raiz, 'src/core/db/migrations')
const destino = join(raiz, 'resources/demo.db')

const argSemente = process.argv.indexOf('--semente')
const semente = argSemente > 0 ? Number(process.argv[argSemente + 1]) : SEMENTE_PADRAO
if (!Number.isFinite(semente)) throw new Error('Semente inválida')

// ---- mesmo processo de migração do app (src/core/db/index.ts) ----------------------
function aplicarMigracoes(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS _migracoes (tag TEXT PRIMARY KEY, aplicada_em TEXT NOT NULL DEFAULT (datetime('now')))`)
  const { entries } = JSON.parse(readFileSync(join(pastaMigracoes, 'meta/_journal.json'), 'utf8'))
  for (const { tag } of [...entries].sort((a, b) => a.idx - b.idx)) {
    const sql = readFileSync(join(pastaMigracoes, `${tag}.sql`), 'utf8')
    db.transaction(() => {
      for (const stmt of sql.split('--> statement-breakpoint')) if (stmt.trim()) db.exec(stmt)
      db.prepare('INSERT INTO _migracoes (tag) VALUES (?)').run(tag)
    })()
  }
}

// ---- geração -------------------------------------------------------------------------
if (existsSync(destino)) rmSync(destino)
const db = new Database(destino)
db.pragma('foreign_keys = ON')
aplicarMigracoes(db)

preencherDemo(db, semente)

db.exec('VACUUM')
const total = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n
console.log(
  `resources/demo.db gerado (semente ${semente}): ` +
    ['banco', 'economia', 'conta_fixa', 'receita_fixa', 'transporte_mes', 'saldo_bancario', 'extrato'].map((t) => `${t}=${total(t)}`).join(', ')
)
db.close()
