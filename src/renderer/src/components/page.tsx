import { FileSpreadsheet } from 'lucide-react'
import type { ReactNode } from 'react'
import type { PeriodoInput } from '@shared/schemas'
import { api, useAcao } from '@renderer/lib/api'
import { Button } from './ui'

export function Page({ title, description, actions, children }: { title: string; description?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-8 py-6">
      <header className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex gap-2">{actions}</div>}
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
