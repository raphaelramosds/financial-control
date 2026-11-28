import { join } from 'node:path'
import { BrowserWindow, shell } from 'electron'
import icone from '../../resources/icon.png?asset'

const PRELOAD = join(__dirname, '../preload/index.js')

export function criarJanela(opcoes: { show?: boolean; hash?: string } = {}): BrowserWindow {
  const janela = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    show: false,
    title: 'Controle Financeiro',
    icon: icone,
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      preload: PRELOAD,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  if (opcoes.show !== false) janela.once('ready-to-show', () => janela.show())

  // Links externos abrem no navegador, nunca dentro do app.
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  janela.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(process.env.ELECTRON_RENDERER_URL ?? 'file://')) e.preventDefault()
  })

  const hash = opcoes.hash ?? ''
  if (process.env.ELECTRON_RENDERER_URL) {
    void janela.loadURL(`${process.env.ELECTRON_RENDERER_URL}#${hash}`)
  } else {
    void janela.loadFile(join(__dirname, '../renderer/index.html'), { hash })
  }
  return janela
}
