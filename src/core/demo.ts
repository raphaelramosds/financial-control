import type { DadosDemo } from '@shared/types'
import { criarContexto } from './contexto'
import { preencherDemo } from './db/demo'

/** Os dados fictícios do tour guiado. Vêm de um banco em memória, sem tocar no da pessoa. */
export function dadosDemo(): DadosDemo {
  const { conexao, repos, resumo } = criarContexto(':memory:')
  try {
    preencherDemo(conexao.sqlite)
    return {
      bancos: repos.bancos.list(),
      categorias: repos.categorias.list(),
      contasFixas: repos.contasFixas.list(),
      contasPagas: repos.contasPagas.list(),
      receitasFixas: repos.receitasFixas.list(),
      extratos: repos.extratos.list(),
      saldos: repos.saldos.list(),
      config: repos.config.get(),
      resumoOrcamento: resumo.orcamento(),
      resumoSaldos: resumo.saldos(),
      dashboard: resumo.dashboard()
    }
  } finally {
    conexao.sqlite.close()
  }
}
