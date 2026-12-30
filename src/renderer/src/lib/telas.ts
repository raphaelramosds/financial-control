import { ArrowDownLeft, ArrowUpRight, CircleHelp, FileText, House, Settings, Wallet, type LucideIcon } from 'lucide-react'

/** Item do menu. O ícone aparece também no cabeçalho das telas dele. */
export interface ItemNav {
  to: string
  label: string
  icon: LucideIcon
  /** Começo do endereço das telas que pertencem ao item. */
  telas: string[]
  /** Fora da barra: abre pelo cartão do Início. */
  foraDoMenu?: boolean
}

export const PRINCIPAIS: ItemNav[] = [
  { to: '/inicio', label: 'Início', icon: House, telas: ['/inicio', '/saldos'] },
  { to: '/contas', label: 'Contas', icon: ArrowUpRight, telas: ['/contas'] },
  { to: '/receitas', label: 'Receitas', icon: ArrowDownLeft, telas: ['/receitas'] },
  { to: '/economias', label: 'Economias', icon: Wallet, telas: ['/economias', '/bancos'], foraDoMenu: true },
  { to: '/fatura', label: 'Fatura do cartão', icon: FileText, telas: ['/fatura'], foraDoMenu: true }
]
export const CONFIGURACOES: ItemNav = { to: '/configuracoes', label: 'Configurações', icon: Settings, telas: ['/configuracoes'] }
export const AJUDA: ItemNav = { to: '/manual', label: 'Ajuda', icon: CircleHelp, telas: ['/manual'] }
/** Itens do submenu dos três pontos que abrem uma tela. */
export const DO_MAIS = [CONFIGURACOES, AJUDA]

/** Item do menu a que o endereço pertence. */
export const telaAtual = (endereco: string): ItemNav | undefined => [...PRINCIPAIS, ...DO_MAIS].find((i) => i.telas.some((t) => endereco.startsWith(t)))
