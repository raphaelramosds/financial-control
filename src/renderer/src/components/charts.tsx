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

/**
 * Paleta do app: receitas e valores guardados em tons de verde, despesas em tons de vermelho.
 * Os tons alternam escuro/claro para fatias vizinhas se distinguirem; as legendas sempre trazem
 * nome e valor, então a identificação nunca depende só da cor.
 */
export const VERDES = ['#1e8e3e', '#81c995', '#137333', '#a8dab5', '#34a853', '#0d652d', '#ceead6']
export const VERMELHOS = ['#d93025', '#f6aea9', '#8c1007', '#f28b82', '#b3261e', '#fad2cf', '#5c0b05']
const VERDE = VERDES[0]
const VERMELHO = VERMELHOS[0]
const OUTROS = '#94a3b8'

/** Cor fixa de cada aplicativo de transporte (a cor acompanha o app, não a posição na legenda). */
const CORES_APPS: Record<string, string> = { uber: '#3c4043', '99': '#fbbc04' }
const CORES_OUTROS_APPS = ['#4285f4', '#a142f4', '#12b5cb', '#fa7b17', '#f538a0', '#5f6368']

export function corDoApp(app: string): string {
  const chave = app.trim().toLowerCase()
  if (CORES_APPS[chave]) return CORES_APPS[chave]
  // apps cadastrados pelo usuário: cor estável derivada do nome
  let h = 0
  for (const ch of chave) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CORES_OUTROS_APPS[h % CORES_OUTROS_APPS.length]
}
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
  // texto das linhas na cor padrão (por padrão o Recharts usa a cor da série, ilegível no amarelo do 99)
  itemStyle: { color: TEXTO },
  labelStyle: { color: TEXTO },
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
        {apps.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v) => <span style={{ color: TEXTO }}>{v}</span>} />}
        {apps.map((app, i) => (
          <Bar
            key={app}
            dataKey={app}
            stackId="t"
            fill={corDoApp(app)}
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
    { nome: 'Contas fixas', valor: contas, cor: VERMELHO },
    { nome: 'Receitas fixas', valor: receitas, cor: VERDE }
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
export function ChartRosca({ itens, paleta, animar = true, altura = 240 }: ChartProps & { itens: { nome: string; valor: Cents }[]; paleta: string[] }) {
  const positivos = itens.filter((i) => i.valor > 0).sort((a, b) => b.valor - a.valor)
  if (positivos.length === 0) return <EmptyState>Nada cadastrado ainda.</EmptyState>
  const principais = positivos.slice(0, positivos.length > MAX_FATIAS ? MAX_FATIAS - 1 : MAX_FATIAS)
  const resto = positivos.slice(principais.length)
  const dados = [
    ...principais.map((p, i) => ({ ...p, cor: paleta[i % paleta.length] })),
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
            <Tooltip formatter={(v) => reais(Number(v))} contentStyle={tooltip.contentStyle} itemStyle={tooltip.itemStyle} labelStyle={tooltip.labelStyle} />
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
          fill={VERDE}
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
        <Tooltip formatter={(v) => reais(Number(v))} contentStyle={tooltip.contentStyle} itemStyle={tooltip.itemStyle} labelStyle={tooltip.labelStyle} />
        <Line
          type="monotone"
          dataKey="total"
          name="Saldo total"
          stroke={VERDE}
          strokeWidth={2}
          dot={{ r: 4, fill: VERDE, stroke: '#ffffff', strokeWidth: 2 }}
          activeDot={{ r: 6 }}
          isAnimationActive={animar}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
