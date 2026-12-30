import type { Cents } from './money'
import { dataNoMes, mesAtual, proximoMes, type Mes } from './month'
import type { ContaFixa } from './types'

/**
 * Contas a prazo: `valor` é o total da compra, dividido em `parcelas` mensais a partir de
 * `mesInicio`. Contas pontuais (só `mesInicio`): `valor` é cobrado uma vez, naquele mês. Nas demais
 * (`parcelas` e `mesInicio` null), `valor` é o valor cobrado todo mês.
 */
export interface ContaAPrazo extends ContaFixa {
  parcelas: number
  mesInicio: Mes
}

export const ehAPrazo = (c: ContaFixa): c is ContaAPrazo => c.parcelas !== null && c.mesInicio !== null

export interface ContaPontual extends ContaFixa {
  parcelas: null
  mesInicio: Mes
}

export const ehPontual = (c: ContaFixa): c is ContaPontual => c.parcelas === null && c.mesInicio !== null

/** Cobrada todo mês, sem data para acabar. */
export const ehMensal = (c: ContaFixa): boolean => c.mesInicio === null

/** Valor da parcela `numero` (1 = primeira). Os centavos que sobram da divisão vão nas primeiras parcelas. */
export function valorParcela(total: Cents, parcelas: number, numero = 1): Cents {
  return Math.floor(total / parcelas) + (numero <= total % parcelas ? 1 : 0)
}

/** Total a gravar quando a pessoa informa o valor da parcela. Se nada mudou, mantém o total original, que pode não ser múltiplo exato. */
export function totalDasParcelas(parcela: Cents, parcelas: number, anterior: ContaFixa | null = null): Cents {
  const igual = anterior !== null && ehAPrazo(anterior) && anterior.parcelas === parcelas && valorParcela(anterior.valor, parcelas) === parcela
  return igual ? anterior.valor : parcela * parcelas
}

/** Número sequencial do mês, para contar quantos há entre dois. */
export const indiceMes = (mes: Mes): number => {
  const [y, m] = mes.split('-').map(Number)
  return y * 12 + m - 1
}

/** Número da parcela no mês: menor que 1 antes de começar, maior que `parcelas` depois de quitada. */
export const numeroParcela = (c: ContaAPrazo, mes: Mes): number => indiceMes(mes) - indiceMes(c.mesInicio) + 1

/** Quanto a conta pesa no mês: a parcela do mês (0 fora do prazo), o valor da pontual (0 nos outros meses) ou, nas demais contas, o valor mensal. */
export function valorNoMes(c: ContaFixa, mes: Mes): Cents {
  if (ehPontual(c)) return c.mesInicio === mes ? c.valor : 0
  if (!ehAPrazo(c)) return c.valor
  const n = numeroParcela(c, mes)
  return n >= 1 && n <= c.parcelas ? valorParcela(c.valor, c.parcelas, n) : 0
}

/** Andamento em texto: "3/12", "começa em jan/2027", "quitada" ou "pontual"; null nas contas de todo mês. */
export function andamentoParcelas(c: ContaFixa, mes: Mes, rotuloMes: (mes: Mes) => string): string | null {
  if (ehPontual(c)) return 'pontual'
  if (!ehAPrazo(c)) return null
  const n = numeroParcela(c, mes)
  if (n < 1) return `começa em ${rotuloMes(c.mesInicio)}`
  return n > c.parcelas ? 'quitada' : `${n}/${c.parcelas}`
}

export interface ParcelasDoMes {
  mes: Mes
  total: Cents
  /** Parcelas cobradas no mês. */
  itens: { contaId: number; descricao: string; numero: number; parcelas: number; valor: Cents }[]
}

/** Parcelas de todas as contas a prazo, da primeira à última, com os meses sem parcela no meio zerados. */
export function parcelasPorMes(contas: ContaFixa[]): ParcelasDoMes[] {
  const meses = new Map<Mes, ParcelasDoMes>()
  for (const c of contas.filter(ehAPrazo)) {
    let mes = c.mesInicio
    for (let numero = 1; numero <= c.parcelas; numero++, mes = proximoMes(mes)) {
      const m = meses.get(mes) ?? { mes, total: 0, itens: [] }
      const valor = valorParcela(c.valor, c.parcelas, numero)
      m.total += valor
      m.itens.push({ contaId: c.id, descricao: c.descricao, numero, parcelas: c.parcelas, valor })
      meses.set(mes, m)
    }
  }
  if (meses.size === 0) return []
  const ordenados = [...meses.keys()].sort()
  const ultimo = ordenados[ordenados.length - 1]
  const lista: ParcelasDoMes[] = []
  for (let mes = ordenados[0]; mes <= ultimo; mes = proximoMes(mes)) lista.push(meses.get(mes) ?? { mes, total: 0, itens: [] })
  return lista
}

export type SituacaoConta = 'paga' | 'a_vencer' | 'vence_em_breve' | 'vencida'

/** Dias antes do vencimento em que a conta não paga passa a pedir atenção. */
const DIAS_DE_ALERTA = 2

/** Situação da conta no mês. No dia do vencimento ela já conta como vencida; sem o dia, vence no fim do mês. */
export function situacaoConta(c: ContaFixa, mes: Mes, paga: boolean, hoje = new Date()): SituacaoConta {
  if (paga) return 'paga'
  const emDias = (dias: number): string => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + dias)
    return dataNoMes(mesAtual(d), d.getDate())
  }
  const vencimento = dataNoMes(mes, c.diaVencimento ?? 31)
  if (vencimento <= emDias(0)) return 'vencida'
  return vencimento <= emDias(DIAS_DE_ALERTA) ? 'vence_em_breve' : 'a_vencer'
}
