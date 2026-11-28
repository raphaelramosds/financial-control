import type { Repositorios } from '../repositories'
import type { Dashboard, ResumoOrcamento, ResumoSaldos } from '@shared/types'
import { resumoOrcamento, resumoSaldos, transportePorMes } from './calculos'

export function criarResumo(repos: Repositorios) {
  const orcamento = (): ResumoOrcamento => {
    const config = repos.config.get()
    return resumoOrcamento({
      contas: repos.contasFixas.list(),
      receitas: repos.receitasFixas.list(),
      categorias: repos.categorias.list(),
      transporte: repos.transporte.list(),
      caixinhas: repos.caixinhas.list(),
      bancos: repos.bancos.list(),
      diversao: config.diversao,
      multiplicadorReserva: config.multiplicadorReserva
    })
  }

  const saldos = (): ResumoSaldos => resumoSaldos(repos.bancos.list(), repos.saldos.list())

  const dashboard = (): Dashboard => {
    const transporte = repos.transporte.list()
    return {
      orcamento: orcamento(),
      saldos: saldos(),
      contasFixas: repos.contasFixas.list(),
      receitasFixas: repos.receitasFixas.list(),
      transportePorMes: transportePorMes(transporte),
      apps: [...new Set(transporte.map((x) => x.app))].sort(),
      observacao: repos.config.get().observacaoDashboard
    }
  }

  return { orcamento, saldos, dashboard }
}
