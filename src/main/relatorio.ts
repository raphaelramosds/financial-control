import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import { periodoInput, type PeriodoInput } from '@shared/schemas'
import type { Contexto } from './contexto'
import { montarPlanilha } from './xlsx/abas'

/** Pergunta onde salvar e grava a planilha com as abas Dashboard, Orçamento e Contas bancárias. */
export async function exportarXlsx(ctx: Contexto, pai: BrowserWindow | null, filtro?: PeriodoInput): Promise<string | null> {
  const p = periodoInput.parse(filtro ?? {})
  const data = new Date().toISOString().slice(0, 10)
  const opcoes = {
    title: 'Exportar planilha do Excel',
    defaultPath: join(app.getPath('documents'), `controle-financeiro-${data}.xlsx`),
    filters: [{ name: 'Planilha do Excel', extensions: ['xlsx'] }]
  }
  const r = pai ? await dialog.showSaveDialog(pai, opcoes) : await dialog.showSaveDialog(opcoes)
  if (r.canceled || !r.filePath) return null
  const buffer = montarPlanilha({
    dashboard: ctx.resumo.dashboard(p),
    categorias: ctx.repos.categorias.list(),
    bancos: ctx.repos.bancos.list(),
    saldos: ctx.repos.saldos.list()
  })
  writeFileSync(r.filePath, buffer)
  return r.filePath
}
