import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { mesAtual, type Mes } from '@shared/month'
import { cn } from '@renderer/lib/utils'
import { Button } from './ui'

const NOMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

/** Ano inicial do calendário: o do mês lançado mais recente, ou o ano atual. */
export function anoInicial(meses: Mes[]): number {
  const ultimo = [...meses].sort().at(-1)
  return Number((ultimo ?? mesAtual()).slice(0, 4))
}

/**
 * Calendário anual paginado por ano: 12 blocos de mês, cada um com um conteúdo (ex.: total do
 * mês). Clicar num mês chama `onSelecionar`.
 */
export function CalendarioAnual({
  meses,
  conteudo,
  onSelecionar,
  disabled
}: {
  /** Meses que já têm lançamento (definem o ano inicial e o destaque dos blocos). */
  meses: Mes[]
  /** Conteúdo exibido dentro do bloco de um mês com lançamento. */
  conteudo: (mes: Mes) => ReactNode
  onSelecionar: (mes: Mes) => void
  disabled?: boolean
}) {
  const [ano, setAno] = useState(() => anoInicial(meses))
  const comLancamento = new Set(meses)
  const hoje = mesAtual()
  const lancadosNoAno = meses.filter((m) => m.startsWith(`${ano}-`)).length

  return (
    <div className="p-4">
      <div className="mb-3 flex items-center justify-center gap-3">
        <Button variant="ghost" size="icon" aria-label="Ano anterior" onClick={() => setAno((a) => a - 1)}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <div className="w-28 text-center">
          <p className="text-lg font-semibold tabular">{ano}</p>
          <p className="text-[11px] text-muted">{lancadosNoAno ? `${lancadosNoAno} ${lancadosNoAno === 1 ? 'mês lançado' : 'meses lançados'}` : 'sem lançamentos'}</p>
        </div>
        <Button variant="ghost" size="icon" aria-label="Próximo ano" onClick={() => setAno((a) => a + 1)}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-6">
        {NOMES.map((nome, i) => {
          const mes = `${ano}-${String(i + 1).padStart(2, '0')}`
          const lancado = comLancamento.has(mes)
          return (
            <button
              key={mes}
              type="button"
              disabled={disabled}
              onClick={() => onSelecionar(mes)}
              title={lancado ? `Editar ${nome}/${ano}` : `Lançar ${nome}/${ano}`}
              className={cn(
                'flex min-h-16 sm:min-h-20 cursor-pointer flex-col items-start justify-between rounded-campo px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                lancado ? 'bg-primary/10 hover:bg-primary/15' : 'bg-elevado/40 hover:bg-elevado',
                mes === hoje && 'ring-2 ring-primary/40'
              )}
            >
              <span className={cn('text-sm font-semibold uppercase', lancado ? 'text-primary' : 'text-muted')}>{nome}</span>
              {lancado ? conteudo(mes) : <span className="text-xs text-muted">+ lançar</span>}
            </button>
          )
        })}
      </div>
    </div>
  )
}
