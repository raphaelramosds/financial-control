import type { Navegador } from './api'

export const navegador: Navegador = {
  baixar(nome, bytes, tipo) {
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: tipo }))
    const link = document.createElement('a')
    link.href = url
    link.download = nome
    document.body.append(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 60_000) // alguns navegadores leem o arquivo só depois do clique
  },
  escolherArquivo: () =>
    new Promise((ok, falha) => {
      const campo = document.createElement('input')
      campo.type = 'file' // sem filtro por extensão: o iPhone não conhece .db e bloquearia o arquivo
      campo.style.display = 'none'
      const encerrar = (): void => campo.remove()
      campo.addEventListener('cancel', () => {
        encerrar()
        ok(null)
      })
      campo.addEventListener('change', () => {
        encerrar()
        const arquivo = campo.files?.[0]
        if (!arquivo) return ok(null)
        arquivo.arrayBuffer().then((b) => ok(new Uint8Array(b)), falha)
      })
      document.body.append(campo) // fora da página, o Safari pode descartar o campo antes da escolha
      campo.click()
    }),
  confirmar: (mensagem) => window.confirm(mensagem)
}

const TRAVA = 'controle-financeiro'
const ASSUMIR = 'assumir-aba'

/**
 * Deixa o app aberto numa aba só. Devolve false se outra aba já está com ele; `aoPerder` avisa quando
 * outra aba o assume depois. Sem Web Locks (navegador antigo), a proteção fica por conta da gravação.
 */
export async function ocuparAba(aoPerder: () => void): Promise<boolean> {
  if (!navigator.locks) return true
  const assumir = sessionStorage.getItem(ASSUMIR) !== null
  sessionStorage.removeItem(ASSUMIR)
  const tentar = (): Promise<boolean> =>
    new Promise((ok) => {
      navigator.locks
        .request(TRAVA, assumir ? { steal: true } : { ifAvailable: true }, (trava) => {
          ok(trava !== null)
          return trava ? new Promise<void>(() => {}) : undefined // segura a trava enquanto a aba existir
        })
        .catch(aoPerder)
    })
  // ao recarregar, a trava da página anterior pode levar um instante para ser liberada
  for (let i = 0; i < 4; i++) {
    if (await tentar()) return true
    await new Promise((r) => setTimeout(r, 150))
  }
  return false
}

/** Recarrega esta aba tomando o app da outra. */
export function assumirAba(): void {
  sessionStorage.setItem(ASSUMIR, '1')
  location.reload()
}

/**
 * Publica a área que sobra com o teclado aberto. O iPhone não encolhe a página: sem isto, o rodapé
 * dos formulários ficaria atrás do teclado.
 */
export function acompanharTeclado(): void {
  const area = window.visualViewport
  if (!area) return
  const publicar = (): void => {
    if (area.scale > 1.01) return // zoom da pessoa, não o teclado
    const raiz = document.documentElement.style
    raiz.setProperty('--altura-visivel', `${area.height}px`)
    raiz.setProperty('--topo-visivel', `${area.offsetTop}px`)
    document.documentElement.toggleAttribute('data-teclado', window.innerHeight - area.height > 150)
  }
  area.addEventListener('resize', publicar)
  area.addEventListener('scroll', publicar)
  publicar()
}
