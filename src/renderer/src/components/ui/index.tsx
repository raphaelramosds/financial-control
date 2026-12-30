import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { Check, ChevronRight, CircleAlert, X, type LucideIcon } from 'lucide-react'
import { createContext, forwardRef, memo, useContext, type ComponentProps, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { cn } from '@renderer/lib/utils'

// ---- Button -----------------------------------------------------------------
const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-campo text-base font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer',
  {
    variants: {
      variant: {
        // verde em todas as telas, inclusive em Contas, onde a cor principal é o vermelho
        default: 'bg-positive text-primary-foreground hover:bg-positive/90 focus-visible:outline-positive',
        tint: 'border border-contorno bg-surface text-primary hover:bg-elevado',
        outline: 'border border-contorno bg-surface text-foreground hover:bg-elevado',
        ghost: 'hover:bg-elevado',
        danger: 'bg-negative text-primary-foreground hover:bg-negative/90'
      },
      size: {
        default: 'h-11 px-4',
        // botões do topo dos formulários; a área de toque passa um pouco do botão
        mini: 'relative h-9 px-3.5 text-sm after:absolute after:-inset-1',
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
  'h-12 w-full min-w-0 rounded-campo border border-contorno bg-surface px-4 text-base outline-none placeholder:text-muted focus:border-primary disabled:opacity-50 aria-invalid:border-negative'

/** Dentro de <Campos>, os campos ficam sem borda e à direita do rótulo: quem se destaca é a linha. */
export const EmLinha = createContext(false)
const campoEmLinha =
  'em-linha h-11 w-full min-w-0 bg-transparent text-right text-base font-medium outline-none placeholder:font-normal placeholder:text-muted disabled:opacity-50'
const useClasseCampo = () => (useContext(EmLinha) ? campoEmLinha : campo)

export const Input = forwardRef<HTMLInputElement, ComponentProps<'input'>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(useClasseCampo(), className)} {...props} />
))
Input.displayName = 'Input'

export const Select = forwardRef<HTMLSelectElement, ComponentProps<'select'>>(({ className, ...props }, ref) => (
  <select ref={ref} className={cn(useClasseCampo(), 'campo-escolha cursor-pointer truncate pr-9', className)} {...props} />
))
Select.displayName = 'Select'

export const Textarea = forwardRef<HTMLTextAreaElement, ComponentProps<'textarea'>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(useClasseCampo(), 'h-auto min-h-24 py-3', useContext(EmLinha) && 'min-h-20 py-1 text-left', className)} {...props} />
))
Textarea.displayName = 'Textarea'

/** Asterisco dos campos obrigatórios. */
function Obrigatorio() {
  return (
    <>
      <span className="text-negative" aria-hidden>
        {'\u00a0*'}
      </span>
      <span className="sr-only"> (obrigatório)</span>
    </>
  )
}

interface PropsCampo {
  label: string
  /** Aparece nos campos em linha. */
  icone?: LucideIcon
  obrigatorio?: boolean
  /** Explica o campo, em letra menor, abaixo dele. */
  dica?: ReactNode
  error?: string
  children: ReactNode
  className?: string
}

/** Linha de um formulário: ícone, rótulo à esquerda e controle à direita; dica e erro vão embaixo. */
export function LinhaCampo({
  como: Como = 'div',
  label,
  icone: Icone,
  obrigatorio,
  dica,
  error,
  destaque,
  empilhado,
  compacto,
  quebra,
  children,
  className
}: PropsCampo & {
  /** "label" quando a linha tem um controle só: tocar em qualquer ponto dela o aciona. */
  como?: 'div' | 'label'
  /** Ícone sempre colorido, para o campo de valor ou saldo. */
  destaque?: boolean
  /** Controle abaixo do rótulo, para textos longos. */
  empilhado?: boolean
  /** O controle ocupa só a própria largura. */
  compacto?: boolean
  /** O controle desce para a linha de baixo quando não cabe ao lado do rótulo. */
  quebra?: boolean
}) {
  return (
    <Como
      className={cn(
        'group grid min-h-16 grid-cols-[2.5rem_minmax(0,1fr)] items-center gap-x-3 px-4 py-2.5 text-base transition-colors sm:px-5',
        Como === 'label' && 'cursor-pointer hover:bg-elevado/50 has-focus-visible:bg-elevado/50',
        className
      )}
    >
      <span
        className={cn(
          'grid h-10 w-10 place-items-center self-start rounded-full bg-elevado text-muted transition-colors',
          // em uso, só os campos de valor ganham cor
          'group-has-[.valor-em-linha:focus]:bg-primary group-has-[.valor-em-linha:focus]:text-primary-foreground',
          !empilhado && 'mt-0.5',
          destaque && 'bg-primary text-primary-foreground',
          error && 'bg-negative text-primary-foreground group-has-[.valor-em-linha:focus]:bg-negative'
        )}
        aria-hidden
      >
        {error ? <CircleAlert className="h-5 w-5" /> : Icone && <Icone className="h-5 w-5" />}
      </span>
      <div
        className={cn(
          'min-h-11 items-center gap-x-3',
          quebra ? 'flex flex-wrap justify-between gap-y-1' : 'grid',
          !quebra && !empilhado && (compacto ? 'grid-cols-[minmax(0,1fr)_auto]' : 'grid-cols-[minmax(0,auto)_minmax(9rem,1fr)] @max-[21rem]:not-has-[.valor-em-linha,[type=date]]:grid-cols-[minmax(min-content,auto)_minmax(4.5rem,1fr)] has-[[type=number]]:grid-cols-[minmax(0,auto)_minmax(5rem,1fr)] has-[[type=date]]:grid-cols-[minmax(0,auto)_minmax(8rem,1fr)] @max-[21rem]:has-[[type=date]]:grid-cols-1 has-[.valor-em-linha]:grid-cols-[minmax(5rem,1fr)_minmax(0,auto)]')
        )}
      >
        <span className="break-words">
          {label}
          {obrigatorio && <Obrigatorio />}
        </span>
        <div className={cn('flex min-w-0 items-center justify-end', quebra && 'flex-[1_1_15rem]')}>{children}</div>
      </div>
      {dica && <div className="col-start-2 pb-1 text-sm text-muted">{dica}</div>}
      {error && <span className="col-start-2 pb-1 text-sm font-medium text-negative">{error}</span>}
    </Como>
  )
}

/** Um campo com rótulo: em linha dentro de <Campos>; fora dele, com o rótulo em cima. */
export function Field({ destaque, empilhado, ...props }: PropsCampo & { destaque?: boolean; empilhado?: boolean }) {
  const { label, obrigatorio, dica, error, children, className } = props
  if (useContext(EmLinha)) return <LinhaCampo como="label" destaque={destaque} empilhado={empilhado} {...props} />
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

/** Cartão com os campos de um formulário, um por linha. */
export function Campos({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <EmLinha.Provider value>
      <Card>
        {titulo && <CardHeader title={titulo} />}
        <div className="divide-y divide-border">{children}</div>
      </Card>
    </EmLinha.Provider>
  )
}

/** Linha com um interruptor de liga e desliga. */
export const Interruptor = forwardRef<HTMLInputElement, Omit<ComponentProps<'input'>, 'type' | 'className'> & Pick<PropsCampo, 'label' | 'icone' | 'dica'>>(({ label, icone, dica, ...props }, ref) => (
  <LinhaCampo como="label" compacto label={label} icone={icone} dica={dica}>
    <input
      ref={ref}
      {...props}
      type="checkbox"
      role="switch"
      className="relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-contorno outline-none transition-colors before:absolute before:left-1 before:top-1 before:h-5 before:w-5 before:rounded-full before:bg-foreground before:transition-transform checked:bg-primary checked:before:bg-primary-foreground checked:before:translate-x-5"
    />
  </LinhaCampo>
))
Interruptor.displayName = 'Interruptor'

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
/** Ao fechar, os dados da janela somem na hora: isto mantém o conteúdo como estava até a animação de saída acabar. */
const ConteudoJanela = memo(
  ({ children }: { aberta: boolean; children: ReactNode }) => <>{children}</>,
  (_, proximo) => !proximo.aberta
)
ConteudoJanela.displayName = 'ConteudoJanela'

// No celular ocupa a tela toda. --altura-visivel e --topo-visivel (versão web) descontam o teclado, para o rodapé ficar sempre à vista.
export function Dialog({
  open,
  onOpenChange,
  title,
  children,
  acoes,
  footer
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  children: ReactNode
  /** Botões ao lado do título, nas janelas com formulário. */
  acoes?: ReactNode
  footer?: ReactNode
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="janela-fundo fixed inset-0 z-40 bg-black/70" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          // com botões no topo, o primeiro seria "Excluir": o foco vai para a própria janela
          onOpenAutoFocus={(e) => {
            if (!acoes) return
            e.preventDefault()
            ;(e.currentTarget as HTMLElement).focus()
          }}
          className="janela outline-none fixed inset-x-0 top-[var(--topo-visivel,0px)] z-50 flex h-[var(--altura-visivel,100dvh)] flex-col bg-surface pt-[env(safe-area-inset-top)] sm:inset-x-auto sm:left-1/2 sm:top-1/2 sm:block sm:h-auto sm:w-[min(92vw,520px)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border sm:border-border sm:pt-0 sm:shadow-xl"
        >
          <ConteudoJanela aberta={open}>
            <div className="flex shrink-0 items-center justify-between gap-2.5 border-b border-border px-4 py-2 sm:px-5 sm:py-3">
              <DialogPrimitive.Title className="min-w-0 flex-1 break-words text-lg font-bold">{title}</DialogPrimitive.Title>
              {acoes}
              <DialogPrimitive.Close asChild>
                <Button variant="ghost" size="icon" aria-label="Fechar">
                  <X className="h-4 w-4" />
                </Button>
              </DialogPrimitive.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:max-h-[min(70vh,calc(100dvh-9rem))] sm:px-5">{children}</div>
            {footer && <div className="flex shrink-0 justify-end gap-2 border-t border-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:[&>button]:px-3 sm:px-5">{footer}</div>}
          </ConteudoJanela>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

// ---- Escolha entre poucas opções --------------------------------------------
/** A opção ativa é cinza, para não se confundir com o botão de salvar. */
export function Segmentado<T extends string>({
  rotulo,
  icone,
  obrigatorio,
  dica,
  valor,
  opcoes,
  onChange
}: {
  rotulo: string
  icone: LucideIcon
  obrigatorio?: boolean
  dica?: string
  valor: T
  opcoes: { valor: T; rotulo: string }[]
  onChange: (valor: T) => void
}) {
  return (
    <LinhaCampo quebra label={rotulo} icone={icone} obrigatorio={obrigatorio} dica={dica}>
      <div role="radiogroup" aria-label={rotulo} className="flex w-full rounded-campo @2xl:max-w-72 bg-elevado p-1">
        {opcoes.map((o) => (
          <label
            key={o.valor}
            className={cn(
              'flex h-9 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-1.5 text-sm transition-colors @max-[20rem]:px-0.5 @max-[20rem]:text-xs has-focus-visible:outline-2 has-focus-visible:outline-primary',
              o.valor === valor ? 'bg-muted font-semibold text-background' : 'text-muted hover:text-foreground'
            )}
          >
            <input type="radio" name={rotulo} className="sr-only" checked={o.valor === valor} onChange={() => onChange(o.valor)} />
            {o.rotulo}
          </label>
        ))}
      </div>
    </LinhaCampo>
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
      <Check className="pointer-events-none absolute inset-1 hidden h-4 w-4 text-primary-foreground peer-checked:block" strokeWidth={3} aria-hidden />
    </span>
  )
}

// ---- Lista ------------------------------------------------------------------
/** As listagens não têm caixa em volta: só a borda de baixo de cada linha. */
export const classeLista = 'divide-y divide-border border-b border-border'

export function Lista({ children }: { children: ReactNode }) {
  return <ul className={classeLista}>{children}</ul>
}

/** Conteúdo de uma linha de lista: título, detalhe e, à direita, o valor ou um controle. */
export function ConteudoLinha({ titulo, detalhe, children }: { titulo: ReactNode; detalhe?: ReactNode; children?: ReactNode }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className="block break-words text-sm sm:text-base">{titulo}</span>
        {detalhe && <span className="mt-0.5 block text-xs text-muted sm:text-sm">{detalhe}</span>}
      </span>
      {children}
    </>
  )
}

/** No celular, as linhas são mais baixas e com letra menor. */
export const classeLinha = 'flex min-h-19 w-full items-center gap-3 px-4 py-3 text-left max-sm:min-h-13 max-sm:gap-2 max-sm:px-2 max-sm:py-2'

/** Linha com título, detalhe e valor; com `para`, leva a outra tela. */
export function Linha({ titulo, detalhe, valor, para }: { titulo: ReactNode; detalhe?: ReactNode; valor?: ReactNode; para?: string }) {
  const conteudo = (
    <ConteudoLinha titulo={titulo} detalhe={detalhe}>
      {valor !== undefined && <span className="shrink-0 text-sm font-semibold tabular sm:text-base">{valor}</span>}
      {para && <ChevronRight className="-mr-1 h-5 w-5 shrink-0 text-muted sm:h-6 sm:w-6" aria-hidden />}
    </ConteudoLinha>
  )
  return (
    <li>
      {para ? (
        <Link to={para} className={cn(classeLinha, 'hover:bg-elevado/50 focus-visible:bg-elevado focus-visible:outline-none')}>
          {conteudo}
        </Link>
      ) : (
        <div className={classeLinha}>{conteudo}</div>
      )}
    </li>
  )
}

/** Valor em destaque no topo de uma tela. */
export function Destaque({ rotulo, valor, detalhe, cor }: { rotulo: string; valor: string; detalhe?: string; cor?: string }) {
  return (
    <div>
      <p className="text-sm text-muted">{rotulo}</p>
      <p className={cn('text-[34px] font-bold leading-[1.25]', cor)}>{valor}</p>
      {detalhe && <p className="mt-1 text-sm text-muted">{detalhe}</p>}
    </div>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="px-5 py-8 text-center text-sm text-muted">{children}</p>
}
