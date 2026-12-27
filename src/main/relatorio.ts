import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import type { PeriodoInput } from '@shared/schemas'
import type { Contexto } from '../core/contexto'
import { montarRelatorio, nomeRelatorio } from '../core/relatorio'

/** Pergunta onde salvar e grava a planilha com as abas Dashboard, Orçamento e Contas bancárias. */
export async function exportarXlsx(ctx: Contexto, pai: BrowserWindow | null, filtro?: PeriodoInput): Promise<string | null> {
  const quando = new Date()
  const opcoes = {
    title: 'Exportar planilha do Excel',
    defaultPath: join(app.getPath('documents'), nomeRelatorio(quando)),
    filters: [{ name: 'Planilha do Excel', extensions: ['xlsx'] }]
  }
  const r = pai ? await dialog.showSaveDialog(pai, opcoes) : await dialog.showSaveDialog(opcoes)
  if (r.canceled || !r.filePath) return null
  writeFileSync(r.filePath, montarRelatorio(ctx, filtro, quando))
  return r.filePath
}
