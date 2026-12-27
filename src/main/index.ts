import { join } from 'node:path'
import { pastaSeguranca } from './backup'
import { app, BrowserWindow } from 'electron'
import { criarContexto, type Contexto } from '../core/contexto'
import { criarGoogle } from './google'
import { BANCO_PADRAO } from './google/estado'
import { criarIntegracao } from './google/integracao'
import { registrarIpc } from './ipc'
import { criarJanela } from './janela'
import { criarSplash, trocarSplashPelaJanela } from './splash'

let ctx: Contexto | null = null

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const janela = BrowserWindow.getAllWindows().find((w) => w.isVisible())
    if (janela) {
      if (janela.isMinimized()) janela.restore()
      janela.focus()
    }
  })

  app.whenReady().then(() => {
    // Só no app instalado: em desenvolvimento (electron.exe) um AppUserModelID sem atalho
    // registrado faz o Windows mostrar o ícone do Electron na barra de tarefas, em vez do
    // ícone da janela.
    if (app.isPackaged) app.setAppUserModelId('br.controlefinanceiro.app')
    // A splash aparece primeiro; a janela principal carrega escondida e a substitui quando fica pronta.
    const inicio = Date.now()
    const splash = criarSplash()
    // cada conta Google tem o seu banco; sem conta, vale o do visitante
    const google = criarGoogle()
    ctx = criarContexto(join(app.getPath('userData'), google?.estado.ativa()?.banco ?? google?.estado.bancoVisitante() ?? BANCO_PADRAO))
    registrarIpc(ctx, criarIntegracao(ctx, google, pastaSeguranca))
    trocarSplashPelaJanela(splash, criarJanela({ show: false }), inicio)

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) criarJanela()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })

  app.on('will-quit', () => {
    ctx?.conexao.sqlite.close()
  })
}
