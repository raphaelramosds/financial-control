import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { backupAutomatico } from './backup'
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
    app.setAppUserModelId('br.controlefinanceiro.app')
    ctx = criarContexto(join(app.getPath('userData'), 'financeiro.db'))
    registrarIpc(ctx)
    criarJanela()
    backupAutomatico(ctx).catch((e) => console.error('Falha no backup automático:', e))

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
