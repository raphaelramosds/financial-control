import {
  Bar,
  BarChart,
  BarStack,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { useState } from 'react'
import { corDoApp } from '@shared/cores'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel } from '@shared/month'
import { valorParcela, type ContaAPrazo, type ParcelasDoMes } from '@shared/parcelas'
import type { Dashboard } from '@shared/types'
import { CLIQUE, useTelaEstreita } from '@renderer/lib/utils'
import { EmptyState } from './ui'

/**
 * Paleta do app: receitas e valores guardados em tons de verde, despesas em tons de vermelho.
 * Os tons alternam escuro/claro para fatias vizinhas se distinguirem; as legendas sempre trazem
 * nome e valor, então a identificação nunca depende só da cor.
 */
export const VERDE = '#1e8e3e'
export const VERMELHO = '#d93025'
/** Tons das contas a prazo, do mais escuro (maior parcela) ao mais claro (menor). */
const VERMELHOS = ['#7f0d0d', '#ad1c15', '#d93025', '#ef7b70', '#f6aea9', '#fad2cf']

const TEXTO = '#334155'
const TEXTO_MUDO = '#64748b'
const GRADE = '#e2e8f0'

const reais = (c: number) => formatBRL(c)
/** Rótulo curto para a tela do celular: "1.142". O valor exato aparece ao tocar na coluna. */
const semCentavos = (c: number) => Math.round(c / 100).toLocaleString('pt-BR')
/** No celular, com mais meses que isto, os rótulos de valor se sobrepõem. */
const MAX_ROTULOS_ESTREITA = 7

/**
 * Rótulo de valor acima de cada coluna. Fica numa linha invisível (e não na barra) porque o
 * Recharts não desenha rótulos de barras com altura zero; a linha tem um ponto em todos os meses.
 */
function rotulosAcima(dataKey: string, estreita: boolean) {
  return (
    <Line dataKey={dataKey} stroke="none" dot={false} activeDot={false} legendType="none" tooltipType="none" isAnimationActive={false}>
      <LabelList dataKey={dataKey} position="top" offset={8} formatter={(v: unknown) => (estreita ? semCentavos : reais)(Number(v))} fill={TEXTO} fontSize={11} />
    </Line>
  )
}
const reaisCurto = (c: number) => {
  const v = c / 100
  return Math.abs(v) >= 1000 ? `R$ ${(v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : `R$ ${v.toFixed(0)}`
}

const eixo = { stroke: GRADE, tick: { fill: TEXTO_MUDO, fontSize: 12 }, tickLine: false }
/** Eixo de valores: no celular, sem "R$", para caber numa linha. */
const eixoValores = (estreita: boolean) => ({ ...eixo, axisLine: false, width: estreita ? 48 : 72, tickFormatter: (c: number) => (estreita ? reaisCurto(c).replace('R$ ', '') : reaisCurto(c)) })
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

/** Caixa do gráfico de transporte: mês em negrito, valor de cada app e o total do mês. */
function TooltipTransporte({
  active,
  label,
  payload
}: {
  active?: boolean
  label?: unknown
  payload?: readonly { name?: unknown; value?: unknown; color?: string; dataKey?: unknown }[]
}) {
  if (!active || !payload?.length) return null
  // ignora a linha invisível dos rótulos (dataKey 'total'); o total é somado a partir dos apps
  const itens = payload.filter((p) => typeof p.value === 'number' && p.dataKey !== 'total')
  const total = itens.reduce((s, p) => s + Number(p.value), 0)
  return (
    <div className="rounded-md border bg-white px-3 py-2 text-xs shadow-md" style={{ borderColor: GRADE, color: TEXTO }}>
      <p className="mb-1 font-bold">{String(label)}</p>
      {itens.map((p) => (
        <p key={String(p.name)} className="flex items-center gap-2 py-0.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
          <span>{String(p.name)}</span>
          <span className="ml-auto pl-4 tabular">{reais(Number(p.value))}</span>
        </p>
      ))}
      <p className="mt-1 flex justify-between border-t pt-1 font-semibold" style={{ borderColor: GRADE }}>
        <span>Total</span>
        <span className="pl-4 tabular">{reais(total)}</span>
      </p>
    </div>
  )
}

export function ChartTransporte({ dados, apps, animar = true, altura = 260 }: ChartProps & Pick<Dashboard, 'apps'> & { dados: Dashboard['transportePorMes'] }) {
  const estreita = useTelaEstreita()
  if (dados.length === 0) return <EmptyState>Nenhum gasto com transporte lançado.</EmptyState>
  // apps sem lançamento no mês entram com 0, para a pilha (e o rótulo do total no topo) existir em todos os meses
  const linhas = dados.map((m) => ({ mes: mesLabel(m.mes), total: m.total, ...Object.fromEntries(apps.map((a) => [a, m.porApp[a] ?? 0])) }))
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <ComposedChart data={linhas} margin={{ top: 22, right: 8, left: estreita ? 0 : 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRADE} />
        <XAxis dataKey="mes" {...eixo} />
        <YAxis {...eixoValores(estreita)} />
        <Tooltip cursor={tooltip.cursor} content={(p) => <TooltipTransporte active={p.active} label={p.label} payload={p.payload} />} />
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
        {(!estreita || dados.length <= MAX_ROTULOS_ESTREITA) && rotulosAcima('total', estreita)}
      </ComposedChart>
    </ResponsiveContainer>
  )
}

interface SerieParcelas {
  nome: string
  cor: string
  contaIds: number[]
}

/** Tom da série `i` de `n`: com poucas séries, pula tons para que elas se distingam bem. */
function tomParcela(i: number, n: number): string {
  if (n === 1) return VERMELHO
  return VERMELHOS[n >= VERMELHOS.length ? i : Math.round((i * (VERMELHOS.length - 2)) / (n - 1))]
}

/**
 * Uma série por conta, da maior parcela (tom mais escuro) à menor (mais claro).
 * Se não houver tons para todas, as menores viram "Outras contas".
 */
function seriesParcelas(contas: ContaAPrazo[]): SerieParcelas[] {
  const parcela = (c: ContaAPrazo) => valorParcela(c.valor, c.parcelas)
  const ordenadas = [...contas].sort((a, b) => parcela(b) - parcela(a) || a.descricao.localeCompare(b.descricao))
  const cabem = ordenadas.length <= VERMELHOS.length ? ordenadas.length : VERMELHOS.length - 1
  const series = ordenadas.slice(0, cabem).map((c) => ({ nome: c.descricao, contaIds: [c.id] }))
  if (ordenadas.length > cabem) series.push({ nome: 'Outras contas', contaIds: ordenadas.slice(cabem).map((c) => c.id) })
  return series.map((s, i) => ({ ...s, cor: tomParcela(i, series.length) }))
}

/** Caixa do gráfico de contas a prazo: as parcelas cobradas no mês e, se houver mais de uma, o total. */
function TooltipParcelas({ active, payload, series }: { active?: boolean; payload?: readonly { payload?: unknown }[]; series: SerieParcelas[] }) {
  const m = payload?.[0]?.payload as ParcelasDoMes | undefined
  if (!active || !m) return null
  return (
    <div className="max-w-xs rounded-md border bg-white px-3 py-2 text-xs shadow-md" style={{ borderColor: GRADE, color: TEXTO }}>
      <p className="mb-1 font-bold">{mesLabel(m.mes)}</p>
      {m.itens.length === 0 && <p style={{ color: TEXTO_MUDO }}>Nenhuma parcela neste mês</p>}
      {[...m.itens].sort((a, b) => b.valor - a.valor || a.descricao.localeCompare(b.descricao)).map((x) => (
        <p key={x.contaId} className="flex items-center gap-2 py-0.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: series.find((s) => s.contaIds.includes(x.contaId))?.cor }} />
          <span className="min-w-0 truncate">{x.descricao}</span>
          <span style={{ color: TEXTO_MUDO }}>
            {x.numero}/{x.parcelas}
          </span>
          <span className="ml-auto pl-4 tabular">{reais(x.valor)}</span>
        </p>
      ))}
      {m.itens.length > 1 && (
        <p className="mt-1 flex justify-between border-t pt-1 font-semibold" style={{ borderColor: GRADE }}>
          <span>Total</span>
          <span className="pl-4 tabular">{reais(m.total)}</span>
        </p>
      )}
    </div>
  )
}

/** O valor cabe escrito acima de cada barra? Se não, fica só no tooltip e no eixo (a partir de R$ 1.000 o texto é mais largo). */
const cabeRotulo = (dados: ParcelasDoMes[]) => dados.length <= (dados.some((m) => m.total >= 100000) ? 8 : 9)

/** Meses × valor das parcelas, empilhadas por conta (a maior no topo, mais escura), com o total do mês no topo. */
export function ChartParcelas({ dados, contas, animar = true, altura = 260 }: ChartProps & { dados: ParcelasDoMes[]; contas: ContaAPrazo[] }) {
  const estreita = useTelaEstreita()
  if (dados.length === 0) return <EmptyState>Nenhuma parcela do mês atual em diante no período.</EmptyState>
  const series = seriesParcelas(contas)
  // O Recharts empilha as barras na ordem em que foram montadas: se a ordem das contas muda, o gráfico é recriado.
  const ordem = series.map((s) => s.contaIds[0]).join('-')
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <ComposedChart key={ordem} data={dados} margin={{ top: 22, right: 8, left: estreita ? 0 : 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRADE} />
        <XAxis dataKey="mes" tickFormatter={mesLabel} {...eixo} />
        <YAxis {...eixoValores(estreita)} />
        <Tooltip cursor={tooltip.cursor} content={(p) => <TooltipParcelas active={p.active} payload={p.payload} series={series} />} />
        <Legend wrapperStyle={{ fontSize: 12 }} itemSorter={(item) => series.findIndex((s) => s.cor === item.color)} formatter={(v) => <span style={{ color: TEXTO }}>{v}</span>} />
        <BarStack radius={[4, 4, 0, 0]}>
          {/* a primeira barra fica na base: do tom mais claro ao mais escuro, que termina no topo */}
          {[...series].reverse().map((s) => (
            <Bar
              key={s.contaIds[0]}
              dataKey={(m: ParcelasDoMes) => m.itens.filter((x) => s.contaIds.includes(x.contaId)).reduce((a, x) => a + x.valor, 0)}
              name={s.nome}
              fill={s.cor}
              maxBarSize={40}
              isAnimationActive={animar}
            />
          ))}
        </BarStack>
        {(estreita ? dados.length <= MAX_ROTULOS_ESTREITA : cabeRotulo(dados)) && rotulosAcima('total', estreita || dados.length > MAX_ROTULOS_ESTREITA)}
      </ComposedChart>
    </ResponsiveContainer>
  )
}

export type TipoLancamento = 'contas' | 'receitas'

export function ChartContasReceitas({
  contas,
  receitas,
  onSelecionar,
  animar = true,
  altura = 220
}: ChartProps & { contas: Cents; receitas: Cents; onSelecionar?: (tipo: TipoLancamento) => void }) {
  const estreita = useTelaEstreita()
  const dados: { nome: string; valor: Cents; cor: string; tipo: TipoLancamento }[] = [
    { nome: 'Contas fixas', valor: contas, cor: VERMELHO, tipo: 'contas' },
    { nome: 'Receitas fixas', valor: receitas, cor: VERDE, tipo: 'receitas' }
  ]
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <ComposedChart data={dados} margin={{ top: 22, right: 8, left: estreita ? 0 : 8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRADE} />
        <XAxis dataKey="nome" {...eixo} />
        <YAxis {...eixoValores(estreita)} />
        <Tooltip {...tooltip} />
        <Bar
          dataKey="valor"
          name="Valor"
          radius={[4, 4, 0, 0]}
          maxBarSize={72}
          isAnimationActive={animar}
          cursor={onSelecionar ? 'pointer' : undefined}
          onClick={(_, i) => onSelecionar?.(dados[i].tipo)}
        >
          {dados.map((d) => (
            <Cell key={d.nome} fill={d.cor} />
          ))}
        </Bar>
        {rotulosAcima('valor', false)}
      </ComposedChart>
    </ResponsiveContainer>
  )
}

interface ItemEconomia {
  nome: string
  valor: Cents
  observacoes?: string
  /** Nome do banco, exibido em caixa alta dentro da barra. */
  banco?: string
  /** Cor da barra (cor do banco da economia). */
  cor?: string
  /** Onde fica guardada: 'Caixinha' ou 'Conta bancária'. */
  destino?: string
  /** A barra abre o detalhe ao clicar (economias calculadas). */
  clicavel?: boolean
}

/** Texto escuro ou branco, o que tiver mais contraste com a cor de fundo '#rrggbb'. */
function corDoTextoSobre(fundo: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(fundo.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  const luminancia = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminancia > 0.4 ? '#1f2937' : '#ffffff'
}

/** Largura aproximada de um texto em px (para decidir se o nome do banco cabe na barra). */
const larguraTexto = (texto: string, fonte: number) => texto.length * fonte * 0.62

/** Caixa exibida ao passar o mouse numa barra de economia: nome, aporte mensal e observações. */
function TooltipEconomia({ active, payload }: { active?: boolean; payload?: readonly { payload?: unknown }[] }) {
  const item = payload?.[0]?.payload as ItemEconomia | undefined
  if (!active || !item) return null
  return (
    <div className="max-w-xs rounded-md border bg-white px-3 py-2 text-xs shadow-md" style={{ borderColor: GRADE, color: TEXTO }}>
      <p className="font-semibold">{item.nome}</p>
      {item.banco && (
        <p className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: TEXTO_MUDO }}>
          {item.banco}
          {item.destino && ` · ${item.destino}`}
        </p>
      )}
      <p className="mt-0.5 tabular">Guardar por mês: {reais(item.valor)}</p>
      {item.observacoes?.trim() && (
        <p className="mt-1.5 whitespace-pre-line border-t pt-1.5" style={{ borderColor: GRADE, color: TEXTO_MUDO }}>
          {item.observacoes}
        </p>
      )}
      {item.clicavel && <p className="mt-1.5 text-[10px]" style={{ color: TEXTO_MUDO }}>{CLIQUE} para ver o que compõe o valor</p>}
    </div>
  )
}

/** Índice da linha sob o mouse (a mesma do tooltip), ou null fora da área do gráfico. */
const indiceAtivo = (estado: { activeTooltipIndex?: unknown; isTooltipActive?: boolean }): number | null => {
  const i = Number(estado.activeTooltipIndex)
  return estado.isTooltipActive && Number.isInteger(i) ? i : null
}

/**
 * Linha do gráfico na altura do clique, ou null fora das linhas. Calculada pela posição porque, no toque,
 * o Recharts avisa do clique antes de saber qual linha está ativa.
 */
function linhaClicada(e: React.MouseEvent, total: number): number | null {
  const area = e.currentTarget.querySelector('.recharts-cartesian-grid')?.getBoundingClientRect()
  if (!area?.height) return null
  const i = Math.floor(((e.clientY - area.top) / area.height) * total)
  return i >= 0 && i < total ? i : null
}

export function ChartEconomias({ itens, animar = true, onSelecionar }: ChartProps & { itens: ItemEconomia[]; onSelecionar?: (indice: number) => void }) {
  // linha sob o mouse: o clique vale para toda a faixa da economia (barra, valor, nome do banco e espaço vazio)
  const estreita = useTelaEstreita()
  const [sobMouse, setSobMouse] = useState<number | null>(null)
  if (itens.length === 0) return <EmptyState>Nenhuma economia cadastrada.</EmptyState>
  const altura = Math.max(160, itens.length * 36 + 24)

  /**
   * Rótulos de cada barra: o valor logo à direita e o banco em caixa alta, esmaecido, dentro da
   * barra (ou depois do valor, em cinza, quando a barra é curta demais para o nome caber).
   */
  const rotulo = (props: { x?: unknown; y?: unknown; width?: unknown; height?: unknown; index?: number }) => {
    const item = itens[props.index ?? -1]
    if (!item) return null
    const x = Number(props.x)
    const y = Number(props.y)
    const largura = Math.max(0, Number(props.width))
    const meio = y + Number(props.height) / 2
    const valor = reais(item.valor)
    const banco = item.banco?.toUpperCase() ?? ''
    const xValor = x + largura + 6
    const cabeDentro = banco && larguraTexto(banco, 9.5) + 14 <= largura
    return (
      <g>
        <text x={xValor} y={meio} dominantBaseline="central" fill={TEXTO} fontSize={12}>
          {valor}
        </text>
        {banco && cabeDentro && (
          <text x={x + 7} y={meio} dominantBaseline="central" fill={corDoTextoSobre(item.cor ?? VERDE)} fillOpacity={0.7} fontSize={9.5} fontWeight={600} letterSpacing={0.6}>
            {banco}
          </text>
        )}
        {banco && !cabeDentro && !estreita && (
          <text x={xValor + larguraTexto(valor, 12) + 8} y={meio} dominantBaseline="central" fill={TEXTO_MUDO} fillOpacity={0.8} fontSize={9.5} fontWeight={600} letterSpacing={0.6}>
            {banco}
          </text>
        )}
      </g>
    )
  }

  return (
    <div
      onClick={(e) => {
        const i = linhaClicada(e, itens.length)
        if (i !== null && itens[i].clicavel) onSelecionar?.(i)
      }}
    >
      <ResponsiveContainer width="100%" height={altura}>
        <BarChart
          data={itens}
          layout="vertical"
          margin={{ top: 4, right: estreita ? 76 : 96, left: estreita ? 0 : 8, bottom: 4 }}
          onMouseMove={onSelecionar ? (e) => setSobMouse(indiceAtivo(e)) : undefined}
          onMouseLeave={() => setSobMouse(null)}
          style={sobMouse !== null && itens[sobMouse]?.clicavel ? { cursor: 'pointer' } : undefined}
        >
          <CartesianGrid horizontal={false} stroke={GRADE} />
          <XAxis type="number" tickFormatter={reaisCurto} tickCount={estreita ? 3 : 5} {...eixo} />
          <YAxis type="category" dataKey="nome" {...eixo} axisLine={false} width={estreita ? 92 : 130} />
          <Tooltip cursor={tooltip.cursor} content={(p) => <TooltipEconomia active={p.active} payload={p.payload} />} />
          <Bar
            dataKey="valor"
            name="Guardar por mês"
            fill={VERDE}
            radius={[0, 4, 4, 0]}
            maxBarSize={22}
            // economias com valor 0 ainda ganham um filete (o Recharts não desenha barras de tamanho zero, nem seus rótulos)
            minPointSize={2}
            isAnimationActive={animar}
          >
            {itens.map((item, i) => (
              <Cell key={i} fill={item.cor ?? VERDE} />
            ))}
            <LabelList dataKey="valor" content={rotulo} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
