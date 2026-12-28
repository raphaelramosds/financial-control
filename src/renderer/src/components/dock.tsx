import type { ReactNode } from 'react'
import { cn } from '@renderer/lib/utils'

/** Item da barra (link ou botão): só o ícone ou, com texto, o texto ao lado. */
export const classeDock =
  'group flex h-10 min-w-10 cursor-pointer items-center justify-center gap-2 rounded-lg px-1.5 text-xs max-sm:flex-auto sm:shrink-0 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-current disabled:pointer-events-none disabled:opacity-60 pointer-coarse:h-11 sm:min-w-12 sm:px-2.5'

/** O ícone cresce um pouco ao passar o mouse. */
export const classeIconeDock = 'h-5 w-5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:scale-110 motion-reduce:transform-none'

const classeGrupo =
  'flex items-stretch gap-0.5 text-white/85 *:hover:bg-white/10 *:hover:text-white *:aria-[current]:bg-menu-ativo *:aria-[current]:text-white sm:gap-1 sm:rounded-xl sm:p-1'

/**
 * Navegação de todas as telas. No celular é uma barra só, na borda de baixo, que some enquanto o teclado está aberto
 * (ver styles.css). Com mais largura, fica no topo, ao centro: as telas em verde e, ao lado, as ações do app em cinza.
 */
export function Dock({ telas, acoes, aviso }: { telas: ReactNode; acoes: ReactNode; aviso?: string }) {
  return (
    <header className="dock no-print mx-auto w-full max-w-7xl shrink-0 max-sm:order-last sm:px-5 sm:pt-3 desk:px-8">
      {aviso && <p className="px-2 py-2 text-center text-sm text-muted">{aviso}</p>}
      <div className="flex items-center gap-0.5 max-sm:bg-menu max-sm:px-2 max-sm:pt-1.5 max-sm:pb-[max(0.375rem,env(safe-area-inset-bottom))] sm:justify-center sm:gap-2">
        <nav aria-label="Principal" className={cn(classeGrupo, 'max-sm:flex-[4] sm:bg-menu sm:shadow-lg sm:shadow-menu/25')}>
          {telas}
        </nav>
        <div className={cn(classeGrupo, 'max-sm:flex-[2.5] sm:bg-slate-200 sm:text-slate-700 sm:*:hover:bg-slate-300 sm:*:hover:text-foreground sm:*:aria-[current]:bg-slate-600 sm:*:aria-[current]:text-white')}>{acoes}</div>
      </div>
    </header>
  )
}
