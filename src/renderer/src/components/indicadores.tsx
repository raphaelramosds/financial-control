import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatBRL, type Cents } from '@shared/money'
import { cn } from '@renderer/lib/utils'
import { Card } from './ui'

/** Cores dos cartões e das categorias, só três além do cinza: o preenchimento do ícone. */
export const CORES = {
  verde: { cheio: 'bg-positive' },
  azul: { cheio: 'bg-azul' },
  amarelo: { cheio: 'bg-amarelo' },
  cinza: { cheio: 'bg-muted' }
}
export type Cor = keyof typeof CORES

/** Ícone num círculo cheio, como o do valor nos formulários. */
export function IconeCor({ icone: Icone, className }: { icone: LucideIcon; className?: string }) {
  return (
    <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-full text-primary-foreground', className)} aria-hidden>
      <Icone className="h-5 w-5" />
    </span>
  )
}

export function StatCard({
  titulo,
  valor,
  detalhe,
  tom,
  icone,
  cor,
  onClick,
  rotuloClique,
  className,
  tour
}: {
  titulo: string
  valor: ReactNode
  detalhe?: ReactNode
  tom?: 'positivo' | 'negativo'
  icone?: LucideIcon
  /** Cor do ícone. */
  cor?: Cor
  /** Torna o cartão clicável (ex.: abrir a tela com o detalhe). */
  onClick?: () => void
  rotuloClique?: string
  className?: string
  /** Nome do cartão nos tours do manual. */
  tour?: string
}) {
  const clicavel = onClick
    ? {
        role: 'button',
        tabIndex: 0,
        title: rotuloClique,
        'aria-label': rotuloClique,
        onClick,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick()
          }
        }
      }
    : {}
  return (
    <Card
      {...clicavel}
      data-tour={tour}
      className={cn(
        '@container px-4 py-3 sm:px-5 sm:py-4',
        onClick && 'cursor-pointer transition-colors hover:bg-elevado/50',
        onClick && 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        className
      )}
    >
      {icone && (
        <div className="mb-3 flex items-start justify-between">
          <IconeCor icone={icone} className={cor && CORES[cor].cheio} />
          {onClick && <ChevronRight className="-mr-1 h-5 w-5 shrink-0 text-muted" aria-hidden />}
        </div>
      )}
      <p className={cn('flex items-center justify-between gap-2 text-sm', cor ? 'font-medium text-foreground' : 'text-muted')}>
        {titulo}
        {!icone && onClick && <ChevronRight className="-mr-1 h-5 w-5 shrink-0" aria-hidden />}
      </p>
      <p className={cn('mt-1 text-base font-bold tabular @[8rem]:text-lg @[10rem]:text-2xl', tom === 'positivo' && 'text-positive', tom === 'negativo' && 'text-negative')}>{valor}</p>
      {detalhe && <div className="mt-1 text-sm text-muted">{detalhe}</div>}
    </Card>
  )
}

export function Evolucao({ valor, semCor }: { valor: Cents | null; semCor?: boolean }) {
  if (valor === null) return <span>—</span>
  const Icone = valor > 0 ? ArrowUpRight : valor < 0 ? ArrowDownRight : Minus
  return (
    <span className={cn('inline-flex items-center gap-1', !semCor && valor > 0 && 'text-positive', !semCor && valor < 0 && 'text-negative')}>
      <Icone className="h-5 w-5 shrink-0 @max-[10rem]:hidden" aria-hidden />
      {valor > 0 ? '+' : ''}
      {formatBRL(valor)}
    </span>
  )
}
