import { useState } from 'react'
import type { Tema } from '@shared/types'

/**
 * Tema do app. A escolha fica no aparelho, fora do banco: não vai para o Drive nem muda ao restaurar um backup.
 * O módulo aplica o tema assim que é carregado, antes de as telas aparecerem.
 */
const CHAVE = 'tema'
const sistemaEscuro = window.matchMedia('(prefers-color-scheme: dark)')

function ler(): Tema {
  try {
    const t = localStorage.getItem(CHAVE)
    return t === 'claro' || t === 'sistema' ? t : 'escuro'
  } catch {
    return 'escuro' // navegador que bloqueia o armazenamento
  }
}

let escolhido = ler()

function pintar(claro: boolean): void {
  if (claro) document.documentElement.dataset.tema = 'claro'
  else delete document.documentElement.dataset.tema
  // cor da barra do navegador no celular
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', claro ? '#ffffff' : '#0a0a0a')
}

const aplicar = (): void => pintar(escolhido === 'claro' || (escolhido === 'sistema' && !sistemaEscuro.matches))

/** No desktop, a barra de título e os menus do sistema acompanham o tema. */
const avisarJanela = (): void => void window.api?.app.tema(escolhido).catch(() => {})

sistemaEscuro.addEventListener('change', aplicar)
// no papel, sempre texto escuro sobre fundo claro
window.addEventListener('beforeprint', () => pintar(true))
window.addEventListener('afterprint', aplicar)
aplicar()
avisarJanela()

export function useTema(): [Tema, (tema: Tema) => void] {
  const [tema, setTema] = useState(escolhido)
  return [
    tema,
    (novo) => {
      escolhido = novo
      try {
        localStorage.setItem(CHAVE, novo)
      } catch {
        // sem armazenamento, vale até fechar o app
      }
      aplicar()
      avisarJanela()
      setTema(novo)
    }
  ]
}
