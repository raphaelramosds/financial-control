import { Banknote, CalendarSync, ChartNoAxesCombined, ChartPie, ChevronRight, CreditCard, FileText, HandCoins, PiggyBank, ShieldCheck, Tag, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BANCOS_EXTRATO, pendencias, totalGasto, type Extrato } from '@shared/extratos'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel } from '@shared/month'
import { andamentoParcelas, valorNoMes } from '@shared/parcelas'
import type { TipoCategoria } from '@shared/schemas'
import { DetalheSobra } from '@renderer/components/detalhe-sobra'
import { CORES, Evolucao, IconeCor, StatCard, type Cor } from '@renderer/components/indicadores'
import { Carregando, Page } from '@renderer/components/page'
import { Card, Dialog, EmptyState } from '@renderer/components/ui'
import { useCategorias, useConfig, useDashboard, useExtratos } from '@renderer/lib/api'
import { cobradaNoMes, detalhes, plural } from '@renderer/lib/contas'
import { dataLabel } from '@renderer/lib/extratos'
import { CLIQUE, cn } from '@renderer/lib/utils'

interface Item {
  id: number
  nome: string
  valor: Cents
  /** Andamento das parcelas (ex.: "3/12"). */
  parcela?: string | null
}
interface Categoria extends Item {
  tipo: TipoCategoria
  contas: Item[]
}

const doMaiorAoMenor = (a: Item, b: Item) => b.valor - a.valor || a.nome.localeCompare(b.nome)
const somar = (itens: Item[]): Cents => itens.reduce((s, x) => s + x.valor, 0)

const POR_TIPO: Record<TipoCategoria, { icone: LucideIcon; cor: Cor }> = {
  a_vista: { icone: Banknote, cor: 'azul' },
  a_prazo: { icone: CreditCard, cor: 'amarelo' },
  assinatura: { icone: CalendarSync, cor: 'verde' },
  outro: { icone: Tag, cor: 'cinza' }
}

/** As categorias do mês: a barra mostra a parte de cada uma no total e, abaixo, os valores. O cartão inteiro abre o detalhe. */
function GastosPorCategoria({ categorias, onAbrir }: { categorias: Categoria[]; onAbrir: () => void }) {
  const total = somar(categorias)
  const clicavel = categorias.length > 0
  const parte = (c: Categoria) => `${total > 0 ? Math.round((c.valor / total) * 100) : 0}%`
  return (
    <Card data-tour="categorias" className={cn(clicavel && 'relative transition-colors hover:bg-elevado/50')}>
      <div className="flex items-center gap-3 px-4 pt-4 sm:px-5">
        <IconeCor icone={ChartPie} className="bg-muted" />
        <h2 className="min-w-0 flex-1 text-base font-bold">
          {clicavel ? (
            // o ::after estende o botão por todo o cartão
            <button type="button" onClick={onAbrir} className="cursor-pointer text-left after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary">
              Gastos por categoria
            </button>
          ) : (
            'Gastos por categoria'
          )}
        </h2>
        {clicavel && (
          <>
            <span className="shrink-0 text-lg font-bold tabular">{formatBRL(total)}</span>
            <ChevronRight className="-mr-1 h-5 w-5 shrink-0 text-muted" aria-hidden />
          </>
        )}
      </div>
      {!clicavel ? (
        <EmptyState>Nenhuma conta neste mês.</EmptyState>
      ) : (
        <>
          {/* os mesmos números estão na lista abaixo */}
          <div className="mx-4 mt-4 flex h-2 gap-0.5 overflow-hidden rounded-full sm:mx-5" aria-hidden>
            {categorias
              .filter((c) => c.valor > 0)
              .map((c) => (
                <span key={c.id} className={CORES[POR_TIPO[c.tipo].cor].cheio} style={{ flex: `${c.valor} 0 0` }} />
              ))}
          </div>
          <dl className="divide-y divide-border px-4 py-1 sm:px-5">
            {categorias.map((c) => (
              <div key={c.id} className="flex items-center gap-3 py-3">
                <dt className="flex min-w-0 flex-1 items-center gap-3">
                  <IconeCor icone={POR_TIPO[c.tipo].icone} className={CORES[POR_TIPO[c.tipo].cor].cheio} />
                  <span className="min-w-0 break-words">{c.nome}</span>
                </dt>
                <dd className="shrink-0 text-right">
                  <span className="block font-semibold tabular">{formatBRL(c.valor)}</span>
                  <span className="block text-sm text-muted tabular">{parte(c)}</span>
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </Card>
  )
}

/** As contas do mês em seções por categoria, com o subtotal de cada uma. */
function DetalheCategorias({ aberto, categorias, onFechar }: { aberto: boolean; categorias: Categoria[]; onFechar: () => void }) {
  return (
    <Dialog open={aberto} onOpenChange={(o) => !o && onFechar()} title="Gastos por categoria">
      <div className="space-y-5 text-sm">
        {categorias.map((cat) => (
          <section key={cat.id} aria-labelledby={`categoria-${cat.id}`}>
            <div className="flex items-center justify-between gap-3 border-b border-border py-2 text-base font-bold">
              <IconeCor icone={POR_TIPO[cat.tipo].icone} className={CORES[POR_TIPO[cat.tipo].cor].cheio} />
              <h3 id={`categoria-${cat.id}`} className="min-w-0 flex-1 break-words">
                {cat.nome}
              </h3>
              <span className="shrink-0 tabular">{formatBRL(cat.valor)}</span>
            </div>
            <ul className="divide-y divide-border">
              {cat.contas.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 break-words">
                    {c.nome}
                    {c.parcela && <span className="ml-2 text-xs text-muted">{c.parcela}</span>}
                  </span>
                  <span className="shrink-0 tabular">{formatBRL(c.valor)}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="flex items-center justify-between gap-3 border-t border-border pt-3 text-base font-bold">
          <span>Total</span>
          <span className="tabular">{formatBRL(somar(categorias))}</span>
        </p>
      </div>
    </Dialog>
  )
}

/** Vencimento e o que falta categorizar. */
function situacaoFatura(f: Extrato): string {
  const pendentes = pendencias(f).length
  return detalhes(`Vencimento: ${dataLabel(f.vencimento!)}`, pendentes > 0 && `${plural(pendentes, 'gasto', 'gastos')} a categorizar`)
}

/** Recebe a fatura mais recente de cada banco. Com mais de um, cada linha abre a do banco. */
function FaturaDoCartao({ faturas }: { faturas: Extrato[] }) {
  const navegar = useNavigate()
  if (faturas.length <= 1) {
    const fatura = faturas.at(0)
    return (
      <StatCard
        tour="fatura"
        icone={FileText}
        cor="amarelo"
        titulo="Fatura do cartão"
        valor={fatura ? formatBRL(totalGasto(fatura)) : '—'}
        detalhe={fatura ? detalhes(fatura.emissor, situacaoFatura(fatura)) : `${CLIQUE} para importar os extratos do banco`}
        onClick={() => navegar('/fatura')}
        rotuloClique="Abrir Fatura do cartão"
      />
    )
  }
  return (
    <Card data-tour="fatura" className="col-span-2 overflow-hidden">
      <div className="flex items-center gap-3 px-4 pt-3 pb-2 sm:px-5 sm:pt-4">
        <IconeCor icone={FileText} className={CORES.amarelo.cheio} />
        <h2 className="text-sm font-semibold">Fatura do cartão</h2>
      </div>
      <ul className="divide-y divide-border">
        {faturas.map((f) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => navegar(`/fatura?id=${f.id}`)}
              className="flex min-h-11 w-full cursor-pointer items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-elevado/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-5"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{f.emissor}</span>
                <span className="block text-xs text-muted">{situacaoFatura(f)}</span>
              </span>
              <span className="shrink-0 font-bold tabular">{formatBRL(totalGasto(f))}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** O essencial do mês, em números. Os cartões com seta levam às telas de onde vêm os valores. */
export function InicioPage() {
  const navegar = useNavigate()
  const [detalhado, setDetalhado] = useState(false)
  const [sobraAberta, setSobraAberta] = useState(false)
  const { data: d } = useDashboard()
  const { data: config } = useConfig()
  const { data: categorias } = useCategorias()
  const { data: extratos } = useExtratos()
  if (!d || !config || !categorias || !extratos) {
    return (
      <Page title="Início">
        <Carregando />
      </Page>
    )
  }
  const { orcamento: o, saldos: s } = d
  const faturas = BANCOS_EXTRATO.flatMap((b) => extratos.filter((e) => e.tipo === 'cartao' && e.emissor === b).at(-1) ?? [])
  const pct = s.evolucao !== null && s.totalAnterior ? (s.evolucao / Math.abs(s.totalAnterior)) * 100 : null
  const contas = d.contasFixas.filter((c) => cobradaNoMes(c, o.mes))
  const porCategoria = categorias
    .map((cat): Categoria => {
      const itens = contas
        .filter((c) => c.categoriaId === cat.id)
        .map((c): Item => ({ id: c.id, nome: c.descricao, valor: valorNoMes(c, o.mes), parcela: andamentoParcelas(c, o.mes, mesLabel) }))
        .sort(doMaiorAoMenor)
      return { id: cat.id, nome: cat.nome, tipo: cat.tipo, valor: somar(itens), contas: itens }
    })
    .filter((cat) => cat.contas.length > 0)
    .sort(doMaiorAoMenor)
  return (
    <Page title="Início">
      <div className="space-y-4">
        {/* no celular, dois a dois, com o último na linha toda; com mais largura, dois em cima e três embaixo */}
        <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-6 @2xl:gap-4 *:@2xl:col-span-2">
          <StatCard className="@2xl:col-span-3!" tour="sobra" icone={HandCoins} cor="verde" tom={o.quantoSobra < 0 ? 'negativo' : o.quantoSobra > 0 ? 'positivo' : undefined} titulo="Quanto sobra?" valor={formatBRL(o.quantoSobra)} detalhe="Suas receitas, menos contas fixas e economias" onClick={() => setSobraAberta(true)} rotuloClique="Ver como se chega a quanto sobra" />
          <StatCard
            className="@2xl:col-span-3!"
            tour="saldo"
            icone={ChartNoAxesCombined}
            cor="verde"
            titulo="Evolução do saldo bancário"
            valor={<Evolucao valor={s.evolucao} />}
            detalhe={
              s.mesAtual && s.mesAnterior
                ? `${mesLabel(s.mesAnterior)} → ${mesLabel(s.mesAtual)}${pct !== null ? ` (${pct > 0 ? '+' : ''}${pct.toFixed(1).replace('.', ',')}%)` : ''}`
                : 'Precisa de pelo menos dois meses lançados'
            }
            onClick={() => navegar('/saldos')}
            rotuloClique="Abrir Saldos por mês"
          />
          {/* com mais de um banco, a fatura ocupa a linha toda no celular, e este cartão também, para não sobrar um vão */}
          <StatCard className={cn(faturas.length > 1 && 'col-span-2')} tour="guardar" icone={PiggyBank} cor="azul" titulo="Quanto guardar por mês?" valor={formatBRL(o.totalAportes)} detalhe="Soma das economias" onClick={() => navegar('/economias')} rotuloClique="Abrir Economias" />
          <FaturaDoCartao faturas={faturas} />
          <StatCard className="col-span-2" tour="reserva" icone={ShieldCheck} cor="amarelo" titulo="Reserva de emergência" valor={formatBRL(o.metaReserva)} detalhe={`Este valor vai pagar suas contas por ${plural(config.multiplicadorReserva, 'mês', 'meses')}`} />
        </div>
        <GastosPorCategoria categorias={porCategoria} onAbrir={() => setDetalhado(true)} />
      </div>
      <DetalheCategorias aberto={detalhado} categorias={porCategoria} onFechar={() => setDetalhado(false)} />
      <DetalheSobra aberto={sobraAberta} onFechar={() => setSobraAberta(false)} />
    </Page>
  )
}
