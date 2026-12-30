import { Bus, CircleHelp, GraduationCap, HeartPulse, ShoppingBag, Tag, Tv, Utensils, type LucideIcon } from 'lucide-react'
import type { BancoExtrato, CategoriaGasto, Extrato, TipoExtrato } from '@shared/extratos'
import { mesLabel } from '@shared/month'
import type { Cor } from '@renderer/components/indicadores'

/** Transporte, alimentação e compras têm cor própria; as demais ficam em cinza e se distinguem pelo ícone. */
export const CATEGORIA: Record<CategoriaGasto, { nome: string; icone: LucideIcon; cor: Cor }> = {
  transporte: { nome: 'Transporte', icone: Bus, cor: 'azul' },
  alimentacao: { nome: 'Alimentação', icone: Utensils, cor: 'verde' },
  compras: { nome: 'Compras', icone: ShoppingBag, cor: 'amarelo' },
  assinaturas: { nome: 'Assinaturas e serviços', icone: Tv, cor: 'cinza' },
  saude: { nome: 'Saúde', icone: HeartPulse, cor: 'cinza' },
  educacao: { nome: 'Educação', icone: GraduationCap, cor: 'cinza' },
  outros: { nome: 'Outros', icone: Tag, cor: 'cinza' }
}
const A_CATEGORIZAR = { nome: 'A categorizar', icone: CircleHelp, cor: 'cinza' as Cor }
export const categoriaDe = (c: CategoriaGasto | null) => (c ? CATEGORIA[c] : A_CATEGORIZAR)

export const TIPO_EXTRATO: Record<TipoExtrato, string> = { cartao: 'Cartão de crédito', conta: 'Conta bancária' }

/** O que baixar de cada banco para importar. */
export const O_QUE_BAIXAR: Record<BancoExtrato, string> = {
  Nubank: 'a fatura do cartão ou o extrato da conta, em CSV',
  'Banco do Brasil': 'a fatura do cartão, em PDF'
}

/** "Fatura do cartão Nubank · nov/2026" ou "Conta Nubank · nov/2026". */
export const nomeExtrato = (e: Extrato): string => `${e.tipo === 'cartao' ? 'Fatura do cartão' : 'Conta'} ${e.emissor} · ${mesLabel(e.mes)}`

/** 'YYYY-MM-DD' em "06/11/2026". */
export const dataLabel = (data: string): string => data.split('-').reverse().join('/')
