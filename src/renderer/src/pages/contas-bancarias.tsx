import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatBRL, type Cents } from '@shared/money'
import { mesAtual, mesLabel, proximoMes } from '@shared/month'
import type { BancoInput } from '@shared/schemas'
import type { Banco } from '@shared/types'
import { Evolucao, StatCard } from '@renderer/components/dashboard-view'
import { BancoDialog } from '@renderer/components/forms'
import { BotaoPdf, Carregando, Page } from '@renderer/components/page'
import { Button, Card, CardHeader, EmptyState, Table, Td, Th } from '@renderer/components/ui'
import { MoneyInput } from '@renderer/components/ui/money-input'
import { useCrudDialog } from '@renderer/hooks/use-crud-dialog'
import { api, useAcao, useBancos, useResumoSaldos, useSaldos } from '@renderer/lib/api'
import { cn } from '@renderer/lib/utils'

function CelulaSaldo({ valor, onSalvar }: { valor: Cents | null; onSalvar: (v: Cents) => void }) {
  const [atual, setAtual] = useState<Cents | null>(valor)
  useEffect(() => setAtual(valor), [valor])
  return (
    <MoneyInput
      className="h-8 min-w-32"
      allowNegative
      value={atual}
      placeholder="—"
      onChange={setAtual}
      onBlur={() => {
        if (atual !== null && atual !== valor) onSalvar(atual)
        if (atual === null) setAtual(valor)
      }}
    />
  )
}

function BancosCard() {
  const { data: bancos = [] } = useBancos()
  const dlg = useCrudDialog<Banco>()
  const salvar = useAcao(async (v: BancoInput) => {
    if (dlg.registro) await api.bancos.update(dlg.registro.id, v)
    else await api.bancos.create(v)
    dlg.fechar()
  }, 'Banco salvo.')
  const remover = useAcao((id: number) => api.bancos.remove(id), 'Banco excluído.')
  const inicial: BancoInput = dlg.registro ? { nome: dlg.registro.nome, ativo: dlg.registro.ativo } : { nome: '', ativo: true }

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
            <li key={b.id} className="flex items-center justify-between px-5 py-2 text-sm">
              <span className={cn(!b.ativo && 'text-muted line-through')}>{b.nome}</span>
              <div className="flex gap-1">
                <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => dlg.editar(b)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Excluir"
                  onClick={() => window.confirm(`Excluir "${b.nome}"? Todos os saldos lançados deste banco também serão apagados.`) && remover.mutate([b.id])}
                >
                  <Trash2 className="h-4 w-4 text-negative" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <BancoDialog open={dlg.open} onOpenChange={dlg.setOpen} inicial={inicial} editando={dlg.editando} salvando={salvar.isPending} onSalvar={(v) => salvar.mutate([v])} />
    </Card>
  )
}

function GradeSaldos() {
  const { data: bancos = [] } = useBancos()
  const { data: saldos = [] } = useSaldos()
  const [mesesExtras, setMesesExtras] = useState<string[]>([])
  const upsert = useAcao((bancoId: number, mes: string, saldo: Cents) => api.saldos.upsert({ bancoId, mes, saldo }))
  const removerMes = useAcao((mes: string) => api.saldos.removeMes(mes), 'Mês removido.')

  const meses = [...new Set([...saldos.map((s) => s.mes), ...mesesExtras])].sort()
  const linhas = bancos.filter((b) => b.ativo || saldos.some((s) => s.bancoId === b.id))
  const valor = (bancoId: number, mes: string) => saldos.find((s) => s.bancoId === bancoId && s.mes === mes)?.saldo ?? null
  const total = (mes: string) => saldos.filter((s) => s.mes === mes).reduce((a, s) => a + s.saldo, 0)

  const adicionarMes = () => {
    const proximo = meses.length ? proximoMes(meses[meses.length - 1]) : mesAtual()
    setMesesExtras((m) => [...m, proximo])
  }

  return (
    <Card>
      <CardHeader
        title="Saldo de fechamento por mês"
        description="Saldo de cada banco no último dia do mês"
        actions={
          <Button size="sm" onClick={adicionarMes} disabled={linhas.length === 0}>
            <Plus className="h-4 w-4" /> Mês
          </Button>
        }
      />
      {linhas.length === 0 ? (
        <EmptyState>Cadastre um banco para lançar saldos.</EmptyState>
      ) : meses.length === 0 ? (
        <EmptyState>Nenhum mês lançado. Clique em "+ Mês".</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th className="sticky left-0 bg-surface">Banco</Th>
              {meses.map((m) => (
                <Th key={m} className="text-right">
                  <div className="flex items-center justify-end gap-1">
                    {mesLabel(m)}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      aria-label={`Remover ${mesLabel(m)}`}
                      onClick={() => {
                        if (!window.confirm(`Remover os saldos de ${mesLabel(m)}?`)) return
                        setMesesExtras((x) => x.filter((y) => y !== m))
                        removerMes.mutate([m])
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-negative" />
                    </Button>
                  </div>
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((b) => (
              <tr key={b.id}>
                <Td className="sticky left-0 bg-surface font-medium">{b.nome}</Td>
                {meses.map((m) => (
                  <Td key={m} className="py-1">
                    <CelulaSaldo valor={valor(b.id, m)} onSalvar={(v) => upsert.mutate([b.id, m, v])} />
                  </Td>
                ))}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <Td className="sticky left-0 bg-surface">Total</Td>
              {meses.map((m) => (
                <Td key={m} className="text-right tabular">
                  {formatBRL(total(m))}
                </Td>
              ))}
            </tr>
            <tr className="text-xs">
              <Td className="sticky left-0 bg-surface text-muted">Evolução</Td>
              {meses.map((m, i) => (
                <Td key={m} className="text-right tabular">
                  {i === 0 ? '—' : <Evolucao valor={total(m) - total(meses[i - 1])} />}
                </Td>
              ))}
            </tr>
          </tfoot>
        </Table>
      )}
    </Card>
  )
}

export function ContasBancariasPage() {
  const { data: r } = useResumoSaldos()
  return (
    <Page title="Contas bancárias" description="Saldos mensais e evolução" actions={<BotaoPdf tipo="saldos" />}>
      {!r ? (
        <Carregando />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <StatCard titulo="Saldo total atual" valor={formatBRL(r.totalAtual)} detalhe={r.mesAtual ? mesLabel(r.mesAtual) : 'Nenhum saldo lançado'} />
            <StatCard titulo="Mês anterior" valor={r.totalAnterior === null ? '—' : formatBRL(r.totalAnterior)} detalhe={r.mesAnterior ? mesLabel(r.mesAnterior) : undefined} />
            <StatCard titulo="Evolução" valor={<Evolucao valor={r.evolucao} />} />
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-4">
            <div className="xl:col-span-3">
              <GradeSaldos />
            </div>
            <BancosCard />
          </div>
        </div>
      )}
    </Page>
  )
}
