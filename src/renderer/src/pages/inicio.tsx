import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel, type Mes } from '@shared/month'
import { andamentoParcelas, valorNoMes } from '@shared/parcelas'
import { Evolucao, StatCard } from '@renderer/components/indicadores'
import { Carregando, Page } from '@renderer/components/page'
import { Card, CardHeader, Destaque, Dialog, EmptyState } from '@renderer/components/ui'
import { useCategorias, useConfig, useDashboard } from '@renderer/lib/api'
import { cobradaNoMes, plural } from '@renderer/lib/contas'
import { cn } from '@renderer/lib/utils'

interface Item {
  id: number
  nome: string
  valor: Cents
  /** Andamento das parcelas (ex.: "3/12"). */
  parcela?: string | null
}
interface Categoria extends Item {
  contas: Item[]
}

const doMaiorAoMenor = (a: Item, b: Item) => b.valor - a.valor || a.nome.localeCompare(b.nome)
const somar = (itens: Item[]): Cents => itens.reduce((s, x) => s + x.valor, 0)

/** Lista curta de nomes e valores, com o total no fim. Com `onAbrir`, o cartão inteiro abre o detalhe. */
function Resumo({ titulo, itens, vazio, onAbrir }: { titulo: string; itens: Item[]; vazio: string; onAbrir?: () => void }) {
  const clicavel = onAbrir && itens.length > 0
  return (
    <Card className={cn(clicavel && 'relative hover:bg-slate-50')}>
      <CardHeader
        title={
          clicavel ? (
            // o ::after estende o botão por todo o cartão
            <button type="button" onClick={onAbrir} className="cursor-pointer after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary">
              {titulo}
            </button>
          ) : (
            titulo
          )
        }
        actions={clicavel && <ChevronRight className="-mr-1 h-5 w-5 text-muted" aria-hidden />}
      />
      {itens.length === 0 ? (
        <EmptyState>{vazio}</EmptyState>
      ) : (
        <dl className="divide-y divide-border px-4 sm:px-5">
          {[...itens, { id: 0, nome: 'Total', valor: somar(itens) }].map((x) => (
            <div key={x.id} className="flex items-center justify-between gap-3 py-3 last:font-bold">
              <dt className="min-w-0 break-words">{x.nome}</dt>
              <dd className="shrink-0 font-semibold tabular">{formatBRL(x.valor)}</dd>
            </div>
          ))}
        </dl>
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
              <h3 id={`categoria-${cat.id}`} className="min-w-0 break-words">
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

/** O essencial do mês, em números. Os cartões com seta levam às telas de onde vêm os valores. */
export function InicioPage() {
  const navegar = useNavigate()
  const [detalhado, setDetalhado] = useState(false)
  const { data: d } = useDashboard()
  const { data: config } = useConfig()
  const { data: categorias } = useCategorias()
  if (!d || !config || !categorias) {
    return (
      <Page title="Início">
        <Carregando />
      </Page>
    )
  }
  const { orcamento: o, saldos: s } = d
  const maior = d.transportePorMes.reduce<{ mes: Mes; total: Cents } | null>((m, x) => (x.total > (m?.total ?? 0) ? x : m), null)
  const pct = s.evolucao !== null && s.totalAnterior ? (s.evolucao / Math.abs(s.totalAnterior)) * 100 : null
  const contas = d.contasFixas.filter((c) => cobradaNoMes(c, o.mes))
  const porCategoria = categorias
    .map((cat): Categoria => {
      const itens = contas
        .filter((c) => c.categoriaId === cat.id)
        .map((c): Item => ({ id: c.id, nome: c.descricao, valor: valorNoMes(c, o.mes), parcela: andamentoParcelas(c, o.mes, mesLabel) }))
        .sort(doMaiorAoMenor)
      return { id: cat.id, nome: cat.nome, valor: somar(itens), contas: itens }
    })
    .filter((cat) => cat.contas.length > 0)
    .sort(doMaiorAoMenor)
  return (
    <Page title="Início">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
          <Card className="p-5">
            <Destaque rotulo="Reserva de emergência" valor={formatBRL(o.metaReserva)} detalhe={`Meta: ${plural(config.multiplicadorReserva, 'mês', 'meses')} de contas mensais`} />
          </Card>
          <Card className="p-5">
            <Destaque rotulo="Quanto sobra?" valor={formatBRL(o.quantoSobra)} positivo={o.quantoSobra >= 0} detalhe="Receitas − contas − dinheiro guardado" />
          </Card>
        </div>
        <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
          <StatCard titulo="Salário líquido" valor={formatBRL(o.salarioLiquido)} tom={o.salarioLiquido < 0 ? 'negativo' : 'positivo'} detalhe="Receitas − contas do mês" />
          <StatCard titulo="Quanto guardar no mês" valor={formatBRL(o.totalAportes)} detalhe="Soma das economias" onClick={() => navegar('/economias')} rotuloClique="Abrir Economias" />
          <StatCard
            titulo="Maior gasto com transporte"
            valor={maior ? formatBRL(maior.total) : '—'}
            detalhe={maior ? `Em ${mesLabel(maior.mes)}` : 'Nenhum gasto lançado'}
            onClick={() => navegar('/transporte')}
            rotuloClique="Abrir Transporte por aplicativo"
          />
          <StatCard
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
        </div>
        <div className="grid grid-cols-1 items-start gap-4 @2xl:grid-cols-2">
          <Resumo titulo="Gastos por categoria" itens={porCategoria} vazio="Nenhuma conta neste mês." onAbrir={() => setDetalhado(true)} />
          <Resumo titulo="Receitas" itens={d.receitasFixas.map((r) => ({ id: r.id, nome: r.descricao, valor: r.valor })).sort(doMaiorAoMenor)} vazio="Nenhuma receita cadastrada." />
        </div>
      </div>
      <DetalheCategorias aberto={detalhado} categorias={porCategoria} onFechar={() => setDetalhado(false)} />
    </Page>
  )
}
