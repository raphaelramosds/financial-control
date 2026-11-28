import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { app, dialog, type BrowserWindow } from 'electron'
import { reabrir, type Contexto } from './contexto'

const RETENCAO = 10
const PREFIXO = 'financeiro-'

const hoje = (): string => new Date().toISOString().slice(0, 10)

export function pastaBackupPadrao(): string {
  return join(app.getPath('userData'), 'backups')
}

function pastaBackup(ctx: Contexto): string {
  return ctx.repos.config.get().pastaBackup || pastaBackupPadrao()
}

/** Faz no máximo um backup automático por dia e mantém os N mais recentes. */
export async function backupAutomatico(ctx: Contexto): Promise<void> {
  const pasta = pastaBackup(ctx)
  mkdirSync(pasta, { recursive: true })
  const destino = join(pasta, `${PREFIXO}${hoje()}.db`)
  if (!existsSync(destino)) await ctx.conexao.sqlite.backup(destino)

  const arquivos = readdirSync(pasta)
    .filter((f) => f.startsWith(PREFIXO) && f.endsWith('.db'))
    .map((f) => ({ f, t: statSync(join(pasta, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t)
  for (const { f } of arquivos.slice(RETENCAO)) rmSync(join(pasta, f))
}

export async function criarBackupManual(ctx: Contexto, janela: BrowserWindow | null): Promise<string | null> {
  const opcoes = {
    title: 'Salvar backup',
    defaultPath: join(pastaBackup(ctx), `${PREFIXO}${hoje()}-manual.db`),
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
    for (const t of ['_migracoes', 'banco', 'conta_fixa', 'receita_fixa', 'caixinha', 'saldo_bancario']) {
      if (!tabelas.has(t)) throw new Error()
    }
  } catch {
    throw new Error('O arquivo escolhido não é um backup válido do Controle Financeiro.')
  } finally {
    db?.close()
  }
}

export async function restaurarBackup(ctx: Contexto, janela: BrowserWindow | null): Promise<boolean> {
  const opcoes = {
    title: 'Restaurar backup',
    defaultPath: pastaBackup(ctx),
    filters: [{ name: 'Banco SQLite', extensions: ['db'] }],
    properties: ['openFile' as const]
  }
  const r = janela ? await dialog.showOpenDialog(janela, opcoes) : await dialog.showOpenDialog(opcoes)
  const origem = r.filePaths[0]
  if (r.canceled || !origem) return false
  validarArquivo(origem)

  // Guarda uma cópia do banco atual antes de substituir.
  const pasta = pastaBackup(ctx)
  mkdirSync(pasta, { recursive: true })
  await ctx.conexao.sqlite.backup(join(pasta, `${PREFIXO}antes-restauracao-${Date.now()}.db`))

  ctx.conexao.sqlite.close()
  for (const sufixo of ['-wal', '-shm']) rmSync(ctx.caminho + sufixo, { force: true })
  copyFileSync(origem, ctx.caminho)
  reabrir(ctx)
  return true
}
