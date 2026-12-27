import { inflateRawSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { abrirBanco } from '../src/core/db'
import { criarRepositorios } from '../src/core/repositories'
import { criarResumo } from '../src/core/services/resumo'
import { montarPlanilha, montarResumoDrive } from '../src/core/xlsx/abas'
import { letraColuna } from '../src/core/xlsx/planilha'
import { crc32 } from '../src/core/xlsx/zip'

/** Lê as entradas de um ZIP pelo diretório central (o suficiente para conferir o .xlsx gerado). */
function lerZip(bytes: Uint8Array): Map<string, string> {
  const buf = Buffer.from(bytes)
  const fim = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]))
  const total = buf.readUInt16LE(fim + 10)
  let p = buf.readUInt32LE(fim + 16)
  const arquivos = new Map<string, string>()
  for (let i = 0; i < total; i++) {
    expect(buf.readUInt32LE(p)).toBe(0x02014b50)
    const crc = buf.readUInt32LE(p + 16)
    const tamanho = buf.readUInt32LE(p + 20)
    const nomeLen = buf.readUInt16LE(p + 28)
    const local = buf.readUInt32LE(p + 42)
    const nome = buf.toString('utf8', p + 46, p + 46 + nomeLen)
    const inicio = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28)
    const dados = inflateRawSync(buf.subarray(inicio, inicio + tamanho))
    expect(crc32(dados)).toBe(crc)
    arquivos.set(nome, dados.toString('utf8'))
    p += 46 + nomeLen
  }
  return arquivos
}

function dadosDeExemplo() {
  const repos = criarRepositorios(abrirBanco(':memory:').db)
  const [assinatura, aVista] = ['assinatura', 'a_vista'].map((t) => repos.categorias.list().find((c) => c.tipo === t)!)
  const nubank = repos.bancos.create({ nome: 'Nubank' })
  const inter = repos.bancos.create({ nome: 'Inter & Cia <teste>' })
  repos.receitasFixas.create({ descricao: 'Salário', valor: 800000 })
  const streaming = repos.contasFixas.create({ descricao: 'Streaming', categoriaId: assinatura.id, valor: 5590 })
  repos.contasFixas.create({ descricao: 'Aluguel', categoriaId: aVista.id, valor: 200000 })
  const aPrazo = repos.categorias.list().find((c) => c.tipo === 'a_prazo')!
  repos.contasFixas.create({ descricao: 'Notebook', categoriaId: aPrazo.id, valor: 123400, parcelas: 10, mesInicio: '2026-09' })
  repos.economias.create({ bancoId: nubank.id, nome: 'Reserva', valorFixo: 50000 })
  repos.economias.create({ bancoId: inter.id, nome: 'Fatura', contaIds: [streaming.id], incluirTransporte: true })
  for (const [mes, uber, n99] of [
    ['2026-09', 12000, 3000],
    ['2026-10', 9000, 0]
  ] as const) {
    repos.transporte.upsert({ mes, app: 'Uber', valor: uber })
    if (n99) repos.transporte.upsert({ mes, app: '99', valor: n99 })
  }
  for (const [mes, a, b] of [
    ['2026-09', 100000, 50000],
    ['2026-10', 120000, 40000]
  ] as const) {
    repos.saldos.upsert({ bancoId: nubank.id, mes, saldo: a })
    repos.saldos.upsert({ bancoId: inter.id, mes, saldo: b })
  }
  return {
    dashboard: criarResumo(repos, () => '2026-10').dashboard(),
    categorias: repos.categorias.list(),
    bancos: repos.bancos.list(),
    saldos: repos.saldos.list()
  }
}

describe('exportação para Excel', () => {
  it('nomeia colunas como o Excel', () => {
    expect([0, 25, 26, 27, 701, 702].map(letraColuna)).toEqual(['A', 'Z', 'AA', 'AB', 'ZZ', 'AAA'])
  })

  it('gera as abas Dashboard, Orçamento e Contas bancárias com tabelas e gráficos', () => {
    const arquivos = lerZip(montarPlanilha(dadosDeExemplo(), new Date(2026, 11, 1, 10, 30)))
    const workbook = arquivos.get('xl/workbook.xml')!
    expect([...workbook.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1])).toEqual(['Dashboard', 'Orçamento', 'Contas bancárias'])

    const [dash, orc, contas] = [1, 2, 3].map((n) => arquivos.get(`xl/worksheets/sheet${n}.xml`)!)
    expect(dash).toContain('Quanto devo guardar por mês?')
    expect(dash).toContain('<v>705.9</v>') // aportes: 500 + 55,90 (assinatura) + 150 (maior mês de transporte)
    expect(dash).toContain('Contas a prazo')
    expect(dash).toMatch(/<f>SUM\(B\d+:B\d+\)<\/f><v>1110.6<\/v>/) // soma das 9 parcelas de out/2026 em diante
    expect(orc).toContain('Aluguel')
    expect(orc).toContain('2/10')
    expect(orc).toContain('<v>123.4</v>')
    expect(orc).toMatch(/<f>SUM\(B\d+(:B\d+)?\)<\/f><v>8000<\/v>/) // total das receitas fixas
    expect(contas).toContain('Inter &amp; Cia &lt;teste&gt;')
    expect(contas).toMatch(/<f>SUM\(C\d+:C\d+\)<\/f><v>1600<\/v>/) // total de out/2026

    const graficos = [...arquivos.keys()].filter((k) => k.startsWith('xl/charts/'))
    expect(graficos.length).toBe(10)
    const todos = graficos.map((k) => arquivos.get(k)!).join('\n')
    expect(todos).toContain('<c:barDir val="bar"/>')
    expect(todos).toContain('<c:grouping val="stacked"/>')
    expect(todos).toContain('<c:lineChart>')
    expect(todos).toContain('<c:pieChart>')
    expect(todos).toContain("'Contas bancárias'!$B$")
    const tipos = arquivos.get('[Content_Types].xml')!
    for (const k of graficos) expect(tipos).toContain(`/${k}"`)
  })
})

describe('planilha de resumo do Google Drive', () => {
  it('traz sobra, receitas, gastos por categoria e contas a prazo, só com valores', () => {
    const arquivos = lerZip(montarResumoDrive(dadosDeExemplo(), new Date(2026, 9, 1, 10, 30)))
    expect([...arquivos.keys()].filter((k) => /charts|drawings|sheet2/.test(k))).toEqual([])
    const xml = arquivos.get('xl/worksheets/sheet1.xml')!
    expect(xml).not.toContain('<f>')
    const linhas = [...xml.matchAll(/<row [^>]*>(.*?)<\/row>/g)].map((r) =>
      [...r[1].matchAll(/<c [^>]*?(?:\/>|>(.*?)<\/c>)/g)].map((c) => (c[1] ?? '').replace(/<[^>]+>/g, '')).join('|')
    )
    expect(linhas).toEqual([
      'Resumo financeiro',
      'Gerado em 01/10/2026 às 10:30 · Mês de referência: out/2026',
      'Quanto sobra',
      'Item|Valor',
      'Receitas fixas|8000',
      'Economias por mês|-705.9',
      'Parcelas a prazo fora das economias|-123.4',
      'Quanto sobra|7170.7',
      'Receitas',
      'Descrição|Valor',
      'Salário|8000',
      'Total|8000',
      'Gastos por categoria',
      'Categoria|Valor',
      'A prazo|123.4',
      'Assinatura|55.9',
      'À vista|2000',
      'Transporte por aplicativo (maior mês: set/2026)|150',
      'Total|2329.3',
      'Gastos detalhados',
      'Categoria|Descrição|Valor',
      'A prazo|Notebook (2/10)|123.4',
      'Assinatura|Streaming|55.9',
      'À vista|Aluguel|2000',
      'Transporte por aplicativo (maior mês: set/2026)|99|30',
      'Transporte por aplicativo (maior mês: set/2026)|Uber|120',
      'Total||2329.3',
      'Contas a prazo',
      'O que falta pagar inclui a parcela do mês de referência.',
      'Conta|Parcela|Termina em|Parcela do mês|Valor total|Falta pagar',
      'Notebook|2/10|jun/2027|123.4|1234|1110.6',
      'Total|||123.4|1234|1110.6'
    ])
  })
})
