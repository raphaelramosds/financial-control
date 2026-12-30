import { ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Info, Search, Upload } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { corDoBanco } from '@shared/cores'
import { BANCOS_EXTRATO, CATEGORIAS_GASTO, ehPix, gastosPorCategoria, parcelasAPagar, pendencias, semAcentos, totalGasto, TIPOS_EXTRATO, type CategoriaGasto, type Extrato, type GastoPorCategoria, type LancamentoExtrato, type TipoExtrato } from '@shared/extratos'
import { formatBRL, type Cents } from '@shared/money'
import { mesLabel } from '@shared/month'
import { CORES, IconeCor, type Cor } from '@renderer/components/indicadores'
import { Carregando, Page } from '@renderer/components/page'
import { useToast } from '@renderer/components/toast'
import { Button, Card, CardHeader, ConteudoLinha, Destaque, Dialog, EmptyState, Input, Select } from '@renderer/components/ui'
import { api, useAcao, useExtratos } from '@renderer/lib/api'
import { detalhes, plural } from '@renderer/lib/contas'
import { CATEGORIA, categoriaDe, dataLabel, nomeExtrato, O_QUE_BAIXAR, TIPO_EXTRATO } from '@renderer/lib/extratos'
import { textoDoArquivo } from '@renderer/lib/pdf'
import { CLIQUE, cn } from '@renderer/lib/utils'

/** Escolhe os arquivos e os importa, um a um: o que falhar não impede os outros. */
function BotaoImportar({ onImportado }: { onImportado: (e: Extrato) => void }) {
  const campo = useRef<HTMLInputElement>(null)
  const toast = useToast()
  const importar = useAcao(async (arquivos: File[]) => {
    const importados: Extrato[] = []
    for (const a of arquivos) {
      try {
        importados.push(...(await api.extratos.importar({ arquivo: a.name, conteudo: await textoDoArquivo(a) })))
      } catch (e) {
        toast.erro(e instanceof Error ? e.message : String(e))
      }
    }
    if (importados.length === 0) return
    const ultimo = importados.reduce((m, e) => (e.mes > m.mes ? e : m))
    const quantos = (t: TipoExtrato) => importados.filter((e) => e.tipo === t).length
    const resumo = [quantos('cartao') && `${quantos('cartao')} do cartão`, quantos('conta') && `${quantos('conta')} da conta`].filter(Boolean).join(' e ')
    toast.sucesso(importados.length === 1 ? `${nomeExtrato(ultimo)}: importado.` : `${importados.length} extratos importados: ${resumo}.`)
    onImportado(ultimo)
  })
  return (
    <>
      <input
        ref={campo}
        type="file"
        accept=".csv,text/csv,.pdf,application/pdf"
        multiple
        hidden
        onChange={(e) => {
          const arquivos = [...(e.target.files ?? [])]
          e.target.value = '' // permite escolher o mesmo arquivo de novo
          if (arquivos.length > 0) importar.mutate([arquivos])
        }}
      />
      <Button data-tour="importar" size="icon" className="shrink-0 sm:w-auto sm:px-4" aria-label="Importar extrato" title="Importar extrato" disabled={importar.isPending} onClick={() => campo.current?.click()}>
        <Upload className="h-5 w-5" aria-hidden />
        <span className="max-sm:hidden">{importar.isPending ? 'Importando…' : 'Importar'}</span>
      </Button>
    </>
  )
}

function EscolhaCategoria({ valor, rotulo, onChange }: { valor: CategoriaGasto | null; rotulo: string; onChange: (c: CategoriaGasto) => void }) {
  return (
    <Select className="h-11 w-40 shrink-0 px-3 text-sm pointer-coarse:text-base" aria-label={rotulo} value={valor ?? ''} onChange={(e) => onChange(e.target.value as CategoriaGasto)}>
      {!valor && (
        <option value="" disabled>
          Escolher…
        </option>
      )}
      {CATEGORIAS_GASTO.map((c) => (
        <option key={c} value={c}>
          {CATEGORIA[c].nome}
        </option>
      ))}
    </Select>
  )
}

const PENDENCIAS_POR_PAGINA = 5

/** Pede a categoria do que não foi identificado, uma vez por estabelecimento. Começa fechado; aberto, mostra uma página por vez. */
function ACategorizar({ extrato, onCategorizar }: { extrato: Extrato; onCategorizar: (lancamentoId: number, c: CategoriaGasto) => void }) {
  const [aberto, setAberto] = useState(false)
  const [pedida, setPagina] = useState(0)
  const lista = pendencias(extrato)
  if (lista.length === 0) return null
  const paginas = Math.ceil(lista.length / PENDENCIAS_POR_PAGINA)
  // a lista encolhe ao categorizar, e a última página pode deixar de existir
  const pagina = Math.min(pedida, paginas - 1)
  const inicio = pagina * PENDENCIAS_POR_PAGINA
  const visiveis = lista.slice(inicio, inicio + PENDENCIAS_POR_PAGINA)
  return (
    <Card data-tour="a-categorizar">
      <h2>
        <button
          type="button"
          aria-expanded={aberto}
          aria-controls="a-categorizar"
          onClick={() => setAberto(!aberto)}
          className="flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-base font-bold hover:bg-elevado/50 focus-visible:bg-elevado focus-visible:outline-none sm:px-5"
        >
          <CircleHelp className="h-5 w-5 shrink-0 text-alerta" aria-hidden />
          <span className="min-w-0 flex-1">{lista.length === 1 ? 'Falta categorizar 1 gasto' : `Falta categorizar ${lista.length} gastos`}</span>
          <ChevronDown className={cn('h-5 w-5 shrink-0 text-muted transition-transform motion-reduce:transition-none', aberto && 'rotate-180')} aria-hidden />
        </button>
      </h2>
      {aberto && (
        <div id="a-categorizar" className="border-t border-border">
          <p className="border-b border-border px-4 py-3 text-sm text-muted sm:px-5">
            Escolha a categoria do que não foi identificado. Ela vale para todos os lançamentos do estabelecimento, também nos próximos extratos; nos Pix, só para aquele.
          </p>
          <ul className="divide-y divide-border">
            {visiveis.map((p) => (
              <li key={p.lancamentoId} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
                <span className="min-w-32 flex-1">
                  <span className="block break-words">{p.descricao}</span>
                  <span className="block text-sm text-muted tabular">{detalhes(formatBRL(p.total), p.quantidade > 1 ? plural(p.quantidade, 'lançamento', 'lançamentos') : dataLabel(p.data))}</span>
                </span>
                <EscolhaCategoria valor={null} rotulo={`Categoria de ${p.descricao}`} onChange={(c) => onCategorizar(p.lancamentoId, c)} />
              </li>
            ))}
          </ul>
          {paginas > 1 && (
            <nav aria-label="Páginas dos gastos a categorizar" className="flex items-center justify-between gap-3 border-t border-border px-2 py-2 sm:px-3">
              <Button variant="ghost" size="icon" aria-label="Página anterior" title="Página anterior" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </Button>
              <span className="text-sm text-muted tabular" aria-live="polite">
                {visiveis.length === 1 ? inicio + 1 : `${inicio + 1}–${inicio + visiveis.length}`} de {lista.length}
              </span>
              <Button variant="ghost" size="icon" aria-label="Próxima página" title="Próxima página" disabled={pagina === paginas - 1} onClick={() => setPagina(pagina + 1)}>
                <ChevronRight className="h-5 w-5" aria-hidden />
              </Button>
            </nav>
          )}
        </div>
      )}
    </Card>
  )
}

function PorCategoria({ grupos, total, onAbrir }: { grupos: GastoPorCategoria[]; total: number; onAbrir: (c: GastoPorCategoria['categoria']) => void }) {
  return (
    <Card data-tour="gastos">
      <CardHeader title="Gastos por categoria" description={`${CLIQUE} numa categoria para ver os lançamentos ou corrigi-los`} />
      <ul className="divide-y divide-border">
        {grupos.map((g) => {
          const { nome, icone, cor } = categoriaDe(g.categoria)
          return (
            <li key={nome}>
              <button type="button" onClick={() => onAbrir(g.categoria)} className="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-elevado/50 focus-visible:bg-elevado focus-visible:outline-none sm:px-5">
                <IconeCor icone={icone} className={CORES[cor].cheio} />
                <ConteudoLinha titulo={nome} detalhe={plural(g.lancamentos.length, 'lançamento', 'lançamentos')}>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold tabular">{formatBRL(g.total)}</span>
                    <span className="block text-sm text-muted tabular">{total > 0 ? Math.round((g.total / total) * 100) : 0}%</span>
                  </span>
                  <ChevronRight className="-mr-1 h-5 w-5 shrink-0 text-muted" aria-hidden />
                </ConteudoLinha>
              </button>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

/** Os lançamentos da categoria, com a busca pelo nome, que ignora acentos e maiúsculas. */
function ListaLancamentos({ lancamentos, onCategorizar }: { lancamentos: LancamentoExtrato[]; onCategorizar: (lancamentoId: number, c: CategoriaGasto) => void }) {
  const [busca, setBusca] = useState('')
  const lista = useRef<HTMLDivElement>(null)
  /** Altura da lista completa, em pixels. */
  const [altura, setAltura] = useState(0)
  useLayoutEffect(() => setAltura(lista.current?.offsetHeight ?? 0), [])
  const termo = semAcentos(busca.trim())
  const visiveis = lancamentos.filter((l) => semAcentos(l.descricao).includes(termo))
  return (
    <>
      {/* a busca fica à vista enquanto a lista rola */}
      <div className="sticky -top-4 z-10 -mt-4 bg-surface pt-4 pb-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
          <Input type="search" className="pl-11" placeholder="Buscar pelo nome" aria-label="Buscar lançamentos pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <p className="mt-2 text-sm text-muted tabular" role="status">
          {termo === '' ? plural(lancamentos.length, 'lançamento', 'lançamentos') : `${visiveis.length} de ${plural(lancamentos.length, 'lançamento', 'lançamentos')} · ${formatBRL(visiveis.reduce((s, l) => s + l.valor, 0))}`}
        </p>
      </div>
      {/* ao filtrar, a janela mantém o tamanho, para a busca não mudar de lugar: o limite é a altura máxima dela, menos a busca */}
      <div ref={lista} style={{ minHeight: `min(${altura}px, min(70vh, 100dvh - 9rem) - 7.25rem)` }}>
        <p className="text-sm text-muted">Mudar a categoria muda a de todos os lançamentos do estabelecimento; nos Pix, só a daquele.</p>
        {visiveis.length === 0 && <EmptyState>Nenhum lançamento com esse nome.</EmptyState>}
        <ul className="divide-y divide-border">
          {visiveis.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <span className="min-w-32 flex-1">
                <span className="block break-words">{l.descricao}</span>
                <span className="block text-sm text-muted tabular">{detalhes(formatBRL(l.valor), dataLabel(l.data), l.parcela !== null && `Parcela ${l.parcela} de ${l.parcelas}`)}</span>
              </span>
              <EscolhaCategoria valor={l.categoria} rotulo={`Categoria de ${l.descricao}${ehPix(l.descricao) ? `, ${dataLabel(l.data)}` : ''}`} onChange={(c) => onCategorizar(l.id, c)} />
            </li>
          ))}
        </ul>
      </div>
    </>
  )
}

function LancamentosDialog({ grupo, onCategorizar, onFechar }: { grupo: GastoPorCategoria | null; onCategorizar: (lancamentoId: number, c: CategoriaGasto) => void; onFechar: () => void }) {
  return (
    <Dialog open={grupo !== null} onOpenChange={(a) => !a && onFechar()} title={grupo ? `${categoriaDe(grupo.categoria).nome} · ${formatBRL(grupo.total)}` : ''}>
      {grupo && <ListaLancamentos lancamentos={grupo.lancamentos} onCategorizar={onCategorizar} />}
    </Dialog>
  )
}

/** Compras parceladas do cartão com parcelas depois da fatura escolhida. */
function Parcelas({ extratos, extrato }: { extratos: Extrato[]; extrato: Extrato }) {
  const compras = parcelasAPagar(extratos, extrato.mes)
  const total = compras.reduce((s, c) => s + c.valorRestante, 0)
  return (
    <Card data-tour="parcelas">
      <CardHeader title="Parcelas a pagar" description={compras.length === 0 ? undefined : `Faltam ${formatBRL(total)} depois da fatura de ${mesLabel(extrato.mes)}`} />
      {compras.length === 0 ? (
        <EmptyState>Nenhuma compra parcelada em aberto.</EmptyState>
      ) : (
        <ul className="divide-y divide-border">
          {compras.map((c, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <ConteudoLinha
                titulo={c.descricao}
                detalhe={detalhes(`Parcela ${c.atual} de ${c.parcelas}`, `${c.faltam.length === 1 ? 'falta' : 'faltam'} ${c.faltam.length} de ${formatBRL(c.valorParcela)}`, `até ${mesLabel(c.faltam[c.faltam.length - 1].mes)}`)}
              >
                <span className="shrink-0 font-semibold tabular">{formatBRL(c.valorRestante)}</span>
              </ConteudoLinha>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Partes da coluna, de baixo para cima; o cinza junta as demais categorias. */
const PARTES: { cor: Cor; nome: string }[] = [
  { cor: 'azul', nome: 'Transporte' },
  { cor: 'verde', nome: 'Alimentação' },
  { cor: 'amarelo', nome: 'Compras' },
  { cor: 'cinza', nome: 'Demais' }
]

/** Valores do eixo, de 0 até passar do maior, em intervalos redondos (1, 2 ou 5 vezes uma potência de 10), de R$ 1 no mínimo. */
function marcasDoEixo(maior: Cents): Cents[] {
  const minimo = Math.max(100, maior / 4)
  const potencia = 10 ** Math.floor(Math.log10(minimo))
  const passo = [1, 2, 5, 10].map((n) => n * potencia).find((n) => n >= minimo)!
  return Array.from({ length: Math.max(1, Math.ceil(maior / passo)) + 1 }, (_, n) => n * passo)
}

/** Um gráfico só, com uma coluna por extrato, dividida por categoria. Clicar numa coluna abre o extrato. */
function EvolucaoGastos({ extratos, atual, onEscolher }: { extratos: Extrato[]; atual: Extrato; onEscolher: (e: Extrato) => void }) {
  const rolagem = useRef<HTMLDivElement>(null)
  // quando não cabem todos, começa nos mais recentes
  useLayoutEffect(() => {
    rolagem.current?.scrollTo(rolagem.current.scrollWidth, 0)
  }, [extratos.length, atual.tipo])
  const colunas = extratos.map((e) => {
    const grupos = gastosPorCategoria(e)
    const partes = PARTES.map((p) => ({ ...p, valor: Math.max(0, grupos.filter((g) => categoriaDe(g.categoria).cor === p.cor).reduce((s, g) => s + g.total, 0)) }))
    return { extrato: e, total: totalGasto(e), partes, soma: partes.reduce((s, p) => s + p.valor, 0) }
  })
  const marcas = marcasDoEixo(Math.max(...colunas.map((c) => c.soma)))
  const altura = (valor: Cents) => `${(valor / marcas[marcas.length - 1]) * 100}%`
  return (
    <Card data-tour="evolucao">
      <CardHeader title="Evolução dos gastos" description={`${CLIQUE} numa coluna para abrir o extrato do mês`} />
      <div className="flex gap-2 px-4 pt-3 sm:px-5">
        {/* o eixo fica parado quando as colunas rolam */}
        <div className="relative mt-6 h-48 w-14 shrink-0 text-xs text-muted tabular" aria-hidden>
          {marcas.map((m) => (
            <span key={m} className="absolute right-0 translate-y-1/2 whitespace-nowrap" style={{ bottom: altura(m) }}>
              {formatBRL(m).replace(/,00$/, '')}
            </span>
          ))}
        </div>
        <div ref={rolagem} className="min-w-0 flex-1 overflow-x-auto">
          <div className="relative w-max min-w-full pt-6">
            <div className="absolute inset-x-0 top-6 h-48" aria-hidden>
              {marcas.map((m) => (
                <span key={m} className={cn('absolute inset-x-0 border-t', m === 0 ? 'border-contorno' : 'border-border')} style={{ bottom: altura(m) }} />
              ))}
            </div>
            <ul className="relative flex">
              {colunas.map(({ extrato, total, partes, soma }) => {
                const aberto = extrato.id === atual.id
                return (
                  <li key={extrato.id} className="min-w-20 flex-1">
                    <button
                      type="button"
                      onClick={() => onEscolher(extrato)}
                      aria-current={aberto ? 'true' : undefined}
                      title={[nomeExtrato(extrato), ...partes.map((p) => `${p.nome}: ${formatBRL(p.valor)}`)].join('\n')}
                      className="group flex w-full cursor-pointer flex-col items-center rounded-campo text-sm focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className="relative flex h-48 w-full items-end justify-center">
                        <span className={cn('absolute bg-surface px-1 text-xs tabular', aberto ? 'font-bold' : 'text-muted')} style={{ bottom: `calc(${altura(soma)} + 0.25rem)` }}>
                          {formatBRL(total)}
                        </span>
                        {/* a coluna do extrato aberto se destaca; as outras ficam mais apagadas */}
                        <span className={cn('flex w-10 flex-col-reverse gap-0.5 overflow-hidden rounded-t bg-surface transition-opacity', !aberto && 'opacity-50 group-hover:opacity-80')} style={{ height: altura(soma) }}>
                          {partes
                            .filter((p) => p.valor > 0)
                            .map((p) => (
                              <span key={p.cor} className={CORES[p.cor].cheio} style={{ flex: `${p.valor} 0 0` }} />
                            ))}
                        </span>
                      </span>
                      <span className={cn('py-1.5', aberto ? 'font-bold' : 'text-muted')}>{mesLabel(extrato.mes)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 px-4 pt-3 pb-4 text-sm text-muted sm:px-5">
        {PARTES.map((p) => (
          <li key={p.cor} className="flex items-center gap-2">
            <span className={cn('h-2.5 w-2.5 rounded-full', CORES[p.cor].cheio)} aria-hidden />
            {p.nome}
          </li>
        ))}
      </ul>
    </Card>
  )
}

const entradas = (e: Extrato): number => e.lancamentos.filter((l) => l.natureza === 'entrada').reduce((s, l) => s - l.valor, 0)

/** Alterna entre a fatura do cartão e a conta; só aparece quando há extratos dos dois. O mês se escolhe no gráfico. */
function EscolhaTipo({ tipo, onChange }: { tipo: TipoExtrato; onChange: (t: TipoExtrato) => void }) {
  return (
    <div role="radiogroup" aria-label="Tipo de extrato" className="flex shrink-0 rounded-campo bg-elevado p-1">
      {TIPOS_EXTRATO.map((t) => (
        <label
          key={t}
          className={cn(
            'flex h-9 flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-3 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-primary',
            t === tipo ? 'bg-muted font-semibold text-background' : 'text-muted hover:text-foreground'
          )}
        >
          <input type="radio" name="tipo-extrato" className="sr-only" checked={t === tipo} onChange={() => onChange(t)} />
          {TIPO_EXTRATO[t]}
        </label>
      ))}
    </div>
  )
}

/** Os bancos de que o app lê a fatura. Escolher um mostra só o que é dele. */
function ListaBancos({ escolhido, onEscolher }: { escolhido: string; onEscolher: (banco: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Banco" data-tour="bancos" className="mb-4 flex flex-wrap gap-2">
      {BANCOS_EXTRATO.map((b) => (
        <label
          key={b}
          className={cn(
            'flex h-11 cursor-pointer items-center gap-2 rounded-campo border px-4 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary',
            b === escolhido ? 'border-contorno bg-elevado font-semibold' : 'border-border text-muted hover:bg-elevado/50'
          )}
        >
          <input type="radio" name="banco" className="sr-only" checked={b === escolhido} onChange={() => onEscolher(b)} />
          <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: corDoBanco({ nome: b, cor: null }) }} aria-hidden />
          {b}
        </label>
      ))}
    </div>
  )
}

/** Gastos tirados dos extratos do banco: a fatura do cartão e a conta, cada uma no seu grupo. */
export function ExtratosPage() {
  const { data: todos } = useExtratos()
  const [params, setParams] = useSearchParams()
  const [aberta, setAberta] = useState<CategoriaGasto | 'pendente' | null>(null)
  const abrir = (e: Extrato) => setParams({ id: String(e.id) }, { replace: true })
  const escolherBanco = (b: string) => setParams({ banco: b }, { replace: true })
  const categorizar = useAcao((lancamentoId: number, categoria: CategoriaGasto) => api.extratos.categorizar({ lancamentoId, categoria }))
  const excluir = useAcao(async (e: Extrato) => {
    if (!window.confirm(`Excluir "${nomeExtrato(e)}" e os lançamentos dele? As categorias que você escolheu para os estabelecimentos continuam valendo.`)) return
    await api.extratos.remove(e.id)
    escolherBanco(e.emissor)
  })
  const pedido = todos?.find((e) => String(e.id) === params.get('id'))
  // sem escolha, o banco do extrato mais recente
  const emissor = pedido?.emissor ?? params.get('banco') ?? todos?.at(-1)?.emissor
  const banco = BANCOS_EXTRATO.find((b) => b === emissor) ?? BANCOS_EXTRATO[0]
  const extratos = todos?.filter((e) => e.emissor === banco)
  const ultimoDe = (tipo: Extrato['tipo']) => extratos?.filter((e) => e.tipo === tipo).at(-1)
  const extrato = pedido ?? ultimoDe('cartao') ?? ultimoDe('conta')

  const conteudo = () => {
    if (!extratos) return <Carregando />
    if (!extrato) {
      return (
        <div className="flex gap-3 rounded-2xl border border-border bg-surface px-4 py-3 text-sm sm:px-5">
          <Info className="h-5 w-5 shrink-0 text-muted" aria-hidden />
          <div className="space-y-1">
            <p className="font-semibold">Nenhum extrato importado</p>
            <p>
              Baixe no aplicativo do {banco} {O_QUE_BAIXAR[banco]}, e {CLIQUE.toLowerCase()} em Importar. O app identifica o banco e o tipo de cada arquivo, e você pode escolher vários de uma vez.
            </p>
          </div>
        </div>
      )
    }
    const doTipo = extratos.filter((e) => e.tipo === extrato.tipo)
    const anterior = doTipo.filter((e) => e.mes < extrato.mes).at(-1)
    const total = totalGasto(extrato)
    const diferenca = anterior && total - totalGasto(anterior)
    const grupos = gastosPorCategoria(extrato)
    const onCategorizar = (id: number, c: CategoriaGasto) => categorizar.mutate([id, c])
    return (
      <>
        <div className="mb-4 flex flex-col gap-4 @3xl:flex-row @3xl:items-end @3xl:justify-between">
          <Destaque
            rotulo={extrato.tipo === 'cartao' ? `Total gasto na fatura de ${mesLabel(extrato.mes)}` : `Total gasto na conta em ${mesLabel(extrato.mes)}`}
            valor={formatBRL(total)}
            detalhe={detalhes(
              extrato.vencimento && `Vencimento: ${dataLabel(extrato.vencimento)}`,
              extrato.tipo === 'conta' && `Entradas: ${formatBRL(entradas(extrato))}`,
              anterior && diferenca !== undefined && (diferenca === 0 ? `Igual a ${mesLabel(anterior.mes)}` : `${formatBRL(Math.abs(diferenca))} a ${diferenca > 0 ? 'mais' : 'menos'} que em ${mesLabel(anterior.mes)}`)
            )}
          />
          {ultimoDe('cartao') && ultimoDe('conta') && <EscolhaTipo tipo={extrato.tipo} onChange={(t) => abrir(ultimoDe(t)!)} />}
        </div>
        <div className="space-y-4">
          {/* outro extrato começa fechado e na primeira página */}
          <ACategorizar key={extrato.id} extrato={extrato} onCategorizar={onCategorizar} />
          <EvolucaoGastos extratos={doTipo} atual={extrato} onEscolher={abrir} />
          {grupos.length > 0 ? <PorCategoria grupos={grupos} total={total} onAbrir={(c) => setAberta(c ?? 'pendente')} /> : <EmptyState>Nenhum gasto neste extrato.</EmptyState>}
          {extrato.tipo === 'cartao' && <Parcelas extratos={extratos} extrato={extrato} />}
          <Button data-tour="excluir-fatura" variant="danger" className="w-full" onClick={() => excluir.mutate([extrato])} disabled={excluir.isPending}>
            {extrato.tipo === 'cartao' ? 'Excluir fatura' : 'Excluir extrato'}
          </Button>
        </div>
        <LancamentosDialog grupo={(aberta && grupos.find((g) => (g.categoria ?? 'pendente') === aberta)) || null} onCategorizar={onCategorizar} onFechar={() => setAberta(null)} />
      </>
    )
  }
  return (
    <Page title="Fatura do cartão" pai="/inicio" acao={<BotaoImportar onImportado={abrir} />}>
      <ListaBancos escolhido={banco} onEscolher={escolherBanco} />
      {conteudo()}
    </Page>
  )
}
