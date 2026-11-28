import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { criarContexto, type Contexto } from './contexto'
import { registrarIpc } from './ipc'
import { criarJanela } from './janela'

let ctx: Contexto | null = null

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const [janela] = BrowserWindow.getAllWindows()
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
    ctx = criarContexto(join(app.getPath('userData'), 'financeiro.db'))
    registrarIpc(ctx)
    criarJanela()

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
