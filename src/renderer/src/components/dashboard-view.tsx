import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel } from '@shared/month'
import type { Dashboard } from '@shared/types'
import { cn } from '@renderer/lib/utils'
import { ChartCaixinhas, ChartContasReceitas, ChartEvolucaoSaldo, ChartRosca, ChartTransporte, VERDES, VERMELHOS } from './charts'
import { Card, CardHeader } from './ui'

export function StatCard({
  titulo,
  valor,
  detalhe,
  tom,
  preenchido
}: {
  titulo: string
  valor: ReactNode
  detalhe?: ReactNode
  tom?: 'positivo' | 'negativo'
  /**
   * Cartão com fundo colorido (destaque do dashboard): verde ou vermelho com texto branco,
   * ou laranja claro com texto escuro.
   */
  preenchido?: 'verde' | 'vermelho' | 'laranja'
}) {
  const fundoEscuro = preenchido === 'verde' || preenchido === 'vermelho'
  return (
    <Card
      className={cn(
        'px-5 py-4',
        preenchido === 'verde' && 'border-transparent bg-[#1e8e3e] text-white',
        preenchido === 'vermelho' && 'border-transparent bg-[#d93025] text-white',
        preenchido === 'laranja' && 'border-[#f9cb9c] bg-[#fce5cd] text-[#5f2e02]'
      )}
    >
      <p className={cn('text-xs font-semibold uppercase tracking-wide', fundoEscuro ? 'text-white/85' : preenchido === 'laranja' ? 'text-[#8a4a0b]' : 'text-muted')}>
        {titulo}
      </p>
      <p className={cn('mt-1 text-2xl font-semibold tabular', !preenchido && tom === 'positivo' && 'text-positive', !preenchido && tom === 'negativo' && 'text-negative')}>{valor}</p>
      {detalhe && (
        <div className={cn('mt-1 text-xs', fundoEscuro ? 'text-white/85' : preenchido === 'laranja' ? 'text-[#8a4a0b]' : 'text-muted')}>{detalhe}</div>
      )}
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

/** Conteúdo do dashboard; usado na tela e no relatório PDF (com animações desligadas). */
export function DashboardView({ d, animar = true }: { d: Dashboard; animar?: boolean }) {
  const { orcamento: o, saldos: s } = d
  const pct = s.evolucao !== null && s.totalAnterior ? (s.evolucao / Math.abs(s.totalAnterior)) * 100 : null
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3 print:grid-cols-3">
        <StatCard
          titulo="Salário líquido"
          valor={formatBRL(o.salarioLiquido)}
          tom={o.salarioLiquido < 0 ? 'negativo' : undefined}
          detalhe="Receitas fixas − contas fixas"
        />
        <StatCard
          titulo="Evolução saldo bancário"
          valor={<Evolucao valor={s.evolucao} semCor={s.evolucao !== null} />}
          preenchido={s.evolucao === null ? undefined : s.evolucao < 0 ? 'vermelho' : 'verde'}
          detalhe={
            s.mesAtual && s.mesAnterior
              ? `${mesLabel(s.mesAnterior)} → ${mesLabel(s.mesAtual)}${pct !== null ? ` (${pct > 0 ? '+' : ''}${pct.toFixed(1)}%)` : ''}`
              : 'Precisa de pelo menos dois meses lançados'
          }
        />
        <StatCard titulo="Meta reserva de emergência" valor={formatBRL(o.metaReserva)} preenchido="laranja" detalhe="Múltiplo das contas fixas" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 print:grid-cols-3">
        <Card className="lg:col-span-2 print:col-span-2 break-inside-avoid">
          <CardHeader title="Gastos com aplicativos de transporte" />
          <div className="p-4">
            <ChartTransporte dados={d.transportePorMes} apps={d.apps} animar={animar} />
          </div>
        </Card>
        <Card className="break-inside-avoid">
          <CardHeader title="Saldo das contas bancárias" description={s.mesAtual ? mesLabel(s.mesAtual) : undefined} />
          <ul className="divide-y divide-border">
            {s.porBanco.map((b) => (
              <li key={b.bancoId} className="flex justify-between px-5 py-2 text-sm">
                <span>{b.bancoNome}</span>
                <span className="tabular">{formatBRL(b.saldo)}</span>
              </li>
            ))}
            <li className="flex justify-between px-5 py-2 text-sm font-semibold">
              <span>Total</span>
              <span className="tabular">{formatBRL(s.totalAtual)}</span>
            </li>
          </ul>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 print:grid-cols-3">
        <Card className="break-inside-avoid">
          <CardHeader title="Contas e receitas fixas no mês" />
          <div className="p-4">
            <ChartContasReceitas contas={o.totalContasFixas} receitas={o.totalReceitasFixas} animar={animar} />
          </div>
        </Card>
        <Card className="lg:col-span-2 print:col-span-2 break-inside-avoid">
          <CardHeader title="Evolução do saldo total" />
          <div className="p-4">
            <ChartEvolucaoSaldo historico={s.historico} animar={animar} />
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 print:grid-cols-2">
        <Card className="break-inside-avoid">
          <CardHeader title="Detalhamento das receitas fixas" />
          <div className="p-4">
            <ChartRosca itens={d.receitasFixas.map((r) => ({ nome: r.descricao, valor: r.valor }))} paleta={VERDES} animar={animar} altura={180} />
          </div>
        </Card>
        <Card className="break-inside-avoid">
          <CardHeader title="Detalhamento das contas fixas" />
          <div className="p-4">
            <ChartRosca itens={d.contasFixas.map((c) => ({ nome: c.descricao, valor: c.valor }))} paleta={VERMELHOS} animar={animar} altura={180} />
          </div>
        </Card>
      </div>

      <Card className="break-inside-avoid">
        <CardHeader title="Quanto devo guardar nas caixinhas por mês" description={`Total: ${formatBRL(o.totalAportes)} · Sobra: ${formatBRL(o.quantoSobra)}`} />
        <div className="p-4">
          <ChartCaixinhas
            itens={o.caixinhas.map((c) => ({ nome: `${c.nome} (${c.bancoNome})`, valor: c.valor, observacoes: c.observacoes }))}
            animar={animar}
          />
        </div>
      </Card>
    </div>
  )
}
