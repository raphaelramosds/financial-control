import { CANAIS } from '@shared/canais'
import type { Api, RecursosWeb } from '@shared/types'
import { criarApiDeDados, mensagemDeErro } from '../core/api'
import { CONFIRMACAO_APAGAR, nomeBackup, PREFIXO_COPIA, validarArquivo } from '../core/backup'
import { criarContexto, type Contexto } from '../core/contexto'
import { apagarTodosOsDados } from '../core/db'
import { montarRelatorio, nomeRelatorio } from '../core/relatorio'
import { ErroNegocio } from '../core/repositories'
import { ErroOutraAba, type Armazenamento, type CopiaNova } from './armazenamento'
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
  /** Nome do banco em `armazenamento`. */
  banco: string
  navegador: Navegador
  /** Chamado quando outra aba assume o app. */
  aoPerderAba: () => void
}): Promise<{ api: Api; web: RecursosWeb }> {
  const { armazenamento, banco, navegador, aoPerderAba } = opcoes
  /** O que está gravado; é para onde a memória volta se uma gravação falhar. */
  let salvo = await armazenamento.ler(banco)
  if (salvo) comArquivo(salvo, validarArquivo)
  const ctx = abrir(salvo)

  const usar = (novo: Contexto): void => {
    const anterior = ctx.conexao.sqlite
    Object.assign(ctx, novo)
    anterior.close()
  }

  let fila: Promise<unknown> = Promise.resolve()
  /** Altera o banco e só conclui depois de gravar. Uma alteração por vez, na ordem em que foram pedidas. */
  const alterar = <T>(fn: () => T, copia?: () => CopiaNova): Promise<T> => {
    const vez = fila.then(async () => {
      const deSeguranca = copia?.()
      try {
        const r = fn()
        const bytes = bytesDe(ctx)
        await armazenamento.gravar(banco, bytes, deSeguranca)
        salvo = bytes
        return r
      } catch (e) {
        usar(abrir(salvo))
        if (e instanceof ErroOutraAba) aoPerderAba()
        throw e
      }
    })
    fila = vez.catch(() => {})
    return vez
  }
  const copiaAgora = (motivo: string) => (): CopiaNova => ({ nome: `${PREFIXO_COPIA}${motivo}-${Date.now()}.db`, bytes: bytesDe(ctx) })

  const semGoogle = (): never => {
    throw new ErroNegocio('O login com o Google ainda não está disponível na versão web.')
  }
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
      sessao: () => ({ configurado: false, email: null, visitante: false, precisaEntrarDeNovo: false, ultimaSincronizacao: null }),
      entrar: semGoogle,
      entrarComoVisitante: semGoogle,
      cancelarLogin: semGoogle,
      sair: semGoogle,
      sincronizar: semGoogle,
      consultar: semGoogle,
      recuperar: semGoogle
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
    app: { sair: () => {} }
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
    const altera = /^(create|update|remove|removeMes|upsert|set)$/.test(metodo)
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
