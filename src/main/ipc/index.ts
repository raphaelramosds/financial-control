import { app, BrowserWindow, ipcMain, nativeTheme, type IpcMainInvokeEvent } from 'electron'
import { CANAIS } from '@shared/canais'
import type { Api, IpcResult } from '@shared/types'
import { criarApiDeDados, mensagemDeErro, type ApiDeDados } from '../../core/api'
import type { Contexto } from '../../core/contexto'
import type { Integracao } from '../google/integracao'
import { apagarDados, criarBackupManual, restaurarBackup } from '../backup'
import { exportarXlsx } from '../relatorio'

/** O que depende do desktop: mesma forma da Api do renderer, mas cada método recebe a janela e pode responder de forma síncrona. */
type Implementacao = {
  [G in Exclude<keyof Api, keyof ApiDeDados>]: {
    [M in keyof Api[G]]: Api[G][M] extends (...args: infer A) => Promise<infer R>
      ? (janela: BrowserWindow | null, ...args: A) => R | Promise<R>
      : never
  }
}

function implementacao(ctx: Contexto, google: Integracao): Implementacao {
  return {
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
      },
      tema: (janela, tema) => {
        nativeTheme.themeSource = ({ escuro: 'dark', claro: 'light', sistema: 'system' } as const)[tema]
        // aparece nas bordas enquanto a janela é redimensionada
        janela?.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#0a0a0a' : '#ffffff')
      }
    }
  }
}

export function registrarIpc(ctx: Contexto, google: Integracao): void {
  type Grupos = Record<string, Record<string, (...a: unknown[]) => unknown>>
  const dados = criarApiDeDados(ctx) as unknown as Grupos
  const desktop = implementacao(ctx, google) as unknown as Grupos
  for (const canal of CANAIS) {
    const [grupo, metodo] = canal.split('.')
    const fn = grupo in dados ? (_janela: unknown, ...args: unknown[]) => dados[grupo][metodo](...args) : desktop[grupo][metodo]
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
