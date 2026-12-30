import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatBRL, type Cents } from '@shared/money'
import { cn } from '@renderer/lib/utils'
import { Card } from './ui'

/** Cores dos cartões e das categorias, só três além do cinza: o fundo suave do cartão e o preenchimento forte do ícone. */
export const CORES = {
  verde: { fundo: 'bg-positive/20', sobMouse: 'hover:bg-positive/30', cheio: 'bg-positive' },
  azul: { fundo: 'bg-azul/20', sobMouse: 'hover:bg-azul/30', cheio: 'bg-azul' },
  amarelo: { fundo: 'bg-amarelo/20', sobMouse: 'hover:bg-amarelo/30', cheio: 'bg-amarelo' },
  cinza: { fundo: 'bg-muted/20', sobMouse: 'hover:bg-muted/30', cheio: 'bg-muted' }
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
  preenchido,
  icone,
  cor,
  fundo,
  onClick,
  rotuloClique,
  className
}: {
  titulo: string
  valor: ReactNode
  detalhe?: ReactNode
  tom?: 'positivo' | 'negativo'
  /** Cartão com fundo colorido (destaque): verde, ou vermelho para valores negativos. */
  preenchido?: 'verde' | 'vermelho'
  icone?: LucideIcon
  /** Cor do ícone e, suave, do fundo. */
  cor?: Cor
  /** Deixa a cor só no ícone: o fundo é o da página, com borda, ou branco nos dois temas. */
  fundo?: 'padrao' | 'branco'
  /** Torna o cartão clicável (ex.: abrir a tela com o detalhe). */
  onClick?: () => void
  rotuloClique?: string
  className?: string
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
        fundo === 'branco' ? 'tema-claro text-foreground' : cor && !fundo && cn('border-transparent', CORES[cor].fundo),
        onClick && cn('cursor-pointer transition-colors', preenchido ? 'hover:brightness-95' : cor && !fundo ? CORES[cor].sobMouse : 'hover:bg-elevado/50'),
        onClick && 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        preenchido === 'verde' && 'border-transparent bg-primary text-primary-foreground',
        preenchido === 'vermelho' && 'border-transparent bg-negative text-primary-foreground',
        className
      )}
    >
      {icone && (
        <div className="mb-3 flex items-start justify-between">
          <IconeCor icone={icone} className={preenchido ? 'bg-primary-foreground/15' : cor && CORES[cor].cheio} />
          {onClick && <ChevronRight className={cn('-mr-1 h-5 w-5 shrink-0', !preenchido && 'text-muted')} aria-hidden />}
        </div>
      )}
      <p className={cn('flex items-center justify-between gap-2 text-sm', preenchido ? 'text-primary-foreground/80' : cor ? 'font-medium text-foreground' : 'text-muted')}>
        {titulo}
        {!icone && onClick && <ChevronRight className="-mr-1 h-5 w-5 shrink-0" aria-hidden />}
      </p>
      <p className={cn('mt-1 text-base font-bold tabular @[8rem]:text-lg @[10rem]:text-2xl', preenchido && '@[10rem]:text-3xl', !preenchido && tom === 'positivo' && 'text-positive', !preenchido && tom === 'negativo' && 'text-negative')}>{valor}</p>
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
