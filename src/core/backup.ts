import Database from 'better-sqlite3'
import { migracoesConhecidas } from './db'
import { ErroNegocio } from './repositories'

export const PREFIXO_COPIA = 'financeiro-'

/** Texto que o usuário precisa digitar para confirmar "Apagar dados". */
export const CONFIRMACAO_APAGAR = 'APAGAR'

export const nomeBackup = (): string => `${PREFIXO_COPIA}${new Date().toISOString().slice(0, 10)}.db`

/** Confere se o arquivo é um banco íntegro deste app, de uma versão que ele entende, antes de usá-lo. */
export function validarArquivo(caminho: string): void {
  let db: Database.Database | null = null
  let tags: string[]
  try {
    db = new Database(caminho, { readonly: true, fileMustExist: true })
    const tabelas = new Set((db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name))
    for (const t of ['_migracoes', 'banco', 'conta_fixa', 'receita_fixa', 'saldo_bancario']) {
      if (!tabelas.has(t)) throw new Error(`falta a tabela ${t}`)
    }
    // backups anteriores à migração 0002 têm a tabela 'caixinha' (renomeada ao abrir)
    if (!tabelas.has('economia') && !tabelas.has('caixinha')) throw new Error('falta a tabela economia')
    if (db.pragma('quick_check', { simple: true }) !== 'ok') throw new Error('arquivo corrompido')
    tags = (db.prepare('SELECT tag FROM _migracoes').all() as { tag: string }[]).map((r) => r.tag)
  } catch {
    throw new ErroNegocio('O arquivo escolhido não é um backup válido do Controle Financeiro.')
  } finally {
    db?.close()
  }
  const conhecidas = new Set(migracoesConhecidas())
  if (tags.some((t) => !conhecidas.has(t))) {
    throw new ErroNegocio('Estes dados são de uma versão mais nova do Controle Financeiro. Atualize o aplicativo para usá-los.')
  }
}
