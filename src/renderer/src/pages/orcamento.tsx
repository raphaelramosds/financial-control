import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatBRL, type Cents } from '@shared/money'
import { mesAtual, mesLabel, proximoMes } from '@shared/month'
import type { CaixinhaInput, ContaFixaInput, ReceitaFixaInput } from '@shared/schemas'
import type { Caixinha, ContaFixa, ReceitaFixa } from '@shared/types'
import { StatCard } from '@renderer/components/dashboard-view'
import { CaixinhaDialog, ContaFixaDialog, ReceitaFixaDialog } from '@renderer/components/forms'
import { BotaoPdf, Carregando, Page } from '@renderer/components/page'
import { Button, Card, CardHeader, EmptyState, Field, Input, Table, Td, Textarea, Th } from '@renderer/components/ui'
import { MoneyInput } from '@renderer/components/ui/money-input'
import { useCrudDialog } from '@renderer/hooks/use-crud-dialog'
import {
  api,
  useAcao,
  useBancos,
  useCaixinhas,
  useCategorias,
  useConfig,
  useContasFixas,
  useReceitasFixas,
  useResumoOrcamento,
  useTransporte
} from '@renderer/lib/api'
import { cn } from '@renderer/lib/utils'

function AcoesLinha({ onEditar, onRemover }: { onEditar: () => void; onRemover: () => void }) {
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="icon" aria-label="Editar" onClick={onEditar}>
        <Pencil className="h-4 w-4" />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Excluir" onClick={onRemover}>
        <Trash2 className="h-4 w-4 text-negative" />
      </Button>
    </div>
  )
}

const confirmar = (msg: string) => window.confirm(msg)

// ---- Contas fixas -------------------------------------------------------------
function ContasFixasCard() {
  const { data: contas = [] } = useContasFixas()
  const { data: categorias = [] } = useCategorias()
  const { data: caixinhas = [] } = useCaixinhas()
  const dlg = useCrudDialog<ContaFixa>()
  const salvar = useAcao(async (v: ContaFixaInput) => {
    if (dlg.registro) await api.contasFixas.update(dlg.registro.id, v)
    else await api.contasFixas.create(v)
    dlg.fechar()
  }, 'Conta fixa salva.')
  const remover = useAcao((id: number) => api.contasFixas.remove(id), 'Conta fixa excluída.')
  const nomeCategoria = new Map(categorias.map((c) => [c.id, c.nome]))
  const nomeCaixinha = new Map(caixinhas.map((c) => [c.id, c.nome]))
  const total = contas.reduce((a, c) => a + c.valor, 0)

  const inicial: ContaFixaInput = dlg.registro
    ? { descricao: dlg.registro.descricao, categoriaId: dlg.registro.categoriaId, valor: dlg.registro.valor, caixinhaDestinoId: dlg.registro.caixinhaDestinoId }
    : { descricao: '', categoriaId: categorias[0]?.id ?? 0, valor: undefined as unknown as number, caixinhaDestinoId: null }

  return (
    <Card>
      <CardHeader
        title="Contas fixas"
        actions={
          <Button size="sm" onClick={dlg.novo} disabled={categorias.length === 0}>
            <Plus className="h-4 w-4" /> Nova
          </Button>
        }
      />
      {contas.length === 0 ? (
        <EmptyState>Nenhuma conta fixa cadastrada.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Descrição</Th>
              <Th>Categoria</Th>
              <Th className="text-right">Valor</Th>
              <Th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {contas.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <Td>
                  {c.descricao}
                  {c.caixinhaDestinoId && <span className="ml-2 text-xs text-muted">→ {nomeCaixinha.get(c.caixinhaDestinoId)}</span>}
                </Td>
                <Td className="text-muted">{nomeCategoria.get(c.categoriaId)}</Td>
                <Td className="text-right tabular">{formatBRL(c.valor)}</Td>
                <Td>
                  <AcoesLinha onEditar={() => dlg.editar(c)} onRemover={() => confirmar(`Excluir "${c.descricao}"?`) && remover.mutate([c.id])} />
                </Td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <Td colSpan={2}>Total</Td>
              <Td className="text-right tabular">{formatBRL(total)}</Td>
              <Td />
            </tr>
          </tfoot>
        </Table>
      )}
      <ContaFixaDialog
        open={dlg.open}
        onOpenChange={dlg.setOpen}
        inicial={inicial}
        editando={dlg.editando}
        salvando={salvar.isPending}
        onSalvar={(v) => salvar.mutate([v])}
        categorias={categorias}
        caixinhas={caixinhas}
      />
    </Card>
  )
}

// ---- Receitas fixas -------------------------------------------------------------
function ReceitasFixasCard() {
  const { data: receitas = [] } = useReceitasFixas()
  const dlg = useCrudDialog<ReceitaFixa>()
  const salvar = useAcao(async (v: ReceitaFixaInput) => {
    if (dlg.registro) await api.receitasFixas.update(dlg.registro.id, v)
    else await api.receitasFixas.create(v)
    dlg.fechar()
  }, 'Receita fixa salva.')
  const remover = useAcao((id: number) => api.receitasFixas.remove(id), 'Receita fixa excluída.')
  const total = receitas.reduce((a, r) => a + r.valor, 0)
  const inicial: ReceitaFixaInput = dlg.registro
    ? { descricao: dlg.registro.descricao, valor: dlg.registro.valor }
    : { descricao: '', valor: undefined as unknown as number }

  return (
    <Card>
      <CardHeader
        title="Receitas fixas"
        actions={
          <Button size="sm" onClick={dlg.novo}>
            <Plus className="h-4 w-4" /> Nova
          </Button>
        }
      />
      {receitas.length === 0 ? (
        <EmptyState>Nenhuma receita fixa cadastrada.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Descrição</Th>
              <Th className="text-right">Valor</Th>
              <Th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {receitas.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <Td>{r.descricao}</Td>
                <Td className="text-right tabular">{formatBRL(r.valor)}</Td>
                <Td>
                  <AcoesLinha onEditar={() => dlg.editar(r)} onRemover={() => confirmar(`Excluir "${r.descricao}"?`) && remover.mutate([r.id])} />
                </Td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <Td>Total</Td>
              <Td className="text-right tabular">{formatBRL(total)}</Td>
              <Td />
            </tr>
          </tfoot>
        </Table>
      )}
      <ReceitaFixaDialog
        open={dlg.open}
        onOpenChange={dlg.setOpen}
        inicial={inicial}
        editando={dlg.editando}
        salvando={salvar.isPending}
        onSalvar={(v) => salvar.mutate([v])}
      />
    </Card>
  )
}

// ---- Transporte ---------------------------------------------------------------
function CelulaValor({ valor, onSalvar }: { valor: Cents; onSalvar: (v: Cents) => void }) {
  const [atual, setAtual] = useState<Cents | null>(valor)
  useEffect(() => setAtual(valor), [valor])
  return (
    <MoneyInput
      className="h-8"
      value={atual}
      onChange={setAtual}
      onBlur={() => {
        if (atual !== null && atual !== valor) onSalvar(atual)
        if (atual === null) setAtual(valor)
      }}
    />
  )
}

function TransporteCard() {
  const { data: registros = [] } = useTransporte()
  const [novoApp, setNovoApp] = useState('')
  const [appsExtras, setAppsExtras] = useState<string[]>([])
  const [mesesExtras, setMesesExtras] = useState<string[]>([])
  const upsert = useAcao((mes: string, app: string, valor: Cents) => api.transporte.upsert({ mes, app, valor }))
  const removerMes = useAcao((mes: string) => api.transporte.removeMes(mes), 'Mês removido.')

  const apps = [...new Set([...registros.map((r) => r.app), ...appsExtras])]
  if (apps.length === 0) apps.push('Uber', '99')
  const meses = [...new Set([...registros.map((r) => r.mes), ...mesesExtras])].sort()
  const valor = (mes: string, app: string) => registros.find((r) => r.mes === mes && r.app === app)?.valor ?? 0

  const adicionarMes = () => {
    const proximo = meses.length ? proximoMes(meses[meses.length - 1]) : mesAtual()
    setMesesExtras((m) => [...m, proximo])
  }
  const adicionarApp = () => {
    const nome = novoApp.trim()
    if (nome && !apps.includes(nome)) setAppsExtras((a) => [...a, nome])
    setNovoApp('')
  }

  return (
    <Card>
      <CardHeader
        title="Transporte por aplicativo"
        description="Gasto mensal; o maior mês entra na caixinha Fatura cartão"
        actions={
          <>
            <Input className="h-8 w-36" placeholder="Novo aplicativo" value={novoApp} onChange={(e) => setNovoApp(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && adicionarApp()} />
            <Button size="sm" variant="outline" onClick={adicionarApp} disabled={!novoApp.trim()}>
              Adicionar app
            </Button>
            <Button size="sm" onClick={adicionarMes}>
              <Plus className="h-4 w-4" /> Mês
            </Button>
          </>
        }
      />
      {meses.length === 0 ? (
        <EmptyState>Nenhum mês lançado. Clique em "+ Mês".</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Mês</Th>
              {apps.map((a) => (
                <Th key={a} className="text-right">
                  {a}
                </Th>
              ))}
              <Th className="text-right">Total</Th>
              <Th className="w-12" />
            </tr>
          </thead>
          <tbody>
            {meses.map((mes) => {
              const total = apps.reduce((s, a) => s + valor(mes, a), 0)
              return (
                <tr key={mes}>
                  <Td className="font-medium">{mesLabel(mes)}</Td>
                  {apps.map((a) => (
                    <Td key={a} className="w-40 py-1">
                      <CelulaValor valor={valor(mes, a)} onSalvar={(v) => upsert.mutate([mes, a, v])} />
                    </Td>
                  ))}
                  <Td className="text-right font-semibold tabular">{formatBRL(total)}</Td>
                  <Td>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remover ${mesLabel(mes)}`}
                      onClick={() => {
                        if (!confirmar(`Remover os lançamentos de ${mesLabel(mes)}?`)) return
                        setMesesExtras((m) => m.filter((x) => x !== mes))
                        removerMes.mutate([mes])
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-negative" />
                    </Button>
                  </Td>
                </tr>
              )
            })}
          </tbody>
        </Table>
      )}
    </Card>
  )
}

// ---- Caixinhas ----------------------------------------------------------------
function CaixinhasCard() {
  const { data: resumo } = useResumoOrcamento()
  const { data: bancos = [] } = useBancos()
  const dlg = useCrudDialog<Caixinha>()
  const salvar = useAcao(async (v: CaixinhaInput) => {
    if (dlg.registro) await api.caixinhas.update(dlg.registro.id, v)
    else await api.caixinhas.create(v)
    dlg.fechar()
  }, 'Caixinha salva.')
  const remover = useAcao((id: number) => api.caixinhas.remove(id), 'Caixinha excluída.')
  const caixinhas = resumo?.caixinhas ?? []
  const r = dlg.registro
  const inicial: CaixinhaInput = r
    ? { bancoId: r.bancoId, nome: r.nome, percentualCdi: r.percentualCdi, observacoes: r.observacoes, tipoValor: r.tipoValor, regraCalculo: r.regraCalculo, valorFixo: r.valorFixo }
    : { bancoId: bancos.find((b) => b.ativo)?.id ?? 0, nome: '', percentualCdi: 100, observacoes: '', tipoValor: 'fixo', regraCalculo: null, valorFixo: null }

  return (
    <Card>
      <CardHeader
        title="Aporte mensal nas caixinhas"
        actions={
          <Button size="sm" onClick={dlg.novo} disabled={!bancos.some((b) => b.ativo)} title={bancos.length ? undefined : 'Cadastre um banco primeiro'}>
            <Plus className="h-4 w-4" /> Nova
          </Button>
        }
      />
      {bancos.length === 0 && <p className="px-5 pt-3 text-xs text-muted">Cadastre um banco em "Contas bancárias" para criar caixinhas.</p>}
      {caixinhas.length === 0 ? (
        <EmptyState>Nenhuma caixinha cadastrada.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Banco</Th>
              <Th>Caixinha</Th>
              <Th className="text-right">Valor</Th>
              <Th className="text-right">% CDI</Th>
              <Th>Observações</Th>
              <Th className="w-24" />
            </tr>
          </thead>
          <tbody>
            {caixinhas.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <Td className="text-muted">{c.bancoNome}</Td>
                <Td>
                  {c.nome}
                  {c.tipoValor === 'calculado' && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">calculado</span>}
                </Td>
                <Td className="text-right tabular">{formatBRL(c.valor)}</Td>
                <Td className="text-right tabular text-muted">{c.percentualCdi ?? '—'}</Td>
                <Td className="max-w-xs truncate text-xs text-muted" title={c.observacoes}>
                  {c.observacoes}
                </Td>
                <Td>
                  <AcoesLinha onEditar={() => dlg.editar(c)} onRemover={() => confirmar(`Excluir a caixinha "${c.nome}"?`) && remover.mutate([c.id])} />
                </Td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <Td colSpan={2}>Total</Td>
              <Td className="text-right tabular">{formatBRL(resumo?.totalAportes ?? 0)}</Td>
              <Td colSpan={3} />
            </tr>
          </tfoot>
        </Table>
      )}
      <CaixinhaDialog
        open={dlg.open}
        onOpenChange={dlg.setOpen}
        inicial={inicial}
        editando={dlg.editando}
        salvando={salvar.isPending}
        onSalvar={(v) => salvar.mutate([v])}
        bancos={bancos}
      />
    </Card>
  )
}

// ---- Diversão e notas -----------------------------------------------------------
function DiversaoNotasCard() {
  const { data: config } = useConfig()
  const [diversao, setDiversao] = useState<Cents | null>(null)
  const [notas, setNotas] = useState('')
  useEffect(() => {
    if (config) {
      setDiversao(config.diversao)
      setNotas(config.notas)
    }
  }, [config])
  const salvar = useAcao(async () => {
    if (!config) return
    await api.config.set({ ...config, diversao: diversao ?? 0, notas })
  }, 'Salvo.')
  const alterado = config && (diversao !== config.diversao || notas !== config.notas)

  return (
    <Card>
      <CardHeader
        title="Diversão e notas"
        actions={
          <Button size="sm" disabled={!alterado || salvar.isPending} onClick={() => salvar.mutate([])}>
            Salvar
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-3">
        <Field label="Diversão (mensal)">
          <MoneyInput value={diversao} onChange={setDiversao} />
          <span className="text-xs text-muted">Entra na caixinha Fatura cartão.</span>
        </Field>
        <Field label="Notas" className="md:col-span-2">
          <Textarea rows={5} value={notas} onChange={(e) => setNotas(e.target.value)} placeholder="Anotações livres sobre o orçamento" />
        </Field>
      </div>
    </Card>
  )
}

export function OrcamentoPage() {
  const { data: r } = useResumoOrcamento()
  return (
    <Page title="Orçamento mensal" description="Contas, receitas, transporte e aportes nas caixinhas" actions={<BotaoPdf tipo="orcamento" />}>
      {!r ? (
        <Carregando />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard titulo="Receitas fixas" valor={formatBRL(r.totalReceitasFixas)} />
            <StatCard titulo="Contas fixas" valor={formatBRL(r.totalContasFixas)} />
            <StatCard titulo="Aportes nas caixinhas" valor={formatBRL(r.totalAportes)} />
            <StatCard
              titulo="Quanto sobra?"
              valor={<span className={cn(r.quantoSobra < 0 && 'text-negative')}>{formatBRL(r.quantoSobra)}</span>}
              detalhe="Receitas − aportes"
              tom={r.quantoSobra < 0 ? 'negativo' : 'positivo'}
            />
          </div>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <ContasFixasCard />
            <ReceitasFixasCard />
          </div>
          <CaixinhasCard />
          <TransporteCard />
          <DiversaoNotasCard />
        </div>
      )}
    </Page>
  )
}
