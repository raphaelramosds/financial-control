import type { ReactNode } from 'react'
import { cn } from '@renderer/lib/utils'

/** Item do dock (link ou botão): o ícone e, embaixo, o nome. Fora do celular, todos têm a mesma largura. */
export const classeDock =
  'group flex h-12 min-w-10 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 text-[10px] font-medium transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-current disabled:pointer-events-none disabled:opacity-60 max-sm:flex-auto sm:w-21 sm:pointer-fine:w-22 sm:rounded-xl sm:pointer-coarse:text-[11px] sm:pointer-coarse:[@media(height>=30rem)]:h-14 sm:pointer-coarse:[@media(height>=30rem)]:gap-1'

/** O ícone cresce um pouco ao passar o mouse. */
export const classeIconeDock = 'h-5 w-5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:scale-110 motion-reduce:transform-none'

const classeGrupo =
  'flex items-stretch gap-0.5 text-menu-texto *:not-aria-[current]:hover:bg-white/15 *:aria-[current]:bg-menu-atual *:aria-[current]:font-semibold *:aria-[current]:text-menu-atual-texto sm:gap-0'

/**
 * Navegação de todas as telas, embaixo; some enquanto o teclado do aparelho está aberto (ver styles.css). No celular é uma
 * barra de ponta a ponta. Com mais largura, é um dock: uma caixa verde ao centro, só do tamanho dos itens, sem espaços entre eles.
 * O item atual fica num verde mais escuro.
 */
export function Dock({ telas, acoes, aviso }: { telas: ReactNode; acoes: ReactNode; aviso?: string }) {
  return (
    <header className="dock no-print order-last flex shrink-0 flex-col max-sm:-ml-[env(safe-area-inset-left)] max-sm:-mr-[env(safe-area-inset-right)] max-sm:bg-menu max-sm:pl-[env(safe-area-inset-left)] max-sm:pr-[env(safe-area-inset-right)] sm:items-center sm:pt-1 sm:pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {aviso && <p className="px-2 py-2 text-center text-sm max-sm:text-menu-texto">{aviso}</p>}
      <div className="flex items-stretch max-sm:w-full max-sm:gap-0.5 max-sm:px-2 max-sm:pt-1 max-sm:pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:rounded-2xl sm:bg-menu sm:p-1">
        <nav aria-label="Principal" className={cn(classeGrupo, 'max-sm:flex-[4]')}>
          {telas}
        </nav>
        <div className={cn(classeGrupo, 'max-sm:flex-[2.5]')}>{acoes}</div>
      </div>
    </header>
  )
}
