import type { ReactNode } from 'react'
import { cn } from '@renderer/lib/utils'

/** Item da barra (link ou botão): o ícone e o nome ao lado (no celular, embaixo). */
export const classeDock =
  'group flex h-12 min-w-10 sm:h-10 cursor-pointer items-center justify-center gap-2 rounded-lg px-0.5 font-medium max-sm:flex-auto max-sm:flex-col max-sm:gap-0.5 max-sm:text-[10px] sm:shrink-0 sm:text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current disabled:pointer-events-none disabled:opacity-60 sm:min-w-12 sm:gap-1.5 sm:px-1 md:gap-2 md:px-2.5'

/** O ícone cresce um pouco ao passar o mouse. */
export const classeIconeDock = 'h-5 w-5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:scale-110 motion-reduce:transform-none'

const classeGrupo =
  'flex items-stretch gap-0.5 text-menu-texto *:not-aria-[current]:hover:bg-white/15 *:aria-[current]:bg-menu-atual *:aria-[current]:font-semibold *:aria-[current]:text-menu-atual-texto sm:gap-1'

/**
 * Navegação de todas as telas. No celular é uma barra só, na borda de baixo, que some enquanto o teclado está aberto
 * (ver styles.css). Com mais largura, é uma faixa verde no topo, de ponta a ponta, com os itens na largura do conteúdo: as telas e,
 * à direita, as ações do app. O item atual fica num verde mais escuro. O espaço da barra de rolagem é reservado, como no conteúdo, para as bordas baterem.
 */
export function Dock({ telas, acoes, aviso }: { telas: ReactNode; acoes: ReactNode; aviso?: string }) {
  return (
    <header className="dock no-print -ml-[env(safe-area-inset-left)] -mr-[env(safe-area-inset-right)] flex shrink-0 flex-col bg-menu pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] max-sm:order-last sm:overflow-hidden sm:pt-[calc(0.25rem+env(safe-area-inset-top))] sm:pb-1 sm:[scrollbar-gutter:stable]">
      <div className="mx-auto flex w-full max-w-7xl items-stretch gap-0.5 sm:gap-2 sm:px-5 desk:px-8 max-sm:px-2 max-sm:pt-1 max-sm:pb-[max(0.25rem,env(safe-area-inset-bottom))]">
        <nav aria-label="Principal" className={cn(classeGrupo, 'max-sm:flex-[4] sm:min-w-0 sm:flex-1 sm:*:flex-auto lg:*:flex-1')}>
          {telas}
        </nav>
        <div className={cn(classeGrupo, 'max-sm:flex-[2.5]')}>{acoes}</div>
      </div>
      {aviso && <p className="px-2 py-2 text-center text-sm text-menu-texto max-sm:order-first">{aviso}</p>}
    </header>
  )
}
