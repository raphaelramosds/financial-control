/**
 * Regras de negócio do controle financeiro. Funções puras: recebem os dados e devolvem
 * os valores calculados, sem acesso a banco. Valores sempre em centavos.
 */
import { corDoBanco } from '@shared/cores'
import type { Cents } from '@shared/money'
import type { Mes } from '@shared/month'
import type {
  Banco,
  Economia,
  EconomiaComValor,
  Categoria,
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

/** Meta da reserva de emergência = multiplicador × Σ contas fixas. */
export function metaReserva(contas: ContaFixa[], multiplicador: number): Cents {
  return Math.round(multiplicador * totalContasFixas(contas))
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
  categorias: Categoria[]
  transporte: TransporteMes[]
}

function contasDoTipo(ctx: ContextoEconomia, tipo: Categoria['tipo']): ContaFixa[] {
  const ids = new Set(ctx.categorias.filter((c) => c.tipo === tipo).map((c) => c.id))
  return ctx.contas.filter((c) => ids.has(c.categoriaId))
}

/** Economia "Fatura cartão" = Σ contas fixas da categoria Assinatura + maior gasto mensal com transporte. */
export function valorFaturaCartao(ctx: ContextoEconomia): Cents {
  return totalContasFixas(contasDoTipo(ctx, 'assinatura')) + maiorGastoTransporte(ctx.transporte)
}

/** Economia "Contas à vista" = Σ contas fixas À vista vinculadas a essa economia. */
export function valorContasAVista(economiaId: number, ctx: ContextoEconomia): Cents {
  return totalContasFixas(contasDoTipo(ctx, 'a_vista').filter((c) => c.economiaDestinoId === economiaId))
}

export function valorEconomia(economia: Economia, ctx: ContextoEconomia): Cents {
  if (economia.tipoValor === 'fixo') return economia.valorFixo ?? 0
  switch (economia.regraCalculo) {
    case 'fatura_cartao':
      return valorFaturaCartao(ctx)
    case 'contas_a_vista':
      return valorContasAVista(economia.id, ctx)
    default:
      return 0
  }
}

/**
 * O que compõe o valor de uma economia calculada, item a item (a soma dos itens é o valor da
 * economia). Economias de valor fixo não têm composição (null).
 */
export function composicaoEconomia(economia: Economia, ctx: ContextoEconomia): ItemComposicao[] | null {
  if (economia.tipoValor === 'fixo') return null
  const daConta = (c: ContaFixa): ItemComposicao => ({ descricao: c.descricao, valor: c.valor })
  switch (economia.regraCalculo) {
    case 'fatura_cartao': {
      const itens = contasDoTipo(ctx, 'assinatura').map(daConta)
      const maior = transportePorMes(ctx.transporte).reduce<{ mes: Mes; total: Cents } | null>((m, x) => (!m || x.total > m.total ? x : m), null)
      if (maior && maior.total > 0) itens.push({ descricao: 'Transporte por aplicativo (maior mês)', valor: maior.total, mes: maior.mes })
      return itens
    }
    case 'contas_a_vista':
      return contasDoTipo(ctx, 'a_vista')
        .filter((c) => c.economiaDestinoId === economia.id)
        .map(daConta)
    default:
      return []
  }
}

/** Quanto sobra = Σ receitas fixas − Σ aportes nas economias. */
export function quantoSobra(receitas: ReceitaFixa[], aportes: Cents[]): Cents {
  return totalReceitasFixas(receitas) - soma(aportes)
}

export interface DadosOrcamento extends ContextoEconomia {
  receitas: ReceitaFixa[]
  economias: Economia[]
  bancos: Banco[]
  multiplicadorReserva: number
}

export function resumoOrcamento(d: DadosOrcamento): ResumoOrcamento {
  const bancoPorId = new Map(d.bancos.map((b) => [b.id, b]))
  const economias: EconomiaComValor[] = d.economias.map((c) => ({
    ...c,
    valor: valorEconomia(c, d),
    composicao: composicaoEconomia(c, d),
    bancoNome: bancoPorId.get(c.bancoId)?.nome ?? '',
    bancoCor: corDoBanco(bancoPorId.get(c.bancoId) ?? { nome: '', cor: null })
  }))
  const aportes = economias.map((c) => c.valor)
  return {
    totalContasFixas: totalContasFixas(d.contas),
    totalReceitasFixas: totalReceitasFixas(d.receitas),
    salarioLiquido: salarioLiquido(d.receitas, d.contas),
    metaReserva: metaReserva(d.contas, d.multiplicadorReserva),
    maiorGastoTransporte: maiorGastoTransporte(d.transporte),
    economias,
    totalAportes: soma(aportes),
    quantoSobra: quantoSobra(d.receitas, aportes)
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
