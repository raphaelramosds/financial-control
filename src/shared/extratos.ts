/**
 * Regras dos extratos, da fatura do cartão de crédito ou da conta bancária: categoria de cada lançamento, totais e parcelas a pagar.
 * Funções puras. A leitura do arquivo de cada banco fica em src/core/extratos.
 */
import type { Cents } from './money'
import { proximoMes, type Mes } from './month'
import { indiceMes } from './parcelas'

export const CATEGORIAS_GASTO = ['transporte', 'alimentacao', 'compras', 'assinaturas', 'saude', 'educacao', 'outros'] as const
export type CategoriaGasto = (typeof CATEGORIAS_GASTO)[number]

/** Bancos de que o app lê os arquivos, na ordem da tela. Ao acrescentar um, crie o leitor dele em src/core/extratos. */
export const BANCOS_EXTRATO = ['Nubank', 'Banco do Brasil'] as const
export type BancoExtrato = (typeof BANCOS_EXTRATO)[number]

/** Fatura do cartão de crédito ou extrato da conta bancária. */
export const TIPOS_EXTRATO = ['cartao', 'conta'] as const
export type TipoExtrato = (typeof TIPOS_EXTRATO)[number]

/** Só os gastos entram nos totais. Transferência: pagamento da fatura ou dinheiro guardado e resgatado. */
export const NATUREZAS = ['gasto', 'entrada', 'transferencia'] as const
export type Natureza = (typeof NATUREZAS)[number]

export interface LancamentoExtrato {
  id: number
  /** Data 'YYYY-MM-DD'. */
  data: string
  /** Sem o "Parcela 3/10", que vai em `parcela` e `parcelas`. */
  descricao: string
  /** Positivo no que sai; negativo nos descontos, estornos, pagamentos da fatura e entradas. */
  valor: Cents
  parcela: number | null
  parcelas: number | null
  natureza: Natureza
  /** null = não foi possível identificar; falta a pessoa escolher. */
  categoria: CategoriaGasto | null
}

export interface Extrato {
  id: number
  tipo: TipoExtrato
  /** O banco. */
  emissor: string
  /** Fatura: mês do vencimento. Conta: mês dos lançamentos. */
  mes: Mes
  /** Data 'YYYY-MM-DD', só nas faturas. */
  vencimento: string | null
  lancamentos: LancamentoExtrato[]
}

/** Pix e transferências vão para pessoas, cada vez por um motivo: a categoria vale só para o lançamento. */
export const ehPix = (descricao: string): boolean => /^(pix|transferencia) /.test(semAcentos(descricao))

export const semAcentos = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/**
 * Nome que identifica o estabelecimento nas várias formas em que aparece: sem acentos, sem maiúsculas, sem a
 * operadora ("Dl*", "Mp *"), sem "Compra no débito" e sem o "Desconto Antecipação", para o desconto ficar na categoria da compra.
 */
export function chaveEstabelecimento(descricao: string): string {
  return semAcentos(descricao)
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(desconto antecipacao |(compra no debito|estorno|pagamento de boleto efetuado) - )/, '')
    .replace(/^(dl|pg|mp|dm|ec)\s*\*\s*/, '')
}

/** A primeira que combina vale: "Mercado*Mercadolivre" é compra, e não mercado; "Uber Eats" é comida, e não transporte. */
const REGRAS: [CategoriaGasto, RegExp][] = [
  ['outros', /\b(iof|juros|multa|encargos|anuidade)\b/],
  ['assinaturas', /spotify|netflix|youtube|melimais|meli\+|^google\b|disney|\bhbo\b|prime video|amazon prime|globoplay|deezer|icloud|apple\.com|openai|chatgpt|anthropic|\bclaude\b|^claro\b|^vivo\b|^tim\b/],
  ['compras', /mercado ?livre|aliexpress|amazon|shopee|shein|magalu|magazine luiza|americanas|kabum|casas bahia|riachuelo|\brenner\b|\bc&a\b|brooksfield|leschemises|world tennis|netshoes|centauro|decathlon|havan|leroy merlin|computacao|importados|\bbiju|ziper|papelaria|livraria|^leitura/],
  ['alimentacao', /uber ?eats|ifood|supermercado|\bmercad(o|inho)\b(?! ?pago)|hortifruti|\bassai\b|atacadao|carrefour|padaria|panificadora|restaurante|lanch(e|onete)|salgados|\bbolos?\b|hot ?dog|\bsabor\b|\bdoces?\b|milk ?(shake|y ?moo)|cookies|cozinha|\bguarana\b|\bfrutas?\b|pizza|burger|\bacai\b|sorvete|\bcafe\b|churrasc|b[ou]dega|\bchapa\b|\bchef\b/],
  ['saude', /farmacia|drogaria|drogasil|droga raia|pague menos|clinica|laboratorio|odonto|hospital/],
  ['transporte', /\buber|\b99 ?(ride|app|pop|taxi|tecnologia)|cabify|indrive|\btaxi\b|\bposto\b|combustive|estacionamento|pedagio/],
  ['educacao', /educacao|escola|\bcursos?\b|faculdade|universidade|udemy|alura/]
]

/** Categoria pelo nome do estabelecimento; null se o nome não diz. */
export function categoriaAutomatica(descricao: string): CategoriaGasto | null {
  if (ehPix(descricao)) return null
  const chave = chaveEstabelecimento(descricao)
  return REGRAS.find(([, regra]) => regra.test(chave))?.[0] ?? null
}

/** O que conta como gasto: tudo, menos entradas e transferências. Descontos e estornos diminuem o total. */
export const gastos = (f: Extrato): LancamentoExtrato[] => f.lancamentos.filter((l) => l.natureza === 'gasto')

const somar = (lista: LancamentoExtrato[]): Cents => lista.reduce((s, l) => s + l.valor, 0)

export const totalGasto = (f: Extrato): Cents => somar(gastos(f))

export interface GastoPorCategoria {
  categoria: CategoriaGasto | null
  total: Cents
  lancamentos: LancamentoExtrato[]
}

/** As categorias com lançamentos, na ordem de CATEGORIAS_GASTO; os não identificados vão por último. */
export function gastosPorCategoria(f: Extrato): GastoPorCategoria[] {
  return [...CATEGORIAS_GASTO, null]
    .map((categoria) => {
      const lancamentos = gastos(f).filter((l) => l.categoria === categoria)
      return { categoria, lancamentos, total: somar(lancamentos) }
    })
    .filter((g) => g.lancamentos.length > 0)
}

export interface Pendencia {
  /** Categorizar este lançamento resolve todos os do grupo. */
  lancamentoId: number
  descricao: string
  data: string
  quantidade: number
  total: Cents
}

/** O que falta categorizar, um item por estabelecimento (ou por Pix), do maior valor ao menor. */
export function pendencias(f: Extrato): Pendencia[] {
  const grupos = new Map<string, Pendencia>()
  for (const l of gastos(f).filter((x) => x.categoria === null)) {
    const chave = ehPix(l.descricao) ? `#${l.id}` : chaveEstabelecimento(l.descricao)
    const g = grupos.get(chave) ?? { lancamentoId: l.id, descricao: l.descricao, data: l.data, quantidade: 0, total: 0 }
    // o nome da compra, e não o do desconto dela
    if (l.valor > 0 && g.total <= 0) g.descricao = l.descricao
    grupos.set(chave, { ...g, quantidade: g.quantidade + 1, total: g.total + l.valor })
  }
  return [...grupos.values()].sort((a, b) => b.total - a.total)
}

export interface CompraParcelada {
  descricao: string
  parcelas: number
  /** Última parcela mensal cobrada até a fatura de referência. */
  atual: number
  /** Parcelas que ainda não foram cobradas nem antecipadas, com o mês da fatura em que devem vir. */
  faltam: { numero: number; mes: Mes }[]
  valorParcela: Cents
  valorRestante: Cents
}

interface Compra {
  emissor: string
  chave: string
  descricao: string
  parcelas: number
  valor: Cents
  pagas: Set<number>
  mes: Mes
  /** Menor parcela da última fatura em que apareceu: a do mês. As maiores, na mesma fatura, foram antecipadas. */
  regular: number
}

/**
 * Compras parceladas com parcelas a pagar depois da fatura de `mes`. O extrato não identifica a compra, então as
 * parcelas são ligadas pelo estabelecimento, número de parcelas e valor (que varia alguns centavos na primeira).
 */
export function parcelasAPagar(faturas: Extrato[], mes: Mes): CompraParcelada[] {
  const compras: Compra[] = []
  const ate = faturas.filter((f) => f.tipo === 'cartao' && f.mes <= mes).sort((a, b) => a.mes.localeCompare(b.mes))
  for (const f of ate) {
    const linhas = f.lancamentos.filter((l) => l.parcela !== null && l.parcelas !== null && l.valor > 0).sort((a, b) => a.parcela! - b.parcela!)
    for (const l of linhas) {
      const [numero, parcelas, chave] = [l.parcela!, l.parcelas!, chaveEstabelecimento(l.descricao)]
      const diferenca = (c: Compra) => Math.abs(c.valor - l.valor)
      const compra = compras
        .filter((c) => c.emissor === f.emissor && c.chave === chave && c.parcelas === parcelas && diferenca(c) < parcelas && !c.pagas.has(numero) && (c.mes === f.mes || numero > c.regular))
        .sort((a, b) => diferenca(a) - diferenca(b))[0]
      if (!compra) {
        compras.push({ emissor: f.emissor, chave, descricao: l.descricao, parcelas, valor: l.valor, pagas: new Set([numero]), mes: f.mes, regular: numero })
        continue
      }
      compra.pagas.add(numero)
      compra.valor = l.valor
      if (compra.mes !== f.mes) Object.assign(compra, { mes: f.mes, regular: numero })
    }
  }
  return compras
    .flatMap((c): CompraParcelada[] => {
      const ultima = ate.filter((f) => f.emissor === c.emissor).at(-1)!.mes
      const atual = c.regular + indiceMes(ultima) - indiceMes(c.mes)
      // sumiu da fatura sem ter sido antecipada: foi cancelada ou quitada numa fatura que não foi importada
      if (c.mes !== ultima && !c.pagas.has(atual)) return []
      const faltam: CompraParcelada['faltam'] = []
      for (let numero = atual + 1, m = proximoMes(ultima); numero <= c.parcelas; numero++, m = proximoMes(m)) if (!c.pagas.has(numero)) faltam.push({ numero, mes: m })
      if (faltam.length === 0) return []
      return [{ descricao: c.descricao, parcelas: c.parcelas, atual, faltam, valorParcela: c.valor, valorRestante: c.valor * faltam.length }]
    })
    .sort((a, b) => b.valorRestante - a.valorRestante)
}
