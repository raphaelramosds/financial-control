import { MES_REGEX } from '@shared/month'

/** 'YYYY-MM-DD' de um dia que existe. */
export function dataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !MES_REGEX.test(data.slice(0, 7))) return false
  const [ano, mes, dia] = data.split('-').map(Number)
  return dia >= 1 && dia <= new Date(ano, mes, 0).getDate()
}
