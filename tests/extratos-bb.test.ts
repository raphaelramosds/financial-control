import { describe, expect, it } from 'vitest'
import { linhasDoPdf } from '@shared/pdf'
import { abrirBanco } from '../src/core/db'
import { lerExtrato } from '../src/core/extratos'
import { criarRepositorios } from '../src/core/repositories'

// lançamentos fictícios, no formato do texto tirado do PDF do Banco do Brasil
const fatura = (total: string, linhas: string[], { vencimento = '17/01/2027', fechamento = '07/01/2027' } = {}) =>
  [
    'Olá, Fulana, esta é sua fatura de\tOUROCARD FACIL VISA\tFinal 1234',
    'Valor\tVencimento\tResumo da fatura',
    `R$ 1,00\t${vencimento}\tPagamentos/Créditos\tR$ 0,00`,
    'Pagando pelo App BB ou www.bb.com.br',
    `Fatura fechada em\t${fechamento}`,
    'Fechamento da próxima fatura\t06/02/2027',
    'Lançamentos nesta fatura',
    'Fulana de Tal (Cartão 1234)',
    'Data\tDescrição\tPaís\tValor',
    ...linhas,
    `Total da Fatura\tR$ ${total}`,
    'Página 2/3'
  ].join('\n')
const EXEMPLO = fatura('1.200,50', [
  'SALDO FATURA ANTERIOR\tBR\tR$ 300,00',
  'Pagamentos/Créditos',
  '11/12\tPGTO. CASH AG.\t1234 000123400 200\tBR\tR$ -300,00',
  '12/12\tLOJA AZUL\tRECIFE\tBR\tR$ -50,00',
  'Restaurantes',
  '02/01\tCANTINA DA ESQUINA SOL RECIFE\tBR\tR$ 50,50',
  'Página 2/4',
  '28/12\tPADARIA SOL\tCURITIBA\tBR\tR$ 1.100,00',
  'Compras parceladas',
  '21/11\tLOJA VERDE\tPARC 02/03 MANAUS\tBR\tR$ 60,00',
  '15/01\tCURSO MUITO COMP PARC 12/12 RECIFE\tBR\tR$ 40,00'
])
const ler = (texto: string) => lerExtrato('fatura.pdf', texto)

describe('fatura do Banco do Brasil', () => {
  it('lê vencimento, compras, parcelas, estornos e pagamentos', () => {
    const { tipo, emissor, meses } = ler(EXEMPLO)
    expect({ tipo, emissor, mes: meses[0].mes, vencimento: meses[0].vencimento }).toEqual({ tipo: 'cartao', emissor: 'Banco do Brasil', mes: '2027-01', vencimento: '2027-01-17' })
    expect(meses[0].linhas.map((l) => [l.data, l.descricao, l.valor, l.parcela, l.parcelas, l.natureza])).toEqual([
      ['2026-12-11', 'PGTO. CASH AG.', -30000, null, null, 'transferencia'],
      ['2026-12-12', 'LOJA AZUL', -5000, null, null, 'gasto'],
      ['2027-01-02', 'CANTINA DA ESQUINA SOL', 5050, null, null, 'gasto'],
      ['2026-12-28', 'PADARIA SOL', 110000, null, null, 'gasto'],
      ['2026-11-21', 'LOJA VERDE', 6000, 2, 3, 'gasto'],
      ['2026-01-15', 'CURSO MUITO COMP', 4000, 12, 12, 'gasto']
    ])
  })

  it('a compra parcelada há mais de um ano fica no ano certo', () => {
    const { linhas } = ler(fatura('10,00', ['20/11\tLOJA\tPARC 14/24 RECIFE\tBR\tR$ 10,00'])).meses[0]
    expect(linhas[0].data).toBe('2025-11-20')
  })

  it('não importa pela metade: recusa total diferente, linha em outra moeda e falta de datas', () => {
    expect(() => ler(EXEMPLO.replace('R$ 1.200,50', 'R$ 1.200,51'))).toThrow('não confere com o total')
    expect(() => ler(EXEMPLO.replace('R$ 50,50', 'US$ 50,50'))).toThrow('lançamento 3')
    expect(() => ler(fatura('1,00', ['02/01\tX\tRECIFE\tBR\tR$ 1,00'], { vencimento: '', fechamento: '' }).replace('06/02/2027', ''))).toThrow('data de vencimento')
    expect(() => ler(fatura('0,00', []))).toThrow('não tem lançamentos')
    expect(() => ler('Outro PDF qualquer')).toThrow('não é um extrato reconhecido')
  })

  it('importar de novo substitui a fatura do mês, sem mexer na do Nubank', () => {
    const repos = criarRepositorios(abrirBanco(':memory:').db)
    repos.extratos.importar({ arquivo: 'Nubank_2027-01-06.csv', conteudo: 'date,title,amount\n2026-12-10,Loja,"10,00"' })
    for (let i = 0; i < 2; i++) repos.extratos.importar({ arquivo: 'fatura.pdf', conteudo: EXEMPLO })
    expect(repos.extratos.list().map((e) => [e.emissor, e.mes, e.lancamentos.length])).toEqual([['Banco do Brasil', '2027-01', 6], ['Nubank', '2027-01', 1]])
  })
})

describe('linhas do PDF', () => {
  it('junta os trechos da mesma altura e separa as colunas com tab', () => {
    const t = (texto: string, x: number, y: number, largura: number) => ({ texto, x, y, largura, altura: 7 })
    expect(linhasDoPdf([t('R$ 6,50', 500, 100.4, 25), t('de cima', 0, 200, 20), t('PADARIA', 80, 100, 30), t('SOL', 112, 100, 10), t(' ', 122, 100, 60), t('01/01', 40, 101, 20)])).toEqual(['de cima', '01/01\tPADARIA SOL\tR$ 6,50'])
  })
})
