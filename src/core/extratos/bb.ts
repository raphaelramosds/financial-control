import { semAcentos } from '@shared/extratos'
import { parseToCents } from '@shared/money'
import type { LeitorExtrato, LinhaExtrato } from '.'
import { ErroNegocio } from '../erro'
import { dataValida } from './data'

const VALOR = /^R\$ ?-?[\d.]+,\d{2}$/
/** Nas compras, o estabelecimento ocupa até 22 letras, e a cidade vem depois. */
const TAMANHO_NOME = 22

/** As linhas da lista de lançamentos, até o total; as colunas são separadas por tab. */
function lista(conteudo: string): string[] {
  const linhas = conteudo.split('\n')
  const inicio = linhas.findIndex((l) => semAcentos(l).startsWith('lancamentos nesta fatura'))
  const fim = linhas.findIndex((l, i) => i > inicio && semAcentos(l).startsWith('total da fatura'))
  return inicio < 0 || fim < 0 ? [] : linhas.slice(inicio + 1, fim + 1)
}

/** O valor no fim da linha; null se não houver ou não for em reais. */
function valorDe(linha: string): number | null {
  const ultimo = linha.split('\t').at(-1)!
  return VALOR.test(ultimo) ? parseToCents(ultimo) : null
}

/** DD/MM/AAAA que vem depois do rótulo, em 'YYYY-MM-DD'. */
function dataApos(conteudo: string, rotulo: string): string | null {
  const m = conteudo.slice(Math.max(0, conteudo.indexOf(rotulo))).match(/\b(\d{2})\/(\d{2})\/(\d{4})\b/)
  const data = m && `${m[3]}-${m[2]}-${m[1]}`
  return conteudo.includes(rotulo) && data && dataValida(data) ? data : null
}

/** A lista só traz dia e mês. O ano é o mais recente que não passe do fechamento, voltando um mês por parcela já cobrada. */
function dataCompleta(dia: string, mes: string, fechamento: string, parcela: number): string | null {
  const [ano, mesFechamento] = fechamento.split('-').map(Number)
  const indice = ano * 12 + mesFechamento - 1 - (parcela - 1)
  const limite = `${String((indice % 12) + 1).padStart(2, '0')}-${fechamento.slice(8)}`
  const anoLimite = Math.floor(indice / 12)
  const data = `${`${mes}-${dia}` <= limite ? anoLimite : anoLimite - 1}-${mes}-${dia}`
  return dataValida(data) ? data : null
}

function lerLinha(linha: string, fechamento: string): LinhaExtrato | null {
  const colunas = linha.split('\t')
  const valor = valorDe(linha)
  const [dia, mes] = colunas[0].split('/')
  const textos = colunas.slice(1, -1)
  if (/^[A-Z]{2}$/.test(textos.at(-1) ?? '')) textos.pop() // país
  const texto = textos.join(' ').trim()
  if (valor === null || !texto) return null

  const p = texto.match(/^(.+?)\s+PARC\s+(\d{1,3})\/(\d{1,3})(?:\s|$)/i)
  const parcelada = p !== null && Number(p[2]) >= 1 && Number(p[2]) <= Number(p[3])
  const data = dataCompleta(dia, mes, fechamento, parcelada ? Number(p[2]) : 1)
  if (!data) return null

  let descricao = texto
  if (parcelada) descricao = p[1]
  else if (textos.length > 1) descricao = textos.slice(0, -1).join(' ')
  else if (texto[TAMANHO_NOME] === ' ') descricao = texto.slice(0, TAMANHO_NOME)
  return {
    data,
    descricao: descricao.trim(),
    valor,
    parcela: parcelada ? Number(p[2]) : null,
    parcelas: parcelada ? Number(p[3]) : null,
    natureza: valor < 0 && /^(pgto|pagto|pagamento)\b/i.test(texto) ? 'transferencia' : 'gasto'
  }
}

/** Fatura do cartão (Ourocard) em PDF, já convertida em texto por src/shared/pdf.ts. */
export const bbCartao: LeitorExtrato = {
  tipo: 'cartao',
  emissor: 'Banco do Brasil',
  reconhece: (conteudo) => /\bbb\.com\.br\b/.test(conteudo) && lista(conteudo).length > 0,
  vencimento: (_arquivo, conteudo) => dataApos(conteudo, 'Vencimento'),
  ler: (conteudo) => {
    const fechamento = dataApos(conteudo, 'Fatura fechada em')
    if (!fechamento) throw new ErroNegocio('Não foi possível encontrar a data de fechamento na fatura do Banco do Brasil. Nada foi importado dela.')
    const linhas = lista(conteudo)
    const lidas = linhas.filter((l) => /^\d{2}\/\d{2}\t/.test(l)).map((l) => lerLinha(l, fechamento))
    // o saldo anterior já está na fatura do mês passado: não é lançamento, mas entra na conferência do total
    const saldo = linhas.find((l) => semAcentos(l).startsWith('saldo fatura anterior'))
    const soma = lidas.reduce((s, l) => s + (l?.valor ?? 0), saldo ? (valorDe(saldo) ?? 0) : 0)
    if (!lidas.includes(null) && soma !== valorDe(linhas.at(-1)!)) {
      throw new ErroNegocio('A soma dos lançamentos não confere com o total da fatura do Banco do Brasil. Nada foi importado dela.')
    }
    return lidas
  }
}
