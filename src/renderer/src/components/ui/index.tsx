import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { X } from 'lucide-react'
import { forwardRef, type ComponentProps, type ReactNode } from 'react'
import { cn } from '@renderer/lib/utils'

// ---- Button -----------------------------------------------------------------
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        outline: 'border border-border bg-surface hover:bg-slate-100',
        ghost: 'hover:bg-slate-100',
        danger: 'bg-negative text-white hover:bg-negative/90'
      },
      size: {
        default: 'h-9 px-4 pointer-coarse:h-11',
        sm: 'h-8 px-3 text-xs pointer-coarse:h-11 pointer-coarse:text-sm',
        icon: 'h-8 w-8 pointer-coarse:h-11 pointer-coarse:w-11'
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
// Campos sem borda e sem contorno de foco: o fundo cinza-claro marca o campo e clareia no foco.
// No toque, a fonte tem 16px porque o iPhone dá zoom ao focar um campo com letra menor.
const campo =
  'h-9 w-full rounded-md border-0 bg-slate-100 px-3 text-sm outline-none ring-0 focus:bg-slate-50 focus:outline-none focus-visible:outline-none disabled:opacity-50 aria-invalid:bg-red-50 pointer-coarse:h-11 pointer-coarse:text-base'

export const Input = forwardRef<HTMLInputElement, ComponentProps<'input'>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(campo, className)} {...props} />
))
Input.displayName = 'Input'

export const Select = forwardRef<HTMLSelectElement, ComponentProps<'select'>>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn(campo, 'pr-8', className)} {...props} />
))
Select.displayName = 'Select'

export const Textarea = forwardRef<HTMLTextAreaElement, ComponentProps<'textarea'>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(campo, 'h-auto min-h-24 py-2 pointer-coarse:h-auto', className)} {...props} />
))
Textarea.displayName = 'Textarea'

export function Field({ label, error, children, className }: { label: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-1.5 text-sm', className)}>
      <span className="font-medium">{label}</span>
      {children}
      {error && <span className="text-xs text-negative">{error}</span>}
    </label>
  )
}

// ---- Card -------------------------------------------------------------------
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('rounded-lg border border-border bg-surface shadow-sm', className)} {...props} />
}

export function CardHeader({ title, actions, description }: { title: ReactNode; actions?: ReactNode; description?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border px-4 py-3 sm:px-5">
      <div>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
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
        <DialogPrimitive.Overlay className="fixed inset-0 z-40 bg-slate-900/40" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 top-[var(--topo-visivel,0px)] z-50 flex h-[var(--altura-visivel,100dvh)] flex-col bg-surface pt-[env(safe-area-inset-top)] sm:inset-x-auto sm:left-1/2 sm:top-1/2 sm:block sm:h-auto sm:w-[min(92vw,520px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:border sm:border-border sm:pt-0 sm:shadow-xl"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-2 sm:px-5 sm:py-3">
            <DialogPrimitive.Title className="font-semibold">{title}</DialogPrimitive.Title>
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

// ---- Tabela -----------------------------------------------------------------
export function Table({ className, ...props }: ComponentProps<'table'>) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full border-collapse text-sm', className)} {...props} />
    </div>
  )
}
export function Th({ className, ...props }: ComponentProps<'th'>) {
  return <th className={cn('border-b border-border px-4 py-2 text-left text-xs font-semibold uppercase text-muted', className)} {...props} />
}
export function Td({ className, ...props }: ComponentProps<'td'>) {
  return <td className={cn('border-b border-border px-4 py-2 pointer-coarse:py-3', className)} {...props} />
}

/**
 * Props para uma linha (tr/li) que abre o formulário de edição ao ser clicada.
 * Também responde a Enter/Espaço quando focada pelo teclado.
 */
export function linhaClicavel(onEditar: () => void, rotulo: string, className?: string) {
  return {
    role: 'button',
    tabIndex: 0,
    title: 'Clique para editar',
    'aria-label': `Editar ${rotulo}`,
    className: cn('cursor-pointer hover:bg-slate-50 focus-visible:bg-slate-100 focus-visible:outline-none', className),
    onClick: onEditar,
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.target !== e.currentTarget) return
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onEditar()
      }
    }
  } as const
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-muted">{children}</p>
}
