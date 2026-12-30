/** Monta as linhas de uma página de PDF a partir dos trechos de texto e das posições deles. Função pura: quem abre o arquivo é src/renderer/src/lib/pdf.ts. */
export interface TrechoPdf {
  texto: string
  x: number
  /** Cresce para cima, como no PDF. */
  y: number
  largura: number
  altura: number
}

/** Diferença de altura, em pontos, entre trechos da mesma linha com letras de tamanhos diferentes. */
const MESMA_LINHA = 2

/** Uma linha de texto por linha da página, de cima para baixo. Colunas e espaços largos viram um tab. */
export function linhasDoPdf(trechos: TrechoPdf[]): string[] {
  const linhas: TrechoPdf[][] = []
  for (const t of trechos.filter((x) => x.texto.trim()).sort((a, b) => b.y - a.y)) {
    const linha = linhas.at(-1)
    if (linha && linha[0].y - t.y <= MESMA_LINHA) linha.push(t)
    else linhas.push([t])
  }
  return linhas.map((linha) => {
    let texto = ''
    let fim = 0
    for (const t of linha.sort((a, b) => a.x - b.x)) {
      const vao = (t.x - fim) / t.altura
      // um espaço comum tem cerca de 0,3 da altura da letra
      texto += (texto === '' ? '' : vao > 0.4 ? '\t' : vao > 0.1 ? ' ' : '') + t.texto
      fim = t.x + t.largura
    }
    return texto.trim()
  })
}
