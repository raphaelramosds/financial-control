import Database from 'better-sqlite3'
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3'
import * as schema from './schema'

export type Db = BetterSQLite3Database<typeof schema>

export interface Conexao {
  sqlite: Database.Database
  db: Db
}

// As migrações geradas pelo drizzle-kit são embutidas no bundle (não dependem de arquivos em disco).
const arquivosSql = import.meta.glob('./migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>
const journal = import.meta.glob('./migrations/meta/_journal.json', { import: 'default', eager: true }) as Record<
  string,
  { entries: { idx: number; tag: string }[] }
>

/** Migrações que esta versão do app conhece. */
export const migracoesConhecidas = (): string[] => (Object.values(journal)[0]?.entries ?? []).map((e) => e.tag)

export function aplicarMigracoes(sqlite: Database.Database): string[] {
  sqlite.exec(`CREATE TABLE IF NOT EXISTS _migracoes (
    tag TEXT PRIMARY KEY,
    aplicada_em TEXT NOT NULL DEFAULT (datetime('now'))
  )`)
  const aplicadas = new Set(
    (sqlite.prepare('SELECT tag FROM _migracoes').all() as { tag: string }[]).map((r) => r.tag)
  )
  const entries = Object.values(journal)[0]?.entries ?? []
  const novas: string[] = []
  for (const { tag } of [...entries].sort((a, b) => a.idx - b.idx)) {
    if (aplicadas.has(tag)) continue
    const sql = arquivosSql[`./migrations/${tag}.sql`]
    if (sql === undefined) throw new Error(`Migração não encontrada: ${tag}`)
    sqlite.transaction(() => {
      for (const stmt of sql.split('--> statement-breakpoint')) {
        if (stmt.trim()) sqlite.exec(stmt)
      }
      sqlite.prepare('INSERT INTO _migracoes (tag) VALUES (?)').run(tag)
    })()
    novas.push(tag)
  }
  return novas
}

function seed(db: Db): void {
  const existentes = db.select().from(schema.categoria).all()
  if (existentes.length === 0) {
    db.insert(schema.categoria)
      .values([
        { nome: 'Assinatura', tipo: 'assinatura' },
        { nome: 'À vista', tipo: 'a_vista' },
        { nome: 'A prazo', tipo: 'a_prazo' }
      ])
      .run()
  }
}

/** Tabelas de dados, em ordem segura para apagar (dependentes antes das referenciadas). */
const TABELAS_DE_DADOS = ['lancamento_extrato', 'extrato', 'categoria_estabelecimento', 'saldo_bancario', 'transporte_mes', 'conta_paga', 'conta_fixa', 'economia', 'receita_fixa', 'banco', 'categoria', 'config'] as const

/**
 * Apaga todos os dados do usuário numa única transação e recria os dados iniciais (categorias
 * padrão), deixando o app como numa instalação nova. A estrutura e o histórico de migrações ficam.
 */
export function apagarTodosOsDados({ sqlite, db }: Conexao): void {
  sqlite.transaction(() => {
    for (const tabela of TABELAS_DE_DADOS) sqlite.exec(`DELETE FROM ${tabela}`)
    // reinicia os ids (AUTOINCREMENT), como num banco recém-criado
    const temSequencia = sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='sqlite_sequence'").get()
    if (temSequencia) sqlite.exec(`DELETE FROM sqlite_sequence WHERE name IN (${TABELAS_DE_DADOS.map((t) => `'${t}'`).join(', ')})`)
    seed(db)
  })()
}

/** Abre (ou cria) o banco, aplica migrações pendentes e dados iniciais. Use ':memory:' em testes. */
export function abrirBanco(caminho: string): Conexao {
  const sqlite = new Database(caminho)
  try {
    if (caminho !== ':memory:') sqlite.pragma('journal_mode = WAL')
    sqlite.pragma('foreign_keys = ON')
    aplicarMigracoes(sqlite)
    const db = drizzle(sqlite, { schema })
    seed(db)
    return { sqlite, db }
  } catch (e) {
    sqlite.close() // senão o arquivo fica preso e não pode ser substituído
    throw e
  }
}
