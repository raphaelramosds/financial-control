import type { Cents } from '@shared/money'
import { dataNoMes, mesLabel, type Mes } from '@shared/month'
import { ehAPrazo, ehPontual, numeroParcela, valorNoMes, valorParcela } from '@shared/parcelas'
import type { ContaFixa, EconomiaComValor } from '@shared/types'

export const DESTINO_LABEL: Record<EconomiaComValor['destino'], string> = { caixinha: 'Caixinha', conta: 'Na conta' }

/** Junta os detalhes de uma linha, pulando os que não existem. */
export const detalhes = (...partes: (string | null | false | undefined)[]): string => partes.filter(Boolean).join(' · ')

export const plural = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`

/**
 * Data do vencimento no mês, "05/01/2027"; em meses curtos, o dia 31 vira o último. As contas que ainda vão começar e as
 * pontuais mostram a data delas; as quitadas e as sem dia informado, nenhuma.
 */
export function vencimentoLabel(c: ContaFixa, mes: Mes): string | null {
  if (c.diaVencimento === null || (ehAPrazo(c) && quitada(c, mes))) return null
  const doMes = c.mesInicio !== null && (ehPontual(c) || c.mesInicio > mes) ? c.mesInicio : mes
  return dataNoMes(doMes, c.diaVencimento).split('-').reverse().join('/')
}

/** "Todo mês", "Parcela 3 de 10", "Começa em jan/2027", "Quitada", "Pontual" ou, nos outros meses, "Só em jan/2027". */
export function repeticao(c: ContaFixa, mes: Mes): string {
  if (ehPontual(c)) return c.mesInicio === mes ? 'Pontual' : `Só em ${mesLabel(c.mesInicio)}`
  if (!ehAPrazo(c)) return 'Todo mês'
  const n = numeroParcela(c, mes)
  if (n < 1) return `Começa em ${mesLabel(c.mesInicio)}`
  return n > c.parcelas ? 'Quitada' : `Parcela ${n} de ${c.parcelas}`
}

/** Não será mais cobrada: as parcelas acabaram ou o mês da pontual já passou. */
export const quitada = (c: ContaFixa, mes: Mes): boolean => (ehPontual(c) ? mes > c.mesInicio : ehAPrazo(c) && numeroParcela(c, mes) > c.parcelas)

/** A conta é cobrada no mês (as parceladas, só durante as parcelas; as pontuais, só no mês delas). */
export const cobradaNoMes = (c: ContaFixa, mes: Mes): boolean => (ehPontual(c) ? c.mesInicio === mes : !ehAPrazo(c) || (numeroParcela(c, mes) >= 1 && !quitada(c, mes)))

/** Valor para as listas: o do mês ou, fora do prazo, o da primeira parcela. O da pontual é sempre o mesmo. */
export const valorMensal = (c: ContaFixa, mes: Mes): Cents =>
  ehPontual(c) ? c.valor : ehAPrazo(c) && !cobradaNoMes(c, mes) ? valorParcela(c.valor, c.parcelas) : valorNoMes(c, mes)

/** Pelo dia do vencimento; as contas sem dia ficam no fim. */
export const porVencimento = (contas: ContaFixa[]): ContaFixa[] =>
  [...contas].sort((a, b) => (a.diaVencimento ?? 99) - (b.diaVencimento ?? 99) || a.descricao.localeCompare(b.descricao))
