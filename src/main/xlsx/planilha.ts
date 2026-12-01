/**
 * Gerador de planilhas .xlsx (Office Open XML) com estilos e gráficos nativos do Excel.
 * Cobre só o que a exportação do app usa: texto, números, fórmulas com valor em cache,
 * células mescladas, larguras de coluna e gráficos de colunas, barras, linha e pizza
 * ligados a intervalos da própria aba.
 */
import { criarZip } from './zip'

export type Estilo =
  | 'titulo'
  | 'subtitulo'
  | 'nota'
  | 'cabecalho'
  | 'cabecalhoDireita'
  | 'texto'
  | 'moeda'
  | 'numero'
  | 'totalTexto'
  | 'totalMoeda'
  | 'destaqueMoeda'

/** Fórmula com o valor já calculado (o Excel mostra o cache até recalcular). */
export interface Formula {
  formula: string
  valor: number
}

export type Valor = string | number | Formula | null

export interface Celula {
  valor: Valor
  estilo?: Estilo
}

/** Intervalo de células, com índices a partir de 0 e limites inclusivos. */
export interface Faixa {
  linha1: number
  col1: number
  linha2: number
  col2: number
}

export interface SerieGrafico {
  /** Célula com o nome da série (aparece na legenda). */
  nome: Faixa
  valores: Faixa
  cor?: string
  /** Cor de cada ponto (ex.: cada barra na cor do seu banco). */
  coresPontos?: string[]
}

export interface Grafico {
  tipo: 'colunas' | 'barras' | 'linha' | 'pizza'
  titulo: string
  empilhado?: boolean
  /** Mostra o valor (ou a porcentagem, na pizza) junto de cada ponto. */
  rotulos?: boolean
  legenda?: boolean
  categorias: Faixa
  series: SerieGrafico[]
  /** Canto superior esquerdo e tamanho, em células. */
  posicao: { linha: number; col: number; largura: number; altura: number }
}

export class Aba {
  readonly celulas = new Map<number, Map<number, Celula>>()
  readonly larguras = new Map<number, number>()
  readonly alturas = new Map<number, number>()
  readonly mesclas: Faixa[] = []
  readonly graficos: Grafico[] = []

  constructor(readonly nome: string) {}

  set(linha: number, col: number, valor: Valor, estilo?: Estilo): void {
    let l = this.celulas.get(linha)
    if (!l) this.celulas.set(linha, (l = new Map()))
    l.set(col, { valor, estilo })
  }

  get(linha: number, col: number): Celula | undefined {
    return this.celulas.get(linha)?.get(col)
  }

  largura(col: number, caracteres: number): void {
    this.larguras.set(col, caracteres)
  }

  mesclar(f: Faixa): void {
    this.mesclas.push(f)
  }

  grafico(g: Grafico): void {
    this.graficos.push(g)
  }
}

// ---- referências ---------------------------------------------------------------

export function letraColuna(col: number): string {
  let s = ''
  for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
  return s
}

export function refCelula(linha: number, col: number, absoluta = false): string {
  const d = absoluta ? '$' : ''
  return `${d}${letraColuna(col)}${d}${linha + 1}`
}

export function refFaixa(f: Faixa, absoluta = false): string {
  const a = refCelula(f.linha1, f.col1, absoluta)
  const b = refCelula(f.linha2, f.col2, absoluta)
  return a === b ? a : `${a}:${b}`
}

const refAba = (aba: Aba, f: Faixa) => `'${aba.nome.replace(/'/g, "''")}'!${refFaixa(f, true)}`

// ---- XML ----------------------------------------------------------------------

const esc = (s: string) =>
  s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const NS_MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const NS_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const NS_PKG_REL = 'http://schemas.openxmlformats.org/package/2006/relationships'
const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const NS_C = 'http://schemas.openxmlformats.org/drawingml/2006/chart'
const NS_XDR = 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing'
const TIPO_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

export const FORMATO_MOEDA = '"R$" #,##0.00;[Red]-"R$" #,##0.00'
const FORMATO_MOEDA_EIXO = '"R$" #,##0'

const COR_PRIMARIA = '188038'
const COR_TEXTO = '334155'
const COR_MUDO = '64748B'
const COR_GRADE = 'E2E8F0'

/** Índice de cada estilo em cellXfs (ver estilosXml). */
const XF: Record<Estilo, number> = {
  titulo: 1,
  subtitulo: 2,
  nota: 3,
  cabecalho: 4,
  cabecalhoDireita: 5,
  texto: 6,
  moeda: 7,
  numero: 8,
  totalTexto: 9,
  totalMoeda: 10,
  destaqueMoeda: 11
}

function estilosXml(): string {
  return `${XML}<styleSheet xmlns="${NS_MAIN}">
<numFmts count="1"><numFmt numFmtId="164" formatCode="${esc(FORMATO_MOEDA)}"/></numFmts>
<fonts count="7">
<font><sz val="11"/><color rgb="FF${COR_TEXTO}"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="18"/><color rgb="FF${COR_PRIMARIA}"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="13"/><color rgb="FF0F172A"/><name val="Calibri"/><family val="2"/></font>
<font><i/><sz val="9"/><color rgb="FF${COR_MUDO}"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/><family val="2"/></font>
<font><b/><sz val="14"/><color rgb="FF0F172A"/><name val="Calibri"/><family val="2"/></font>
</fonts>
<fills count="4">
<fill><patternFill patternType="none"/></fill>
<fill><patternFill patternType="gray125"/></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FF${COR_PRIMARIA}"/><bgColor indexed="64"/></patternFill></fill>
<fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/><bgColor indexed="64"/></patternFill></fill>
</fills>
<borders count="2">
<border><left/><right/><top/><bottom/><diagonal/></border>
<border><left/><right/><top/><bottom style="thin"><color rgb="FF${COR_GRADE}"/></bottom><diagonal/></border>
</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="12">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>
<xf numFmtId="0" fontId="4" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"><alignment vertical="center"/></xf>
<xf numFmtId="0" fontId="4" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>
<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="right"/></xf>
<xf numFmtId="0" fontId="5" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="5" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/>
<xf numFmtId="164" fontId="6" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`
}

const numero = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 1e6) / 1e6) : '0')

function celulaXml(ref: string, c: Celula): string {
  const s = c.estilo ? ` s="${XF[c.estilo]}"` : ''
  const v = c.valor
  if (v === null) return `<c r="${ref}"${s}/>`
  if (typeof v === 'number') return `<c r="${ref}"${s}><v>${numero(v)}</v></c>`
  if (typeof v === 'string') return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`
  return `<c r="${ref}"${s}><f>${esc(v.formula)}</f><v>${numero(v.valor)}</v></c>`
}

function abaXml(aba: Aba, temDesenho: boolean): string {
  const linhas = [...aba.celulas.keys()].sort((a, b) => a - b)
  const sheetData = linhas
    .map((l) => {
      const cols = [...aba.celulas.get(l)!.entries()].sort(([a], [b]) => a - b)
      const altura = aba.alturas.get(l)
      const ht = altura ? ` ht="${altura}" customHeight="1"` : ''
      return `<row r="${l + 1}"${ht}>${cols.map(([c, cel]) => celulaXml(refCelula(l, c), cel)).join('')}</row>`
    })
    .join('')
  const cols = [...aba.larguras.entries()].sort(([a], [b]) => a - b)
  const colsXml = cols.length
    ? `<cols>${cols.map(([c, w]) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
    : ''
  const mesclas = aba.mesclas.length
    ? `<mergeCells count="${aba.mesclas.length}">${aba.mesclas.map((f) => `<mergeCell ref="${refFaixa(f)}"/>`).join('')}</mergeCells>`
    : ''
  return `${XML}<worksheet xmlns="${NS_MAIN}" xmlns:r="${NS_REL}">
<sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
${colsXml}<sheetData>${sheetData}</sheetData>${mesclas}
<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/>${temDesenho ? '<drawing r:id="rId1"/>' : ''}
</worksheet>`
}

// ---- gráficos -----------------------------------------------------------------

function celulasDaFaixa(aba: Aba, f: Faixa): (Celula | undefined)[] {
  const r: (Celula | undefined)[] = []
  for (let l = f.linha1; l <= f.linha2; l++) for (let c = f.col1; c <= f.col2; c++) r.push(aba.get(l, c))
  return r
}

function valorNumerico(c: Celula | undefined): number | null {
  const v = c?.valor
  if (typeof v === 'number') return v
  if (v && typeof v === 'object') return v.valor
  return null
}

function valorTexto(c: Celula | undefined): string {
  const v = c?.valor
  if (v === null || v === undefined) return ''
  if (typeof v === 'object') return String(v.valor)
  return String(v)
}

const cor = (hex: string) => `<a:solidFill><a:srgbClr val="${hex.replace('#', '').toUpperCase()}"/></a:solidFill>`

function strRef(aba: Aba, f: Faixa): string {
  const pts = celulasDaFaixa(aba, f)
  return `<c:strRef><c:f>${esc(refAba(aba, f))}</c:f><c:strCache><c:ptCount val="${pts.length}"/>${pts
    .map((c, i) => `<c:pt idx="${i}"><c:v>${esc(valorTexto(c))}</c:v></c:pt>`)
    .join('')}</c:strCache></c:strRef>`
}

function numRef(aba: Aba, f: Faixa): string {
  const pts = celulasDaFaixa(aba, f)
  return `<c:numRef><c:f>${esc(refAba(aba, f))}</c:f><c:numCache><c:formatCode>${esc(FORMATO_MOEDA)}</c:formatCode><c:ptCount val="${pts.length}"/>${pts
    .map((c, i) => {
      const n = valorNumerico(c)
      return n === null ? '' : `<c:pt idx="${i}"><c:v>${numero(n)}</c:v></c:pt>`
    })
    .join('')}</c:numCache></c:numRef>`
}

const textoRico = (texto: string, tamanho: number, negrito: boolean) =>
  `<c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="${tamanho}" b="${negrito ? 1 : 0}">${cor(COR_TEXTO)}</a:defRPr></a:pPr><a:r><a:rPr lang="pt-BR" sz="${tamanho}" b="${negrito ? 1 : 0}">${cor('0F172A')}</a:rPr><a:t>${esc(texto)}</a:t></a:r></a:p></c:rich>`

const semBorda = '<a:ln><a:noFill/></a:ln>'

function rotulosXml(g: Grafico): string {
  if (!g.rotulos) return ''
  const pizza = g.tipo === 'pizza'
  const pos = pizza ? '<c:dLblPos val="bestFit"/>' : g.empilhado ? '' : g.tipo === 'linha' ? '<c:dLblPos val="t"/>' : '<c:dLblPos val="outEnd"/>'
  return `<c:dLbls>${pizza ? '<c:numFmt formatCode="0%" sourceLinked="0"/>' : `<c:numFmt formatCode="${esc(FORMATO_MOEDA)}" sourceLinked="0"/>`}<c:spPr><a:noFill/>${semBorda}</c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="800">${cor(COR_TEXTO)}</a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>${pos}<c:showLegendKey val="0"/><c:showVal val="${pizza ? 0 : 1}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="${pizza ? 1 : 0}"/><c:showBubbleSize val="0"/>${pizza ? '<c:showLeaderLines val="1"/>' : ''}</c:dLbls>`
}

function serieXml(aba: Aba, g: Grafico, s: SerieGrafico, i: number): string {
  const linha = g.tipo === 'linha'
  const pizza = g.tipo === 'pizza'
  const spPr = s.cor
    ? linha
      ? `<c:spPr><a:ln w="28575" cap="rnd">${cor(s.cor)}<a:round/></a:ln></c:spPr>`
      : `<c:spPr>${cor(s.cor)}</c:spPr>`
    : ''
  const pontos = (s.coresPontos ?? [])
    .map((c, j) =>
      pizza
        ? `<c:dPt><c:idx val="${j}"/><c:bubble3D val="0"/><c:spPr>${cor(c)}<a:ln w="12700">${cor('FFFFFF')}</a:ln></c:spPr></c:dPt>`
        : `<c:dPt><c:idx val="${j}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/><c:spPr>${cor(c)}</c:spPr></c:dPt>`
    )
    .join('')
  const marcador = linha
    ? `<c:marker><c:symbol val="circle"/><c:size val="6"/>${s.cor ? `<c:spPr>${cor(s.cor)}<a:ln>${cor(s.cor)}</a:ln></c:spPr>` : ''}</c:marker>`
    : ''
  return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx>${strRef(aba, s.nome)}</c:tx>${spPr}${
    linha || pizza ? '' : '<c:invertIfNegative val="0"/>'
  }${marcador}${pontos}${rotulosXml(g)}<c:cat>${strRef(aba, g.categorias)}</c:cat><c:val>${numRef(aba, s.valores)}</c:val>${linha ? '<c:smooth val="0"/>' : ''}</c:ser>`
}

const txPrEixo = `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900">${cor(COR_MUDO)}</a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>`

function eixosXml(g: Grafico): string {
  const horizontal = g.tipo === 'barras'
  const catAx = `<c:catAx><c:axId val="1001"/><c:scaling><c:orientation val="${horizontal ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${horizontal ? 'l' : 'b'}"/><c:numFmt formatCode="General" sourceLinked="1"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:spPr><a:ln w="9525">${cor(COR_GRADE)}</a:ln></c:spPr>${txPrEixo}<c:crossAx val="1002"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>`
  const valAx = `<c:valAx><c:axId val="1002"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="${horizontal ? 'b' : 'l'}"/><c:majorGridlines><c:spPr><a:ln w="6350">${cor(COR_GRADE)}</a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="${esc(FORMATO_MOEDA_EIXO)}" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:spPr>${semBorda}</c:spPr>${txPrEixo}<c:crossAx val="1001"/><c:crosses val="${horizontal ? 'max' : 'autoZero'}"/><c:crossBetween val="between"/></c:valAx>`
  return catAx + valAx
}

function graficoXml(aba: Aba, g: Grafico): string {
  const series = g.series.map((s, i) => serieXml(aba, g, s, i)).join('')
  const eixos = '<c:axId val="1001"/><c:axId val="1002"/>'
  let plot: string
  if (g.tipo === 'pizza') {
    plot = `<c:pieChart><c:varyColors val="1"/>${series}<c:firstSliceAng val="0"/></c:pieChart>`
  } else if (g.tipo === 'linha') {
    plot = `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${series}<c:marker val="1"/>${eixos}</c:lineChart>${eixosXml(g)}`
  } else {
    const agrupamento = g.empilhado ? 'stacked' : 'clustered'
    plot = `<c:barChart><c:barDir val="${g.tipo === 'barras' ? 'bar' : 'col'}"/><c:grouping val="${agrupamento}"/><c:varyColors val="0"/>${series}<c:gapWidth val="${g.tipo === 'barras' ? 40 : 60}"/>${
      g.empilhado ? '<c:overlap val="100"/>' : ''
    }${eixos}</c:barChart>${eixosXml(g)}`
  }
  const legenda =
    g.legenda === false
      ? ''
      : `<c:legend><c:legendPos val="${g.tipo === 'pizza' ? 'r' : 'b'}"/><c:overlay val="0"/><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900">${cor(COR_TEXTO)}</a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr></c:legend>`
  return `${XML}<c:chartSpace xmlns:c="${NS_C}" xmlns:a="${NS_A}" xmlns:r="${NS_REL}"><c:lang val="pt-BR"/><c:roundedCorners val="0"/><c:chart><c:title><c:tx>${textoRico(
    g.titulo,
    1200,
    true
  )}</c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${plot}<c:spPr><a:noFill/>${semBorda}</c:spPr></c:plotArea>${legenda}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525">${cor(
    COR_GRADE
  )}</a:ln></c:spPr><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="900"><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr><c:printSettings><c:headerFooter/><c:pageMargins b="0.75" l="0.7" r="0.7" t="0.75" header="0.3" footer="0.3"/><c:pageSetup/></c:printSettings></c:chartSpace>`
}

function desenhoXml(aba: Aba): string {
  const ancoras = aba.graficos
    .map((g, i) => {
      const p = g.posicao
      return `<xdr:twoCellAnchor editAs="oneCell"><xdr:from><xdr:col>${p.col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${p.linha}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>${
        p.col + p.largura
      }</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${p.linha + p.altura}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${
        i + 2
      }" name="${esc(g.titulo)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${NS_C}"><c:chart xmlns:c="${NS_C}" r:id="rId${
        i + 1
      }"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`
    })
    .join('')
  return `${XML}<xdr:wsDr xmlns:xdr="${NS_XDR}" xmlns:a="${NS_A}" xmlns:r="${NS_REL}">${ancoras}</xdr:wsDr>`
}

const rels = (itens: { id: string; tipo: string; alvo: string }[]) =>
  `${XML}<Relationships xmlns="${NS_PKG_REL}">${itens
    .map((r) => `<Relationship Id="${r.id}" Type="${TIPO_REL}/${r.tipo}" Target="${r.alvo}"/>`)
    .join('')}</Relationships>`

/** Monta o arquivo .xlsx com as abas na ordem dada. */
export function gerarXlsx(abas: Aba[], opcoes: { titulo?: string; autor?: string; quando?: Date } = {}): Buffer {
  const quando = opcoes.quando ?? new Date()
  const arquivos: { nome: string; conteudo: string }[] = []
  const overrides: string[] = [
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>',
    '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>'
  ]

  let numGrafico = 0
  let numDesenho = 0
  abas.forEach((aba, i) => {
    const n = i + 1
    const temDesenho = aba.graficos.length > 0
    arquivos.push({ nome: `xl/worksheets/sheet${n}.xml`, conteudo: abaXml(aba, temDesenho) })
    overrides.push(`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
    if (!temDesenho) return
    const d = ++numDesenho
    arquivos.push({ nome: `xl/worksheets/_rels/sheet${n}.xml.rels`, conteudo: rels([{ id: 'rId1', tipo: 'drawing', alvo: `../drawings/drawing${d}.xml` }]) })
    arquivos.push({ nome: `xl/drawings/drawing${d}.xml`, conteudo: desenhoXml(aba) })
    overrides.push(`<Override PartName="/xl/drawings/drawing${d}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`)
    const relsDesenho = aba.graficos.map((g, j) => {
      const c = ++numGrafico
      arquivos.push({ nome: `xl/charts/chart${c}.xml`, conteudo: graficoXml(aba, g) })
      overrides.push(`<Override PartName="/xl/charts/chart${c}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`)
      return { id: `rId${j + 1}`, tipo: 'chart', alvo: `../charts/chart${c}.xml` }
    })
    arquivos.push({ nome: `xl/drawings/_rels/drawing${d}.xml.rels`, conteudo: rels(relsDesenho) })
  })

  const workbook = `${XML}<workbook xmlns="${NS_MAIN}" xmlns:r="${NS_REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${abas
    .map((a, i) => `<sheet name="${esc(a.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
    .join('')}</sheets><calcPr calcId="191029"/></workbook>`
  const relsWorkbook = rels([
    ...abas.map((_, i) => ({ id: `rId${i + 1}`, tipo: 'worksheet', alvo: `worksheets/sheet${i + 1}.xml` })),
    { id: `rId${abas.length + 1}`, tipo: 'styles', alvo: 'styles.xml' }
  ])
  const iso = quando.toISOString().replace(/\.\d{3}Z$/, 'Z')
  const core = `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(
    opcoes.titulo ?? ''
  )}</dc:title><dc:creator>${esc(opcoes.autor ?? '')}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>`
  const app = `${XML}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>${esc(opcoes.autor ?? 'Microsoft Excel')}</Application></Properties>`
  const tipos = `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${overrides.join('')}</Types>`

  return criarZip(
    [
      { nome: '[Content_Types].xml', conteudo: tipos },
      {
        nome: '_rels/.rels',
        conteudo: `${XML}<Relationships xmlns="${NS_PKG_REL}"><Relationship Id="rId1" Type="${TIPO_REL}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${TIPO_REL}/extended-properties" Target="docProps/app.xml"/></Relationships>`
      },
      { nome: 'docProps/core.xml', conteudo: core },
      { nome: 'docProps/app.xml', conteudo: app },
      { nome: 'xl/workbook.xml', conteudo: workbook },
      { nome: 'xl/_rels/workbook.xml.rels', conteudo: relsWorkbook },
      { nome: 'xl/styles.xml', conteudo: estilosXml() },
      ...arquivos
    ],
    quando
  )
}
