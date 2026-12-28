/**
 * Regras de negócio do controle financeiro. Funções puras: recebem os dados e devolvem
 * os valores calculados, sem acesso a banco. Valores sempre em centavos.
 */
import { corDoBanco } from '@shared/cores'
import type { Cents } from '@shared/money'
import type { Mes } from '@shared/month'
import { ehMensal, valorNoMes } from '@shared/parcelas'
import type {
  Banco,
  Economia,
  EconomiaComValor,
  ItemComposicao,
  ContaFixa,
  ReceitaFixa,
  ResumoOrcamento,
  ResumoSaldos,
  SaldoBancario,
  TransporteMes
} from '@shared/types'

const soma = (valores: Cents[]): Cents => valores.reduce((a, b) => a + b, 0)

/** Σ de todas as contas fixas cadastradas. */
export function totalContasFixas(contas: ContaFixa[]): Cents {
  return soma(contas.map((c) => c.valor))
}

/** Σ de todas as receitas fixas cadastradas. */
export function totalReceitasFixas(receitas: ReceitaFixa[]): Cents {
  return soma(receitas.map((r) => r.valor))
}

/** Salário líquido = Σ receitas fixas − Σ contas fixas. */
export function salarioLiquido(receitas: ReceitaFixa[], contas: ContaFixa[]): Cents {
  return totalReceitasFixas(receitas) - totalContasFixas(contas)
}

/** Meta da reserva de emergência = multiplicador × Σ contas fixas de todo mês, sem as contas a prazo e as pontuais (têm data para acabar). */
export function metaReserva(contas: ContaFixa[], multiplicador: number): Cents {
  return Math.round(multiplicador * totalContasFixas(contas.filter(ehMensal)))
}

/** Total de transporte de cada mês (somando todos os aplicativos), em ordem cronológica. */
export function transportePorMes(
  registros: TransporteMes[]
): { mes: Mes; total: Cents; porApp: Record<string, Cents> }[] {
  const meses = new Map<Mes, Record<string, Cents>>()
  for (const r of registros) {
    const porApp = meses.get(r.mes) ?? {}
    porApp[r.app] = (porApp[r.app] ?? 0) + r.valor
    meses.set(r.mes, porApp)
  }
  return [...meses.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([mes, porApp]) => ({ mes, porApp, total: soma(Object.values(porApp)) }))
}

/** Maior gasto mensal com transporte (soma dos aplicativos no mês). 0 se não houver registros. */
export function maiorGastoTransporte(registros: TransporteMes[]): Cents {
  return transportePorMes(registros).reduce((max, m) => Math.max(max, m.total), 0)
}

export interface ContextoEconomia {
  contas: ContaFixa[]
  transporte: TransporteMes[]
}

/** Mês de maior gasto com transporte (soma dos aplicativos); null se não houver gasto. */
function mesMaiorTransporte(transporte: TransporteMes[]): { mes: Mes; total: Cents } | null {
  const maior = transportePorMes(transporte).reduce<{ mes: Mes; total: Cents } | null>((m, x) => (!m || x.total > m.total ? x : m), null)
  return maior && maior.total > 0 ? maior : null
}

/**
 * O que compõe o valor de uma economia, item a item: as contas fixas incluídas nela, o maior
 * gasto mensal com transporte (se marcado) e o valor fixo (se houver). A soma dos itens é o valor.
 */
export function composicaoEconomia(economia: Economia, ctx: ContextoEconomia): ItemComposicao[] {
  const itens: ItemComposicao[] = ctx.contas
    .filter((c) => c.economiaDestinoId === economia.id)
    .map((c) => ({ descricao: c.descricao, valor: c.valor }))
  if (economia.incluirTransporte) {
    const maior = mesMaiorTransporte(ctx.transporte)
    if (maior) itens.push({ descricao: 'Transporte por aplicativo (maior mês)', valor: maior.total, mes: maior.mes })
  }
  if (economia.valorFixo) itens.push({ descricao: 'Valor fixo', valor: economia.valorFixo })
  return itens
}

/** Valor da economia = Σ contas fixas incluídas + maior gasto mensal com transporte (se marcado) + valor fixo. */
export function valorEconomia(economia: Economia, ctx: ContextoEconomia): Cents {
  return soma(composicaoEconomia(economia, ctx).map((x) => x.valor))
}

/**
 * Contas com o valor que pesa no mês: nas contas a prazo, a parcela no lugar do valor total. As
 * que ainda não começaram ou já foram quitadas e as pontuais de outros meses ficam de fora.
 */
export function contasDoMes(contas: ContaFixa[], mes: Mes): ContaFixa[] {
  return contas.map((c) => ({ ...c, valor: valorNoMes(c, mes) })).filter((c) => ehMensal(c) || c.valor > 0)
}

/** Σ das contas do mês que nenhuma economia paga (as demais já estão nos aportes). */
export function contasAvulsas(contasNoMes: ContaFixa[]): Cents {
  return soma(contasNoMes.filter((c) => c.economiaDestinoId === null).map((c) => c.valor))
}

/**
 * Quanto sobra = receitas − contas − dinheiro guardado. Os aportes já incluem as contas pagas pelas
 * economias, então só as contas avulsas são descontadas à parte.
 */
export function quantoSobra(receitas: ReceitaFixa[], aportes: Cents[], avulsas: Cents = 0): Cents {
  return totalReceitasFixas(receitas) - soma(aportes) - avulsas
}

export interface DadosOrcamento extends ContextoEconomia {
  receitas: ReceitaFixa[]
  economias: Economia[]
  bancos: Banco[]
  multiplicadorReserva: number
  /** Mês de referência das parcelas das contas a prazo. */
  mes: Mes
}

export function resumoOrcamento(d: DadosOrcamento): ResumoOrcamento {
  const bancoPorId = new Map(d.bancos.map((b) => [b.id, b]))
  const contas = contasDoMes(d.contas, d.mes)
  const ctx: ContextoEconomia = { contas, transporte: d.transporte }
  const economias: EconomiaComValor[] = d.economias.map((c) => ({
    ...c,
    valor: valorEconomia(c, ctx),
    contaIds: d.contas.filter((x) => x.economiaDestinoId === c.id).map((x) => x.id),
    composicao: composicaoEconomia(c, ctx),
    calculada: c.incluirTransporte || d.contas.some((x) => x.economiaDestinoId === c.id),
    bancoNome: bancoPorId.get(c.bancoId)?.nome ?? '',
    bancoCor: corDoBanco(bancoPorId.get(c.bancoId) ?? { nome: '', cor: null })
  }))
  const aportes = economias.map((c) => c.valor)
  const avulsas = contasAvulsas(contas)
  return {
    mes: d.mes,
    totalContasFixas: totalContasFixas(contas),
    totalReceitasFixas: totalReceitasFixas(d.receitas),
    salarioLiquido: salarioLiquido(d.receitas, contas),
    metaReserva: metaReserva(contas, d.multiplicadorReserva),
    maiorGastoTransporte: maiorGastoTransporte(d.transporte),
    economias,
    totalAportes: soma(aportes),
    contasAvulsas: avulsas,
    quantoSobra: quantoSobra(d.receitas, aportes, avulsas)
  }
}

export interface Periodo {
  de?: Mes | null
  ate?: Mes | null
}

/** O mês está dentro do período (limites inclusivos; limite ausente = sem limite). */
export function noPeriodo(mes: Mes, p: Periodo = {}): boolean {
  return (!p.de || mes >= p.de) && (!p.ate || mes <= p.ate)
}

/**
 * Saldos bancários: o "mês atual" é o mês mais recente com algum saldo lançado (até o fim do
 * período, se houver); o anterior é o mês lançado imediatamente antes dele, mesmo que fique
 * antes do início do período. Bancos sem saldo no mês contam como 0. Bancos inativos só
 * aparecem se tiverem saldo no mês atual. O histórico mostra só os meses do período.
 */
export function resumoSaldos(bancos: Banco[], todosSaldos: SaldoBancario[], periodo: Periodo = {}): ResumoSaldos {
  const saldos = todosSaldos.filter((s) => !periodo.ate || s.mes <= periodo.ate)
  const meses = [...new Set(saldos.map((s) => s.mes))].sort()
  const totalDoMes = (mes: Mes): Cents => soma(saldos.filter((s) => s.mes === mes).map((s) => s.saldo))
  const historico = meses.filter((mes) => noPeriodo(mes, periodo)).map((mes) => ({ mes, total: totalDoMes(mes) }))
  const mesAtual = meses.at(-1) ?? null
  const mesAnterior = meses.length > 1 ? meses[meses.length - 2] : null

  const porBanco = bancos
    .map((b) => {
      const s = saldos.find((x) => x.bancoId === b.id && x.mes === mesAtual)
      return { banco: b, saldo: s?.saldo ?? 0, temSaldo: s !== undefined }
    })
    .filter((x) => x.banco.ativo || x.temSaldo)
    .map((x) => ({ bancoId: x.banco.id, bancoNome: x.banco.nome, saldo: x.saldo }))

  const totalAtual = mesAtual ? totalDoMes(mesAtual) : 0
  const totalAnterior = mesAnterior ? totalDoMes(mesAnterior) : null
  return {
    mesAtual,
    mesAnterior,
    porBanco,
    totalAtual,
    totalAnterior,
    evolucao: totalAnterior === null ? null : totalAtual - totalAnterior,
    historico
  }
}
