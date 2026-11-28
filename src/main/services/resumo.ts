import type { Repositorios } from '../repositories'
import { periodoInput, type PeriodoInput } from '@shared/schemas'
import type { Dashboard, ResumoOrcamento, ResumoSaldos } from '@shared/types'
import { noPeriodo, resumoOrcamento, resumoSaldos, transportePorMes } from './calculos'

export function criarResumo(repos: Repositorios) {
  const orcamento = (): ResumoOrcamento => {
    const config = repos.config.get()
    return resumoOrcamento({
      contas: repos.contasFixas.list(),
      receitas: repos.receitasFixas.list(),
      categorias: repos.categorias.list(),
      transporte: repos.transporte.list(),
      economias: repos.economias.list(),
      bancos: repos.bancos.list(),
      multiplicadorReserva: config.multiplicadorReserva
    })
  }

  const saldos = (): ResumoSaldos => resumoSaldos(repos.bancos.list(), repos.saldos.list())

  /** Dashboard filtrado por período (afeta transporte e saldos; o orçamento não tem histórico). */
  const dashboard = (filtro?: PeriodoInput): Dashboard => {
    const p = periodoInput.parse(filtro ?? {})
    const transporte = repos.transporte.list()
    const todosSaldos = repos.saldos.list()
    return {
      orcamento: orcamento(),
      saldos: resumoSaldos(repos.bancos.list(), todosSaldos, p),
      contasFixas: repos.contasFixas.list(),
      receitasFixas: repos.receitasFixas.list(),
      transportePorMes: transportePorMes(transporte).filter((m) => noPeriodo(m.mes, p)),
      apps: [...new Set(transporte.map((x) => x.app))].sort(),
      mesesDisponiveis: [...new Set([...transporte.map((x) => x.mes), ...todosSaldos.map((s) => s.mes)])].sort(),
      periodo: { de: p.de ?? null, ate: p.ate ?? null }
    }
  }

  return { orcamento, saldos, dashboard }
}
