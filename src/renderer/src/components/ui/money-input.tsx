import { Diff } from 'lucide-react'
import { forwardRef, useContext, type ComponentProps, type CSSProperties } from 'react'
import { formatarMascara, mascaraMoeda, parseToCents, type Cents } from '@shared/money'
import { Button, EmLinha, Input } from '.'
import { cn } from '@renderer/lib/utils'

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: Cents | null
  onChange: (cents: Cents | null) => void
  /** Permite valores negativos: digitar "-" inverte o sinal. */
  allowNegative?: boolean
}

/**
 * Campo de valor em reais com máscara de moeda: os dígitos entram pela direita e o texto é
 * formatado a cada tecla (1 -> 0,01 -> 0,12 -> 1,23 -> 12,34). Apagar tudo deixa o campo vazio.
 */
export const MoneyInput = forwardRef<HTMLInputElement, Props>(({ value, onChange, allowNegative, className, placeholder, ...props }, ref) => {
  const emLinha = useContext(EmLinha)
  const texto = formatarMascara(value)
  const campo = (
    <div className={cn('min-w-0', emLinha ? 'flex max-w-full items-center justify-end gap-1.5 font-medium' : 'relative flex-1', emLinha && className)}>
      <span className={cn(!emLinha && 'pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-base', value === null && 'text-muted')}>R$</span>
      <Input
        ref={ref}
        inputMode="numeric"
        autoComplete="off"
        className={emLinha ? 'valor-em-linha text-[length:inherit] font-[inherit] tabular' : cn('pl-[2.65rem]', className)}
        // em linha, o campo tem a largura do texto, para o "R$" ficar junto do valor
        style={emLinha ? ({ '--largura': `${Math.max(texto.length, 4) }ch` } as CSSProperties) : undefined}
        placeholder={placeholder ?? '0,00'}
        value={texto}
        onChange={(e) => onChange(mascaraMoeda(e.target.value, allowNegative))}
        onPaste={(e) => {
          // Texto colado já formatado ("1.234,56", "R$ 10") é interpretado como valor, não como dígitos soltos.
          const colado = parseToCents(e.clipboardData.getData('text'))
          if (colado === null) return
          e.preventDefault()
          onChange(!allowNegative && colado < 0 ? -colado : colado)
        }}
        onFocus={(e) => {
          // cursor no fim, onde os dígitos entram
          const el = e.currentTarget
          requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length))
        }}
        {...props}
      />
    </div>
  )
  if (!allowNegative) return campo
  return (
    <div className={cn('flex gap-1.5', emLinha && 'min-w-0 items-center justify-end')}>
      {campo}
      {/* o teclado numérico do celular não tem "-" */}
      <Button variant="outline" size="icon" className="hidden shrink-0 pointer-coarse:inline-flex" aria-label="Trocar o sinal" disabled={!value} onClick={() => value && onChange(-value)}>
        <Diff className="h-4 w-4" />
      </Button>
    </div>
  )
})
MoneyInput.displayName = 'MoneyInput'
