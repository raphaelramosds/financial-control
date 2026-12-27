import { X } from 'lucide-react'
import { useState } from 'react'
import { mesAnterior, mesAtual, mesLabel, type Mes } from '@shared/month'
import { DashboardView } from '@renderer/components/dashboard-view'
import { BotaoXlsx, Carregando, Page } from '@renderer/components/page'
import { Button, Select } from '@renderer/components/ui'
import { useDashboard } from '@renderer/lib/api'

interface Periodo {
  de: Mes | null
  ate: Mes | null
}

/** Filtro De/Até com os meses que têm algum lançamento (transporte, saldo ou parcela). */
function FiltroPeriodo({ meses, valor, onChange }: { meses: Mes[]; valor: Periodo; onChange: (alteracao: Partial<Periodo>) => void }) {
  // Garante que o mês selecionado aparece mesmo sem lançamentos (ex.: o padrão dos últimos seis meses).
  const todos = [...new Set([...meses, valor.de, valor.ate].filter((m): m is Mes => m !== null))].sort()
  const opcoes = (rotuloVazio: string) => (
    <>
      <option value="">{rotuloVazio}</option>
      {todos.map((m) => (
        <option key={m} value={m}>
          {mesLabel(m)}
        </option>
      ))}
    </>
  )
  const select = 'min-w-0 flex-1 max-sm:px-2 max-sm:pr-0 sm:w-36 sm:flex-none'
  const ativo = valor.de !== null || valor.ate !== null
  return (
    <div className="flex w-full items-center gap-2 text-sm sm:w-auto">
      <span className="text-muted">De</span>
      <Select aria-label="Mês inicial" className={select} value={valor.de ?? ''} onChange={(e) => onChange({ de: e.target.value || null })}>
        {opcoes('Início')}
      </Select>
      <span className="text-muted">até</span>
      <Select aria-label="Mês final" className={select} value={valor.ate ?? ''} onChange={(e) => onChange({ ate: e.target.value || null })}>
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

/** Padrão: os últimos seis meses, contando o mês atual. */
function ultimosSeisMeses(): Periodo {
  let de = mesAtual()
  for (let i = 0; i < 5; i++) de = mesAnterior(de)
  return { de, ate: null }
}

export function DashboardPage() {
  const [periodo, setPeriodo] = useState<Periodo>(ultimosSeisMeses)
  const { data } = useDashboard(periodo)
  return (
    <Page
      title="Dashboard"
      description="Visão geral do orçamento e dos saldos bancários"
      actions={
        <>
          <FiltroPeriodo meses={data?.mesesDisponiveis ?? []} valor={periodo} onChange={(alteracao) => setPeriodo((p) => ({ ...p, ...alteracao }))} />
          <BotaoXlsx periodo={periodo} />
        </>
      }
    >
      {data ? (
        <>
          {(periodo.de || periodo.ate) && (
            <p className="mb-4 text-xs text-muted">
              Período aplicado aos gráficos mensais e aos saldos. Contas, receitas e economias mostram o orçamento atual.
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
