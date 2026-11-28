import { describe, expect, it } from 'vitest'
import { centsToInput, formatBRL, parseToCents } from '@shared/money'
import { mesAnterior, proximoMes } from '@shared/month'

describe('parseToCents', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['1234.56', 123456],
    ['1,234.56', 123456],
    ['R$ 10', 1000],
    ['0,5', 50],
    ['1.234', 123400],
    ['12.5', 1250],
    ['-3,20', -320],
    ['4,555', 456]
  ])('%s -> %i', (input, esperado) => {
    expect(parseToCents(input)).toBe(esperado)
  })

  it.each(['', 'abc', '1,2,3', '1..2'])('inválido: %s', (input) => {
    expect(parseToCents(input)).toBeNull()
  })
})

describe('formatação', () => {
  it('formata em reais', () => {
    expect(formatBRL(123456).replace(/\s/g, ' ')).toBe('R$ 1.234,56')
    expect(centsToInput(123456)).toBe('1.234,56')
  })
})

describe('meses', () => {
  it('avança e volta virando o ano', () => {
    expect(proximoMes('2026-12')).toBe('2027-01')
    expect(mesAnterior('2026-01')).toBe('2025-12')
  })
})
