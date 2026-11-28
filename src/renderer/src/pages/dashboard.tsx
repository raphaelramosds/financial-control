import { X } from 'lucide-react'
import { useState } from 'react'
import { mesLabel, type Mes } from '@shared/month'
import { DashboardView } from '@renderer/components/dashboard-view'
import { BotaoPdf, Carregando, Page } from '@renderer/components/page'
import { Button, Select } from '@renderer/components/ui'
import { useDashboard } from '@renderer/lib/api'

interface Periodo {
  de: Mes | null
  ate: Mes | null
}

/** Filtro De/Até com os meses que têm algum lançamento (transporte ou saldo). */
function FiltroPeriodo({ meses, valor, onChange }: { meses: Mes[]; valor: Periodo; onChange: (alteracao: Partial<Periodo>) => void }) {
  const opcoes = (rotuloVazio: string) => (
    <>
      <option value="">{rotuloVazio}</option>
      {meses.map((m) => (
        <option key={m} value={m}>
          {mesLabel(m)}
        </option>
      ))}
    </>
  )
  const ativo = valor.de !== null || valor.ate !== null
  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-muted">De</span>
      <Select aria-label="Mês inicial" className="h-9 w-36" value={valor.de ?? ''} onChange={(e) => onChange({ de: e.target.value || null })}>
        {opcoes('Início')}
      </Select>
      <span className="text-muted">até</span>
      <Select aria-label="Mês final" className="h-9 w-36" value={valor.ate ?? ''} onChange={(e) => onChange({ ate: e.target.value || null })}>
        {opcoes('Último mês')}
      </Select>
      {ativo && (
        <Button variant="ghost" size="icon" aria-label="Limpar filtro" title="Limpar filtro" onClick={() => onChange({ de: null, ate: null })}>
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  )
}

export function DashboardPage() {
  const [periodo, setPeriodo] = useState<Periodo>({ de: null, ate: null })
  const { data } = useDashboard(periodo)
  return (
    <Page
      title="Dashboard"
      description="Visão geral do orçamento e dos saldos bancários"
      actions={
        <>
          <FiltroPeriodo meses={data?.mesesDisponiveis ?? []} valor={periodo} onChange={(alteracao) => setPeriodo((p) => ({ ...p, ...alteracao }))} />
          <BotaoPdf tipo="dashboard" periodo={periodo} />
        </>
      }
    >
      {data ? (
        <>
          {(periodo.de || periodo.ate) && (
            <p className="mb-4 text-xs text-muted">
              Período aplicado aos gráficos mensais e aos saldos. Contas, receitas e caixinhas mostram o orçamento atual.
            </p>
          )}
          <DashboardView d={data} />
        </>
      ) : (
        <Carregando />
      )}
    </Page>
  )
}
