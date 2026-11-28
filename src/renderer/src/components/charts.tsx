import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel } from '@shared/month'
import type { Dashboard } from '@shared/types'
import { EmptyState } from './ui'

/** Paleta categórica (ordem fixa, validada para daltonismo). Nunca reciclar cores por posição. */
export const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948']
const OUTROS = '#94a3b8'
const TEXTO = '#334155'
const TEXTO_MUDO = '#64748b'
const GRADE = '#e2e8f0'
const MAX_FATIAS = 7

const reais = (c: number) => formatBRL(c)
const reaisCurto = (c: number) => {
  const v = c / 100
  return Math.abs(v) >= 1000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : `R$ ${v.toFixed(0)}`
}

const eixo = { stroke: GRADE, tick: { fill: TEXTO_MUDO, fontSize: 12 }, tickLine: false }
const tooltip = {
  formatter: (v: unknown) => reais(Number(v)),
  contentStyle: { borderRadius: 6, borderColor: GRADE, fontSize: 12, color: TEXTO },
  cursor: { fill: 'rgba(148,163,184,0.12)' }
}

interface ChartProps {
  animar?: boolean
  altura?: number
}

export function ChartTransporte({ dados, apps, animar = true, altura = 260 }: ChartProps & Pick<Dashboard, 'apps'> & { dados: Dashboard['transportePorMes'] }) {
  if (dados.length === 0) return <EmptyState>Nenhum gasto com transporte lançado.</EmptyState>
  const linhas = dados.map((m) => ({ mes: mesLabel(m.mes), ...m.porApp }))
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={linhas} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRADE} />
        <XAxis dataKey="mes" {...eixo} />
        <YAxis tickFormatter={reaisCurto} {...eixo} axisLine={false} width={72} />
        <Tooltip {...tooltip} />
        {apps.length > 1 && <Legend wrapperStyle={{ fontSize: 12, color: TEXTO }} />}
        {apps.map((app, i) => (
          <Bar
            key={app}
            dataKey={app}
            stackId="t"
            fill={SERIES[i % SERIES.length]}
            stroke="#ffffff"
            strokeWidth={1}
            radius={i === apps.length - 1 ? [4, 4, 0, 0] : 0}
            isAnimationActive={animar}
            maxBarSize={40}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

export function ChartContasReceitas({ contas, receitas, animar = true, altura = 220 }: ChartProps & { contas: Cents; receitas: Cents }) {
  const dados = [
    { nome: 'Contas fixas', valor: contas, cor: SERIES[1] },
    { nome: 'Receitas fixas', valor: receitas, cor: SERIES[0] }
  ]
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={dados} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRADE} />
        <XAxis dataKey="nome" {...eixo} />
        <YAxis tickFormatter={reaisCurto} {...eixo} axisLine={false} width={72} />
        <Tooltip {...tooltip} />
        <Bar dataKey="valor" name="Valor" radius={[4, 4, 0, 0]} maxBarSize={72} isAnimationActive={animar}>
          {dados.map((d) => (
            <Cell key={d.nome} fill={d.cor} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Rosca com no máximo 7 fatias; o restante é agrupado em "Outros". */
export function ChartRosca({ itens, animar = true, altura = 240 }: ChartProps & { itens: { nome: string; valor: Cents }[] }) {
  const positivos = itens.filter((i) => i.valor > 0).sort((a, b) => b.valor - a.valor)
  if (positivos.length === 0) return <EmptyState>Nada cadastrado ainda.</EmptyState>
  const principais = positivos.slice(0, positivos.length > MAX_FATIAS ? MAX_FATIAS - 1 : MAX_FATIAS)
  const resto = positivos.slice(principais.length)
  const dados = [
    ...principais.map((p, i) => ({ ...p, cor: SERIES[i] })),
    ...(resto.length ? [{ nome: `Outros (${resto.length})`, valor: resto.reduce((a, b) => a + b.valor, 0), cor: OUTROS }] : [])
  ]
  const total = dados.reduce((a, b) => a + b.valor, 0)
  return (
    <div className="flex items-center gap-4">
      <div className="shrink-0" style={{ width: altura, height: altura }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={dados}
              dataKey="valor"
              nameKey="nome"
              innerRadius="58%"
              outerRadius="92%"
              paddingAngle={1}
              stroke="#ffffff"
              strokeWidth={2}
              isAnimationActive={animar}
            >
              {dados.map((d) => (
                <Cell key={d.nome} fill={d.cor} />
              ))}
            </Pie>
            <Tooltip formatter={(v) => reais(Number(v))} contentStyle={tooltip.contentStyle} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-sm">
        {dados.map((d) => (
          <li key={d.nome} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: d.cor }} />
            <span className="truncate text-slate-700">{d.nome}</span>
            <span className="ml-auto tabular text-slate-900">{reais(d.valor)}</span>
            <span className="w-10 text-right tabular text-xs text-muted">{Math.round((d.valor / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

interface ItemCaixinha {
  nome: string
  valor: Cents
  observacoes?: string
}

/** Caixa exibida ao passar o mouse numa barra de caixinha: nome, aporte mensal e observações. */
function TooltipCaixinha({ active, payload }: { active?: boolean; payload?: readonly { payload?: unknown }[] }) {
  const item = payload?.[0]?.payload as ItemCaixinha | undefined
  if (!active || !item) return null
  return (
    <div className="max-w-xs rounded-md border bg-white px-3 py-2 text-xs shadow-md" style={{ borderColor: GRADE, color: TEXTO }}>
      <p className="font-semibold">{item.nome}</p>
      <p className="mt-0.5 tabular">Aporte mensal: {reais(item.valor)}</p>
      {item.observacoes?.trim() && (
        <p className="mt-1.5 whitespace-pre-line border-t pt-1.5" style={{ borderColor: GRADE, color: TEXTO_MUDO }}>
          {item.observacoes}
        </p>
      )}
    </div>
  )
}

export function ChartCaixinhas({ itens, animar = true }: ChartProps & { itens: ItemCaixinha[] }) {
  if (itens.length === 0) return <EmptyState>Nenhuma caixinha cadastrada.</EmptyState>
  const altura = Math.max(160, itens.length * 36 + 24)
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={itens} layout="vertical" margin={{ top: 4, right: 96, left: 8, bottom: 4 }}>
        <CartesianGrid horizontal={false} stroke={GRADE} />
        <XAxis type="number" tickFormatter={reaisCurto} {...eixo} />
        <YAxis type="category" dataKey="nome" {...eixo} axisLine={false} width={150} />
        <Tooltip cursor={tooltip.cursor} content={(p) => <TooltipCaixinha active={p.active} payload={p.payload} />} />
        <Bar
          dataKey="valor"
          name="Aporte mensal"
          fill={SERIES[0]}
          radius={[0, 4, 4, 0]}
          maxBarSize={22}
          isAnimationActive={animar}
          label={{ position: 'right', formatter: (v: unknown) => reais(Number(v)), fill: TEXTO, fontSize: 12 }}
        />
      </BarChart>
    </ResponsiveContainer>
  )
}

export function ChartEvolucaoSaldo({ historico, animar = true, altura = 240 }: ChartProps & { historico: { mes: string; total: Cents }[] }) {
  if (historico.length === 0) return <EmptyState>Nenhum saldo lançado.</EmptyState>
  const dados = historico.map((h) => ({ mes: mesLabel(h.mes), total: h.total }))
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <LineChart data={dados} margin={{ top: 8, right: 16, left: 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRADE} />
        <XAxis dataKey="mes" {...eixo} />
        <YAxis tickFormatter={reaisCurto} {...eixo} axisLine={false} width={80} />
        <Tooltip formatter={(v) => reais(Number(v))} contentStyle={tooltip.contentStyle} />
        <Line
          type="monotone"
          dataKey="total"
          name="Saldo total"
          stroke={SERIES[0]}
          strokeWidth={2}
          dot={{ r: 4, fill: SERIES[0], stroke: '#ffffff', strokeWidth: 2 }}
          activeDot={{ r: 6 }}
          isAnimationActive={animar}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
