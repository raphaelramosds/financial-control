import { periodoInput, type PeriodoInput } from '@shared/schemas'
import type { Contexto } from './contexto'
import { montarPlanilha } from './xlsx/abas'

/** Nome com data e hora locais, sem caracteres proibidos no Windows: controle-financeiro-2026-12-01_14-05-09.xlsx. */
export function nomeRelatorio(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `controle-financeiro-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}.xlsx`
}

/** Planilha com as abas Dashboard, Orçamento e Contas bancárias; `quando` aparece no "Gerado em" de cada aba. */
export function montarRelatorio(ctx: Contexto, filtro: PeriodoInput | undefined, quando: Date): Uint8Array {
  return montarPlanilha(
    {
      dashboard: ctx.resumo.dashboard(periodoInput.parse(filtro ?? {})),
      categorias: ctx.repos.categorias.list(),
      bancos: ctx.repos.bancos.list(),
      saldos: ctx.repos.saldos.list()
    },
    quando
  )
}
