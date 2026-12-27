import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { formatBRL } from '@shared/money'
import { mesAtual, mesLabel, type Mes } from '@shared/month'
import { andamentoParcelas, ehAPrazo, valorNoMes } from '@shared/parcelas'
import type { EconomiaInput, ContaFixaInput, ReceitaFixaInput } from '@shared/schemas'
import type { EconomiaComValor, ContaFixa, ReceitaFixa } from '@shared/types'
import { CalendarioAnual } from '@renderer/components/calendario-anual'
import { DESTINO_LABEL, detalheSobra, StatCard, type SecaoOrcamento } from '@renderer/components/dashboard-view'
import { EconomiaDialog, ContaFixaDialog, ReceitaFixaDialog } from '@renderer/components/forms'
import { TransporteMesDialog } from '@renderer/components/mes-dialogs'
import { Carregando, Page } from '@renderer/components/page'
import { Button, Card, CardHeader, EmptyState, linhaClicavel, Table, Td, Th } from '@renderer/components/ui'
import { useCrudDialog } from '@renderer/hooks/use-crud-dialog'
import {
  api,
  useAcao,
  useBancos,
  useEconomias,
  useCategorias,
  useContasFixas,
  useReceitasFixas,
  useResumoOrcamento,
  useTransporte
} from '@renderer/lib/api'
import { CLIQUE, cn } from '@renderer/lib/utils'

const confirmar = (msg: string) => window.confirm(msg)

// ---- Contas fixas -------------------------------------------------------------
function ContasFixasCard() {
  const { data: contas = [] } = useContasFixas()
  const { data: categorias = [] } = useCategorias()
  const { data: economias = [] } = useEconomias()
  const dlg = useCrudDialog<ContaFixa>()
  const salvar = useAcao(async (v: ContaFixaInput) => {
    if (dlg.registro) await api.contasFixas.update(dlg.registro.id, v)
    else await api.contasFixas.create(v)
    dlg.fechar()
  }, 'Conta fixa salva.')
  const remover = useAcao(async (id: number) => {
    await api.contasFixas.remove(id)
    dlg.fechar()
  }, 'Conta fixa excluída.')
  const nomeCategoria = new Map(categorias.map((c) => [c.id, c.nome]))
  const nomeEconomia = new Map(economias.map((c) => [c.id, c.nome]))
  const mes = mesAtual()
  const total = contas.reduce((a, c) => a + valorNoMes(c, mes), 0)

  const inicial: ContaFixaInput = dlg.registro
    ? {
        descricao: dlg.registro.descricao,
        categoriaId: dlg.registro.categoriaId,
        valor: dlg.registro.valor,
        economiaDestinoId: dlg.registro.economiaDestinoId,
        parcelas: dlg.registro.parcelas,
        mesInicio: dlg.registro.mesInicio
      }
    : {
        descricao: '',
        categoriaId: (categorias.find((c) => c.tipo !== 'a_prazo') ?? categorias[0])?.id ?? 0,
        valor: undefined as unknown as number,
        economiaDestinoId: null,
        parcelas: null,
        mesInicio: null
      }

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
              <Th className="hidden desk:table-cell">Categoria</Th>
              <Th className="text-right">Valor</Th>
            </tr>
          </thead>
          <tbody>
            {contas.map((c) => (
              <tr key={c.id} {...linhaClicavel(() => dlg.editar(c), c.descricao)}>
                <Td>
                  {c.descricao}
                  <br className="desk:hidden" />
                  <span className="mr-1 text-xs text-muted desk:hidden">{nomeCategoria.get(c.categoriaId)}</span>
                  {c.economiaDestinoId && <span className="text-xs text-muted desk:ml-2">→ {nomeEconomia.get(c.economiaDestinoId)}</span>}
                  {ehAPrazo(c) && (
                    <span className="block text-xs text-muted">
                      {andamentoParcelas(c, mes, mesLabel)} · total {formatBRL(c.valor)}
                    </span>
                  )}
                </Td>
                <Td className="hidden desk:table-cell text-muted">{nomeCategoria.get(c.categoriaId)}</Td>
                <Td className="whitespace-nowrap text-right align-top tabular desk:align-middle">{formatBRL(valorNoMes(c, mes))}</Td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <Td>Total</Td>
              <Td className="hidden desk:table-cell" />
              <Td className="text-right tabular">{formatBRL(total)}</Td>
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
        onExcluir={() => dlg.registro && confirmar(`Excluir "${dlg.registro.descricao}"?`) && remover.mutate([dlg.registro.id])}
        excluindo={remover.isPending}
        categorias={categorias}
        economias={economias}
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
  const remover = useAcao(async (id: number) => {
    await api.receitasFixas.remove(id)
    dlg.fechar()
  }, 'Receita fixa excluída.')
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
            </tr>
          </thead>
          <tbody>
            {receitas.map((r) => (
              <tr key={r.id} {...linhaClicavel(() => dlg.editar(r), r.descricao)}>
                <Td>{r.descricao}</Td>
                <Td className="text-right tabular">{formatBRL(r.valor)}</Td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <Td>Total</Td>
              <Td className="text-right tabular">{formatBRL(total)}</Td>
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
        onExcluir={() => dlg.registro && confirmar(`Excluir "${dlg.registro.descricao}"?`) && remover.mutate([dlg.registro.id])}
        excluindo={remover.isPending}
      />
    </Card>
  )
}

// ---- Transporte ---------------------------------------------------------------
function TransporteCard() {
  const { data: registros = [] } = useTransporte()
  const [mesAberto, setMesAberto] = useState<Mes | null>(null)
  const meses = [...new Set(registros.map((r) => r.mes))]
  const totalDoMes = (mes: Mes) => registros.filter((r) => r.mes === mes).reduce((s, r) => s + r.valor, 0)

  return (
    <Card id="transporte" className="scroll-mt-5">
      <CardHeader title="Transporte por aplicativo" description={`${CLIQUE} num mês para lançar ou editar; o maior mês entra na economia Fatura cartão`} />
      <CalendarioAnual
        meses={meses}
        onSelecionar={setMesAberto}
        conteudo={(mes) => <span className="text-sm font-semibold tabular text-foreground">{formatBRL(totalDoMes(mes))}</span>}
      />
      <TransporteMesDialog mes={mesAberto} registros={registros} onFechar={() => setMesAberto(null)} />
    </Card>
  )
}

// ---- Economias ----------------------------------------------------------------
function EconomiasCard() {
  const { data: resumo } = useResumoOrcamento()
  const { data: bancos = [] } = useBancos()
  const { data: contas = [] } = useContasFixas()
  const { data: categorias = [] } = useCategorias()
  const dlg = useCrudDialog<EconomiaComValor>()
  const salvar = useAcao(async (v: EconomiaInput) => {
    if (dlg.registro) await api.economias.update(dlg.registro.id, v)
    else await api.economias.create(v)
    dlg.fechar()
  }, 'Economia salva.')
  const remover = useAcao(async (id: number) => {
    await api.economias.remove(id)
    dlg.fechar()
  }, 'Economia excluída.')
  const economias = resumo?.economias ?? []
  const r = dlg.registro
  const inicial: EconomiaInput = r
    ? {
        bancoId: r.bancoId,
        destino: r.destino,
        nome: r.nome,
        percentualCdi: r.percentualCdi,
        observacoes: r.observacoes,
        contaIds: r.contaIds,
        incluirTransporte: r.incluirTransporte,
        valorFixo: r.valorFixo
      }
    : { bancoId: bancos.find((b) => b.ativo)?.id ?? 0, destino: 'caixinha', nome: '', percentualCdi: 100, observacoes: '', contaIds: [], incluirTransporte: false, valorFixo: null }

  return (
    <Card id="economias" className="scroll-mt-5">
      <CardHeader
        title="Economias mensais"
        description="Quanto guardar por mês, numa caixinha ou na própria conta bancária"
        actions={
          <Button size="sm" onClick={dlg.novo} disabled={!bancos.some((b) => b.ativo)} title={bancos.length ? undefined : 'Cadastre um banco primeiro'}>
            <Plus className="h-4 w-4" /> Nova
          </Button>
        }
      />
      {bancos.length === 0 && <p className="px-4 pt-3 text-xs sm:px-5 text-muted">Cadastre um banco em "Contas bancárias" para criar economias.</p>}
      {economias.length === 0 ? (
        <EmptyState>Nenhuma economia cadastrada.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th className="hidden desk:table-cell">Banco</Th>
              <Th>Economia</Th>
              <Th className="hidden desk:table-cell">Guardar em</Th>
              <Th className="text-right">Valor</Th>
              <Th className="hidden desk:table-cell text-right">% CDI</Th>
              <Th className="hidden desk:table-cell">Observações</Th>
            </tr>
          </thead>
          <tbody>
            {economias.map((c) => (
              <tr key={c.id} {...linhaClicavel(() => dlg.editar(c), c.nome)}>
                <Td className="hidden desk:table-cell text-muted">
                  <span className="flex items-center gap-2">
                    <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: c.bancoCor }} aria-hidden />
                    {c.bancoNome}
                  </span>
                </Td>
                <Td>
                  {c.nome}
                  {c.calculada && <span className="ml-2 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-primary">calculado</span>}
                  <span className="mt-0.5 block text-xs text-muted desk:hidden">
                    <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c.bancoCor }} aria-hidden />
                    {c.bancoNome} · {DESTINO_LABEL[c.destino]}
                    {c.percentualCdi !== null && ` · ${c.percentualCdi}% do CDI`}
                  </span>
                  {c.observacoes && <span className="mt-0.5 line-clamp-2 text-xs text-muted desk:hidden">{c.observacoes}</span>}
                </Td>
                <Td className="hidden desk:table-cell text-muted">{DESTINO_LABEL[c.destino]}</Td>
                <Td className="whitespace-nowrap text-right align-top tabular desk:align-middle">{formatBRL(c.valor)}</Td>
                <Td className="hidden desk:table-cell text-right tabular text-muted">{c.percentualCdi ?? '—'}</Td>
                <Td className="hidden desk:table-cell max-w-xs truncate text-xs text-muted" title={c.observacoes}>
                  {c.observacoes}
                </Td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="font-semibold">
              <Td className="hidden desk:table-cell">Total</Td>
              <Td>
                <span className="desk:hidden">Total</span>
              </Td>
              <Td className="hidden desk:table-cell" />
              <Td className="text-right tabular">{formatBRL(resumo?.totalAportes ?? 0)}</Td>
              <Td colSpan={2} className="hidden desk:table-cell" />
            </tr>
          </tfoot>
        </Table>
      )}
      <EconomiaDialog
        open={dlg.open}
        onOpenChange={dlg.setOpen}
        inicial={inicial}
        editando={dlg.editando}
        salvando={salvar.isPending}
        onSalvar={(v) => salvar.mutate([v])}
        onExcluir={() => dlg.registro && confirmar(`Excluir a economia "${dlg.registro.nome}"?`) && remover.mutate([dlg.registro.id])}
        excluindo={remover.isPending}
        bancos={bancos}
        contas={contas}
        categorias={categorias}
        economias={economias}
        economiaId={r?.id ?? null}
        maiorGastoTransporte={resumo?.maiorGastoTransporte ?? 0}
      />
    </Card>
  )
}

export function OrcamentoPage() {
  const { data: r } = useResumoOrcamento()
  // Vindo do ícone de configuração de um gráfico do dashboard: rola até a seção correspondente.
  const secao = (useLocation().state as { secao?: SecaoOrcamento } | null)?.secao
  const carregado = !!r
  useEffect(() => {
    if (carregado && secao) document.getElementById(secao)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [carregado, secao])
  return (
    <Page title="Orçamento mensal" description="Contas, receitas, transporte e economias mensais">
      {!r ? (
        <Carregando />
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard titulo="Receitas fixas" valor={formatBRL(r.totalReceitasFixas)} />
            <StatCard titulo="Contas fixas" valor={formatBRL(r.totalContasFixas)} />
            <StatCard titulo="Economias por mês" valor={formatBRL(r.totalAportes)} />
            <StatCard
              titulo="Quanto sobra?"
              valor={<span className={cn(r.quantoSobra < 0 && 'text-negative')}>{formatBRL(r.quantoSobra)}</span>}
              detalhe={detalheSobra(r)}
              tom={r.quantoSobra < 0 ? 'negativo' : 'positivo'}
            />
          </div>
          <div id="contas-receitas" className="grid scroll-mt-5 grid-cols-1 gap-5 xl:grid-cols-2">
            <ContasFixasCard />
            <ReceitasFixasCard />
          </div>
          <EconomiasCard />
          <TransporteCard />
        </div>
      )}
    </Page>
  )
}
