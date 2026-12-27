import { abrirBanco, type Conexao } from './db'
import { criarRepositorios, type Repositorios } from './repositories'
import { criarResumo } from './services/resumo'

/**
 * Estado da conexão com o banco. Fica num objeto mutável porque a restauração de backup
 * fecha e reabre o banco; os handlers IPC sempre leem `contexto.repos` no momento da chamada.
 */
export interface Contexto {
  caminho: string
  conexao: Conexao
  repos: Repositorios
  resumo: ReturnType<typeof criarResumo>
}

export function criarContexto(caminho: string): Contexto {
  const conexao = abrirBanco(caminho)
  const repos = criarRepositorios(conexao.db)
  return { caminho, conexao, repos, resumo: criarResumo(repos) }
}

/** Passa a usar o banco em `caminho` (o mesmo, depois de substituído, ou o de outra conta). Não fecha o anterior. */
export function abrirCaminho(ctx: Contexto, caminho: string): void {
  Object.assign(ctx, criarContexto(caminho))
}
