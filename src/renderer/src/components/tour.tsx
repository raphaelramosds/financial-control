import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { PassoTour } from '@renderer/lib/tours'
import { Button } from './ui'

interface Area {
  x: number
  y: number
  largura: number
  altura: number
}

/** Tempo para a tela do passo abrir antes de concluir que o destaque não existe. */
const ESPERA_MS = 1000
const FOLGA = 6
const MARGEM = 12

/** Acompanha a posição do elemento em destaque: undefined enquanto ele é procurado, null se ele não existe. */
function useArea(seletor: string, naTela: boolean): Area | null | undefined {
  const [area, setArea] = useState<Area | null>()
  useEffect(() => {
    setArea(undefined)
    if (!naTela) return
    const inicio = performance.now()
    let rolado: Element | null = null
    let anterior = ''
    let quadro = 0
    const medir = () => {
      quadro = requestAnimationFrame(medir)
      const el = document.querySelector(seletor)
      if (!el) {
        if (performance.now() - inicio > ESPERA_MS && anterior !== 'ausente') {
          anterior = 'ausente'
          setArea(null)
        }
        return
      }
      if (el !== rolado) {
        rolado = el
        el.scrollIntoView({ block: el.getBoundingClientRect().height > window.innerHeight * 0.5 ? 'start' : 'center', inline: 'nearest' })
      }
      const r = el.getBoundingClientRect()
      const chave = [r.x, r.y, r.width, r.height].map(Math.round).join()
      if (chave === anterior) return
      anterior = chave
      setArea({ x: r.x - FOLGA, y: r.y - FOLGA, largura: r.width + 2 * FOLGA, altura: r.height + 2 * FOLGA })
    }
    medir()
    return () => cancelAnimationFrame(quadro)
  }, [seletor, naTela])
  return area
}

/** O balão fica abaixo do destaque, acima dele se não couber ou, sem espaço nos dois, no pé da tela. */
function posicaoBalao(area: Area | null | undefined, largura: number, altura: number): { left: number; top: number } {
  const { innerWidth: w, innerHeight: h } = window
  if (!area) return { left: (w - largura) / 2, top: Math.max(MARGEM, (h - altura) / 2) }
  const abaixo = area.y + area.altura + MARGEM
  const acima = area.y - MARGEM - altura
  return {
    left: Math.max(MARGEM, Math.min(area.x, w - largura - MARGEM)),
    top: abaixo + altura + MARGEM <= h ? abaixo : acima >= MARGEM ? acima : h - altura - MARGEM
  }
}

/** Tour guiado: escurece a tela, destaca um elemento por vez, na tela dele, e explica para que serve. O app fica parado por trás. */
export function Tour({ passos, onFechar }: { passos: PassoTour[]; onFechar: () => void }) {
  const [n, setN] = useState(0)
  const passo = passos[n]
  const ultimo = n === passos.length - 1
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const area = useArea(passo.alvo, pathname === passo.tela)
  const balao = useRef<HTMLDivElement>(null)
  const avancar = useRef<HTMLButtonElement>(null)
  const saiu = useRef(false)
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 })

  // as telas do tour ocupam um lugar só no histórico, para "Voltar" levar ao manual
  useEffect(() => {
    if (window.location.hash.slice(1).split('?')[0] === passo.tela) return
    void navegar(passo.tela, { replace: saiu.current })
    saiu.current = true
    // `navegar` muda a cada tela: com ele aqui, o Voltar do navegador seria desfeito
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [passo.tela])

  useEffect(() => {
    window.addEventListener('popstate', onFechar)
    return () => window.removeEventListener('popstate', onFechar)
  }, [onFechar])

  useLayoutEffect(() => {
    const { offsetWidth: largura, offsetHeight: altura } = balao.current!
    if (largura !== tamanho.largura || altura !== tamanho.altura) setTamanho({ largura, altura })
  })
  // o balão some enquanto a próxima tela abre, e com ele o foco
  const visivel = area !== undefined
  useEffect(() => {
    if (visivel && !balao.current?.contains(document.activeElement)) avancar.current?.focus()
  }, [visivel])
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar()
      if (e.key === 'ArrowRight' && !ultimo) setN(n + 1)
      if (e.key === 'ArrowLeft' && n > 0) setN(n - 1)
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [n, ultimo, onFechar])

  /** Termina o tour e volta ao manual. */
  const encerrar = () => {
    onFechar()
    void navegar(-1)
  }
  return (
    <div className="no-print fixed inset-0 z-[60]">
      {area ? (
        <div
          className="pointer-events-none absolute rounded-2xl border-2 border-positive shadow-[0_0_0_200vmax_rgb(0_0_0/0.7)] transition-all duration-200 motion-reduce:transition-none"
          style={{ left: area.x, top: area.y, width: area.largura, height: area.altura }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/70" />
      )}
      <div
        ref={balao}
        role="dialog"
        aria-modal="true"
        aria-label="Tour guiado"
        className="absolute w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-border bg-surface p-4 shadow-xl"
        style={{ ...posicaoBalao(area, tamanho.largura, tamanho.altura), visibility: visivel ? undefined : 'hidden' }}
      >
        <div aria-live="polite">
          <p className="text-sm text-muted tabular">
            {n + 1} de {passos.length}
          </p>
          <div className="flex items-start gap-2">
            <h2 className="min-w-0 flex-1 text-base font-bold">{passo.titulo}</h2>
            <Button variant="ghost" size="icon" className="-mr-2 -mt-2 shrink-0" aria-label="Sair do tour" title="Sair do tour" onClick={onFechar}>
              <X className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-sm">{passo.texto}</p>
          {area === null && passo.vazio && <p className="mt-2 text-sm text-muted">{passo.vazio}</p>}
        </div>
        <div className="mt-4 flex items-center gap-2">
          {!ultimo && (
            <Button variant="ghost" className="-ml-2 px-2 text-muted" aria-label="Pular tour" onClick={encerrar}>
              Pular
            </Button>
          )}
          <span className="flex-1" />
          {n > 0 && (
            <Button variant="outline" onClick={() => setN(n - 1)}>
              Anterior
            </Button>
          )}
          <Button ref={avancar} onClick={ultimo ? encerrar : () => setN(n + 1)}>
            {ultimo ? 'Concluir' : 'Próximo'}
          </Button>
        </div>
      </div>
    </div>
  )
}
