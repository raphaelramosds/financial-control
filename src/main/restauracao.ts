import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { abrirCaminho, type Contexto } from '../core/contexto'
import { migracoesConhecidas } from '../core/db'
import { ErroNegocio } from '../core/repositories'

export const PREFIXO_COPIA = 'financeiro-'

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

function trocarArquivo(ctx: Contexto, origem: string): void {
  if (ctx.conexao.sqlite.open) ctx.conexao.sqlite.close()
  for (const sufixo of ['-wal', '-shm']) rmSync(ctx.caminho + sufixo, { force: true })
  copyFileSync(origem, ctx.caminho)
  abrirCaminho(ctx, ctx.caminho)
}

/**
 * Substitui o banco atual por `origem`, guardando antes uma cópia dos dados atuais em `pasta`. Se o
 * novo banco não abrir, os dados anteriores voltam.
 */
export async function substituirBanco(ctx: Contexto, origem: string, pasta: string): Promise<void> {
  validarArquivo(origem)
  mkdirSync(pasta, { recursive: true })
  const copia = join(pasta, `${PREFIXO_COPIA}antes-restauracao-${Date.now()}.db`)
  await ctx.conexao.sqlite.backup(copia)
  try {
    trocarArquivo(ctx, origem)
  } catch (e) {
    console.error(e)
    trocarArquivo(ctx, copia)
    throw new ErroNegocio('Não foi possível abrir os dados recuperados. Seus dados anteriores foram mantidos.')
  }
}
