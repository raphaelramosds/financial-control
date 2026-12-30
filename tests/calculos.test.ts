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
  valorEconomia
} from '../src/core/services/calculos'
import { cobradaNoMes, quitada, repeticao, valorMensal } from '../src/renderer/src/lib/contas'
import { andamentoParcelas, parcelasPorMes, situacaoConta, totalDasParcelas, valorNoMes, valorParcela } from '@shared/parcelas'
import type { Banco, Economia, ContaFixa, ReceitaFixa, SaldoBancario, TransporteMes } from '@shared/types'

// ---- Fixture -------------------------------------------------------------
const ASS = 1
const AV = 2
const ECONOMIA_FATURA = 1
const ECONOMIA_CONTAS_A_VISTA = 5

let nextId = 1
const conta = (descricao: string, categoriaId: number, valor: number, economiaDestinoId: number | null = null): ContaFixa => ({
  id: nextId++,
  descricao,
  categoriaId,
  valor,
  economiaDestinoId,
  parcelas: null,
  mesInicio: null,
  diaVencimento: null
})

const contas: ContaFixa[] = [
  conta('Google Drive', ASS, 450, ECONOMIA_FATURA),
  conta('Parcela financiamento', AV, 85500, ECONOMIA_CONTAS_A_VISTA),
  conta('INSS', AV, 9000, ECONOMIA_CONTAS_A_VISTA),
  conta('Claro', ASS, 3999, ECONOMIA_FATURA),
  conta('Meli+', ASS, 990, ECONOMIA_FATURA),
  conta('Passagens', AV, 5200, ECONOMIA_CONTAS_A_VISTA),
  conta('Amortização', AV, 63000),
  conta('Youtube Premium', ASS, 1690, ECONOMIA_FATURA),
  conta('Claude Code', ASS, 11800, ECONOMIA_FATURA)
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
  incluirTransporte: false,
  valorFixo: 0,
  ...extra
})

const economias: Economia[] = [
  economia(ECONOMIA_FATURA, 3, 'Fatura cartão', { incluirTransporte: true, valorFixo: null }),
  economia(2, 1, 'Emergência', { valorFixo: 0 }),
  economia(3, 1, 'Carro', { valorFixo: 0 }),
  economia(4, 1, 'Reserva', { valorFixo: 100000 }),
  economia(ECONOMIA_CONTAS_A_VISTA, 3, 'Contas à vista', { valorFixo: null }),
  economia(6, 1, 'IPTU', { valorFixo: 20000 }),
  economia(7, 1, 'Dívidas cartão', { valorFixo: 27799 })
]

const ctx = { contas, transporte }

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

  it('valor da economia = contas incluídas + maior transporte (se marcado) + valor fixo', () => {
    expect(valorEconomia(economias[0], ctx)).toBe(18929 + 44153) // assinaturas + transporte
    expect(valorEconomia(economias[4], ctx)).toBe(99700) // contas à vista vinculadas
    expect(valorEconomia(economias[3], ctx)).toBe(100000) // só valor fixo
    expect(valorEconomia({ ...economias[4], incluirTransporte: true, valorFixo: 300 }, ctx)).toBe(99700 + 44153 + 300)
    expect(valorEconomia({ ...economias[4], id: 999 }, ctx)).toBe(0)
  })

  it('composição das economias soma o valor da economia', () => {
    const fatura = composicaoEconomia(economias[0], ctx)
    expect(fatura.map((x) => x.descricao)).toEqual(['Google Drive', 'Claro', 'Meli+', 'Youtube Premium', 'Claude Code', 'Transporte por aplicativo (maior mês)'])
    expect(fatura.at(-1)).toMatchObject({ valor: 44153, mes: '2026-10' })
    expect(fatura.reduce((s, x) => s + x.valor, 0)).toBe(valorEconomia(economias[0], ctx))

    const aVista = composicaoEconomia(economias[4], ctx)
    expect(aVista.map((x) => x.descricao)).toEqual(['Parcela financiamento', 'INSS', 'Passagens'])

    expect(composicaoEconomia(economias[3], ctx)).toEqual([{ descricao: 'Valor fixo', valor: 100000 }])
    expect(composicaoEconomia(economias[1], ctx)).toEqual([]) // valor fixo 0
    expect(composicaoEconomia(economias[0], { ...ctx, transporte: [] }).map((x) => x.descricao)).not.toContain('Transporte por aplicativo (maior mês)')
  })

  it('quanto sobra = receitas − aportes', () => {
    expect(quantoSobra(receitas, [100, 200])).toBe(385700 - 300)
  })

  it('resumo completo', () => {
    const r = resumoOrcamento({ ...ctx, receitas, economias, bancos, multiplicadorReserva: 6, mes: '2026-11' })
    expect(r.economias.map((c) => c.valor)).toEqual([63082, 0, 0, 100000, 99700, 20000, 27799])
    expect(r.economias[0].bancoNome).toBe('Mercado Pago')
    expect(r.economias[0].bancoCor).toBe('#123456') // cor escolhida
    expect(r.economias[1].bancoCor).toBe('#820ad1') // Nubank sem cor: cor da marca
    expect(r.totalAportes).toBe(310581)
    expect(r.contasAvulsas).toBe(63000) // Amortização, paga por fora das economias
    expect(r.quantoSobra).toBe(385700 - 310581 - 63000)
    expect(r.salarioLiquido).toBe(204071)
  })
})

describe('situação da conta no mês', () => {
  const conta = (diaVencimento: number | null): ContaFixa => ({ ...contas[0], diaVencimento })
  const em = (ano: number, mes: number, dia: number) => new Date(ano, mes - 1, dia, 23, 59)

  it('fica a vencer até a véspera e vence no dia', () => {
    expect(situacaoConta(conta(10), '2026-12', false, em(2026, 12, 7))).toBe('a_vencer')
    expect(situacaoConta(conta(10), '2026-12', false, em(2026, 12, 8))).toBe('vence_em_breve')
    expect(situacaoConta(conta(10), '2026-12', false, em(2026, 12, 9))).toBe('vence_em_breve')
    expect(situacaoConta(conta(10), '2026-12', true, em(2026, 12, 9))).toBe('paga')
    expect(situacaoConta(conta(2), '2027-01', false, em(2026, 12, 30))).toBe('a_vencer')
    expect(situacaoConta(conta(2), '2027-01', false, em(2026, 12, 31))).toBe('vence_em_breve')
    expect(situacaoConta(conta(10), '2026-12', false, em(2026, 12, 10))).toBe('vencida')
    expect(situacaoConta(conta(10), '2026-11', false, em(2026, 12, 1))).toBe('vencida')
    expect(situacaoConta(conta(10), '2027-01', false, em(2026, 12, 31))).toBe('a_vencer')
    expect(situacaoConta(conta(10), '2026-11', true, em(2026, 12, 1))).toBe('paga')
  })

  it('dia 31 (ou não informado) vence no último dia dos meses curtos', () => {
    for (const dia of [31, null]) {
      expect(situacaoConta(conta(dia), '2027-02', false, em(2027, 2, 27))).toBe('vence_em_breve')
      expect(situacaoConta(conta(dia), '2027-02', false, em(2027, 2, 28))).toBe('vencida')
      expect(situacaoConta(conta(dia), '2028-02', false, em(2028, 2, 28))).toBe('vence_em_breve')
    }
  })
})

describe('contas a prazo', () => {
  const prazo = (valor: number, parcelas: number, mesInicio: string, economiaDestinoId: number | null = null): ContaFixa => ({
    ...conta('Compra', 3, valor, economiaDestinoId),
    parcelas,
    mesInicio
  })

  it('as parcelas somam o total, com os centavos restantes nas primeiras', () => {
    expect([1, 2, 3].map((n) => valorParcela(10000, 3, n))).toEqual([3334, 3333, 3333])
  })

  it('valor da parcela vira o total, sem perder centavos de uma conta que não mudou', () => {
    expect(totalDasParcelas(20299, 10)).toBe(202990)
    const c = prazo(10000, 3, '2026-11') // 33,34 + 33,33 + 33,33
    expect(totalDasParcelas(3334, 3, c)).toBe(10000)
    expect(totalDasParcelas(3334, 4, c)).toBe(13336)
    expect(totalDasParcelas(3000, 3, c)).toBe(9000)
  })

  it('vale a parcela só entre o primeiro e o último mês, inclusive na virada do ano', () => {
    const c = prazo(30000, 3, '2026-11')
    expect(['2026-10', '2026-11', '2026-12', '2027-01', '2027-02'].map((m) => valorNoMes(c, m))).toEqual([0, 10000, 10000, 10000, 0])
    expect(['2026-10', '2027-01', '2027-02'].map((m) => andamentoParcelas(c, m, (x) => x))).toEqual(['começa em 2026-11', '3/3', 'quitada'])
  })

  it('série mensal soma as contas e zera os meses sem parcela', () => {
    const r = parcelasPorMes([prazo(200, 2, '2026-11'), prazo(500, 1, '2026-12'), prazo(300, 1, '2027-02'), contas[0]])
    expect(r.map((m) => [m.mes, m.total])).toEqual([['2026-11', 100], ['2026-12', 600], ['2027-01', 0], ['2027-02', 300]])
    expect(r[1].itens).toHaveLength(2)
    expect(parcelasPorMes(contas)).toEqual([])
  })

  it('quanto sobra desconta a parcela uma vez só, dentro ou fora de uma economia', () => {
    const resumo = (extra: ContaFixa[], mes = '2026-11') => resumoOrcamento({ transporte, receitas, economias, bancos, multiplicadorReserva: 6, mes, contas: [...contas, ...extra] })
    const base = resumo([])
    const fora = resumo([prazo(120000, 12, '2026-10')])
    const dentro = resumo([prazo(120000, 12, '2026-10', 4)])
    for (const r of [fora, dentro]) {
      expect(r.quantoSobra).toBe(base.quantoSobra - 10000)
      expect(r.salarioLiquido).toBe(base.salarioLiquido - 10000)
      expect(r.metaReserva).toBe(base.metaReserva) // contas a prazo não entram na reserva
    }
    expect([fora.contasAvulsas - base.contasAvulsas, dentro.contasAvulsas - base.contasAvulsas]).toEqual([10000, 0])
    expect([fora.totalAportes, dentro.totalAportes]).toEqual([base.totalAportes, base.totalAportes + 10000])
    expect(resumo([prazo(120000, 12, '2026-10')], '2027-10').quantoSobra).toBe(base.quantoSobra)
  })
})

describe('contas pontuais', () => {
  const pontual = (mesInicio: string, economiaDestinoId: number | null = null): ContaFixa => ({ ...conta('IPVA', AV, 90000, economiaDestinoId), mesInicio, diaVencimento: 15 })
  const meses = ['2026-12', '2027-01', '2027-02']

  it('pesa só no mês da data', () => {
    const c = pontual('2027-01')
    expect(meses.map((m) => valorNoMes(c, m))).toEqual([0, 90000, 0])
    expect(meses.map((m) => cobradaNoMes(c, m))).toEqual([false, true, false])
    expect(meses.map((m) => quitada(c, m))).toEqual([false, false, true])
    expect(meses.map((m) => valorMensal(c, m))).toEqual([90000, 90000, 90000])
    expect(repeticao(c, '2027-01')).toBe('Pontual')
    expect(repeticao(c, '2026-12')).toMatch(/^Só em jan/)
    expect(parcelasPorMes([c])).toEqual([])
  })

  it('entra no orçamento só no mês dela e fica fora da reserva', () => {
    const resumo = (extras: ContaFixa[], mes: string) => resumoOrcamento({ contas: [...contas, ...extras], receitas, transporte, economias, bancos, multiplicadorReserva: 6, mes })
    const base = resumo([], '2027-01')
    const noMes = resumo([pontual('2027-01')], '2027-01')
    expect(noMes.quantoSobra).toBe(base.quantoSobra - 90000)
    expect(noMes.metaReserva).toBe(base.metaReserva)
    expect(resumo([pontual('2027-01')], '2027-02')).toEqual({ ...base, mes: '2027-02' })
    const paga = resumo([pontual('2027-01', ECONOMIA_FATURA)], '2027-01')
    expect(paga.totalAportes).toBe(base.totalAportes + 90000)
    expect(paga.quantoSobra).toBe(base.quantoSobra - 90000)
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
