import { corDoApp, corDoBanco } from '@shared/cores'
import type { Cents } from '@shared/money'
import { mesLabel } from '@shared/month'
import { andamentoParcelas, valorNoMes } from '@shared/parcelas'
import type { Banco, Categoria, Dashboard, SaldoBancario } from '@shared/types'
import { Aba, gerarXlsx, refFaixa, type Estilo, type Faixa, type Grafico, type Valor } from './planilha'

export interface DadosExportacao {
  dashboard: Dashboard
  categorias: Categoria[]
  bancos: Banco[]
  saldos: SaldoBancario[]
}

const VERDE = '#1e8e3e'
const VERMELHO = '#d93025'
/** Tons de verde (valores guardados) e de vermelho (despesas), alternando escuro/claro. */
const VERDES = ['#1e8e3e', '#81c995', '#137333', '#a8dab5', '#0d652d', '#5bb974', '#34a853', '#ceead6']
const VERMELHOS = ['#d93025', '#f28b82', '#a50e0e', '#f6aea9', '#c5221f', '#ee675c', '#fad2cf', '#b31412']

const DESTINO: Record<string, string> = { caixinha: 'Caixinha', conta: 'Conta bancária' }

/** Tamanho padrão dos gráficos, em linhas e colunas da planilha. */
const ALTURA_GRAFICO = 16
const LARGURA_GRAFICO = 8

const reais = (c: Cents) => c / 100
const paleta = (cores: string[], n: number) => Array.from({ length: n }, (_, i) => cores[i % cores.length])

type TipoColuna = 'texto' | 'moeda' | 'numero'

interface Tabela {
  /** Linha do cabeçalho. */
  cabecalho: number
  /** Primeira e última linha de dados (ultima < primeira quando não há dados). */
  primeira: number
  ultima: number
  linhaTotal: number | null
  /** Primeira linha livre depois da tabela. */
  fim: number
  col: number
  ultimaCol: number
}

/**
 * Escreve uma tabela com cabeçalho, linhas e, opcionalmente, uma linha de total com SOMA nas
 * colunas de moeda.
 */
function tabela(
  aba: Aba,
  linha: number,
  col: number,
  colunas: { titulo: string; tipo: TipoColuna }[],
  linhas: Valor[][],
  total?: string
): Tabela {
  colunas.forEach((c, j) => aba.set(linha, col + j, c.titulo, c.tipo === 'texto' ? 'cabecalho' : 'cabecalhoDireita'))
  aba.alturas.set(linha, 20)
  const estilo: Record<TipoColuna, Estilo> = { texto: 'texto', moeda: 'moeda', numero: 'numero' }
  linhas.forEach((valores, i) => valores.forEach((v, j) => aba.set(linha + 1 + i, col + j, v, estilo[colunas[j].tipo])))
  const primeira = linha + 1
  const ultima = linha + linhas.length
  let linhaTotal: number | null = null
  if (total !== undefined) {
    linhaTotal = ultima + 1
    colunas.forEach((c, j) => {
      if (j === 0) return aba.set(linhaTotal!, col, total, 'totalTexto')
      if (c.tipo !== 'moeda') return aba.set(linhaTotal!, col + j, null, 'totalTexto')
      const soma = linhas.reduce((s, l) => s + (typeof l[j] === 'number' ? (l[j] as number) : 0), 0)
      const valor = linhas.length ? { formula: `SUM(${refFaixa({ linha1: primeira, col1: col + j, linha2: ultima, col2: col + j })})`, valor: soma } : 0
      aba.set(linhaTotal!, col + j, valor, 'totalMoeda')
    })
  }
  return { cabecalho: linha, primeira, ultima, linhaTotal, fim: (linhaTotal ?? ultima) + 1, col, ultimaCol: col + colunas.length - 1 }
}

const coluna = (t: Tabela, j: number): Faixa => ({ linha1: t.primeira, col1: t.col + j, linha2: t.ultima, col2: t.col + j })
const celula = (linha: number, col: number): Faixa => ({ linha1: linha, col1: col, linha2: linha, col2: col })
const temDados = (t: Tabela) => t.ultima >= t.primeira

/** Título da aba e linha com a data de geração e o período. */
function cabecalhoAba(aba: Aba, titulo: string, nota: string): number {
  aba.set(0, 0, titulo, 'titulo')
  aba.alturas.set(0, 28)
  aba.set(1, 0, nota, 'nota')
  return 3
}

function secao(aba: Aba, linha: number, titulo: string, descricao?: string): number {
  aba.set(linha, 0, titulo, 'subtitulo')
  aba.alturas.set(linha, 20)
  if (descricao) {
    aba.set(linha + 1, 0, descricao, 'nota')
    return linha + 2
  }
  return linha + 1
}

/** Posiciona o gráfico à direita da tabela e devolve a próxima linha livre (abaixo de ambos). */
function graficoAoLado(aba: Aba, t: Tabela, g: Omit<Grafico, 'posicao'>, altura = ALTURA_GRAFICO): number {
  if (!temDados(t)) return t.fim + 1
  const linha = t.cabecalho
  aba.grafico({ ...g, posicao: { linha, col: Math.max(t.ultimaCol + 2, 6), largura: LARGURA_GRAFICO, altura } })
  return Math.max(t.fim, linha + altura) + 2
}

function larguras(aba: Aba, valores: number[]): void {
  valores.forEach((w, i) => aba.largura(i, w))
}

function textoPeriodo(d: Dashboard): string {
  const { de, ate } = d.periodo
  if (!de && !ate) return ''
  return ` · Período: ${de ? mesLabel(de) : 'início'} a ${ate ? mesLabel(ate) : 'hoje'}`
}

function geradoEm(quando: Date): string {
  const data = quando.toLocaleDateString('pt-BR')
  const hora = quando.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return `Gerado em ${data} às ${hora}`
}

function nota(d: Dashboard, quando: Date): string {
  return `${geradoEm(quando)}${textoPeriodo(d)}${d.saldos.mesAtual ? ` · Saldos até ${mesLabel(d.saldos.mesAtual)}` : ''}`
}

/** Tabela de transporte por mês (uma coluna por aplicativo) e o gráfico de colunas empilhadas. */
function secaoTransporte(aba: Aba, linha: number, d: Dashboard, comGrafico: boolean): number {
  linha = secao(aba, linha, 'Gastos com aplicativos de transporte')
  if (d.transportePorMes.length === 0) {
    aba.set(linha, 0, 'Nenhum gasto com transporte lançado no período.', 'nota')
    return linha + 2
  }
  const t = tabela(
    aba,
    linha,
    0,
    [{ titulo: 'Mês', tipo: 'texto' }, ...d.apps.map((a) => ({ titulo: a, tipo: 'moeda' as const })), { titulo: 'Total', tipo: 'moeda' }],
    d.transportePorMes.map((m) => [mesLabel(m.mes), ...d.apps.map((a) => reais(m.porApp[a] ?? 0)), reais(m.total)])
  )
  // Total do mês como fórmula, somando os aplicativos da linha.
  if (d.apps.length > 0) {
    for (let l = t.primeira; l <= t.ultima; l++) {
      const v = aba.get(l, t.ultimaCol)!.valor as number
      aba.set(l, t.ultimaCol, { formula: `SUM(${refFaixa({ linha1: l, col1: 1, linha2: l, col2: d.apps.length })})`, valor: v }, 'totalMoeda')
    }
  }
  if (!comGrafico) return t.fim + 1
  return graficoAoLado(aba, t, {
    tipo: 'colunas',
    titulo: 'Gastos com aplicativos de transporte',
    empilhado: true,
    categorias: coluna(t, 0),
    series: d.apps.map((a, j) => ({ nome: celula(t.cabecalho, j + 1), valores: coluna(t, j + 1), cor: corDoApp(a) }))
  })
}

/** Parcelas das contas a prazo por mês, com o gráfico de colunas. Omitida quando não há parcelas no período. */
function secaoParcelas(aba: Aba, linha: number, d: Dashboard): number {
  if (d.parcelasPorMes.length === 0) return linha
  linha = secao(aba, linha, 'Contas a prazo')
  const t = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Mês', tipo: 'texto' },
      { titulo: 'Valor da parcela', tipo: 'moeda' }
    ],
    d.parcelasPorMes.map((m) => [mesLabel(m.mes), reais(m.total)]),
    'Total'
  )
  return graficoAoLado(aba, t, {
    tipo: 'colunas',
    titulo: 'Contas a prazo',
    legenda: false,
    categorias: coluna(t, 0),
    series: [{ nome: celula(t.cabecalho, 1), valores: coluna(t, 1), cor: VERMELHO }]
  })
}

function abaDashboard(dados: DadosExportacao, quando: Date): Aba {
  const d = dados.dashboard
  const { orcamento: o, saldos: s } = d
  const aba = new Aba('Dashboard')
  larguras(aba, [34, 22, 20, 20, 16])
  let linha = cabecalhoAba(aba, 'Resumo financeiro', nota(d, quando))

  // Indicadores (os cartões do topo do dashboard)
  linha = secao(aba, linha, 'Indicadores')
  const pct = s.evolucao !== null && s.totalAnterior ? (s.evolucao / Math.abs(s.totalAnterior)) * 100 : null
  const ind = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Indicador', tipo: 'texto' },
      { titulo: 'Valor', tipo: 'moeda' },
      { titulo: 'Detalhe', tipo: 'texto' }
    ],
    [
      ['Salário líquido', reais(o.salarioLiquido), 'Receitas fixas − contas fixas'],
      ['Meta reserva de emergência', reais(o.metaReserva), 'Múltiplo das contas fixas, sem as a prazo'],
      ['Saldo bancário atual', reais(s.totalAtual), s.mesAtual ? mesLabel(s.mesAtual) : 'Nenhum saldo lançado'],
      ['Saldo bancário do mês anterior', s.totalAnterior === null ? null : reais(s.totalAnterior), s.mesAnterior ? mesLabel(s.mesAnterior) : '—'],
      [
        'Evolução saldo bancário',
        s.evolucao === null ? null : reais(s.evolucao),
        s.mesAtual && s.mesAnterior
          ? `${mesLabel(s.mesAnterior)} → ${mesLabel(s.mesAtual)}${pct !== null ? ` (${pct > 0 ? '+' : ''}${pct.toFixed(1)}%)` : ''}`
          : 'Precisa de pelo menos dois meses lançados'
      ],
      ['Economias por mês', reais(o.totalAportes), 'Quanto guardar por mês'],
      ['Quanto sobra', reais(o.quantoSobra), o.parcelasAvulsas > 0 ? 'Receitas − aportes − parcelas a prazo' : 'Receitas − aportes']
    ]
  )
  linha = ind.fim + 2

  // Quanto devo guardar por mês?
  linha = secao(aba, linha, 'Quanto devo guardar por mês?')
  const eco = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Economia', tipo: 'texto' },
      { titulo: 'Banco', tipo: 'texto' },
      { titulo: 'Guardar em', tipo: 'texto' },
      { titulo: 'Valor', tipo: 'moeda' }
    ],
    o.economias.map((e) => [e.nome, e.bancoNome, DESTINO[e.destino] ?? e.destino, reais(e.valor)]),
    'Total'
  )
  linha = graficoAoLado(
    aba,
    eco,
    {
      tipo: 'barras',
      titulo: 'Quanto devo guardar por mês?',
      rotulos: true,
      legenda: false,
      categorias: coluna(eco, 0),
      series: [{ nome: celula(eco.cabecalho, 3), valores: coluna(eco, 3), cor: VERDE, coresPontos: o.economias.map((e) => e.bancoCor) }]
    },
    Math.max(ALTURA_GRAFICO, o.economias.length * 2 + 4)
  )

  // Contas e receitas fixas
  linha = secao(aba, linha, 'Contas e receitas fixas no mês')
  const cr = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Tipo', tipo: 'texto' },
      { titulo: 'Valor', tipo: 'moeda' }
    ],
    [
      ['Contas fixas', reais(o.totalContasFixas)],
      ['Receitas fixas', reais(o.totalReceitasFixas)]
    ]
  )
  linha = graficoAoLado(aba, cr, {
    tipo: 'colunas',
    titulo: 'Contas e receitas fixas no mês',
    rotulos: true,
    legenda: false,
    categorias: coluna(cr, 0),
    series: [{ nome: celula(cr.cabecalho, 1), valores: coluna(cr, 1), coresPontos: [VERMELHO, VERDE] }]
  })

  linha = secaoParcelas(aba, linha, d)
  secaoTransporte(aba, linha, d, true)
  return aba
}

function abaOrcamento(dados: DadosExportacao, quando: Date): Aba {
  const d = dados.dashboard
  const o = d.orcamento
  const aba = new Aba('Orçamento')
  larguras(aba, [34, 22, 22, 18, 16, 18, 40])
  let linha = cabecalhoAba(aba, 'Orçamento mensal', nota(d, quando))
  const nomeCategoria = new Map(dados.categorias.map((c) => [c.id, c.nome]))
  const nomeEconomia = new Map(o.economias.map((e) => [e.id, e.nome]))

  linha = secao(aba, linha, 'Resumo')
  const resumo = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Item', tipo: 'texto' },
      { titulo: 'Valor', tipo: 'moeda' }
    ],
    [
      ['Receitas fixas', reais(o.totalReceitasFixas)],
      ['Contas fixas', reais(o.totalContasFixas)],
      ['Salário líquido', reais(o.salarioLiquido)],
      ['Meta reserva de emergência', reais(o.metaReserva)],
      ['Maior gasto mensal com transporte', reais(o.maiorGastoTransporte)],
      ['Economias por mês', reais(o.totalAportes)],
      ['Quanto sobra', reais(o.quantoSobra)]
    ]
  )
  linha = resumo.fim + 2

  linha = secao(aba, linha, 'Receitas fixas')
  const receitas = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Descrição', tipo: 'texto' },
      { titulo: 'Valor', tipo: 'moeda' }
    ],
    d.receitasFixas.map((r) => [r.descricao, reais(r.valor)]),
    'Total'
  )
  linha = graficoAoLado(aba, receitas, {
    tipo: 'pizza',
    titulo: 'Receitas fixas',
    rotulos: true,
    categorias: coluna(receitas, 0),
    series: [{ nome: celula(receitas.cabecalho, 1), valores: coluna(receitas, 1), coresPontos: paleta(VERDES, d.receitasFixas.length) }]
  })

  linha = secao(aba, linha, 'Contas fixas')
  const contas = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Descrição', tipo: 'texto' },
      { titulo: 'Categoria', tipo: 'texto' },
      { titulo: 'Economia de destino', tipo: 'texto' },
      { titulo: 'Parcela', tipo: 'texto' },
      { titulo: 'Valor', tipo: 'moeda' }
    ],
    d.contasFixas.map((c) => [
      c.descricao,
      nomeCategoria.get(c.categoriaId) ?? '',
      c.economiaDestinoId ? (nomeEconomia.get(c.economiaDestinoId) ?? '') : '—',
      andamentoParcelas(c, o.mes, mesLabel) ?? '—',
      reais(valorNoMes(c, o.mes))
    ]),
    'Total'
  )
  linha = contas.fim + 2

  // Contas fixas somadas por categoria, para o gráfico de pizza.
  const porCategoria = dados.categorias
    .map((cat) => ({ nome: cat.nome, valor: d.contasFixas.filter((c) => c.categoriaId === cat.id).reduce((s, c) => s + valorNoMes(c, o.mes), 0) }))
    .filter((x) => x.valor > 0)
  if (porCategoria.length > 0) {
    linha = secao(aba, linha, 'Contas fixas por categoria')
    const cat = tabela(
      aba,
      linha,
      0,
      [
        { titulo: 'Categoria', tipo: 'texto' },
        { titulo: 'Valor', tipo: 'moeda' }
      ],
      porCategoria.map((x) => [x.nome, reais(x.valor)]),
      'Total'
    )
    linha = graficoAoLado(aba, cat, {
      tipo: 'pizza',
      titulo: 'Contas fixas por categoria',
      rotulos: true,
      categorias: coluna(cat, 0),
      series: [{ nome: celula(cat.cabecalho, 1), valores: coluna(cat, 1), coresPontos: paleta(VERMELHOS, porCategoria.length) }]
    })
  }

  linha = secao(aba, linha, 'Economias mensais')
  const eco = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Economia', tipo: 'texto' },
      { titulo: 'Banco', tipo: 'texto' },
      { titulo: 'Guardar em', tipo: 'texto' },
      { titulo: '% CDI', tipo: 'numero' },
      { titulo: 'Tipo de valor', tipo: 'texto' },
      { titulo: 'Valor', tipo: 'moeda' },
      { titulo: 'Observações', tipo: 'texto' }
    ],
    o.economias.map((e) => [
      e.nome,
      e.bancoNome,
      DESTINO[e.destino] ?? e.destino,
      e.percentualCdi ?? '—',
      e.calculada ? 'Calculado' : 'Fixo',
      reais(e.valor),
      e.observacoes
    ]),
    'Total'
  )
  linha = eco.fim + 1
  if (temDados(eco)) {
    aba.grafico({
      tipo: 'pizza',
      titulo: 'Distribuição das economias',
      rotulos: true,
      categorias: coluna(eco, 0),
      series: [{ nome: celula(eco.cabecalho, 5), valores: coluna(eco, 5), coresPontos: paleta(VERDES, o.economias.length) }],
      posicao: { linha, col: 0, largura: 3, altura: ALTURA_GRAFICO }
    })
    linha += ALTURA_GRAFICO + 2
  }

  secaoTransporte(aba, linha, d, false)
  return aba
}

function abaContas(dados: DadosExportacao, quando: Date): Aba {
  const d = dados.dashboard
  const s = d.saldos
  const aba = new Aba('Contas bancárias')
  const meses = s.historico.map((h) => h.mes)
  larguras(aba, [28, ...meses.map(() => 16), 16])
  if (meses.length < 2) aba.largura(1, 18)
  let linha = cabecalhoAba(aba, 'Contas bancárias', nota(d, quando))

  linha = secao(aba, linha, 'Resumo')
  const resumo = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Indicador', tipo: 'texto' },
      { titulo: 'Valor', tipo: 'moeda' },
      { titulo: 'Mês', tipo: 'texto' }
    ],
    [
      ['Saldo total atual', reais(s.totalAtual), s.mesAtual ? mesLabel(s.mesAtual) : 'Nenhum saldo lançado'],
      ['Mês anterior', s.totalAnterior === null ? null : reais(s.totalAnterior), s.mesAnterior ? mesLabel(s.mesAnterior) : '—'],
      ['Evolução', s.evolucao === null ? null : reais(s.evolucao), s.mesAtual && s.mesAnterior ? `${mesLabel(s.mesAnterior)} → ${mesLabel(s.mesAtual)}` : '—']
    ]
  )
  linha = resumo.fim + 2

  const corBanco = new Map(dados.bancos.map((b) => [b.id, corDoBanco(b)]))
  linha = secao(aba, linha, `Saldo por banco${s.mesAtual ? ` em ${mesLabel(s.mesAtual)}` : ''}`)
  const atual = tabela(
    aba,
    linha,
    0,
    [
      { titulo: 'Banco', tipo: 'texto' },
      { titulo: 'Saldo', tipo: 'moeda' }
    ],
    s.porBanco.map((b) => [b.bancoNome, reais(b.saldo)]),
    'Total'
  )
  linha = graficoAoLado(aba, atual, {
    tipo: 'barras',
    titulo: `Saldo por banco${s.mesAtual ? ` em ${mesLabel(s.mesAtual)}` : ''}`,
    rotulos: true,
    legenda: false,
    categorias: coluna(atual, 0),
    series: [{ nome: celula(atual.cabecalho, 1), valores: coluna(atual, 1), cor: VERDE, coresPontos: s.porBanco.map((b) => corBanco.get(b.bancoId) ?? VERDE) }]
  })

  linha = secao(aba, linha, 'Saldo de fechamento por mês')
  if (meses.length === 0) {
    aba.set(linha, 0, 'Nenhum saldo lançado no período.', 'nota')
    return aba
  }
  const bancos = dados.bancos.filter((b) => dados.saldos.some((x) => x.bancoId === b.id && meses.includes(x.mes)))
  const saldoDe = (bancoId: number, mes: string) => dados.saldos.find((x) => x.bancoId === bancoId && x.mes === mes)?.saldo ?? 0
  const grade = tabela(
    aba,
    linha,
    0,
    [{ titulo: 'Banco', tipo: 'texto' }, ...meses.map((m) => ({ titulo: mesLabel(m), tipo: 'moeda' as const }))],
    bancos.map((b) => [b.nome, ...meses.map((m) => reais(saldoDe(b.id, m)))]),
    'Total'
  )
  linha = grade.fim + 1

  const cabecalhoMeses: Faixa = { linha1: grade.cabecalho, col1: 1, linha2: grade.cabecalho, col2: meses.length }
  aba.grafico({
    tipo: 'linha',
    titulo: 'Evolução do saldo total',
    rotulos: true,
    legenda: false,
    categorias: cabecalhoMeses,
    series: [{ nome: celula(grade.linhaTotal!, 0), valores: { ...cabecalhoMeses, linha1: grade.linhaTotal!, linha2: grade.linhaTotal! }, cor: VERDE }],
    posicao: { linha, col: 0, largura: 4, altura: ALTURA_GRAFICO }
  })
  if (bancos.length > 0) {
    aba.grafico({
      tipo: 'colunas',
      titulo: 'Saldo por banco e mês',
      empilhado: true,
      categorias: cabecalhoMeses,
      series: bancos.map((b, i) => {
        const l = grade.primeira + i
        return { nome: celula(l, 0), valores: { ...cabecalhoMeses, linha1: l, linha2: l }, cor: corDoBanco(b) }
      }),
      posicao: { linha, col: 5, largura: 6, altura: ALTURA_GRAFICO }
    })
  }
  return aba
}

/** Tabela só com valores: o total é um número, não uma fórmula. Devolve a linha da próxima seção. */
function tabelaDeValores(aba: Aba, linha: number, colunas: { titulo: string; tipo: TipoColuna }[], linhas: Valor[][]): number {
  const t = tabela(aba, linha, 0, colunas, linhas)
  colunas.forEach((c, j) => {
    if (c.tipo === 'moeda') aba.set(t.fim, j, linhas.reduce((s, l) => s + (l[j] as number), 0), 'totalMoeda')
    else aba.set(t.fim, j, j === 0 ? 'Total' : null, 'totalTexto')
  })
  return t.fim + 3
}

/** Gastos do mês: as contas fixas, na ordem das categorias, e o transporte (o maior mês, como no orçamento). */
function gastosPorCategoria(d: Dashboard, categorias: Categoria[]): { nome: string; itens: { descricao: string; valor: Cents }[] }[] {
  const mes = d.orcamento.mes
  const grupos = categorias.map((cat) => ({
    nome: cat.nome,
    itens: d.contasFixas
      .filter((c) => c.categoriaId === cat.id)
      .map((c) => {
        const parcela = andamentoParcelas(c, mes, mesLabel)
        return { descricao: parcela ? `${c.descricao} (${parcela})` : c.descricao, valor: valorNoMes(c, mes) }
      })
  }))
  const maior = d.transportePorMes.reduce<Dashboard['transportePorMes'][number] | null>((m, x) => (!m || x.total > m.total ? x : m), null)
  if (maior) {
    grupos.push({
      nome: `Transporte por aplicativo (maior mês: ${mesLabel(maior.mes)})`,
      itens: d.apps.map((app) => ({ descricao: app, valor: maior.porApp[app] ?? 0 }))
    })
  }
  return grupos.map((g) => ({ ...g, itens: g.itens.filter((i) => i.valor > 0) })).filter((g) => g.itens.length > 0)
}

/** Contas a prazo ainda não quitadas; o que falta pagar inclui a parcela do mês de referência. */
function resumoContasAPrazo(d: Dashboard): Valor[][] {
  const mes = d.orcamento.mes
  return d.contasFixas.flatMap((c) => {
    const restantes = d.parcelasPorMes.flatMap((m) => m.itens.filter((i) => i.contaId === c.id).map((i) => ({ mes: m.mes, valor: i.valor })))
    if (restantes.length === 0) return []
    const falta = restantes.reduce((s, r) => s + r.valor, 0)
    return [[c.descricao, andamentoParcelas(c, mes, mesLabel), mesLabel(restantes.at(-1)!.mes), reais(valorNoMes(c, mes)), reais(c.valor), reais(falta)]]
  })
}

/**
 * Planilha enviada ao Google Drive na sincronização: quanto sobra, receitas, gastos por categoria
 * e contas a prazo. Uma aba só, com valores (sem fórmulas nem gráficos).
 */
export function montarResumoDrive(dados: Pick<DadosExportacao, 'dashboard' | 'categorias'>, quando = new Date()): Uint8Array {
  const d = dados.dashboard
  const o = d.orcamento
  const aba = new Aba('Resumo')
  larguras(aba, [48, 48, 18, 18, 18, 18])
  let linha = cabecalhoAba(aba, 'Resumo financeiro', `${geradoEm(quando)} · Mês de referência: ${mesLabel(o.mes)}`)
  const valor = { titulo: 'Valor', tipo: 'moeda' as const }

  linha = secao(aba, linha, 'Quanto sobra')
  const sobra = tabela(aba, linha, 0, [{ titulo: 'Item', tipo: 'texto' }, valor], [
    ['Receitas fixas', reais(o.totalReceitasFixas)],
    ['Economias por mês', reais(-o.totalAportes)],
    ['Parcelas a prazo fora das economias', reais(-o.parcelasAvulsas)]
  ])
  aba.set(sobra.fim, 0, 'Quanto sobra', 'totalTexto')
  aba.set(sobra.fim, 1, reais(o.quantoSobra), 'totalMoeda')
  linha = sobra.fim + 3

  linha = secao(aba, linha, 'Receitas')
  linha = tabelaDeValores(aba, linha, [{ titulo: 'Descrição', tipo: 'texto' }, valor], d.receitasFixas.map((r) => [r.descricao, reais(r.valor)]))

  const gastos = gastosPorCategoria(d, dados.categorias)
  linha = secao(aba, linha, 'Gastos por categoria')
  linha = tabelaDeValores(
    aba,
    linha,
    [{ titulo: 'Categoria', tipo: 'texto' }, valor],
    gastos.map((g) => [g.nome, reais(g.itens.reduce((s, i) => s + i.valor, 0))])
  )
  linha = secao(aba, linha, 'Gastos detalhados')
  linha = tabelaDeValores(
    aba,
    linha,
    [{ titulo: 'Categoria', tipo: 'texto' }, { titulo: 'Descrição', tipo: 'texto' }, valor],
    gastos.flatMap((g) => g.itens.map((i) => [g.nome, i.descricao, reais(i.valor)]))
  )

  linha = secao(aba, linha, 'Contas a prazo', 'O que falta pagar inclui a parcela do mês de referência.')
  const aPrazo = resumoContasAPrazo(d)
  if (aPrazo.length === 0) aba.set(linha, 0, 'Nenhuma conta a prazo em aberto.', 'nota')
  else {
    tabelaDeValores(
      aba,
      linha,
      [
        { titulo: 'Conta', tipo: 'texto' },
        { titulo: 'Parcela', tipo: 'texto' },
        { titulo: 'Termina em', tipo: 'texto' },
        { titulo: 'Parcela do mês', tipo: 'moeda' },
        { titulo: 'Valor total', tipo: 'moeda' },
        { titulo: 'Falta pagar', tipo: 'moeda' }
      ],
      aPrazo
    )
  }
  return gerarXlsx([aba], { titulo: 'Resumo financeiro', autor: 'Controle Financeiro', quando })
}

/** Monta as abas da planilha (função pura, testável sem Electron). */
export function montarPlanilha(dados: DadosExportacao, quando = new Date()): Uint8Array {
  return gerarXlsx([abaDashboard(dados, quando), abaOrcamento(dados, quando), abaContas(dados, quando)], {
    titulo: 'Controle Financeiro',
    autor: 'Controle Financeiro',
    quando
  })
}
