import { describe, expect, it } from 'vitest'
import {
  composicaoEconomia,
  maiorGastoTransporte,
  noPeriodo,
  metaReserva,
  quantoSobra,
  resumoOrcamento,
  resumoSaldos,
  salarioLiquido,
  totalContasFixas,
  valorContasAVista,
  valorFaturaCartao
} from '../src/main/services/calculos'
import type { Banco, Economia, Categoria, ContaFixa, ReceitaFixa, SaldoBancario, TransporteMes } from '@shared/types'

// ---- Fixture -------------------------------------------------------------
const categorias: Categoria[] = [
  { id: 1, nome: 'Assinatura', tipo: 'assinatura' },
  { id: 2, nome: 'À vista', tipo: 'a_vista' }
]
const ASS = 1
const AV = 2
const ECONOMIA_CONTAS_A_VISTA = 5

let nextId = 1
const conta = (descricao: string, categoriaId: number, valor: number, economiaDestinoId: number | null = null): ContaFixa => ({
  id: nextId++,
  descricao,
  categoriaId,
  valor,
  economiaDestinoId
})

const contas: ContaFixa[] = [
  conta('Google Drive', ASS, 450),
  conta('Parcela financiamento', AV, 85500, ECONOMIA_CONTAS_A_VISTA),
  conta('INSS', AV, 9000, ECONOMIA_CONTAS_A_VISTA),
  conta('Claro', ASS, 3999),
  conta('Meli+', ASS, 990),
  conta('Passagens', AV, 5200, ECONOMIA_CONTAS_A_VISTA),
  conta('Amortização', AV, 63000),
  conta('Youtube Premium', ASS, 1690),
  conta('Claude Code', ASS, 11800)
]

const receitas: ReceitaFixa[] = [
  { id: 1, descricao: 'Salário', valor: 322700 },
  { id: 2, descricao: 'Aluguel', valor: 63000 }
]

const transporteBruto: [string, number, number][] = [
  ['2026-03', 14937, 7200],
  ['2026-04', 0, 13786],
  ['2026-05', 8467, 24591],
  ['2026-06', 0, 19597],
  ['2026-07', 0, 36376],
  ['2026-08', 11874, 20003],
  ['2026-09', 5348, 24998],
  ['2026-10', 2845, 41308],
  ['2026-11', 12330, 25771]
]
const transporte: TransporteMes[] = transporteBruto.flatMap(([mes, uber, noventaENove], i) => [
  { id: i * 2 + 1, mes, app: 'Uber', valor: uber },
  { id: i * 2 + 2, mes, app: '99', valor: noventaENove }
])

const bancos: Banco[] = [
  { id: 1, nome: 'Nubank', ativo: true, cor: null },
  { id: 2, nome: 'Caixa Econômica', ativo: true, cor: null },
  { id: 3, nome: 'Mercado Pago', ativo: true, cor: '#123456' },
  { id: 4, nome: 'Banco do Brasil', ativo: true, cor: null }
]

const economia = (id: number, bancoId: number, nome: string, extra: Partial<Economia>): Economia => ({
  id,
  bancoId,
  destino: 'caixinha',
  nome,
  percentualCdi: 100,
  observacoes: '',
  tipoValor: 'fixo',
  regraCalculo: null,
  valorFixo: 0,
  ...extra
})

const economias: Economia[] = [
  economia(1, 3, 'Fatura cartão', { tipoValor: 'calculado', regraCalculo: 'fatura_cartao', valorFixo: null }),
  economia(2, 1, 'Emergência', { valorFixo: 0 }),
  economia(3, 1, 'Carro', { valorFixo: 0 }),
  economia(4, 1, 'Reserva', { valorFixo: 100000 }),
  economia(ECONOMIA_CONTAS_A_VISTA, 3, 'Contas à vista', { tipoValor: 'calculado', regraCalculo: 'contas_a_vista', valorFixo: null }),
  economia(6, 1, 'IPTU', { valorFixo: 20000 }),
  economia(7, 1, 'Dívidas cartão', { valorFixo: 27799 })
]

const ctx = { contas, categorias, transporte }

// ---- Testes ---------------------------------------------------------------
describe('orçamento', () => {
  it('soma todas as contas fixas, sem exclusões', () => {
    expect(totalContasFixas(contas)).toBe(181629)
  })

  it('salário líquido = todas as receitas − todas as contas fixas', () => {
    expect(salarioLiquido(receitas, contas)).toBe(385700 - 181629)
  })

  it('meta da reserva = multiplicador × contas fixas', () => {
    expect(metaReserva(contas, 6)).toBe(1089774)
  })

  it('maior gasto mensal com transporte soma os aplicativos do mês', () => {
    expect(maiorGastoTransporte(transporte)).toBe(44153) // out/2026
    expect(maiorGastoTransporte([])).toBe(0)
  })

  it('fatura cartão = assinaturas + maior transporte', () => {
    expect(valorFaturaCartao(ctx)).toBe(18929 + 44153)
  })

  it('contas à vista = contas À vista vinculadas à economia', () => {
    expect(valorContasAVista(ECONOMIA_CONTAS_A_VISTA, ctx)).toBe(99700)
    expect(valorContasAVista(999, ctx)).toBe(0)
  })

  it('composição das economias calculadas soma o valor da economia', () => {
    const fatura = composicaoEconomia(economias[0], ctx)!
    expect(fatura.map((x) => x.descricao)).toEqual(['Google Drive', 'Claro', 'Meli+', 'Youtube Premium', 'Claude Code', 'Transporte por aplicativo (maior mês)'])
    expect(fatura.at(-1)).toMatchObject({ valor: 44153, mes: '2026-10' })
    expect(fatura.reduce((s, x) => s + x.valor, 0)).toBe(valorFaturaCartao(ctx))

    const aVista = composicaoEconomia(economias[4], ctx)!
    expect(aVista.map((x) => x.descricao)).toEqual(['Parcela financiamento', 'INSS', 'Passagens'])
    expect(aVista.reduce((s, x) => s + x.valor, 0)).toBe(99700)

    expect(composicaoEconomia(economias[3], ctx)).toBeNull() // valor fixo
    expect(composicaoEconomia(economias[0], { ...ctx, transporte: [] })!.map((x) => x.descricao)).not.toContain('Transporte por aplicativo (maior mês)')
  })

  it('quanto sobra = receitas − aportes', () => {
    expect(quantoSobra(receitas, [100, 200])).toBe(385700 - 300)
  })

  it('resumo completo', () => {
    const r = resumoOrcamento({ ...ctx, receitas, economias, bancos, multiplicadorReserva: 6 })
    expect(r.economias.map((c) => c.valor)).toEqual([63082, 0, 0, 100000, 99700, 20000, 27799])
    expect(r.economias[0].bancoNome).toBe('Mercado Pago')
    expect(r.economias[0].bancoCor).toBe('#123456') // cor escolhida
    expect(r.economias[1].bancoCor).toBe('#820ad1') // Nubank sem cor: cor da marca
    expect(r.totalAportes).toBe(310581)
    expect(r.quantoSobra).toBe(385700 - 310581)
    expect(r.salarioLiquido).toBe(204071)
  })
})

describe('saldos bancários', () => {
  const s = (bancoId: number, mes: string, saldo: number, id: number): SaldoBancario => ({ id, bancoId, mes, saldo })
  const saldos: SaldoBancario[] = [
    s(1, '2026-08', 0, 1),
    s(2, '2026-08', 1414847, 2),
    s(3, '2026-08', 3856, 3),
    s(4, '2026-08', 0, 4),
    s(1, '2026-09', 1329059, 5),
    s(2, '2026-09', 74840, 6),
    s(3, '2026-09', 9227, 7),
    s(4, '2026-09', 0, 8),
    s(1, '2026-10', 1362334, 9),
    s(2, '2026-10', 274, 10),
    s(3, '2026-10', 9266, 11)
    // Banco do Brasil sem lançamento em out/2026 → conta como 0
  ]

  it('usa o mês mais recente como saldo atual e calcula a evolução', () => {
    const r = resumoSaldos(bancos, saldos)
    expect(r.mesAtual).toBe('2026-10')
    expect(r.mesAnterior).toBe('2026-09')
    expect(r.totalAtual).toBe(1371874)
    expect(r.totalAnterior).toBe(1413126)
    expect(r.evolucao).toBe(-41252)
    expect(r.porBanco.map((b) => b.saldo)).toEqual([1362334, 274, 9266, 0])
    expect(r.historico.map((h) => h.total)).toEqual([1418703, 1413126, 1371874])
  })

  it('sem lançamentos', () => {
    const r = resumoSaldos(bancos, [])
    expect(r.mesAtual).toBeNull()
    expect(r.totalAtual).toBe(0)
    expect(r.evolucao).toBeNull()
  })

  it('período: saldo atual é o último mês até o fim do período, histórico só dentro dele', () => {
    const r = resumoSaldos(bancos, saldos, { de: '2026-09', ate: '2026-09' })
    expect(r.mesAtual).toBe('2026-09')
    expect(r.mesAnterior).toBe('2026-08') // anterior pode ficar antes do início do período
    expect(r.evolucao).toBe(1413126 - 1418703)
    expect(r.historico.map((h) => h.mes)).toEqual(['2026-09'])
    expect(r.porBanco.map((b) => b.saldo)).toEqual([1329059, 74840, 9227, 0])
  })

  it('período sem limites equivale a sem filtro', () => {
    expect(resumoSaldos(bancos, saldos, {})).toEqual(resumoSaldos(bancos, saldos))
    expect(noPeriodo('2026-05', {})).toBe(true)
    expect(noPeriodo('2026-05', { de: '2026-06' })).toBe(false)
    expect(noPeriodo('2026-05', { ate: '2026-05' })).toBe(true)
  })

  it('banco inativo sem saldo no mês atual não aparece', () => {
    const r = resumoSaldos([...bancos.slice(0, 3), { ...bancos[3], ativo: false }], saldos)
    expect(r.porBanco).toHaveLength(3)
  })
})
