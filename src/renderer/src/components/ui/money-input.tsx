import { forwardRef, type ComponentProps } from 'react'
import { formatarMascara, mascaraMoeda, parseToCents, type Cents } from '@shared/money'
import { Input } from '.'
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
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">R$</span>
      <Input
        ref={ref}
        inputMode="numeric"
        autoComplete="off"
        className={cn('pl-9 text-right tabular', className)}
        placeholder={placeholder ?? '0,00'}
        value={formatarMascara(value)}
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
})
MoneyInput.displayName = 'MoneyInput'
