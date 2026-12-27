import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import type { Contexto } from '../core/contexto'
import { apagarTodosOsDados } from '../core/db'
import { ErroNegocio } from '../core/repositories'
import { PREFIXO_COPIA as PREFIXO, substituirBanco } from './restauracao'

/** Texto que o usuário precisa digitar para confirmar "Apagar dados". */
export const CONFIRMACAO_APAGAR = 'APAGAR'

const hoje = (): string => new Date().toISOString().slice(0, 10)

/** Pasta onde fica a cópia de segurança feita automaticamente antes de restaurar, recuperar do Drive ou apagar. */
export function pastaSeguranca(): string {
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
  await substituirBanco(ctx, origem, pastaSeguranca())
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
