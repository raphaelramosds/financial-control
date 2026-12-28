import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatBRL } from '@shared/money'
import { mesLabel, type Mes } from '@shared/month'
import { CalendarioAnual } from '@renderer/components/calendario-anual'
import { Evolucao, StatCard } from '@renderer/components/indicadores'
import { SaldoMesDialog, TransporteMesDialog } from '@renderer/components/mes-dialogs'
import { Carregando, Page } from '@renderer/components/page'
import { Button, Card, CardHeader, EmptyState } from '@renderer/components/ui'
import { useBancos, useResumoSaldos, useSaldos, useTransporte } from '@renderer/lib/api'
import { CLIQUE } from '@renderer/lib/utils'

/** Gastos com transporte, mês a mês. */
export function TransportePage() {
  const { data: registros } = useTransporte()
  const [mesAberto, setMesAberto] = useState<Mes | null>(null)
  if (!registros) return <Carregando />
  const totalDoMes = (mes: Mes) => registros.filter((r) => r.mes === mes).reduce((s, r) => s + r.valor, 0)
  return (
    <Page title="Transporte por aplicativo" pai="/inicio">
      <Card>
        <CardHeader title="Gastos por mês" description={`Quanto você gasta por mês com Uber, 99 e outros apps. ${CLIQUE} num mês para lançar ou editar. Para guardar dinheiro para esses gastos, marque a opção de transporte numa economia.`} />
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

/** Saldos dos bancos, mês a mês. */
export function SaldosPage() {
  const { data: r } = useResumoSaldos()
  const { data: bancos } = useBancos()
  const { data: saldos } = useSaldos()
  const [mesAberto, setMesAberto] = useState<Mes | null>(null)
  if (!r || !bancos || !saldos) return <Carregando />
  const meses = [...new Set(saldos.map((s) => s.mes))].sort()
  const total = (mes: Mes) => saldos.filter((s) => s.mes === mes).reduce((a, s) => a + s.saldo, 0)
  return (
    <Page title="Saldos por mês" pai="/inicio">
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <StatCard titulo="Saldo total atual" valor={formatBRL(r.totalAtual)} detalhe={r.mesAtual ? mesLabel(r.mesAtual) : 'Nenhum saldo lançado'} />
          <StatCard titulo="Mês anterior" valor={r.totalAnterior === null ? '—' : formatBRL(r.totalAnterior)} detalhe={r.mesAnterior ? mesLabel(r.mesAnterior) : undefined} />
          <StatCard titulo="Evolução" valor={<Evolucao valor={r.evolucao} />} />
        </div>
        <Card>
          <CardHeader
            title="Saldo de fechamento por mês"
            description={`${CLIQUE} num mês para lançar ou editar o saldo de cada banco no último dia do mês`}
            actions={
              <Button asChild variant="tint" size="sm">
                <Link to="/bancos/novo">Novo banco</Link>
              </Button>
            }
          />
          {!bancos.some((b) => b.ativo) && meses.length === 0 ? (
            <EmptyState>Cadastre um banco para lançar saldos.</EmptyState>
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
