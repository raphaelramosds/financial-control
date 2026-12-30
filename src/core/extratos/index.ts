import type { BancoExtrato, LancamentoExtrato, TipoExtrato } from '@shared/extratos'
import type { Mes } from '@shared/month'
import { ErroNegocio } from '../erro'
import { nubankCartao, nubankConta } from './nubank'

export type LinhaExtrato = Omit<LancamentoExtrato, 'id' | 'categoria'>

/** Lê um tipo de extrato de um banco. Para aceitar outro formato, crie um leitor e acrescente-o a LEITORES; se o banco for novo, também a BANCOS_EXTRATO. */
export interface LeitorExtrato {
  tipo: TipoExtrato
  emissor: BancoExtrato
  /** O conteúdo, e não o nome do arquivo, diz de que banco e tipo é o extrato. */
  reconhece(conteudo: string): boolean
  /** Fatura: data 'YYYY-MM-DD' do vencimento, tirada do nome do arquivo; null se não houver. */
  vencimento?(arquivo: string): string | null
  /** null nas linhas que não foi possível entender. */
  ler(conteudo: string): (LinhaExtrato | null)[]
}

const LEITORES: LeitorExtrato[] = [nubankCartao, nubankConta]

export interface ExtratoLido {
  tipo: TipoExtrato
  emissor: string
  /** A fatura é de um mês só, o do vencimento; o extrato da conta é separado pelos meses dos lançamentos. */
  meses: { mes: Mes; vencimento: string | null; linhas: LinhaExtrato[] }[]
}

/** Identifica e lê o arquivo por inteiro ou falha: um extrato pela metade daria um total errado. */
export function lerExtrato(arquivo: string, conteudo: string): ExtratoLido {
  const leitor = LEITORES.find((l) => l.reconhece(conteudo))
  if (!leitor) throw new ErroNegocio(`"${arquivo}" não é um extrato reconhecido. Por enquanto, só os do Nubank em CSV, da fatura do cartão ou da conta, podem ser importados.`)
  const vencimento = leitor.vencimento?.(arquivo) ?? null
  if (leitor.tipo === 'cartao' && !vencimento) {
    throw new ErroNegocio(`O nome de "${arquivo}" precisa ter a data de vencimento da fatura, como no arquivo original: Nubank_2026-11-06.csv.`)
  }
  const lidas = leitor.ler(conteudo)
  if (lidas.length === 0) throw new ErroNegocio(`"${arquivo}" não tem lançamentos.`)
  const falha = lidas.indexOf(null)
  if (falha >= 0) throw new ErroNegocio(`Não foi possível ler o lançamento ${falha + 1} de "${arquivo}". Nada foi importado dele.`)
  const linhas = lidas as LinhaExtrato[]
  const { tipo, emissor } = leitor
  if (vencimento) return { tipo, emissor, meses: [{ mes: vencimento.slice(0, 7), vencimento, linhas }] }
  const meses = [...new Set(linhas.map((l) => l.data.slice(0, 7)))].sort()
  return { tipo, emissor, meses: meses.map((mes) => ({ mes, vencimento: null, linhas: linhas.filter((l) => l.data.startsWith(mes)) })) }
}
