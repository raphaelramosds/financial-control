import { app, BrowserWindow, ipcMain, type IpcMainInvokeEvent } from 'electron'
import { ZodError } from 'zod'
import { CANAIS } from '@shared/canais'
import type { Api, IpcResult } from '@shared/types'
import type { Contexto } from '../../core/contexto'
import type { Integracao } from '../google/integracao'
import { ErroNegocio } from '../../core/repositories'
import { apagarDados, criarBackupManual, restaurarBackup } from '../backup'
import { exportarXlsx } from '../relatorio'

/** Mesma forma da Api do renderer, mas cada método pode responder de forma síncrona. */
type Implementacao = {
  [G in keyof Api]: {
    [M in keyof Api[G]]: Api[G][M] extends (...args: infer A) => Promise<infer R>
      ? (janela: BrowserWindow | null, ...args: A) => R | Promise<R>
      : never
  }
}

function implementacao(ctx: Contexto, google: Integracao): Implementacao {
  // Sempre lê ctx.repos/ctx.resumo na hora da chamada (o banco pode ter sido reaberto).
  const crud = <K extends 'bancos' | 'categorias' | 'contasFixas' | 'receitasFixas' | 'economias'>(k: K): Implementacao[K] =>
    ({
      list: () => ctx.repos[k].list(),
      create: (_: unknown, input: never) => ctx.repos[k].create(input),
      update: (_: unknown, id: number, input: never) => ctx.repos[k].update(id, input),
      remove: (_: unknown, id: number) => ctx.repos[k].remove(id)
    }) as unknown as Implementacao[K]
  return {
    bancos: crud('bancos'),
    categorias: crud('categorias'),
    contasFixas: crud('contasFixas'),
    receitasFixas: crud('receitasFixas'),
    economias: crud('economias'),
    transporte: {
      list: () => ctx.repos.transporte.list(),
      upsert: (_, input) => ctx.repos.transporte.upsert(input),
      removeMes: (_, mes) => ctx.repos.transporte.removeMes(mes)
    },
    saldos: {
      list: () => ctx.repos.saldos.list(),
      upsert: (_, input) => ctx.repos.saldos.upsert(input),
      removeMes: (_, mes) => ctx.repos.saldos.removeMes(mes)
    },
    config: {
      get: () => ctx.repos.config.get(),
      set: (_, input) => ctx.repos.config.set(input)
    },
    resumo: {
      orcamento: () => ctx.resumo.orcamento(),
      saldos: () => ctx.resumo.saldos(),
      dashboard: (_, periodo) => ctx.resumo.dashboard(periodo)
    },
    backup: {
      criar: (janela) => criarBackupManual(ctx, janela),
      restaurar: (janela) => restaurarBackup(ctx, janela)
    },
    google: {
      sessao: () => google.sessao(),
      entrar: async (janela) => {
        try {
          return await google.entrar()
        } finally {
          // o login termina no navegador: traz o app de volta para a frente
          if (janela?.isMinimized()) janela.restore()
          janela?.focus()
        }
      },
      entrarComoVisitante: () => google.entrarComoVisitante(),
      cancelarLogin: () => google.cancelarLogin(),
      sair: () => google.sair(),
      sincronizar: (_, revisaoConfirmada) => google.sincronizar(revisaoConfirmada),
      consultar: () => google.consultar(),
      recuperar: (_, revisao) => google.recuperar(revisao)
    },
    dados: {
      apagarTudo: (_, confirmacao) => apagarDados(ctx, confirmacao)
    },
    relatorio: {
      exportarXlsx: (janela, periodo) => exportarXlsx(ctx, janela, periodo)
    },
    app: {
      // Adiado para a resposta do IPC chegar ao renderer antes de as janelas fecharem.
      sair: () => {
        setImmediate(() => app.quit())
      }
    }
  }
}

function mensagemDeErro(e: unknown): string {
  if (e instanceof ZodError) return e.issues[0]?.message ?? 'Dados inválidos.'
  if (e instanceof ErroNegocio) return e.message
  console.error(e)
  return 'Ocorreu um erro inesperado. Tente novamente.'
}

export function registrarIpc(ctx: Contexto, google: Integracao): void {
  const impl = implementacao(ctx, google) as unknown as Record<string, Record<string, (...a: unknown[]) => unknown>>
  for (const canal of CANAIS) {
    const [grupo, metodo] = canal.split('.')
    const fn = impl[grupo][metodo]
    ipcMain.handle(canal, async (event: IpcMainInvokeEvent, ...args: unknown[]): Promise<IpcResult<unknown>> => {
      try {
        const janela = BrowserWindow.fromWebContents(event.sender)
        return { ok: true, data: (await fn(janela, ...args)) ?? null }
      } catch (e) {
        return { ok: false, error: mensagemDeErro(e) }
      }
    })
  }
}
