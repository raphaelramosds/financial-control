import { beforeEach, describe, expect, it } from 'vitest'
import { categoriaAutomatica, chaveEstabelecimento, gastosPorCategoria, parcelasAPagar, pendencias, totalGasto, type Extrato } from '@shared/extratos'
import { abrirBanco, apagarTodosOsDados, type Conexao } from '../src/core/db'
import { lerExtrato } from '../src/core/extratos'
import { criarRepositorios, type Repositorios } from '../src/core/repositories'
import { transporteDasFaturas } from '../src/core/services/resumo'

// lançamentos fictícios, no formato dos arquivos do Nubank
const cartao = (...linhas: string[]) => ['date,title,amount', ...linhas].join('\n')
const conta = (...linhas: string[]) => ['Data,Valor,Identificador,Descrição', ...linhas].join('\n')
const AGOSTO = cartao(
  '2026-08-25,Loja Azul - Parcela 3/4,"100,00"',
  '2026-08-25,Loja Azul - Parcela 4/4,"100,00"',
  '2026-08-25,Desconto Antecipação Loja Azul,"- 4,00"',
  '2026-08-25,Pagamento recebido,"- 4.321,00"',
  '2026-08-19,Dl *99 Ride,"21,50"',
  '2026-08-18,Dl*Uberrides,"10,00"',
  '2026-08-13,Doce Lar,"11,20"',
  '2026-08-09,Curso Bom - Parcela 1/12,"40,09"',
  '2026-08-08,Pix no Crédito - Fulana de Tal,"150,30"',
  '2026-08-08,Pix no Crédito - Fulana de Tal,"12,40"',
  '2026-07-30,Loja Azul - Parcela 2/4,"100,00"'
)

let repos: Repositorios
let conexao: Conexao
beforeEach(() => {
  conexao = abrirBanco(':memory:')
  repos = criarRepositorios(conexao.db)
})
const importar = (mes: string, conteudo: string) => repos.extratos.importar({ arquivo: `Nubank_${mes}-06.csv`, conteudo })[0]

describe('leitura dos extratos', () => {
  it('distingue a fatura do cartão do extrato da conta pelo conteúdo', () => {
    expect(lerExtrato('Nubank_2026-09-06.csv', AGOSTO)).toMatchObject({ tipo: 'cartao', emissor: 'Nubank', meses: [{ mes: '2026-09', vencimento: '2026-09-06' }] })
    expect(lerExtrato('Nubank_2026-09-06.csv', conta('01/11/2026,-10.00,a,Compra no débito - Padaria'))).toMatchObject({ tipo: 'conta', meses: [{ mes: '2026-11', vencimento: null }] })
  })

  it('lê parcelas, valores com milhar, BOM e CRLF', () => {
    const { linhas } = lerExtrato('Nubank_2026-09-06 (1).csv', '\uFEFF' + AGOSTO.replaceAll('\n', '\r\n')).meses[0]
    expect(linhas).toHaveLength(11)
    expect(linhas[0]).toEqual({ data: '2026-08-25', descricao: 'Loja Azul', valor: 10000, parcela: 3, parcelas: 4, natureza: 'gasto' })
    expect(linhas[3]).toMatchObject({ valor: -432100, natureza: 'transferencia' })
  })

  it('recusa outros formatos, nome sem data, arquivo vazio e linha inválida', () => {
    expect(() => lerExtrato('x.csv', 'a,b\n1,2')).toThrow('não é um extrato reconhecido')
    expect(() => lerExtrato('fatura.csv', AGOSTO)).toThrow('data de vencimento')
    expect(() => lerExtrato('Nubank_2026-09-06.csv', cartao())).toThrow('não tem lançamentos')
    for (const ruim of ['2026-13-01,X,"1,00"', '2026-02-30,X,"1,00"', '2026-08-01,X,abc', '2026-08-01,X', '2026-08-01,X,1,00']) {
      expect(() => importar('2026-09', cartao('2026-08-01,Y,"1,00"', ruim))).toThrow('lançamento 2')
    }
    expect(repos.extratos.list()).toEqual([])
  })

  it('na conta, separa gastos, entradas e transferências e descarta os dados de quem recebeu', () => {
    const { linhas } = lerExtrato(
      'NU_1.csv',
      conta(
        '03/11/2026,3000.00,a,Transferência recebida pelo Pix - Empresa - 00.000.000/0001-00 - BANCO X (0001) Agência: 1 Conta: 2-3',
        '04/11/2026,-1234.56,b,Pagamento de fatura',
        '05/11/2026,-20.00,c,Transferência enviada pelo Pix - Fulana - •••.111.222-•• - BANCO X (0001) Agência: 1 Conta: 2-3',
        '06/11/2026,-30.10,d,Compra no débito - Padaria Sol',
        '07/11/2026,30.10,e,Estorno - Compra no débito',
        '08/11/2026,-500.00,f,Aplicação RDB'
      )
    ).meses[0]
    expect(linhas.map((l) => [l.natureza, l.valor])).toEqual([['entrada', -300000], ['transferencia', 123456], ['gasto', 2000], ['gasto', 3010], ['gasto', -3010], ['transferencia', 50000]])
    expect(linhas[2].descricao).toBe('Transferência enviada pelo Pix - Fulana')
    expect(categoriaAutomatica(linhas[2].descricao)).toBeNull()
    expect(categoriaAutomatica(linhas[3].descricao)).toBe('alimentacao')
  })
})

describe('categorias', () => {
  it('identifica pelo nome do estabelecimento', () => {
    const casos: Record<string, string | null> = {
      'Pg *99 L2l 99 Ride': 'transporte', 'Dl*Uberrides': 'transporte', 'Uber Eats': 'alimentacao', 'Mercado*Mercadolivre': 'compras', 'Supermercado Sol': 'alimentacao',
      Vilalanches: 'alimentacao', 'Google Youtubepremium': 'assinaturas', 'Drogaria Central': 'saude', 'Futuro Educacao': 'educacao', 'IOF de compra internacional': 'outros',
      'Pix no Crédito - Maria Padaria': null, 'Fulano de Tal': null
    }
    for (const [nome, categoria] of Object.entries(casos)) expect([nome, categoriaAutomatica(nome)]).toEqual([nome, categoria])
    expect(chaveEstabelecimento('Desconto Antecipação Mp *Loja  Pão')).toBe('loja pao')
  })

  it('o total desconta as antecipações e ignora os pagamentos', () => {
    const f = importar('2026-09', AGOSTO)
    expect(totalGasto(f)).toBe(30000 - 400 + 2150 + 1000 + 1120 + 4009 + 15030 + 1240)
    expect(gastosPorCategoria(f).reduce((s, g) => s + g.total, 0)).toBe(totalGasto(f))
    expect(pendencias(f)).toMatchObject([{ descricao: 'Loja Azul', quantidade: 4, total: 29600 }, { total: 15030 }, { total: 1240 }])
  })

  it('a escolha vale para o estabelecimento em todos os extratos, mas só para um Pix', () => {
    const f = importar('2026-09', AGOSTO)
    const [loja, pix] = pendencias(f)
    repos.extratos.categorizar({ lancamentoId: loja.lancamentoId, categoria: 'compras' })
    repos.extratos.categorizar({ lancamentoId: pix.lancamentoId, categoria: 'saude' })
    importar('2026-10', cartao('2026-09-20,Mp *Loja Azul,"5,00"', '2026-09-20,Pix no Crédito - Fulana de Tal,"150,30"'))
    const [a, b] = repos.extratos.list()
    expect(pendencias(a).map((p) => p.total)).toEqual([1240])
    expect(b.lancamentos.map((l) => l.categoria)).toEqual(['compras', null])
    // importar de novo substitui, sem duplicar nem perder as escolhas
    const denovo = importar('2026-09', AGOSTO)
    expect(repos.extratos.list()).toHaveLength(2)
    expect(denovo.lancamentos).toHaveLength(11)
    expect(pendencias(denovo).map((p) => p.total)).toEqual([1240])
    expect(() => repos.extratos.categorizar({ lancamentoId: 999, categoria: 'saude' })).toThrow('não existe mais')
  })
})

describe('gravação', () => {
  it('o extrato da conta é separado por mês e só substitui o período que cobre', () => {
    const enviar = (...l: string[]) => repos.extratos.importar({ arquivo: 'NU.csv', conteudo: conta(...l) })
    expect(enviar('31/10/2026,-1.00,a,Compra no débito - A', '02/11/2026,-2.00,b,Compra no débito - B', '20/11/2026,-3.00,c,Compra no débito - C')).toHaveLength(2)
    enviar('15/11/2026,-4.00,d,Compra no débito - D', '20/11/2026,-3.00,c,Compra no débito - C')
    expect(repos.extratos.list().map((e) => [e.mes, totalGasto(e)])).toEqual([['2026-10', 100], ['2026-11', 900]])
  })

  it('excluir e apagar tudo removem os lançamentos', () => {
    const f = importar('2026-09', AGOSTO)
    repos.extratos.remove(f.id)
    const quantos = (t: string) => (conexao.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n
    expect(quantos('lancamento_extrato')).toBe(0)
    const { lancamentos } = importar('2026-09', AGOSTO)
    repos.extratos.categorizar({ lancamentoId: lancamentos[0].id, categoria: 'compras' })
    apagarTodosOsDados(conexao)
    expect(['extrato', 'lancamento_extrato', 'categoria_estabelecimento'].map(quantos)).toEqual([0, 0, 0])
  })

  it('o transporte vem das faturas; antes da primeira, dos lançamentos manuais', () => {
    const manual = (mes: string) => ({ id: 1, mes, app: 'Uber', valor: 99 })
    const lista = transporteDasFaturas([importar('2026-09', AGOSTO)], [manual('2026-08'), manual('2026-09'), manual('2026-10')])
    expect(lista.map((x) => [x.mes, x.app, x.valor])).toEqual([['2026-08', 'Uber', 99], ['2026-09', '99', 2150], ['2026-09', 'Uber', 1000]])
    expect(transporteDasFaturas([], [manual('2026-08')])).toHaveLength(1)
  })
})

describe('parcelas a pagar', () => {
  const parcela = (nome: string, n: number, total: number, valor = '10,00') => `2026-08-01,${nome} - Parcela ${n}/${total},"${valor}"`
  const faltam = (extratos: Extrato[], mes: string) => parcelasAPagar(extratos, mes).map((c) => [c.descricao, c.atual, c.faltam.map((x) => x.numero)])

  it('compra antecipada por inteiro não aparece; as demais mostram o que falta e quando', () => {
    const f = [importar('2026-09', AGOSTO)]
    const [curso, ...outras] = parcelasAPagar(f, '2026-09')
    expect(outras).toEqual([])
    expect(curso).toMatchObject({ descricao: 'Curso Bom', atual: 1, valorRestante: 4009 * 11 })
    expect(curso.faltam[0]).toEqual({ numero: 2, mes: '2026-10' })
    expect(curso.faltam.at(-1)).toEqual({ numero: 12, mes: '2027-08' })
  })

  it('acompanha a compra entre faturas, mesmo com centavos de diferença, e respeita a fatura escolhida', () => {
    importar('2026-09', cartao(parcela('A', 1, 4, '10,03'), parcela('B', 3, 4)))
    importar('2026-10', cartao(parcela('A', 2, 4), parcela('B', 4, 4)))
    const lista = repos.extratos.list()
    expect(faltam(lista, '2026-09')).toEqual([['A', 1, [2, 3, 4]], ['B', 3, [4]]])
    expect(faltam(lista, '2026-10')).toEqual([['A', 2, [3, 4]]])
  })

  it('separa compras iguais e desconta as antecipadas do fim', () => {
    importar('2026-09', cartao(parcela('A', 1, 5), parcela('A', 1, 5), parcela('A', 5, 5), parcela('A', 4, 5)))
    expect(faltam(repos.extratos.list(), '2026-09')).toEqual([['A', 1, [2, 3, 4, 5]], ['A', 1, [2, 3]]])
  })

  it('compra que sumiu da fatura sai da lista; se a parcela do mês foi antecipada, continua', () => {
    importar('2026-09', cartao(parcela('Sumiu', 1, 5), parcela('Adiantou', 1, 5), parcela('Adiantou', 2, 5)))
    importar('2026-10', cartao('2026-09-01,X,"1,00"'))
    expect(faltam(repos.extratos.list(), '2026-10')).toEqual([['Adiantou', 2, [3, 4, 5]]])
  })
})
