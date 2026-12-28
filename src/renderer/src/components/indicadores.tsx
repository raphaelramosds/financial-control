import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatBRL, type Cents } from '@shared/money'
import { cn } from '@renderer/lib/utils'
import { Card } from './ui'

export function StatCard({
  titulo,
  valor,
  detalhe,
  tom,
  preenchido,
  onClick,
  rotuloClique
}: {
  titulo: string
  valor: ReactNode
  detalhe?: ReactNode
  tom?: 'positivo' | 'negativo'
  /** Cartão com fundo colorido (destaque): verde, ou vermelho para valores negativos. */
  preenchido?: 'verde' | 'vermelho'
  /** Torna o cartão clicável (ex.: abrir a tela com o detalhe). */
  onClick?: () => void
  rotuloClique?: string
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
      className={cn(
        '@container px-4 py-3 sm:px-5 sm:py-4',
        onClick && 'cursor-pointer transition-colors hover:bg-elevado/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        preenchido === 'verde' && 'border-transparent bg-primary text-primary-foreground', preenchido === 'vermelho' && 'border-transparent bg-negative text-primary-foreground'
      )}
    >
      <p className={cn('flex items-center justify-between gap-2 text-sm', preenchido ? 'text-primary-foreground/80' : 'text-muted')}>
        {titulo}
        {onClick && <ChevronRight className="-mr-1 h-5 w-5 shrink-0" aria-hidden />}
      </p>
      <p className={cn('mt-1 text-base font-bold tabular @[8rem]:text-lg @[10rem]:text-2xl', !preenchido && tom === 'positivo' && 'text-positive', !preenchido && tom === 'negativo' && 'text-negative')}>{valor}</p>
      {detalhe && <div className={cn('mt-1 text-sm', preenchido ? 'text-primary-foreground/80' : 'text-muted')}>{detalhe}</div>}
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
