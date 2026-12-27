import type { Cents } from '@shared/money'
import { mesLabel, type Mes } from '@shared/month'
import { ehAPrazo, numeroParcela, valorNoMes, valorParcela } from '@shared/parcelas'
import type { ContaFixa, EconomiaComValor } from '@shared/types'

export const DESTINO_LABEL: Record<EconomiaComValor['destino'], string> = { caixinha: 'Caixinha', conta: 'Na conta' }

/** Junta os detalhes de uma linha, pulando os que não existem. */
export const detalhes = (...partes: (string | null | false | undefined)[]): string => partes.filter(Boolean).join(' · ')

export const plural = (n: number, um: string, varios: string): string => `${n} ${n === 1 ? um : varios}`

export const diaLabel = (c: ContaFixa): string | null => (c.diaVencimento === null ? null : `Dia ${String(c.diaVencimento).padStart(2, '0')}`)

/** "Todo mês", "Parcela 3 de 10", "Começa em jan/2027" ou "Quitada". */
export function repeticao(c: ContaFixa, mes: Mes): string {
  if (!ehAPrazo(c)) return 'Todo mês'
  const n = numeroParcela(c, mes)
  if (n < 1) return `Começa em ${mesLabel(c.mesInicio)}`
  return n > c.parcelas ? 'Quitada' : `Parcela ${n} de ${c.parcelas}`
}

export const quitada = (c: ContaFixa, mes: Mes): boolean => ehAPrazo(c) && numeroParcela(c, mes) > c.parcelas

/** A conta é cobrada no mês (as parceladas, só durante as parcelas). */
export const cobradaNoMes = (c: ContaFixa, mes: Mes): boolean => !ehAPrazo(c) || (numeroParcela(c, mes) >= 1 && !quitada(c, mes))

/** Valor mensal para as listas: o do mês ou, fora do prazo, o da primeira parcela. */
export const valorMensal = (c: ContaFixa, mes: Mes): Cents => (ehAPrazo(c) && !cobradaNoMes(c, mes) ? valorParcela(c.valor, c.parcelas) : valorNoMes(c, mes))

/** Pelo dia do vencimento; as contas sem dia ficam no fim. */
export const porVencimento = (contas: ContaFixa[]): ContaFixa[] =>
  [...contas].sort((a, b) => (a.diaVencimento ?? 99) - (b.diaVencimento ?? 99) || a.descricao.localeCompare(b.descricao))
