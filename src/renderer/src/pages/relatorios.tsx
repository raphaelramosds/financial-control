import { X } from 'lucide-react'
import { useState } from 'react'
import { formatBRL } from '@shared/money'
import { mesAnterior, mesAtual, mesLabel, type Mes } from '@shared/month'
import { CalendarioAnual } from '@renderer/components/calendario-anual'
import { DashboardView, Evolucao, StatCard } from '@renderer/components/dashboard-view'
import { SaldoMesDialog, TransporteMesDialog } from '@renderer/components/mes-dialogs'
import { BotaoXlsx, Carregando, Page } from '@renderer/components/page'
import { Button, Card, CardHeader, EmptyState, Linha, Lista, Select } from '@renderer/components/ui'
import { useBancos, useDashboard, useResumoSaldos, useSaldos, useTransporte } from '@renderer/lib/api'
import { CLIQUE } from '@renderer/lib/utils'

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
  const select = 'min-w-0 flex-1 max-sm:bg-[position:right_0.375rem_center] max-sm:pl-2.5 max-sm:pr-6 sm:w-40 sm:flex-none'
  const ativo = valor.de !== null || valor.ate !== null
  return (
    <div className="flex w-full items-center gap-2 text-sm sm:w-auto">
      <span className="text-muted">De</span>
      <Select aria-label="Mês inicial" className={select} value={valor.de ?? ''} onChange={(e) => onChange({ de: e.target.value || null })}>
        {opcoes('Início')}
      </Select>
      <span className="text-muted">até</span>
      <Select aria-label="Mês final" className={select} value={valor.ate ?? ''} onChange={(e) => onChange({ ate: e.target.value || null })}>
        {opcoes('Último')}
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

/** Gráficos, planilha e os lançamentos mensais de transporte e saldos. */
export function RelatoriosPage() {
  const [periodo, setPeriodo] = useState<Periodo>(ultimosSeisMeses)
  const { data } = useDashboard(periodo)
  return (
    <Page title="Relatórios" larga>
      <div className="space-y-5">
        <Lista>
          <Linha para="/relatorios/transporte" titulo="Transporte por aplicativo" detalhe="Lançar os gastos de cada mês" />
          <Linha para="/relatorios/saldos" titulo="Saldos por mês" detalhe="Lançar os saldos dos bancos e ver a evolução" />
        </Lista>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <FiltroPeriodo meses={data?.mesesDisponiveis ?? []} valor={periodo} onChange={(alteracao) => setPeriodo((p) => ({ ...p, ...alteracao }))} />
          <BotaoXlsx periodo={periodo} />
        </div>
        {(periodo.de || periodo.ate) && (
          <p className="text-sm text-muted">Período aplicado aos gráficos mensais e aos saldos. Contas, receitas e economias mostram o orçamento atual.</p>
        )}
        {data ? <DashboardView d={data} /> : <Carregando />}
      </div>
    </Page>
  )
}

export function TransportePage() {
  const { data: registros } = useTransporte()
  const [mesAberto, setMesAberto] = useState<Mes | null>(null)
  if (!registros) return <Carregando />
  const totalDoMes = (mes: Mes) => registros.filter((r) => r.mes === mes).reduce((s, r) => s + r.valor, 0)
  return (
    <Page title="Transporte por aplicativo" pai="/relatorios" larga>
      <Card>
        <CardHeader title="Gastos por mês" description={`${CLIQUE} num mês para lançar ou editar. O maior mês entra nas economias que somam o transporte.`} />
        <CalendarioAnual
          meses={[...new Set(registros.map((r) => r.mes))]}
          onSelecionar={setMesAberto}
          conteudo={(mes) => <span className="text-sm font-semibold tabular text-foreground">{formatBRL(totalDoMes(mes))}</span>}
        />
      </Card>
      <TransporteMesDialog mes={mesAberto} registros={registros} onFechar={() => setMesAberto(null)} />
    </Page>
  )
}

export function SaldosPage() {
  const { data: r } = useResumoSaldos()
  const { data: bancos } = useBancos()
  const { data: saldos } = useSaldos()
  const [mesAberto, setMesAberto] = useState<Mes | null>(null)
  if (!r || !bancos || !saldos) return <Carregando />
  const meses = [...new Set(saldos.map((s) => s.mes))].sort()
  const total = (mes: Mes) => saldos.filter((s) => s.mes === mes).reduce((a, s) => a + s.saldo, 0)
  return (
    <Page title="Saldos por mês" pai="/relatorios" larga>
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <StatCard titulo="Saldo total atual" valor={formatBRL(r.totalAtual)} detalhe={r.mesAtual ? mesLabel(r.mesAtual) : 'Nenhum saldo lançado'} />
          <StatCard titulo="Mês anterior" valor={r.totalAnterior === null ? '—' : formatBRL(r.totalAnterior)} detalhe={r.mesAnterior ? mesLabel(r.mesAnterior) : undefined} />
          <StatCard titulo="Evolução" valor={<Evolucao valor={r.evolucao} />} />
        </div>
        <Card>
          <CardHeader title="Saldo de fechamento por mês" description={`${CLIQUE} num mês para lançar ou editar o saldo de cada banco no último dia do mês`} />
          {!bancos.some((b) => b.ativo) && meses.length === 0 ? (
            <EmptyState>Cadastre um banco em "Economias" para lançar saldos.</EmptyState>
          ) : (
            <CalendarioAnual
              meses={meses}
              onSelecionar={setMesAberto}
              conteudo={(mes) => {
                const i = meses.indexOf(mes)
                return (
                  <span className="flex flex-col items-start gap-0.5">
                    <span className="text-sm font-semibold tabular text-foreground">{formatBRL(total(mes))}</span>
                    {i > 0 && (
                      <span className="text-[11px]">
                        <Evolucao valor={total(mes) - total(meses[i - 1])} />
                      </span>
                    )}
                  </span>
                )
              }}
            />
          )}
        </Card>
      </div>
      <SaldoMesDialog mes={mesAberto} bancos={bancos} saldos={saldos} onFechar={() => setMesAberto(null)} />
    </Page>
  )
}
