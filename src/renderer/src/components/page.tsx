import { FileSpreadsheet } from 'lucide-react'
import type { ReactNode } from 'react'
import type { PeriodoInput } from '@shared/schemas'
import { api, useAcao } from '@renderer/lib/api'
import { Button } from './ui'

export function Page({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-4 desk:px-8 desk:py-6">
      <header className="mb-4 flex flex-col gap-3 desk:mb-6 desk:flex-row desk:items-end desk:justify-between desk:gap-4">
        <div>
          <h1 className="text-xl font-semibold desk:text-2xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2 desk:flex-nowrap">{actions}</div>}
      </header>
      {children}
    </div>
  )
}

/** Exporta a planilha do Excel com as abas Dashboard, Orçamento e Contas bancárias. */
export function BotaoXlsx({ periodo }: { periodo?: PeriodoInput }) {
  const exportar = useAcao(async () => api.relatorio.exportarXlsx(periodo))
  return (
    <Button variant="outline" disabled={exportar.isPending} onClick={() => exportar.mutate([])}>
      <FileSpreadsheet className="h-4 w-4" />
      {exportar.isPending ? 'Gerando planilha…' : 'Exportar planilha'}
    </Button>
  )
}

export function Carregando() {
  return <p className="py-16 text-center text-sm text-muted">Carregando…</p>
}
