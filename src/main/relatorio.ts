import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import { periodoInput, type PeriodoInput } from '@shared/schemas'
import type { TipoRelatorio } from '@shared/types'
import { criarJanela } from './janela'

const NOMES: Record<TipoRelatorio, string> = {
  dashboard: 'resumo',
  orcamento: 'orcamento',
  saldos: 'saldos-bancarios'
}

async function aguardarPronto(janela: BrowserWindow, timeoutMs = 15000): Promise<void> {
  const inicio = Date.now()
  while (Date.now() - inicio < timeoutMs) {
    const pronto = await janela.webContents.executeJavaScript('window.__relatorioPronto === true').catch(() => false)
    if (pronto) return
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error('Tempo esgotado ao gerar o relatório.')
}

/**
 * Renderiza a rota de relatório numa janela oculta (mesmo React/Recharts da interface)
 * e grava o resultado em PDF A4 no caminho escolhido pelo usuário.
 */
export async function exportarPdf(tipo: TipoRelatorio, pai: BrowserWindow | null, filtro?: PeriodoInput): Promise<string | null> {
  const p = periodoInput.parse(filtro ?? {})
  const data = new Date().toISOString().slice(0, 10)
  const opcoes = {
    title: 'Exportar relatório em PDF',
    defaultPath: join(app.getPath('documents'), `${NOMES[tipo]}-${data}.pdf`),
    filters: [{ name: 'PDF', extensions: ['pdf'] }]
  }
  const r = pai ? await dialog.showSaveDialog(pai, opcoes) : await dialog.showSaveDialog(opcoes)
  if (r.canceled || !r.filePath) return null

  const query = new URLSearchParams()
  if (p.de) query.set('de', p.de)
  if (p.ate) query.set('ate', p.ate)
  const janela = criarJanela({ show: false, hash: `/relatorio/${tipo}${query.size ? `?${query}` : ''}` })
  try {
    await aguardarPronto(janela)
    const pdf = await janela.webContents.printToPDF({
      pageSize: 'A4',
      printBackground: true,
      // a página do relatório tem ~1040px de largura; escala para caber na largura útil do A4
      scale: 0.64,
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 }
    })
    writeFileSync(r.filePath, pdf)
    return r.filePath
  } finally {
    janela.destroy()
  }
}
