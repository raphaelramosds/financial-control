import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import type { SessaoGoogle } from '@shared/types'
import { criarContexto, type Contexto } from '../../core/contexto'
import { substituirBanco } from '../restauracao'
import type { Auth } from './auth'
import type { Drive } from '../../core/google/drive'
import { criarExclusivo, criarSincronizacao } from '../../core/google/sincronizacao'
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
  const exclusivo = criarExclusivo(google)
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
  const { sincronizar, consultar, recuperar } = criarSincronizacao(ctx, {
    ultimaSync: () => google?.estado.ativa()?.sync,
    ler: () =>
      comPastaTemporaria(async (pasta) => {
        const copia = join(pasta, 'envio.db')
        await ctx.conexao.sqlite.backup(copia)
        return readFileSync(copia)
      }),
    registrarEnvio: (sync) => google?.estado.registrarSync(sync),
    substituir: async (conteudo, sync) => {
      await comPastaTemporaria(async (pasta) => {
        const arquivo = join(pasta, 'recuperado.db')
        writeFileSync(arquivo, conteudo)
        await substituirBanco(ctx, arquivo, pastaSeguranca())
      })
      google?.estado.registrarSync(sync)
    }
  })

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
    sincronizar: (revisaoConfirmada?: string) => exclusivo((g) => sincronizar(g.drive, revisaoConfirmada)),
    consultar: () => exclusivo((g) => consultar(g.drive)),
    recuperar: (revisao: string) => exclusivo((g) => recuperar(g.drive, revisao))
  }
}

export type Integracao = ReturnType<typeof criarIntegracao>
