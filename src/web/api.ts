import { CANAIS } from '@shared/canais'
import type { Api, RecursosWeb, SessaoGoogle } from '@shared/types'
import { criarApiDeDados, mensagemDeErro } from '../core/api'
import { CONFIRMACAO_APAGAR, nomeBackup, PREFIXO_COPIA, validarArquivo } from '../core/backup'
import { criarContexto, type Contexto } from '../core/contexto'
import { criarExclusivo, criarSincronizacao } from '../core/google/sincronizacao'
import { apagarTodosOsDados } from '../core/db'
import { montarRelatorio, nomeRelatorio } from '../core/relatorio'
import { ErroNegocio } from '../core/repositories'
import { ErroOutraAba, type Armazenamento, type CopiaNova, type Gravacao } from './armazenamento'
import { alterarAtiva, bancoEmUso, comLogin, comoVisitante, contaAtiva, SEM_CONTAS, semLogin, type Contas } from './contas'
import type { Conta, GoogleWeb } from './google'
import { arquivos, type SqliteWeb } from './sqlite'

const TIPO_DB = 'application/vnd.sqlite3'
const TIPO_XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

export interface Navegador {
  baixar(nome: string, bytes: Uint8Array, tipo: string): void
  /** null se a pessoa desistir. */
  escolherArquivo(): Promise<Uint8Array | null>
  confirmar(mensagem: string): boolean
}

/** Usa os bytes como um arquivo durante `fn` (o SQLite da web abre arquivos pelo nome, como no desktop). */
function comArquivo<T>(bytes: Uint8Array | undefined, fn: (caminho: string) => T): T {
  const caminho = 'aberto.db'
  if (bytes) arquivos.set(caminho, bytes)
  try {
    return fn(caminho)
  } finally {
    arquivos.delete(caminho)
  }
}
const abrir = (bytes?: Uint8Array): Contexto => comArquivo(bytes, criarContexto)
const bytesDe = (ctx: Contexto): Uint8Array => (ctx.conexao.sqlite as unknown as SqliteWeb).serialize()

/** A Api das telas, com o banco em memória e cada alteração gravada em `armazenamento` antes de ser confirmada. */
export async function criarApiWeb(opcoes: {
  armazenamento: Armazenamento
  navegador: Navegador
  /** Liga o login do Google; devolve null quando o build não tem o ID do cliente. */
  criarGoogle: (contaAtiva: () => Conta | null) => GoogleWeb | null
  /** Chamado quando outra aba assume o app. */
  aoPerderAba: () => void
}): Promise<{ api: Api; web: RecursosWeb }> {
  const { armazenamento, navegador, aoPerderAba } = opcoes
  let contas = (await armazenamento.contas()) ?? SEM_CONTAS
  /** Nome do banco aberto em `armazenamento`. */
  let banco = bancoEmUso(contas)
  /** O que está gravado; é para onde a memória volta se uma gravação falhar. */
  let salvo = await armazenamento.ler(banco)
  if (salvo) comArquivo(salvo, validarArquivo)
  const ctx = abrir(salvo)

  const usar = (novo: Contexto): void => {
    const anterior = ctx.conexao.sqlite
    Object.assign(ctx, novo)
    anterior.close()
  }

  const gravar = async (novo: Gravacao, emQual = banco): Promise<void> => {
    try {
      await armazenamento.gravar(emQual, novo)
    } catch (e) {
      if (e instanceof ErroOutraAba) aoPerderAba()
      throw e
    }
    if (novo.contas) contas = novo.contas
  }

  let fila: Promise<unknown> = Promise.resolve()
  /** Uma gravação por vez, na ordem em que foram pedidas. */
  const naFila = <T>(fn: () => Promise<T>): Promise<T> => {
    const vez = fila.then(fn)
    fila = vez.catch(() => {})
    return vez
  }
  /** Altera o banco e só conclui depois de gravar. `aoGravar` diz como ficam as contas. */
  const alterar = <T>(fn: () => T, copia?: () => CopiaNova, aoGravar = (c: Contas) => alterarAtiva(c, { pendente: true })): Promise<T> =>
    naFila(async () => {
      const deSeguranca = copia?.()
      try {
        const r = fn()
        const bytes = bytesDe(ctx)
        await gravar({ bytes, copia: deSeguranca, contas: aoGravar(contas) })
        salvo = bytes
        return r
      } catch (e) {
        usar(abrir(salvo))
        throw e
      }
    })
  const copiaAgora = (motivo: string) => (): CopiaNova => ({ nome: `${PREFIXO_COPIA}${motivo}-${Date.now()}.db`, bytes: bytesDe(ctx) })

  /** Troca de conta. Só passa para o outro banco depois de ele abrir e de a sessão ser gravada: se algo falhar, nada muda. */
  const trocarSessao = (trocar: (c: Contas) => Contas): Promise<void> =>
    naFila(async () => {
      const novas = trocar(contas)
      const nome = bancoEmUso(novas)
      if (nome === banco) {
        // ao entrar pela primeira vez, os dados do visitante passam para a conta e ainda não estão no Drive
        const herdou = salvo !== undefined && !contaAtiva(novas)?.sync
        return gravar({ contas: herdou ? alterarAtiva(novas, { pendente: true }) : novas })
      }
      const bytes = await armazenamento.ler(nome)
      if (bytes) comArquivo(bytes, validarArquivo)
      const novo = abrir(bytes)
      try {
        await gravar({ contas: novas }, nome)
      } catch (e) {
        novo.conexao.sqlite.close()
        throw e
      }
      usar(novo)
      banco = nome
      salvo = bytes
    })

  const google = opcoes.criarGoogle(() => contaAtiva(contas))
  const exclusivo = criarExclusivo(google)
  const sessao = (): SessaoGoogle => {
    const conta = contaAtiva(contas)
    return {
      configurado: google !== null,
      email: conta?.email ?? null,
      visitante: contas.visitante,
      precisaEntrarDeNovo: false, // o acesso é renovado ao sincronizar
      ultimaSincronizacao: conta?.sync?.em ?? null,
      alteracoesPendentes: conta?.pendente ?? false
    }
  }
  /** O que estava gravado quando o envio começou: o que mudar depois continua pendente. */
  let enviado: Uint8Array | undefined
  const { sincronizar, consultar, recuperar } = criarSincronizacao(ctx, {
    ultimaSync: () => contaAtiva(contas)?.sync,
    ler: () =>
      naFila(async () => {
        enviado = salvo
        return salvo ?? bytesDe(ctx)
      }),
    registrarEnvio: (sync) => naFila(() => gravar({ contas: alterarAtiva(contas, { sync, pendente: salvo !== enviado }) })),
    substituir: async (conteudo, sync) => {
      comArquivo(conteudo, validarArquivo)
      await alterar(() => usar(abrir(conteudo)), copiaAgora('antes-recuperacao'), (c) => alterarAtiva(c, { sync, pendente: false }))
    }
  })
  const grupos = {
    ...criarApiDeDados(ctx),
    backup: {
      criar: () => {
        const nome = nomeBackup()
        navegador.baixar(nome, bytesDe(ctx), TIPO_DB)
        return nome
      },
      restaurar: async () => {
        const bytes = await navegador.escolherArquivo()
        if (!bytes) return false
        comArquivo(bytes, validarArquivo)
        if (!navegador.confirmar('Restaurar um backup substitui todos os dados atuais (uma cópia de segurança dos dados atuais será criada antes). Continuar?')) return false
        await alterar(() => usar(abrir(bytes)), copiaAgora('antes-restauracao'))
        return true
      }
    },
    google: {
      sessao,
      entrar: () =>
        exclusivo(async (g) => {
          const { id, email } = await g.auth.login()
          await trocarSessao((c) => comLogin(c, id, email))
          return sessao()
        }),
      entrarComoVisitante: () =>
        exclusivo(async () => {
          await trocarSessao(comoVisitante)
          return sessao()
        }),
      cancelarLogin: () => google?.auth.cancelarLogin(),
      sair: () =>
        exclusivo(async (g) => {
          await trocarSessao(semLogin)
          g.auth.esquecerAcesso()
        }),
      sincronizar: (revisaoConfirmada?: string) => exclusivo((g) => sincronizar(g.drive, revisaoConfirmada)),
      consultar: () => exclusivo((g) => consultar(g.drive)),
      recuperar: (revisao: string) => exclusivo((g) => recuperar(g.drive, revisao))
    },
    dados: {
      apagarTudo: async (confirmacao: string) => {
        if (confirmacao !== CONFIRMACAO_APAGAR) throw new ErroNegocio(`Digite ${CONFIRMACAO_APAGAR} para confirmar.`)
        let nome = ''
        await alterar(
          () => apagarTodosOsDados(ctx.conexao),
          () => {
            const copia = copiaAgora('antes-de-apagar')()
            nome = copia.nome
            return copia
          }
        )
        return nome
      }
    },
    relatorio: {
      exportarXlsx: (periodo?: Parameters<Api['relatorio']['exportarXlsx']>[0]) => {
        const quando = new Date()
        const nome = nomeRelatorio(quando)
        navegador.baixar(nome, montarRelatorio(ctx, periodo, quando), TIPO_XLSX)
        return nome
      }
    },
    app: { sair: () => {}, tema: () => {} }
  } as unknown as Record<string, Record<string, (...args: unknown[]) => unknown>>

  /** Como no desktop: os erros chegam às telas com a mensagem já pronta para o usuário. */
  const paraTela = <T>(fn: () => T | Promise<T>): Promise<T> =>
    Promise.resolve()
      .then(fn)
      .catch((e: unknown) => {
        throw new Error(mensagemDeErro(e))
      })

  const api: Record<string, Record<string, unknown>> = {}
  for (const canal of CANAIS) {
    const [grupo, metodo] = canal.split('.')
    const fn = grupos[grupo][metodo]
    const altera = /^(create|update|remove|removeMes|upsert|marcar|importar|categorizar|set)$/.test(metodo)
    api[grupo] ??= {}
    api[grupo][metodo] = (...args: unknown[]) => paraTela(async () => (await (altera ? alterar(() => fn(...args)) : fn(...args))) ?? null)
  }

  return {
    api: api as unknown as Api,
    web: {
      copias: {
        listar: () => paraTela(() => armazenamento.copias(banco)),
        baixar: (id) =>
          paraTela(async () => {
            const copia = await armazenamento.copia(id)
            if (!copia) throw new ErroNegocio('Esta cópia não existe mais.')
            navegador.baixar(copia.nome, copia.bytes, TIPO_DB)
          })
      }
    }
  }
}
