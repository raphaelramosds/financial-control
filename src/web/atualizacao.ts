const INTERVALO_MS = 60 * 60_000

/** Aviso discreto, acima da barra inferior do celular. Fica atrás dos formulários abertos. */
function avisarVersaoNova(atualizar: () => void): void {
  if (document.getElementById('versao-nova')) return
  const aviso = document.createElement('div')
  aviso.id = 'versao-nova'
  aviso.setAttribute('role', 'status')
  aviso.className =
    'no-print fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 flex items-center justify-between gap-2 rounded-md border border-border bg-surface py-2 pl-4 pr-2 text-sm shadow-lg sm:left-auto sm:w-96 desk:bottom-4'
  const texto = document.createElement('p')
  texto.className = 'flex-1'
  texto.textContent = 'Há uma versão nova do app.'
  const botao = (rotulo: string, classe: string, acao: () => void): HTMLButtonElement => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = `h-9 shrink-0 cursor-pointer rounded-md px-3 text-sm font-medium pointer-coarse:h-11 ${classe}`
    b.textContent = rotulo
    b.addEventListener('click', acao)
    return b
  }
  aviso.append(
    texto,
    botao('Depois', 'text-slate-600 hover:bg-slate-100', () => aviso.remove()),
    botao('Atualizar', 'bg-primary text-primary-foreground', atualizar)
  )
  document.body.append(aviso)
}

/** Deixa o app disponível sem internet e avisa quando há uma versão nova. */
export async function prepararOffline(): Promise<void> {
  if (!('serviceWorker' in navigator)) return
  const registro = await navigator.serviceWorker.register('/sw.js')
  const oferecer = (): void => {
    const nova = registro.waiting
    // sem uma versão no comando, é a primeira instalação: não há o que atualizar
    if (!nova || !navigator.serviceWorker.controller) return
    avisarVersaoNova(() => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true })
      nova.postMessage('atualizar')
    })
  }
  oferecer()
  registro.addEventListener('updatefound', () => {
    registro.installing?.addEventListener('statechange', oferecer)
  })
  // no celular o app fica aberto por dias: procura versão nova quando a pessoa volta a ele
  let ultima = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - ultima < INTERVALO_MS) return
    ultima = Date.now()
    registro.update().catch(() => {}) // sem internet
  })
}
