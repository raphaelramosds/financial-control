import { EllipsisVertical } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** Item da barra (link ou botão), só com o ícone: o nome vai em `title` e `aria-label`. Todos têm a largura da marca de seleção. */
export const classeDock =
  'group relative grid h-12 w-12 cursor-pointer place-items-center rounded-full transition-colors hover:bg-menu-atual/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current aria-[current]:bg-transparent aria-expanded:not-aria-[current]:bg-menu-atual/50'

/** O ícone cresce um pouco ao passar o mouse. */
export const classeIconeDock = 'h-6 w-6 shrink-0 transition-transform group-hover:scale-110 motion-reduce:transform-none'

/** Item do submenu dos três pontos: o ícone à esquerda e o nome. */
export const classeItemMais =
  'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 text-left text-sm font-medium transition-colors hover:bg-foreground/10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-current disabled:pointer-events-none disabled:opacity-60 aria-[current]:bg-foreground/10'

/** Marca de seleção: desliza até o item atual. Sem item atual (Economias), some; ao voltar, surge já no lugar. */
function useMarca() {
  const marca = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = marca.current
    if (!el?.parentElement) return
    const posicao = [...el.parentElement.querySelectorAll('a, button')].findIndex((i) => i.hasAttribute('aria-current'))
    if (posicao < 0) {
      el.style.opacity = '0'
      return
    }
    const surgindo = el.style.opacity !== '1'
    if (surgindo) el.style.transitionProperty = 'opacity'
    el.style.transform = `translateX(${posicao * 100}%)`
    el.style.opacity = '1'
    if (surgindo) {
      void el.offsetWidth // aplica a posição antes de religar o deslizamento
      el.style.transitionProperty = ''
    }
  })
  return marca
}

/**
 * Navegação, embaixo e ao centro: uma barra flutuante e translúcida, com o conteúdo rolando por trás. Some enquanto o teclado
 * do aparelho está aberto (ver styles.css). Os três pontos abrem um submenu com `mais`; `pendente` põe um ponto amarelo neles.
 */
export function Dock({ telas, mais, maisAtual, pendente, aviso }: { telas: ReactNode; mais: ReactNode; maisAtual: boolean; pendente: boolean; aviso?: string }) {
  const [aberto, setAberto] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const marca = useMarca()

  useEffect(() => {
    if (!aberto) return
    const fora = (e: Event) => !area.current?.contains(e.target as Node) && setAberto(false)
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setAberto(false)
      botao.current?.focus()
    }
    document.addEventListener('pointerdown', fora)
    document.addEventListener('focusin', fora)
    document.addEventListener('keydown', tecla)
    return () => {
      document.removeEventListener('pointerdown', fora)
      document.removeEventListener('focusin', fora)
      document.removeEventListener('keydown', tecla)
    }
  }, [aberto])

  return (
    <header className="dock no-print pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center gap-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      {aviso && (
        <p className="pointer-events-auto mx-4 rounded-xl border border-border bg-surface px-3 py-2 text-center text-sm shadow-lg" role="status">
          {aviso}
        </p>
      )}
      <div ref={area} className="pointer-events-auto relative text-menu-texto">
        {aberto && (
          <div
            id="menu-mais"
            className="janela-fundo absolute inset-x-1/2 -ml-32 bottom-full mb-2 w-64 rounded-3xl border border-border bg-elevado p-1.5 text-foreground shadow-xl"
            // o foco volta aos três pontos antes de abrir a tela ou a janela escolhida
            onClick={() => {
              botao.current?.focus()
              setAberto(false)
            }}
          >
            {mais}
          </div>
        )}
        <div className="relative flex items-stretch rounded-full border border-foreground/10 bg-menu p-1 shadow-lg backdrop-blur-xl">
          <span ref={marca} className="absolute top-1 left-1 h-12 w-12 rounded-full bg-menu-atual opacity-0 transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none" aria-hidden />
          <nav aria-label="Principal" className="flex">
            {telas}
          </nav>
          <button
            ref={botao}
            type="button"
            className={classeDock}
            aria-label={pendente ? 'Mais opções. Falta salvar no Google Drive' : 'Mais opções'}
            title="Mais opções"
            aria-expanded={aberto}
            aria-controls="menu-mais"
            aria-current={maisAtual ? 'page' : undefined}
            onClick={() => setAberto(!aberto)}
          >
            <span className="relative">
              <EllipsisVertical className={classeIconeDock} aria-hidden />
              {pendente && <span className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-menu-alerta" aria-hidden />}
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}
