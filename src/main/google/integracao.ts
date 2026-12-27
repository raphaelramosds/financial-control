import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { DadosNoDrive, ResultadoSincronizacao, SessaoGoogle } from '@shared/types'
import { criarContexto, type Contexto } from '../../core/contexto'
import { ErroNegocio } from '../../core/repositories'
import { substituirBanco } from '../restauracao'
import { montarResumoDrive } from '../../core/xlsx/abas'
import type { Auth } from './auth'
import type { ArquivoDrive, Drive } from '../../core/google/drive'
import type { EstadoGoogle } from './estado'

export interface Google {
  estado: EstadoGoogle
  auth: Auth
  drive: Drive
}

/** Executa com uma pasta temporária, apagada ao final (os arquivos têm os dados do usuário). */
async function comPastaTemporaria<T>(fn: (pasta: string) => Promise<T>): Promise<T> {
  const pasta = mkdtempSync(join(tmpdir(), 'controle-financeiro-'))
  try {
    return await fn(pasta)
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
}

/** Login, sincronização e recuperação. `google` é null quando o build não tem as credenciais do Google. */
export function criarIntegracao(ctx: Contexto, google: Google | null, pastaSeguranca: () => string) {
  let ocupado = false
  /** Uma operação por vez: trocar de conta no meio de um envio misturaria os dados. */
  const exclusivo = async <T>(fn: (g: Google) => Promise<T>): Promise<T> => {
    if (!google) throw new ErroNegocio('A integração com o Google não está configurada nesta versão do aplicativo.')
    if (ocupado) throw new ErroNegocio('Aguarde a operação em andamento com o Google terminar.')
    ocupado = true
    try {
      return await fn(google)
    } finally {
      ocupado = false
    }
  }
  const sessao = async (): Promise<SessaoGoogle> => {
    const semToken = google !== null && (await google.estado.token()) === null
    const conta = google?.estado.ativa() ?? null
    return {
      configurado: google !== null,
      email: conta?.email ?? null,
      visitante: google?.estado.visitante() ?? false,
      precisaEntrarDeNovo: conta !== null && semToken,
      ultimaSincronizacao: conta?.sync?.em ?? null
    }
  }
  /** Só passa para o outro banco depois de ele abrir e de a sessão ser gravada: se algo falhar, nada muda. */
  const usarBanco = (nome: string, gravarSessao: () => void): void => {
    const caminho = join(dirname(ctx.caminho), nome)
    const novo = caminho === ctx.caminho ? null : criarContexto(caminho)
    try {
      gravarSessao()
    } catch (e) {
      novo?.conexao.sqlite.close()
      throw e
    }
    if (!novo) return
    const anterior = ctx.conexao.sqlite
    Object.assign(ctx, novo)
    anterior.close()
  }
  const registrar = (g: Google, arquivo: ArquivoDrive): void =>
    g.estado.registrarSync({ arquivoId: arquivo.id, revisao: arquivo.headRevisionId, em: new Date().toISOString() })

  /** Envia a planilha de resumo, substituindo a anterior. Devolve a mensagem de erro, se falhar. */
  const enviarPlanilha = async (g: Google): Promise<string | undefined> => {
    try {
      const planilha = montarResumoDrive({ dashboard: ctx.resumo.dashboard(), categorias: ctx.repos.categorias.list() })
      await g.drive.enviar('planilha', planilha, await g.drive.consultar('planilha'))
      return undefined
    } catch (e) {
      console.error('Falha ao enviar a planilha:', e)
      return e instanceof ErroNegocio ? e.message : 'Erro inesperado ao gerar a planilha.'
    }
  }

  return {
    sessao,
    entrar: () =>
      exclusivo(async (g) => {
        const { id, email, refreshToken } = await g.auth.login()
        const token = await g.estado.cifrar(refreshToken)
        usarBanco(g.estado.bancoDe(id), () => g.estado.entrar(id, email, token))
        return sessao()
      }),
    /** Usa o app sem login (e sem Google Drive). */
    entrarComoVisitante: () =>
      exclusivo(async (g) => {
        usarBanco(g.estado.bancoVisitante(), () => g.estado.entrarComoVisitante())
        return sessao()
      }),
    cancelarLogin: () => google?.auth.cancelarLogin(),
    sair: () =>
      exclusivo(async (g) => {
        g.estado.sair()
        g.auth.esquecerAcesso()
      }),
    /**
     * Envia o banco e a planilha de resumo para o Drive. Se o arquivo de lá não é o último que este computador enviou ou
     * recuperou, devolve o conflito em vez de substituir; `revisaoConfirmada` é a que a pessoa aceitou perder.
     */
    sincronizar: (revisaoConfirmada?: string): Promise<ResultadoSincronizacao> =>
      exclusivo(async (g) => {
        const remoto = await g.drive.consultar('banco')
        const sync = g.estado.ativa()?.sync
        const conhecido = remoto && sync?.arquivoId === remoto.id && sync.revisao === remoto.headRevisionId
        if (remoto && !conhecido && remoto.headRevisionId !== revisaoConfirmada) {
          return { status: 'conflito', revisao: remoto.headRevisionId, modificadoEm: remoto.modifiedTime }
        }
        const conteudo = await comPastaTemporaria(async (pasta) => {
          const copia = join(pasta, 'envio.db')
          await ctx.conexao.sqlite.backup(copia)
          return readFileSync(copia)
        })
        registrar(g, await g.drive.enviar('banco', conteudo, remoto))
        // os dados já estão salvos: uma falha na planilha é avisada, mas não desfaz a sincronização
        const erroPlanilha = await enviarPlanilha(g)
        return erroPlanilha ? { status: 'ok', erroPlanilha } : { status: 'ok' }
      }),
    consultar: (): Promise<DadosNoDrive | null> =>
      exclusivo(async (g) => {
        const r = await g.drive.consultar('banco')
        return r && { revisao: r.headRevisionId, modificadoEm: r.modifiedTime, tamanho: Number(r.size ?? 0) }
      }),
    /** Substitui o banco local pelo do Drive (`revisao` é a que a pessoa viu e confirmou). */
    recuperar: (revisao: string): Promise<void> =>
      exclusivo(async (g) => {
        const remoto = await g.drive.consultar('banco')
        if (!remoto) throw new ErroNegocio('Não há dados salvos no seu Google Drive.')
        if (remoto.headRevisionId !== revisao) throw new ErroNegocio('Os dados no Google Drive mudaram agora há pouco. Tente recuperar de novo.')
        const conteudo = await g.drive.baixar(remoto)
        await comPastaTemporaria(async (pasta) => {
          const arquivo = join(pasta, 'recuperado.db')
          writeFileSync(arquivo, conteudo)
          await substituirBanco(ctx, arquivo, pastaSeguranca())
        })
        registrar(g, remoto)
      })
  }
}

export type Integracao = ReturnType<typeof criarIntegracao>
