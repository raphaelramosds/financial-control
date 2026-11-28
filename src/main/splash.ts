import { app, BrowserWindow } from 'electron'
import icone from '../../resources/icon.png?asset'
import paginaSplash from '../../resources/splash.html?asset'

/** Tempo mínimo de exibição da splash, para ela não "piscar" quando o carregamento é rápido. */
export const TEMPO_MINIMO_SPLASH_MS = 1200

/** Janela pequena, sem moldura, exibida enquanto o app abre o banco e carrega a janela principal. */
export function criarSplash(): BrowserWindow {
  const splash = new BrowserWindow({
    width: 440,
    height: 300,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    center: true,
    show: false,
    title: 'Controle Financeiro',
    icon: icone,
    // mesmo verde do fundo da página, para não piscar branco antes de carregar
    backgroundColor: '#15803d',
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
  })
  splash.once('ready-to-show', () => splash.show())
  void splash.loadFile(paginaSplash, { query: { versao: app.getVersion() } })
  return splash
}

/**
 * Mostra a janela principal assim que ela estiver pronta e fecha a splash, respeitando o tempo
 * mínimo de exibição contado a partir de `inicio`.
 */
export function trocarSplashPelaJanela(splash: BrowserWindow, janela: BrowserWindow, inicio: number): void {
  janela.once('ready-to-show', () => {
    const espera = Math.max(0, TEMPO_MINIMO_SPLASH_MS - (Date.now() - inicio))
    setTimeout(() => {
      janela.show()
      if (!splash.isDestroyed()) splash.destroy()
    }, espera)
  })
}
