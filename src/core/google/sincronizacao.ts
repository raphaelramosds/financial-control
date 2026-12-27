import type { DadosNoDrive, ResultadoSincronizacao } from '@shared/types'
import type { Contexto } from '../contexto'
import { ErroNegocio } from '../repositories'
import { montarResumoDrive } from '../xlsx/abas'
import type { ArquivoDrive, Drive } from './drive'

/** Último envio ou recuperação feito neste aparelho. */
export interface Sincronizacao {
  arquivoId: string
  /** Revisão do arquivo no Drive que este aparelho enviou ou recuperou por último. */
  revisao: string
  /** Quando foi (ISO 8601). */
  em: string
}

/** Os dados deste aparelho: cada plataforma os guarda do seu jeito. */
export interface DadosLocais {
  ultimaSync(): Sincronizacao | undefined
  /** O arquivo do banco, completo. */
  ler(): Promise<Uint8Array>
  /** Anota que o conteúdo da última leitura foi enviado. */
  registrarEnvio(sync: Sincronizacao): void | Promise<void>
  /** Troca o banco local pelo recuperado, guardando antes uma cópia do atual. */
  substituir(conteudo: Uint8Array, sync: Sincronizacao): Promise<void>
}

/** Uma operação por vez: trocar de conta no meio de um envio misturaria os dados. */
export function criarExclusivo<G>(google: G | null) {
  let ocupado = false
  return async <T>(fn: (g: G) => Promise<T>): Promise<T> => {
    if (!google) throw new ErroNegocio('A integração com o Google não está configurada nesta versão do aplicativo.')
    if (ocupado) throw new ErroNegocio('Aguarde a operação em andamento com o Google terminar.')
    ocupado = true
    try {
      return await fn(google)
    } finally {
      ocupado = false
    }
  }
}

const syncDe = (arquivo: ArquivoDrive): Sincronizacao => ({ arquivoId: arquivo.id, revisao: arquivo.headRevisionId, em: new Date().toISOString() })

/** Envio e recuperação pelo Drive, com a mesma regra de conflito no desktop e na web. */
export function criarSincronizacao(ctx: Contexto, local: DadosLocais) {
  /** Envia a planilha de resumo, substituindo a anterior. Devolve a mensagem de erro, se falhar. */
  const enviarPlanilha = async (drive: Drive): Promise<string | undefined> => {
    try {
      const planilha = montarResumoDrive({ dashboard: ctx.resumo.dashboard(), categorias: ctx.repos.categorias.list() })
      await drive.enviar('planilha', planilha, await drive.consultar('planilha'))
      return undefined
    } catch (e) {
      console.error('Falha ao enviar a planilha:', e)
      return e instanceof ErroNegocio ? e.message : 'Erro inesperado ao gerar a planilha.'
    }
  }

  return {
    /**
     * Envia o banco e a planilha de resumo para o Drive. Se o arquivo de lá não é o último que este aparelho enviou ou
     * recuperou, devolve o conflito em vez de substituir; `revisaoConfirmada` é a que a pessoa aceitou perder.
     */
    async sincronizar(drive: Drive, revisaoConfirmada?: string): Promise<ResultadoSincronizacao> {
      const remoto = await drive.consultar('banco')
      const sync = local.ultimaSync()
      const conhecido = remoto && sync?.arquivoId === remoto.id && sync.revisao === remoto.headRevisionId
      if (remoto && !conhecido && remoto.headRevisionId !== revisaoConfirmada) {
        return { status: 'conflito', revisao: remoto.headRevisionId, modificadoEm: remoto.modifiedTime }
      }
      await local.registrarEnvio(syncDe(await drive.enviar('banco', await local.ler(), remoto)))
      // os dados já estão salvos: uma falha na planilha é avisada, mas não desfaz a sincronização
      const erroPlanilha = await enviarPlanilha(drive)
      return erroPlanilha ? { status: 'ok', erroPlanilha } : { status: 'ok' }
    },
    async consultar(drive: Drive): Promise<DadosNoDrive | null> {
      const r = await drive.consultar('banco')
      return r && { revisao: r.headRevisionId, modificadoEm: r.modifiedTime, tamanho: Number(r.size ?? 0) }
    },
    /** Substitui o banco local pelo do Drive (`revisao` é a que a pessoa viu e confirmou). */
    async recuperar(drive: Drive, revisao: string): Promise<void> {
      const remoto = await drive.consultar('banco')
      if (!remoto) throw new ErroNegocio('Não há dados salvos no seu Google Drive.')
      if (remoto.headRevisionId !== revisao) throw new ErroNegocio('Os dados no Google Drive mudaram agora há pouco. Tente recuperar de novo.')
      await local.substituir(await drive.baixar(remoto), syncDe(remoto))
    }
  }
}
