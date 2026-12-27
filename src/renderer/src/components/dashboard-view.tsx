import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus, Settings } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { VERMELHO } from '@shared/cores'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel } from '@shared/month'
import { andamentoParcelas, valorNoMes } from '@shared/parcelas'
import type { Dashboard, EconomiaComValor } from '@shared/types'
import { useCategorias } from '@renderer/lib/api'
import { cobradaNoMes, DESTINO_LABEL } from '@renderer/lib/contas'
import { CLIQUE, cn } from '@renderer/lib/utils'
import { ChartEconomias, ChartContasReceitas, ChartTransporte, VERDE, type TipoLancamento } from './charts'
import { Button, Card, CardHeader, Dialog, EmptyState } from './ui'

export function StatCard({
  titulo,
  valor,
  detalhe,
  tom,
  preenchido,
  onClick,
  rotuloClique
}: {
  titulo: string
  valor: ReactNode
  detalhe?: ReactNode
  tom?: 'positivo' | 'negativo'
  /** Cartão com fundo colorido (destaque do dashboard): verde, ou vermelho para valores negativos. */
  preenchido?: 'verde' | 'vermelho'
  /** Torna o cartão clicável (ex.: abrir a tela com o detalhe). */
  onClick?: () => void
  rotuloClique?: string
}) {
  const clicavel = onClick
    ? {
        role: 'button',
        tabIndex: 0,
        title: rotuloClique,
        'aria-label': rotuloClique,
        onClick,
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick()
          }
        }
      }
    : {}
  return (
    <Card
      {...clicavel}
      className={cn(
        '@container px-4 py-3 sm:px-5 sm:py-4',
        onClick && 'cursor-pointer transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        preenchido === 'verde' && 'border-transparent bg-primary text-white', preenchido === 'vermelho' && 'border-transparent bg-negative text-white'
      )}
    >
      <p className={cn('flex items-center justify-between gap-2 text-sm', preenchido ? 'text-white/85' : 'text-muted')}>
        {titulo}
        {onClick && <ChevronRight className="-mr-1 h-5 w-5 shrink-0" aria-hidden />}
      </p>
      <p className={cn('mt-1 text-base font-bold tabular @[8rem]:text-lg @[10rem]:text-2xl', !preenchido && tom === 'positivo' && 'text-positive', !preenchido && tom === 'negativo' && 'text-negative')}>{valor}</p>
      {detalhe && <div className={cn('mt-1 text-sm', preenchido ? 'text-white/85' : 'text-muted')}>{detalhe}</div>}
    </Card>
  )
}

export function Evolucao({ valor, semCor }: { valor: Cents | null; semCor?: boolean }) {
  if (valor === null) return <span>—</span>
  const Icone = valor > 0 ? ArrowUpRight : valor < 0 ? ArrowDownRight : Minus
  return (
    <span className={cn('inline-flex items-center gap-1', !semCor && valor > 0 && 'text-positive', !semCor && valor < 0 && 'text-negative')}>
      <Icone className="h-5 w-5" aria-hidden />
      {valor > 0 ? '+' : ''}
      {formatBRL(valor)}
    </span>
  )
}

/** Ícone discreto que abre a tela de cadastro correspondente a um gráfico. */
function LinkConfigurar({ para, rotulo }: { para: string; rotulo: string }) {
  const navegar = useNavigate()
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-9 w-9 text-muted hover:text-foreground"
      aria-label={rotulo}
      title={rotulo}
      onClick={() => navegar(para)}
    >
      <Settings className="h-4 w-4" />
    </Button>
  )
}

/** Porcentagem arredondada; valores pequenos (mas não zero) aparecem como "<1%". */
function porcentagem(valor: Cents, total: Cents): string {
  if (!total) return '—'
  const p = (valor / total) * 100
  return p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`
}

interface Lancamento {
  id: number
  nome: string
  valor: Cents
  parcela?: string | null
}

const somar = (itens: Lancamento[]): Cents => itens.reduce((s, x) => s + x.valor, 0)

/** Lançamentos do maior para o menor valor, com a participação de cada um no total. */
function ListaLancamentos({ itens, total }: { itens: Lancamento[]; total: Cents }) {
  return (
    <ul className="divide-y divide-border">
      {[...itens]
        .sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome))
        .map((x) => (
          <li key={x.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 truncate">
              {x.nome}
              {x.parcela && <span className="ml-2 text-xs text-muted">{x.parcela}</span>}
            </span>
            <span className="tabular">{formatBRL(x.valor)}</span>
            <span className="w-12 text-right text-xs tabular text-muted">{porcentagem(x.valor, total)}</span>
          </li>
        ))}
    </ul>
  )
}

/** Lançamentos do mês: as contas em seções por categoria, com subtotal; as receitas, que não têm categoria, numa lista só. */
function LancamentosDialog({ tipo, d, onFechar }: { tipo: TipoLancamento | null; d: Dashboard; onFechar: () => void }) {
  const { mes } = d.orcamento
  const { data: categorias = [] } = useCategorias()
  const contas = d.contasFixas.filter((c) => cobradaNoMes(c, mes))
  const secoes = categorias
    .map((cat) => ({
      id: cat.id,
      nome: cat.nome,
      itens: contas
        .filter((c) => c.categoriaId === cat.id)
        .map((c): Lancamento => ({ id: c.id, nome: c.descricao, valor: valorNoMes(c, mes), parcela: andamentoParcelas(c, mes, mesLabel) }))
    }))
    .filter((x) => x.itens.length > 0)
  const receitas = d.receitasFixas.map((r): Lancamento => ({ id: r.id, nome: r.descricao, valor: r.valor }))
  const itens = tipo === 'contas' ? secoes.flatMap((x) => x.itens) : receitas
  const total = somar(itens)
  return (
    <Dialog open={tipo !== null} onOpenChange={(o) => !o && onFechar()} title={tipo === 'contas' ? 'Contas fixas' : 'Receitas fixas'}>
      {itens.length === 0 ? (
        <EmptyState>Nenhum lançamento cadastrado.</EmptyState>
      ) : (
        <div className="space-y-4 text-sm">
          {tipo === 'contas' ? (
            secoes.map((x) => (
              <section key={x.id} aria-labelledby={`categoria-${x.id}`}>
                <div className="flex items-center gap-3 border-b border-border py-2 font-semibold">
                  <h3 id={`categoria-${x.id}`} className="min-w-0 flex-1 truncate">
                    {x.nome}
                  </h3>
                  <span className="tabular">{formatBRL(somar(x.itens))}</span>
                  <span className="w-12 text-right text-xs tabular text-muted">{porcentagem(somar(x.itens), total)}</span>
                </div>
                <ListaLancamentos itens={x.itens} total={total} />
              </section>
            ))
          ) : (
            <ListaLancamentos itens={itens} total={total} />
          )}
          <p className="flex items-center gap-3 border-t border-border pt-3 font-semibold">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: tipo === 'contas' ? VERMELHO : VERDE }} aria-hidden />
            <span className="flex-1">Total</span>
            <span className="tabular">{formatBRL(total)}</span>
            <span className="w-12" />
          </p>
        </div>
      )}
    </Dialog>
  )
}

/** O que compõe o valor de uma economia: contas incluídas, transporte e valor fixo. */
function ComposicaoDialog({ economia, onFechar }: { economia: EconomiaComValor | null; onFechar: () => void }) {
  const itens = [...(economia?.composicao ?? [])].sort((a, b) => b.valor - a.valor || a.descricao.localeCompare(b.descricao))
  return (
    <Dialog open={economia !== null} onOpenChange={(o) => !o && onFechar()} title={economia?.nome ?? ''}>
      {economia && (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-xs text-muted">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: economia.bancoCor }} aria-hidden />
            {economia.bancoNome} · {DESTINO_LABEL[economia.destino]}
          </p>
          {itens.length === 0 ? (
            <EmptyState>Nenhuma conta somando nesta economia.</EmptyState>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {itens.map((x, i) => (
                <li key={i} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate">
                    {x.descricao}
                    {x.mes && <span className="ml-2 text-xs text-muted">{mesLabel(x.mes)}</span>}
                  </span>
                  <span className="tabular">{formatBRL(x.valor)}</span>
                  <span className="w-12 text-right text-xs tabular text-muted">{porcentagem(x.valor, economia.valor)}</span>
                </li>
              ))}
              <li className="flex items-center gap-3 py-2 font-semibold">
                <span className="flex-1">Total por mês</span>
                <span className="tabular">{formatBRL(economia.valor)}</span>
                <span className="w-12" />
              </li>
            </ul>
          )}
        </div>
      )}
    </Dialog>
  )
}

/** Conteúdo do dashboard. */
export function DashboardView({ d, animar = true }: { d: Dashboard; animar?: boolean }) {
  const { orcamento: o, saldos: s } = d
  const pct = s.evolucao !== null && s.totalAnterior ? (s.evolucao / Math.abs(s.totalAnterior)) * 100 : null
  const [detalhe, setDetalhe] = useState<TipoLancamento | null>(null)
  const [economiaAberta, setEconomiaAberta] = useState<EconomiaComValor | null>(null)
  const temCalculada = o.economias.some((e) => e.calculada)
  const navegar = useNavigate()
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3 print:grid-cols-3">
        <StatCard
          titulo="Quanto sobra?"
          valor={formatBRL(o.quantoSobra)}
          tom={o.quantoSobra < 0 ? 'negativo' : 'positivo'}
          detalhe="Receitas − contas − dinheiro guardado"
        />
        <StatCard titulo="Meta reserva de emergência" valor={formatBRL(o.metaReserva)} detalhe="Múltiplo das contas fixas, sem as a prazo" />
        <StatCard
          titulo="Evolução saldo bancário"
          valor={<Evolucao valor={s.evolucao} semCor={s.evolucao !== null} />}
          preenchido={s.evolucao === null ? undefined : s.evolucao < 0 ? 'vermelho' : 'verde'}
          onClick={animar ? () => navegar('/relatorios/saldos') : undefined}
          rotuloClique="Abrir Saldos por mês"
          detalhe={
            s.mesAtual && s.mesAnterior
              ? `${mesLabel(s.mesAnterior)} → ${mesLabel(s.mesAtual)}${pct !== null ? ` (${pct > 0 ? '+' : ''}${pct.toFixed(1)}%)` : ''}`
              : 'Precisa de pelo menos dois meses lançados'
          }
        />
      </div>

      <Card className="break-inside-avoid">
        <CardHeader
          title="Quanto devo guardar por mês?"
          description={`Total: ${formatBRL(o.totalAportes)} · Sobra: ${formatBRL(o.quantoSobra)}${animar && temCalculada ? ' · ' + CLIQUE + ' numa economia calculada para ver o que ela soma' : ''}`}
          actions={animar && <LinkConfigurar para="/economias" rotulo="Configurar economias" />}
        />
        <div className="p-2 sm:p-4">
          <ChartEconomias
            itens={o.economias.map((e) => ({
              nome: e.nome,
              banco: e.bancoNome,
              destino: DESTINO_LABEL[e.destino],
              valor: e.valor,
              observacoes: e.observacoes,
              cor: e.bancoCor,
              clicavel: animar && e.calculada
            }))}
            animar={animar}
            onSelecionar={animar ? (i) => setEconomiaAberta(o.economias[i]) : undefined}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 print:grid-cols-3">
        <Card className="break-inside-avoid">
          <CardHeader
            title="Contas e receitas fixas no mês"
            description={animar ? CLIQUE + ' numa barra para ver os lançamentos' : undefined}
            actions={animar && <LinkConfigurar para="/contas/controle" rotulo="Configurar contas e receitas fixas" />}
          />
          <div className="p-2 sm:p-4">
            <ChartContasReceitas contas={o.totalContasFixas} receitas={o.totalReceitasFixas} animar={animar} onSelecionar={animar ? setDetalhe : undefined} />
          </div>
        </Card>
        <Card className="lg:col-span-2 print:col-span-2 break-inside-avoid">
          <CardHeader
            title="Gastos com aplicativos de transporte"
            actions={animar && <LinkConfigurar para="/relatorios/transporte" rotulo="Configurar gastos com transporte" />}
          />
          <div className="p-2 sm:p-4">
            <ChartTransporte dados={d.transportePorMes} apps={d.apps} animar={animar} />
          </div>
        </Card>
      </div>

      <LancamentosDialog tipo={detalhe} d={d} onFechar={() => setDetalhe(null)} />
      <ComposicaoDialog economia={economiaAberta} onFechar={() => setEconomiaAberta(null)} />
    </div>
  )
}
