import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'

export const BANCO_PADRAO = 'financeiro.db'
/** Banco de quem usa o app sem login quando o padrão já é de uma conta. */
const BANCO_VISITANTE = 'financeiro-visitante.db'

export interface Sincronizacao {
  arquivoId: string
  /** Revisão do arquivo no Drive que este computador enviou ou recuperou por último. */
  revisao: string
  /** Quando foi (ISO 8601). */
  em: string
}

interface ContaSalva {
  email: string
  /** Nome do arquivo do banco local desta conta. */
  banco: string
  /** Refresh token cifrado; ausente depois de sair ou de o acesso ser revogado. */
  token?: string
  sync?: Sincronizacao
}

interface Estado {
  ativa: string | null
  /** A pessoa escolheu usar o app sem login. */
  visitante?: boolean
  /** Contas que já entraram neste computador, pelo id do Google. */
  contas: Record<string, ContaSalva>
}

export interface Cifra {
  cifrar(texto: string): Promise<string>
  decifrar(cifrado: string): Promise<string>
}

export interface ContaAtiva {
  id: string
  email: string
  banco: string
  sync?: Sincronizacao
}

/**
 * Contas Google deste computador, guardadas num arquivo ao lado do banco (e não dentro dele, para
 * o token não ir junto nos backups nem para o Drive).
 */
export function criarEstado(caminho: string, cifra: Cifra) {
  let estado: Estado = { ativa: null, contas: {} }
  if (existsSync(caminho)) {
    try {
      const lido = JSON.parse(readFileSync(caminho, 'utf8')) as Estado
      if (typeof lido.contas !== 'object' || lido.contas === null) throw new Error('formato inválido')
      estado = lido
    } catch (e) {
      console.error('Arquivo de contas ilegível; será recriado:', e)
      renameSync(caminho, `${caminho}.invalido`)
    }
  }

  const gravar = (novo: Estado): void => {
    // grava à parte e renomeia, para uma queda no meio não deixar o arquivo pela metade
    writeFileSync(`${caminho}.tmp`, JSON.stringify(novo, null, 2))
    renameSync(`${caminho}.tmp`, caminho)
    estado = novo
  }
  const padraoTemDono = (): boolean => Object.values(estado.contas).some((c) => c.banco === BANCO_PADRAO)
  const alterarAtiva = (alteracao: Partial<ContaSalva>): void => {
    if (!estado.ativa) return
    gravar({ ...estado, contas: { ...estado.contas, [estado.ativa]: { ...estado.contas[estado.ativa], ...alteracao } } })
  }

  return {
    ativa(): ContaAtiva | null {
      const conta = estado.ativa ? estado.contas[estado.ativa] : undefined
      return conta ? { id: estado.ativa!, email: conta.email, banco: conta.banco, sync: conta.sync } : null
    },
    async token(): Promise<string | null> {
      const token = estado.ativa ? estado.contas[estado.ativa]?.token : undefined
      if (!token) return null
      try {
        return await cifra.decifrar(token)
      } catch {
        return null // ex.: pasta de dados copiada de outro computador
      }
    },
    /** Banco local da conta: o que ela já usa, o banco padrão se ainda não tem dono, ou um só dela. */
    bancoDe(id: string): string {
      const conhecida = estado.contas[id]
      if (conhecida) return conhecida.banco
      return padraoTemDono() ? `financeiro-${id.replace(/[^A-Za-z0-9_-]/g, '')}.db` : BANCO_PADRAO
    },
    visitante: (): boolean => estado.ativa === null && estado.visitante === true,
    /** O visitante não vê os dados de quem já entrou: usa o banco padrão só enquanto ele não tem dono. */
    bancoVisitante: (): string => (padraoTemDono() ? BANCO_VISITANTE : BANCO_PADRAO),
    entrarComoVisitante: () => gravar({ ...estado, ativa: null, visitante: true }),
    cifrar: (token: string): Promise<string> => cifra.cifrar(token),
    /** `token` já vem cifrado, para a troca de banco e de sessão ser feita de uma vez. */
    entrar(id: string, email: string, token: string): void {
      const conta: ContaSalva = { ...estado.contas[id], email, banco: this.bancoDe(id), token }
      gravar({ ativa: id, contas: { ...estado.contas, [id]: conta } })
    },
    /** Sai da conta, mantendo qual banco é dela e a última sincronização. */
    sair(): void {
      alterarAtiva({ token: undefined })
      gravar({ ...estado, ativa: null, visitante: false })
    },
    esquecerToken: () => alterarAtiva({ token: undefined }),
    registrarSync: (sync: Sincronizacao) => alterarAtiva({ sync })
  }
}

export type EstadoGoogle = ReturnType<typeof criarEstado>
