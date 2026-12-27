import type { Sincronizacao } from '../core/google/sincronizacao'

/** Banco de quem usa o app sem login; passa a ser da primeira conta que entrar, como no desktop. */
const BANCO_PADRAO = 'visitante'
/** Banco do visitante quando o padrão já é de uma conta. */
const BANCO_VISITANTE = 'visitante-sem-conta'

interface ContaWeb {
  email: string
  /** Nome do banco desta conta no armazenamento. */
  banco: string
  sync?: Sincronizacao
  /** Há alterações que ainda não foram para o Drive. */
  pendente?: boolean
}

/** Contas Google que já entraram neste navegador. O acesso ao Google não fica aqui: só em memória. */
export interface Contas {
  ativa: string | null
  /** A pessoa escolheu usar o app sem login. */
  visitante: boolean
  /** Pelo id do Google. */
  contas: Record<string, ContaWeb>
}

export const SEM_CONTAS: Contas = { ativa: null, visitante: false, contas: {} }

export const contaAtiva = (c: Contas): (ContaWeb & { id: string }) | null => (c.ativa && c.contas[c.ativa] ? { id: c.ativa, ...c.contas[c.ativa] } : null)

const padraoTemDono = (c: Contas): boolean => Object.values(c.contas).some((x) => x.banco === BANCO_PADRAO)
/** O visitante não vê os dados de quem já entrou. */
const bancoVisitante = (c: Contas): string => (padraoTemDono(c) ? BANCO_VISITANTE : BANCO_PADRAO)
export const bancoEmUso = (c: Contas): string => contaAtiva(c)?.banco ?? bancoVisitante(c)

export function comLogin(c: Contas, id: string, email: string): Contas {
  const conhecida: ContaWeb | undefined = c.contas[id]
  const banco = conhecida?.banco ?? (padraoTemDono(c) ? `conta-${id}` : BANCO_PADRAO)
  return { ativa: id, visitante: false, contas: { ...c.contas, [id]: { ...conhecida, banco, email } } }
}
export const comoVisitante = (c: Contas): Contas => ({ ...c, ativa: null, visitante: true })
/** Mantém qual banco é da conta e a última sincronização. */
export const semLogin = (c: Contas): Contas => ({ ...c, ativa: null, visitante: false })
export const alterarAtiva = (c: Contas, alteracao: Partial<ContaWeb>): Contas =>
  c.ativa && c.contas[c.ativa] ? { ...c, contas: { ...c.contas, [c.ativa]: { ...c.contas[c.ativa], ...alteracao } } } : c
