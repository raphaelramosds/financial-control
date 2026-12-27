import { Plus } from 'lucide-react'
import { useState } from 'react'
import { formatBRL } from '@shared/money'
import { corDoBanco } from '@shared/cores'
import { mesLabel, type Mes } from '@shared/month'
import type { BancoInput } from '@shared/schemas'
import type { Banco } from '@shared/types'
import { CalendarioAnual } from '@renderer/components/calendario-anual'
import { Evolucao, StatCard } from '@renderer/components/dashboard-view'
import { BancoDialog } from '@renderer/components/forms'
import { SaldoMesDialog } from '@renderer/components/mes-dialogs'
import { Carregando, Page } from '@renderer/components/page'
import { Button, Card, CardHeader, EmptyState, linhaClicavel } from '@renderer/components/ui'
import { useCrudDialog } from '@renderer/hooks/use-crud-dialog'
import { api, useAcao, useBancos, useResumoSaldos, useSaldos } from '@renderer/lib/api'
import { CLIQUE, cn } from '@renderer/lib/utils'

function BancosCard() {
  const { data: bancos = [] } = useBancos()
  const dlg = useCrudDialog<Banco>()
  const salvar = useAcao(async (v: BancoInput) => {
    if (dlg.registro) await api.bancos.update(dlg.registro.id, v)
    else await api.bancos.create(v)
    dlg.fechar()
  }, 'Banco salvo.')
  const remover = useAcao(async (id: number) => {
    await api.bancos.remove(id)
    dlg.fechar()
  }, 'Banco excluído.')
  const inicial: BancoInput = dlg.registro ? { nome: dlg.registro.nome, ativo: dlg.registro.ativo, cor: dlg.registro.cor } : { nome: '', ativo: true, cor: null }

  return (
    <Card>
      <CardHeader
        title="Bancos"
        actions={
          <Button size="sm" onClick={dlg.novo}>
            <Plus className="h-4 w-4" /> Novo
          </Button>
        }
      />
      {bancos.length === 0 ? (
        <EmptyState>Nenhum banco cadastrado.</EmptyState>
      ) : (
        <ul className="divide-y divide-border">
          {bancos.map((b) => (
            <li key={b.id} {...linhaClicavel(() => dlg.editar(b), b.nome, 'flex items-center justify-between px-4 py-2 text-sm sm:px-5 pointer-coarse:py-3.5')}>
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: corDoBanco(b) }} aria-hidden />
                <span className={cn(!b.ativo && 'text-muted line-through')}>{b.nome}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <BancoDialog
        open={dlg.open}
        onOpenChange={dlg.setOpen}
        inicial={inicial}
        editando={dlg.editando}
        salvando={salvar.isPending}
        onSalvar={(v) => salvar.mutate([v])}
        onExcluir={() =>
          dlg.registro &&
          window.confirm(`Excluir "${dlg.registro.nome}"? Todos os saldos lançados deste banco também serão apagados.`) &&
          remover.mutate([dlg.registro.id])
        }
        excluindo={remover.isPending}
      />
    </Card>
  )
}

function GradeSaldos() {
  const { data: bancos = [] } = useBancos()
  const { data: saldos = [] } = useSaldos()
  const [mesAberto, setMesAberto] = useState<Mes | null>(null)
  const meses = [...new Set(saldos.map((s) => s.mes))].sort()
  const total = (mes: Mes) => saldos.filter((s) => s.mes === mes).reduce((a, s) => a + s.saldo, 0)
  const temBanco = bancos.some((b) => b.ativo)

  return (
    <Card>
      <CardHeader title="Saldo de fechamento por mês" description={`${CLIQUE} num mês para lançar ou editar o saldo de cada banco no último dia do mês`} />
      {!temBanco && meses.length === 0 ? (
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
      <SaldoMesDialog mes={mesAberto} bancos={bancos} saldos={saldos} onFechar={() => setMesAberto(null)} />
    </Card>
  )
}

export function ContasBancariasPage() {
  const { data: r } = useResumoSaldos()
  return (
    <Page title="Contas bancárias" description="Saldos mensais e evolução">
      {!r ? (
        <Carregando />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3">
            <StatCard titulo="Saldo total atual" valor={formatBRL(r.totalAtual)} detalhe={r.mesAtual ? mesLabel(r.mesAtual) : 'Nenhum saldo lançado'} />
            <StatCard titulo="Mês anterior" valor={r.totalAnterior === null ? '—' : formatBRL(r.totalAnterior)} detalhe={r.mesAnterior ? mesLabel(r.mesAnterior) : undefined} />
            <StatCard titulo="Evolução" valor={<Evolucao valor={r.evolucao} />} />
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-4">
            <BancosCard />
            <div className="xl:col-span-3">
              <GradeSaldos />
            </div>
          </div>
        </div>
      )}
    </Page>
  )
}
