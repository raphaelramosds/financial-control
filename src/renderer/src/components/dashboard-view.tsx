import { ArrowDownRight, ArrowUpRight, Minus, Settings } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel } from '@shared/month'
import { andamentoParcelas, ehAPrazo, numeroParcela, valorNoMes } from '@shared/parcelas'
import type { Dashboard, EconomiaComValor, ResumoOrcamento } from '@shared/types'
import { CLIQUE, cn } from '@renderer/lib/utils'
import { ChartEconomias, ChartContasReceitas, ChartParcelas, ChartTransporte, VERDE, VERMELHO, type TipoLancamento } from './charts'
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
        onClick && 'cursor-pointer transition hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
        preenchido === 'verde' && 'border-transparent bg-[#1e8e3e] text-white', preenchido === 'vermelho' && 'border-transparent bg-[#d93025] text-white'
      )}
    >
      <p className={cn('text-xs font-semibold uppercase tracking-wide', preenchido ? 'text-white/85' : 'text-muted')}>{titulo}</p>
      <p className={cn('mt-1 text-base font-semibold tabular @[8rem]:text-lg @[10rem]:text-2xl', !preenchido && tom === 'positivo' && 'text-positive', !preenchido && tom === 'negativo' && 'text-negative')}>{valor}</p>
      {detalhe && <div className={cn('mt-1 text-xs', preenchido ? 'text-white/85' : 'text-muted')}>{detalhe}</div>}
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

/** Seção da tela de Orçamento mensal (em Cadastros) que um gráfico do dashboard resume. */
export type SecaoOrcamento = 'economias' | 'contas-receitas' | 'transporte'

/** Ícone discreto que abre a seção de cadastro correspondente a um gráfico. */
function LinkConfigurar({ secao, rotulo }: { secao: SecaoOrcamento; rotulo: string }) {
  const navegar = useNavigate()
  return (
    <Button
      variant="ghost"
      size="icon"
      className="h-7 w-7 text-muted hover:text-foreground"
      aria-label={rotulo}
      title={rotulo}
      onClick={() => navegar('/orcamento', { state: { secao } })}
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

/** Lista dos lançamentos de contas ou receitas fixas, do maior para o menor valor. */
function LancamentosDialog({ tipo, d, onFechar }: { tipo: TipoLancamento | null; d: Dashboard; onFechar: () => void }) {
  const { mes } = d.orcamento
  const contas = d.contasFixas
    .map((c) => ({ id: c.id, nome: c.descricao, valor: valorNoMes(c, mes), parcela: andamentoParcelas(c, mes, mesLabel), aPrazo: ehAPrazo(c) }))
    .filter((c) => !c.aPrazo || c.valor > 0)
  const receitas = d.receitasFixas.map((r) => ({ id: r.id, nome: r.descricao, valor: r.valor, parcela: null }))
  const itens = [...(tipo === 'contas' ? contas : tipo === 'receitas' ? receitas : [])]
    .sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome))
  const total = itens.reduce((s, x) => s + x.valor, 0)
  const cor = tipo === 'contas' ? VERMELHO : VERDE
  return (
    <Dialog open={tipo !== null} onOpenChange={(o) => !o && onFechar()} title={tipo === 'contas' ? 'Contas fixas' : 'Receitas fixas'}>
      {itens.length === 0 ? (
        <EmptyState>Nenhum lançamento cadastrado.</EmptyState>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {itens.map((x) => (
            <li key={x.id} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1 truncate">
                {x.nome}
                {x.parcela && <span className="ml-2 text-xs text-muted">{x.parcela}</span>}
              </span>
              <span className="tabular">{formatBRL(x.valor)}</span>
              <span className="w-12 text-right text-xs tabular text-muted">{porcentagem(x.valor, total)}</span>
            </li>
          ))}
          <li className="flex items-center gap-3 py-2 font-semibold">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: cor }} aria-hidden />
            <span className="flex-1">Total</span>
            <span className="tabular">{formatBRL(total)}</span>
            <span className="w-12" />
          </li>
        </ul>
      )}
    </Dialog>
  )
}

export const DESTINO_LABEL: Record<EconomiaComValor['destino'], string> = { caixinha: 'Caixinha', conta: 'Conta bancária' }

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

/** Conta por trás de "Quanto sobra?" (a mesma no dashboard e no orçamento). */
export const detalheSobra = (o: ResumoOrcamento): string =>
  o.parcelasAvulsas > 0 ? `Receitas − aportes − ${formatBRL(o.parcelasAvulsas)} em parcelas a prazo` : 'Receitas − aportes'

/** Conteúdo do dashboard. */
export function DashboardView({ d, animar = true }: { d: Dashboard; animar?: boolean }) {
  const { orcamento: o, saldos: s } = d
  const pct = s.evolucao !== null && s.totalAnterior ? (s.evolucao / Math.abs(s.totalAnterior)) * 100 : null
  const [detalhe, setDetalhe] = useState<TipoLancamento | null>(null)
  const [economiaAberta, setEconomiaAberta] = useState<EconomiaComValor | null>(null)
  const temCalculada = o.economias.some((e) => e.calculada)
  const navegar = useNavigate()
  // contas ainda não quitadas: o tom de cada uma no gráfico não muda com o filtro de período
  const contasAPrazo = d.contasFixas.filter(ehAPrazo).filter((c) => numeroParcela(c, o.mes) <= c.parcelas)
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-3 print:grid-cols-3">
        <StatCard
          titulo="Quanto sobra?"
          valor={formatBRL(o.quantoSobra)}
          tom={o.quantoSobra < 0 ? 'negativo' : 'positivo'}
          detalhe={detalheSobra(o)}
        />
        <StatCard titulo="Meta reserva de emergência" valor={formatBRL(o.metaReserva)} detalhe="Múltiplo das contas fixas, sem as a prazo" />
        <StatCard
          titulo="Evolução saldo bancário"
          valor={<Evolucao valor={s.evolucao} semCor={s.evolucao !== null} />}
          preenchido={s.evolucao === null ? undefined : s.evolucao < 0 ? 'vermelho' : 'verde'}
          onClick={animar ? () => navegar('/contas-bancarias') : undefined}
          rotuloClique="Abrir Contas bancárias"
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
          actions={animar && <LinkConfigurar secao="economias" rotulo="Configurar economias" />}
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
            actions={animar && <LinkConfigurar secao="contas-receitas" rotulo="Configurar contas e receitas fixas" />}
          />
          <div className="p-2 sm:p-4">
            <ChartContasReceitas contas={o.totalContasFixas} receitas={o.totalReceitasFixas} animar={animar} onSelecionar={animar ? setDetalhe : undefined} />
          </div>
        </Card>
        <Card className="lg:col-span-2 print:col-span-2 break-inside-avoid">
          <CardHeader
            title="Contas a prazo"
            description="Valor das parcelas em cada mês, do atual em diante"
            actions={animar && <LinkConfigurar secao="contas-receitas" rotulo="Configurar contas a prazo" />}
          />
          <div className="p-2 sm:p-4">
            {d.contasFixas.some(ehAPrazo) ? <ChartParcelas dados={d.parcelasPorMes} contas={contasAPrazo} animar={animar} /> : <EmptyState>Nenhuma conta a prazo cadastrada.</EmptyState>}
          </div>
        </Card>
      </div>

      <Card className="break-inside-avoid">
        <CardHeader
          title="Gastos com aplicativos de transporte"
          actions={animar && <LinkConfigurar secao="transporte" rotulo="Configurar gastos com transporte" />}
        />
        <div className="p-2 sm:p-4">
          <ChartTransporte dados={d.transportePorMes} apps={d.apps} animar={animar} />
        </div>
      </Card>

      <LancamentosDialog tipo={detalhe} d={d} onFechar={() => setDetalhe(null)} />
      <ComposicaoDialog economia={economiaAberta} onFechar={() => setEconomiaAberta(null)} />
    </div>
  )
}
