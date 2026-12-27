import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import { periodoInput, type PeriodoInput } from '@shared/schemas'
import type { Contexto } from '../core/contexto'
import { montarPlanilha } from '../core/xlsx/abas'

/** Data e hora locais para o nome do arquivo, sem caracteres proibidos no Windows: 2026-12-01_14-05-09. */
function carimbo(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`
}

/** Pergunta onde salvar e grava a planilha com as abas Dashboard, Orçamento e Contas bancárias. */
export async function exportarXlsx(ctx: Contexto, pai: BrowserWindow | null, filtro?: PeriodoInput): Promise<string | null> {
  const p = periodoInput.parse(filtro ?? {})
  const quando = new Date()
  const opcoes = {
    title: 'Exportar planilha do Excel',
    defaultPath: join(app.getPath('documents'), `controle-financeiro-${carimbo(quando)}.xlsx`),
    filters: [{ name: 'Planilha do Excel', extensions: ['xlsx'] }]
  }
  const r = pai ? await dialog.showSaveDialog(pai, opcoes) : await dialog.showSaveDialog(opcoes)
  if (r.canceled || !r.filePath) return null
  const dados = {
    dashboard: ctx.resumo.dashboard(p),
    categorias: ctx.repos.categorias.list(),
    bancos: ctx.repos.bancos.list(),
    saldos: ctx.repos.saldos.list()
  }
  // O mesmo instante do nome do arquivo aparece no "Gerado em" de cada aba.
  writeFileSync(r.filePath, montarPlanilha(dados, quando))
  return r.filePath
}
