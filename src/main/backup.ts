import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { app, dialog, type BrowserWindow } from 'electron'
import { reabrir, type Contexto } from './contexto'
import { apagarTodosOsDados } from './db'
import { ErroNegocio } from './repositories'

/** Texto que o usuário precisa digitar para confirmar "Apagar dados". */
export const CONFIRMACAO_APAGAR = 'APAGAR'

const PREFIXO = 'financeiro-'

const hoje = (): string => new Date().toISOString().slice(0, 10)

/** Pasta onde fica a cópia de segurança feita automaticamente antes de uma restauração. */
function pastaSeguranca(): string {
  return join(app.getPath('userData'), 'backups')
}

export async function criarBackupManual(ctx: Contexto, janela: BrowserWindow | null): Promise<string | null> {
  const opcoes = {
    title: 'Salvar backup',
    defaultPath: join(app.getPath('documents'), `${PREFIXO}${hoje()}.db`),
    filters: [{ name: 'Banco SQLite', extensions: ['db'] }]
  }
  const r = janela ? await dialog.showSaveDialog(janela, opcoes) : await dialog.showSaveDialog(opcoes)
  if (r.canceled || !r.filePath) return null
  await ctx.conexao.sqlite.backup(r.filePath)
  return r.filePath
}

/** Confere se o arquivo é um banco deste app antes de substituir o atual. */
function validarArquivo(caminho: string): void {
  let db: Database.Database | null = null
  try {
    db = new Database(caminho, { readonly: true, fileMustExist: true })
    const tabelas = new Set(
      (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((r) => r.name)
    )
    for (const t of ['_migracoes', 'banco', 'conta_fixa', 'receita_fixa', 'saldo_bancario']) {
      if (!tabelas.has(t)) throw new Error()
    }
    // backups anteriores à migração 0002 têm a tabela 'caixinha' (renomeada ao abrir)
    if (!tabelas.has('economia') && !tabelas.has('caixinha')) throw new Error()
  } catch {
    throw new Error('O arquivo escolhido não é um backup válido do Controle Financeiro.')
  } finally {
    db?.close()
  }
}

export async function restaurarBackup(ctx: Contexto, janela: BrowserWindow | null): Promise<boolean> {
  const opcoes = {
    title: 'Restaurar backup',
    defaultPath: app.getPath('documents'),
    filters: [{ name: 'Banco SQLite', extensions: ['db'] }],
    properties: ['openFile' as const]
  }
  const r = janela ? await dialog.showOpenDialog(janela, opcoes) : await dialog.showOpenDialog(opcoes)
  const origem = r.filePaths[0]
  if (r.canceled || !origem) return false
  validarArquivo(origem)

  // Guarda uma cópia do banco atual antes de substituir.
  const pasta = pastaSeguranca()
  mkdirSync(pasta, { recursive: true })
  await ctx.conexao.sqlite.backup(join(pasta, `${PREFIXO}antes-restauracao-${Date.now()}.db`))

  ctx.conexao.sqlite.close()
  for (const sufixo of ['-wal', '-shm']) rmSync(ctx.caminho + sufixo, { force: true })
  copyFileSync(origem, ctx.caminho)
  reabrir(ctx)
  return true
}

/**
 * Apaga todos os dados do app. Exige o texto de confirmação (proteção extra além da tela) e,
 * antes de apagar, salva uma cópia de segurança dos dados atuais. Retorna o caminho dessa cópia.
 */
export async function apagarDados(ctx: Contexto, confirmacao: string): Promise<string> {
  if (confirmacao !== CONFIRMACAO_APAGAR) throw new ErroNegocio(`Digite ${CONFIRMACAO_APAGAR} para confirmar.`)
  const pasta = pastaSeguranca()
  mkdirSync(pasta, { recursive: true })
  const copia = join(pasta, `${PREFIXO}antes-de-apagar-${Date.now()}.db`)
  await ctx.conexao.sqlite.backup(copia)
  apagarTodosOsDados(ctx.conexao)
  return copia
}
