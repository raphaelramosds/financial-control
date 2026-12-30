import { semAcentos, type Natureza } from '@shared/extratos'
import { parseToCents } from '@shared/money'
import { MES_REGEX } from '@shared/month'
import type { LeitorExtrato, LinhaExtrato } from '.'

/** Campos de uma linha CSV; os que têm vírgula vêm entre aspas, e aspas dentro deles, dobradas. */
function campos(linha: string): string[] {
  const lista: string[] = []
  for (const m of linha.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^",]*))/g)) lista.push(m[1]?.replaceAll('""', '"') ?? m[2])
  return lista
}

const linhasDe = (conteudo: string): string[] =>
  conteudo
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((l) => l.trim())
const cabecalho = (conteudo: string): string => semAcentos(linhasDe(conteudo)[0] ?? '').replace(/["\s]/g, '')

function dataValida(data: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !MES_REGEX.test(data.slice(0, 7))) return false
  const [ano, mes, dia] = data.split('-').map(Number)
  return dia >= 1 && dia <= new Date(ano, mes, 0).getDate()
}

/** Fatura do cartão: `Nubank_AAAA-MM-DD.csv`, com o vencimento no nome e as colunas date, title e amount. */
export const nubankCartao: LeitorExtrato = {
  tipo: 'cartao',
  emissor: 'Nubank',
  reconhece: (conteudo) => cabecalho(conteudo) === 'date,title,amount',
  vencimento: (arquivo) => {
    const data = arquivo.match(/\d{4}-\d{2}-\d{2}/)?.[0]
    return data && dataValida(data) ? data : null
  },
  ler: (conteudo) =>
    linhasDe(conteudo)
      .slice(1)
      .map((linha): LinhaExtrato | null => {
        const c = campos(linha)
        const [data, titulo, valor] = [c[0], c[1]?.trim(), parseToCents(c[2] ?? '')]
        if (c.length !== 3 || !dataValida(data) || !titulo || valor === null) return null
        const p = titulo.match(/^(.+?)\s+-\s+(?:Parcela\s+)?(\d{1,3})\/(\d{1,3})$/i)
        const parcelada = p !== null && Number(p[2]) >= 1 && Number(p[2]) <= Number(p[3])
        return {
          data,
          descricao: parcelada ? p[1].trim() : titulo,
          valor,
          parcela: parcelada ? Number(p[2]) : null,
          parcelas: parcelada ? Number(p[3]) : null,
          natureza: valor < 0 && /^pagamento recebido/i.test(titulo) ? 'transferencia' : 'gasto'
        }
      })
}

/** O pagamento da fatura já está, item a item, no extrato do cartão; o que se guarda ou resgata continua da pessoa. */
const NEUTROS = /^(pagamento d[ea] fatura|aplicacao|resgate|dinheiro (guardado|resgatado))/

function naturezaNaConta(descricao: string, valor: number): Natureza {
  const d = semAcentos(descricao)
  if (NEUTROS.test(d)) return 'transferencia'
  // estorno de compra: diminui o gasto, em vez de contar como dinheiro recebido
  return valor > 0 && !/^(estorno|reembolso)/.test(d) ? 'entrada' : 'gasto'
}

/** Extrato da conta: colunas Data (DD/MM/AAAA), Valor (negativo no que sai), Identificador e Descrição. */
export const nubankConta: LeitorExtrato = {
  tipo: 'conta',
  emissor: 'Nubank',
  reconhece: (conteudo) => cabecalho(conteudo) === 'data,valor,identificador,descricao',
  ler: (conteudo) =>
    linhasDe(conteudo)
      .slice(1)
      .map((linha): LinhaExtrato | null => {
        const c = campos(linha)
        const data = (c[0] ?? '').split('/').reverse().join('-')
        const valor = parseToCents(c[1] ?? '')
        // depois da operação e do nome vêm o CPF, a agência e a conta da outra pessoa, que o app não precisa guardar
        const descricao = (c[3] ?? '').split(' - ').slice(0, 2).join(' - ').trim()
        if (c.length !== 4 || !dataValida(data) || !descricao || valor === null) return null
        return { data, descricao, valor: valor === 0 ? 0 : -valor, parcela: null, parcelas: null, natureza: naturezaNaConta(descricao, valor) }
      })
}
