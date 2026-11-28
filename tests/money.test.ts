import { describe, expect, it } from 'vitest'
import { centsToInput, formatarMascara, formatBRL, mascaraMoeda, parseToCents } from '@shared/money'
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

describe('máscara de moeda', () => {
  it('dígitos entram pela direita', () => {
    const passos = ['1', '0,012', '0,123', '1,234'].map((t) => formatarMascara(mascaraMoeda(t)))
    expect(passos).toEqual(['0,01', '0,12', '1,23', '12,34'])
    expect(formatarMascara(mascaraMoeda('12.345,678'))).toBe('123.456,78')
  })

  it('apagar dígitos volta casas e campo vazio vira null', () => {
    expect(mascaraMoeda('12,3')).toBe(123) // backspace em "12,34"
    expect(mascaraMoeda('')).toBeNull()
    expect(mascaraMoeda('R$ ,')).toBeNull()
    expect(formatarMascara(null)).toBe('')
  })

  it('ignora zeros à esquerda e letras', () => {
    expect(mascaraMoeda('0,005')).toBe(5)
    expect(mascaraMoeda('0,00')).toBe(0)
    expect(mascaraMoeda('a1b2')).toBe(12)
  })

  it('sinal negativo só quando permitido, "-" alterna', () => {
    expect(mascaraMoeda('-3,20')).toBe(320)
    expect(mascaraMoeda('-3,20', true)).toBe(-320)
    expect(mascaraMoeda('--3,20', true)).toBe(320)
    expect(formatarMascara(-320)).toBe('-3,20')
  })

  it('limita a 13 dígitos', () => {
    expect(mascaraMoeda('9'.repeat(20))).toBe(9999999999999)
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
