import { linhasDoPdf } from '@shared/pdf'

/** Só é carregado ao abrir o primeiro PDF. */
async function carregarPdfjs() {
  // com o leitor já na página, o pdf.js não cria um worker, que não abriria a partir do arquivo local do desktop
  const [pdfjs, leitor] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    // @ts-expect-error o pacote não traz os tipos deste arquivo, que só é entregue ao próprio pdf.js
    import('pdfjs-dist/legacy/build/pdf.worker.mjs')
  ])
  Object.assign(globalThis, { pdfjsWorker: leitor })
  return pdfjs
}

async function textoDoPdf(nome: string, data: Uint8Array): Promise<string> {
  const pdfjs = await carregarPdfjs()
  const tarefa = pdfjs.getDocument({ data, verbosity: pdfjs.VerbosityLevel.ERRORS })
  try {
    const pdf = await tarefa.promise
    const linhas: string[] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const { items } = await (await pdf.getPage(n)).getTextContent()
      linhas.push(...linhasDoPdf(items.flatMap((i) => ('str' in i ? { texto: i.str, x: i.transform[4], y: i.transform[5], largura: i.width, altura: i.height } : []))))
    }
    return linhas.join('\n')
  } catch (e) {
    const comSenha = e instanceof Error && e.name === 'PasswordException'
    throw new Error(comSenha ? `"${nome}" tem senha. Salve uma cópia sem senha e importe-a.` : `Não foi possível abrir "${nome}". O PDF pode estar danificado.`)
  } finally {
    await tarefa.destroy()
  }
}

/** O texto do extrato, seja CSV ou PDF. */
export async function textoDoArquivo(arquivo: File): Promise<string> {
  const ehPdf = (await arquivo.slice(0, 5).text()) === '%PDF-'
  return ehPdf ? textoDoPdf(arquivo.name, new Uint8Array(await arquivo.arrayBuffer())) : arquivo.text()
}
