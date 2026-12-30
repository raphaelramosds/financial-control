import type { Repositorios } from '../repositories'
import { chaveEstabelecimento, gastos, type Extrato } from '@shared/extratos'
import { mesAtual, type Mes } from '@shared/month'
import { parcelasPorMes } from '@shared/parcelas'
import { periodoInput, type PeriodoInput } from '@shared/schemas'
import type { Dashboard, ResumoOrcamento, ResumoSaldos, TransporteMes } from '@shared/types'
import { noPeriodo, resumoOrcamento, resumoSaldos, transportePorMes } from './calculos'

/**
 * Gastos com transporte por mês. Vêm das faturas do cartão; antes da primeira importada, valem os lançados à mão nas
 * versões anteriores do app.
 */
export function transporteDasFaturas(extratos: Extrato[], manuais: TransporteMes[]): TransporteMes[] {
  const faturas = extratos.filter((e) => e.tipo === 'cartao')
  if (faturas.length === 0) return manuais
  const primeira = faturas.reduce((m, f) => (f.mes < m ? f.mes : m), faturas[0].mes)
  const nomeApp = (descricao: string): string => {
    const chave = chaveEstabelecimento(descricao)
    return chave.includes('uber') ? 'Uber' : /\b99\b/.test(chave) ? '99' : 'Outros'
  }
  return [
    ...manuais.filter((r) => r.mes < primeira),
    ...faturas.flatMap((f) =>
      gastos(f)
        .filter((l) => l.categoria === 'transporte')
        .map((l) => ({ id: l.id, mes: f.mes, app: nomeApp(l.descricao), valor: l.valor }))
    )
  ]
}

/** `mesReferencia` define a parcela das contas a prazo que entra no orçamento (padrão: o mês atual). */
export function criarResumo(repos: Repositorios, mesReferencia: () => Mes = mesAtual) {
  const transportes = () => transporteDasFaturas(repos.extratos.list(), repos.transporte.list())

  const orcamento = (): ResumoOrcamento => {
    const config = repos.config.get()
    return resumoOrcamento({
      contas: repos.contasFixas.list(),
      receitas: repos.receitasFixas.list(),
      transporte: transportes(),
      economias: repos.economias.list(),
      bancos: repos.bancos.list(),
      multiplicadorReserva: config.multiplicadorReserva,
      mes: mesReferencia()
    })
  }

  const saldos = (): ResumoSaldos => resumoSaldos(repos.bancos.list(), repos.saldos.list())

  /** Dashboard filtrado por período (afeta transporte, parcelas e saldos; o orçamento não tem histórico). */
  const dashboard = (filtro?: PeriodoInput): Dashboard => {
    const p = periodoInput.parse(filtro ?? {})
    const transporte = transportes()
    const todosSaldos = repos.saldos.list()
    const contasFixas = repos.contasFixas.list()
    // só o que ainda pesa: do mês atual em diante
    const parcelas = parcelasPorMes(contasFixas).filter((m) => m.mes >= mesReferencia())
    return {
      orcamento: orcamento(),
      saldos: resumoSaldos(repos.bancos.list(), todosSaldos, p),
      contasFixas,
      receitasFixas: repos.receitasFixas.list(),
      transportePorMes: transportePorMes(transporte).filter((m) => noPeriodo(m.mes, p)),
      parcelasPorMes: parcelas.filter((m) => noPeriodo(m.mes, p)),
      apps: [...new Set(transporte.map((x) => x.app))].sort(),
      mesesDisponiveis: [...new Set([...transporte.map((x) => x.mes), ...todosSaldos.map((s) => s.mes), ...parcelas.map((m) => m.mes)])].sort(),
      periodo: { de: p.de ?? null, ate: p.ate ?? null }
    }
  }

  return { orcamento, saldos, dashboard }
}
