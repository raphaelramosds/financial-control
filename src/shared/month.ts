/** Meses são representados como 'YYYY-MM'. */
export type Mes = string

export const MES_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/

const NOMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

export function mesLabel(mes: Mes): string {
  const [y, m] = mes.split('-')
  return `${NOMES[Number(m) - 1]}/${y}`
}

export function mesAtual(date = new Date()): Mes {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

/** Data 'YYYY-MM-DD' do dia no mês; se o mês é mais curto, o último dia dele (31 em fevereiro = 28 ou 29). */
export function dataNoMes(mes: Mes, dia: number): string {
  const [y, m] = mes.split('-').map(Number)
  return `${mes}-${String(Math.min(dia, new Date(y, m, 0).getDate())).padStart(2, '0')}`
}

export function proximoMes(mes: Mes): Mes {
  const [y, m] = mes.split('-').map(Number)
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}

export function mesAnterior(mes: Mes): Mes {
  const [y, m] = mes.split('-').map(Number)
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}
