/** Valores monetários são sempre inteiros em centavos. */
export type Cents = number

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export function formatBRL(cents: Cents): string {
  return brl.format(cents / 100)
}

/** Formata centavos para edição em campo de texto: 123456 -> "1.234,56". */
export function centsToInput(cents: Cents): string {
  return (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Limite de dígitos da máscara (até R$ 99.999.999.999,99). */
const MAX_DIGITOS = 13

/**
 * Máscara de moeda: interpreta o texto do campo como dígitos que entram pela direita
 * ("1" -> 0,01; "1234" -> 12,34). Com `allowNegative`, cada "-" digitado inverte o sinal.
 * Retorna null quando não há dígitos (campo vazio).
 */
export function mascaraMoeda(texto: string, allowNegative = false): Cents | null {
  const digitos = texto.replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(-MAX_DIGITOS)
  if (digitos === '') return null
  const negativo = allowNegative && (texto.match(/-/g)?.length ?? 0) % 2 === 1
  const cents = Number(digitos)
  return negativo && cents !== 0 ? -cents : cents
}

/** Texto exibido no campo com máscara: 123456 -> "1.234,56"; -320 -> "-3,20". */
export function formatarMascara(cents: Cents | null): string {
  if (cents === null) return ''
  return (cents < 0 ? '-' : '') + centsToInput(Math.abs(cents))
}

/**
 * Converte texto digitado para centavos. Aceita "1.234,56", "1234,56", "1234.56", "R$ 10".
 * Retorna null quando não é um número válido.
 */
export function parseToCents(input: string): Cents | null {
  let s = input.replace(/R\$|\s/g, '').trim()
  if (s === '') return null
  const negative = s.startsWith('-')
  if (negative) s = s.slice(1)
  if (/[.,]{2}|^[.,]|[.,]$/.test(s)) return null
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  if (lastComma > lastDot) {
    // vírgula é o separador decimal
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (lastDot > lastComma && lastComma !== -1) {
    // ponto é o separador decimal, vírgula de milhar
    s = s.replace(/,/g, '')
  } else if (lastComma === -1 && lastDot !== -1) {
    // só pontos: "1.234" (milhar) ou "12.5" (decimal)
    const parts = s.split('.')
    const isThousands = parts.length > 2 || parts[parts.length - 1].length === 3
    if (isThousands) s = s.replace(/\./g, '')
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null
  const [int, frac = ''] = s.split('.')
  const cents = Number(int) * 100 + Number((frac + '00').slice(0, 2)) + (Number(frac[2] ?? 0) >= 5 ? 1 : 0)
  return negative ? -cents : cents
}
