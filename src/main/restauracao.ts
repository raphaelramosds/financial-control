import { copyFileSync, mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { PREFIXO_COPIA, validarArquivo } from '../core/backup'
import { abrirCaminho, type Contexto } from '../core/contexto'
import { ErroNegocio } from '../core/repositories'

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
