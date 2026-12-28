import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Check, ChevronRight, X } from 'lucide-react'
import { forwardRef, type ComponentProps, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@renderer/lib/utils'

// ---- Button -----------------------------------------------------------------
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-campo text-base font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        tint: 'bg-tint text-primary hover:bg-primary/20',
        outline: 'border border-border bg-surface text-foreground hover:bg-slate-100',
        excluir: 'border border-border bg-surface text-negative hover:bg-red-50',
        ghost: 'hover:bg-slate-100',
        danger: 'bg-negative text-white hover:bg-negative/90'
      },
      size: {
        default: 'h-11 px-4',
        grande: 'h-13 w-full px-4 @2xl:w-auto @2xl:min-w-56',
        sm: 'h-9 px-3 text-sm pointer-coarse:h-11',
        icon: 'h-11 w-11'
      }
    },
    defaultVariants: { variant: 'default', size: 'default' }
  }
)

export interface ButtonProps extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button'
    return <Comp ref={ref} type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  }
)
Button.displayName = 'Button'

// ---- Inputs -----------------------------------------------------------------
// A fonte tem 16px porque o iPhone dá zoom ao focar um campo com letra menor.
const campo =
  'h-12 w-full min-w-0 rounded-campo border border-border bg-surface px-4 text-base outline-none placeholder:text-muted focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-50 aria-invalid:border-negative'

export const Input = forwardRef<HTMLInputElement, ComponentProps<'input'>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(campo, className)} {...props} />
))
Input.displayName = 'Input'

export const Select = forwardRef<HTMLSelectElement, ComponentProps<'select'>>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn(campo, 'campo-escolha cursor-pointer truncate pr-9', className)} {...props} />
))
Select.displayName = 'Select'

export const Textarea = forwardRef<HTMLTextAreaElement, ComponentProps<'textarea'>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(campo, 'h-auto min-h-24 py-3', className)} {...props} />
))
Textarea.displayName = 'Textarea'

/** Asterisco dos campos obrigatórios. */
function Obrigatorio() {
  return (
    <>
      <span className="text-negative" aria-hidden>
        {' *'}
      </span>
      <span className="sr-only"> (obrigatório)</span>
    </>
  )
}

/** `dica` explica o campo, em letra menor, abaixo dele. */
export function Field({ label, obrigatorio, dica, error, children, className }: { label: string; obrigatorio?: boolean; dica?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-2 text-sm', className)}>
      <span className="font-medium">
        {label}
        {obrigatorio && <Obrigatorio />}
      </span>
      {children}
      {dica && <span className="text-muted">{dica}</span>}
      {error && <span className="text-xs text-negative">{error}</span>}
    </label>
  )
}

// ---- Card -------------------------------------------------------------------
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('overflow-hidden rounded-2xl border border-border bg-surface', className)} {...props} />
}

export function CardHeader({ title, actions, description }: { title: ReactNode; actions?: ReactNode; description?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-4 py-3 sm:px-5">
      <div>
        <h2 className="text-base font-bold">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  )
}

// ---- Dialog -----------------------------------------------------------------
// No celular ocupa a tela toda. --altura-visivel e --topo-visivel (versão web) descontam o teclado, para o rodapé ficar sempre à vista.
export function Dialog({
  open,
  onOpenChange,
  title,
  children,
  footer
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-foreground/45" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 top-[var(--topo-visivel,0px)] z-50 flex h-[var(--altura-visivel,100dvh)] flex-col bg-surface pt-[env(safe-area-inset-top)] sm:inset-x-auto sm:left-1/2 sm:top-1/2 sm:block sm:h-auto sm:w-[min(92vw,520px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:border-border sm:pt-0 sm:shadow-xl"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2 sm:px-5 sm:py-3">
            <DialogPrimitive.Title className="text-lg font-bold">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Fechar">
                <X className="h-4 w-4" />
              </Button>
            </DialogPrimitive.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:max-h-[min(70vh,calc(100dvh-9rem))] sm:px-5">{children}</div>
          {footer && <div className="flex shrink-0 justify-end gap-2 border-t border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:[&>button]:px-3 sm:px-5">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// ---- Escolha entre duas opções ----------------------------------------------
export function Segmentado<T extends string>({ rotulo, obrigatorio, dica, valor, opcoes, onChange }: { rotulo: string; obrigatorio?: boolean; dica?: string; valor: T; opcoes: { valor: T; rotulo: string }[]; onChange: (valor: T) => void }) {
  return (
    <fieldset className="text-sm">
      <legend className="mb-2 font-medium">
        {rotulo}
        {obrigatorio && <Obrigatorio />}
      </legend>
      <div className="flex rounded-campo border border-border bg-surface">
        {opcoes.map((o) => (
          <label
            key={o.valor}
            className={cn(
              'flex h-11 flex-1 cursor-pointer items-center justify-center rounded-[9px] text-base has-focus-visible:outline-2 has-focus-visible:outline-primary',
              o.valor === valor ? 'bg-tint font-semibold text-primary' : 'text-muted'
            )}
          >
            <input type="radio" name={rotulo} className="sr-only" checked={o.valor === valor} onChange={() => onChange(o.valor)} />
            {o.rotulo}
          </label>
        ))}
      </div>
      {dica && <p className="mt-2 text-muted">{dica}</p>}
    </fieldset>
  )
}

// ---- Caixa de marcação ------------------------------------------------------
/** Para usar dentro de um <label>, que aumenta a área de toque. */
export function CaixaMarcacao(props: Omit<ComponentProps<'input'>, 'type' | 'className'>) {
  return (
    <span className="relative h-6 w-6 shrink-0">
      <input
        {...props}
        type="checkbox"
        className="peer absolute inset-0 cursor-pointer appearance-none rounded-md border-[1.5px] border-muted checked:border-primary checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />
      <Check className="pointer-events-none absolute inset-1 hidden h-4 w-4 text-white peer-checked:block" strokeWidth={3} aria-hidden />
    </span>
  )
}

// ---- Lista ------------------------------------------------------------------
/** Cartão com linhas separadas por uma borda. */
export function Lista({ children }: { children: ReactNode }) {
  return (
    <Card>
      <ul className="divide-y divide-border">{children}</ul>
    </Card>
  )
}

/** Conteúdo de uma linha de lista: título, detalhe e, à direita, o valor ou um controle. */
export function ConteudoLinha({ titulo, detalhe, children }: { titulo: ReactNode; detalhe?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-base">{titulo}</span>
        {detalhe && <span className="mt-0.5 block text-sm text-muted">{detalhe}</span>}
      </span>
      {children}
    </>
  )
}

export const classeLinha = 'flex min-h-19 w-full items-center gap-3 px-4 py-3 text-left'

/** Linha com título, detalhe e valor; com `para`, leva a outra tela. */
export function Linha({ titulo, detalhe, valor, para }: { titulo: ReactNode; detalhe?: ReactNode; valor?: ReactNode; para?: string }) {
  const conteudo = (
    <ConteudoLinha titulo={titulo} detalhe={detalhe}>
      {valor !== undefined && <span className="shrink-0 text-base font-semibold tabular">{valor}</span>}
      {para && <ChevronRight className="-mr-1 h-6 w-6 shrink-0 text-muted" aria-hidden />}
    </ConteudoLinha>
  )
  return (
    <li>
      {para ? (
        <Link to={para} className={cn(classeLinha, 'hover:bg-slate-50 focus-visible:bg-slate-100 focus-visible:outline-none')}>
          {conteudo}
        </Link>
      ) : (
        <div className={classeLinha}>{conteudo}</div>
      )}
    </li>
  )
}

/** Valor em destaque no topo de uma tela. */
export function Destaque({ rotulo, valor, detalhe, positivo }: { rotulo: string; valor: string; detalhe?: string; positivo?: boolean }) {
  return (
    <div>
      <p className="text-sm text-muted">{rotulo}</p>
      <p className={cn('text-[34px] font-bold leading-[1.25]', positivo === true && 'text-positive', positivo === false && 'text-negative')}>{valor}</p>
      {detalhe && <p className="mt-1 text-sm text-muted">{detalhe}</p>}
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-muted">{children}</p>
}
