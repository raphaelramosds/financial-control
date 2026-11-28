import { forwardRef, useEffect, useState, type ComponentProps } from 'react'
import { centsToInput, parseToCents, type Cents } from '@shared/money'
import { Input } from '.'
import { cn } from '@renderer/lib/utils'

type Props = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & {
  value: Cents | null
  onChange: (cents: Cents | null) => void
  allowNegative?: boolean
}

/** Campo de valor em reais. Mantém o texto livre enquanto digita e normaliza ao sair do campo. */
export const MoneyInput = forwardRef<HTMLInputElement, Props>(({ value, onChange, allowNegative, className, onBlur, ...props }, ref) => {
  const [texto, setTexto] = useState(value === null ? '' : centsToInput(value))

  useEffect(() => {
    // sincroniza quando o valor muda por fora (ex.: reset do formulário)
    setTexto((atual) => (parseToCents(atual) === value ? atual : value === null ? '' : centsToInput(value)))
  }, [value])

  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">R$</span>
      <Input
        ref={ref}
        inputMode="decimal"
        className={cn('pl-9 text-right tabular', className)}
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value)
          const c = parseToCents(e.target.value)
          onChange(c !== null && !allowNegative && c < 0 ? null : c)
        }}
        onBlur={(e) => {
          if (value !== null) setTexto(centsToInput(value))
          onBlur?.(e)
        }}
        {...props}
      />
    </div>
  )
})
MoneyInput.displayName = 'MoneyInput'
