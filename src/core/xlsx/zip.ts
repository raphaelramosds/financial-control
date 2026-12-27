import { deflateSync } from 'fflate'

/** Gerador mínimo de arquivos ZIP (deflate), suficiente para montar um .xlsx. */

const TABELA_CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()

export function crc32(dados: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < dados.length; i++) c = TABELA_CRC[(c ^ dados[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** Data/hora no formato do MS-DOS usado pelo ZIP. */
function dataDos(d: Date): { hora: number; data: number } {
  return {
    hora: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
    data: ((Math.max(d.getFullYear(), 1980) - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  }
}

/** Cabeçalho de tamanho fixo; cada campo é [posição, valor, bytes], em little-endian. */
function cabecalho(tamanho: number, campos: [posicao: number, valor: number, bytes: 2 | 4][]): Uint8Array {
  const b = new Uint8Array(tamanho)
  const v = new DataView(b.buffer)
  for (const [posicao, valor, bytes] of campos) {
    if (bytes === 2) v.setUint16(posicao, valor, true)
    else v.setUint32(posicao, valor, true)
  }
  return b
}

function juntar(partes: Uint8Array[]): Uint8Array {
  const r = new Uint8Array(partes.reduce((s, p) => s + p.length, 0))
  let posicao = 0
  for (const p of partes) {
    r.set(p, posicao)
    posicao += p.length
  }
  return r
}

export function criarZip(arquivos: { nome: string; conteudo: string | Uint8Array }[], quando = new Date()): Uint8Array {
  const { hora, data } = dataDos(quando)
  const utf8 = new TextEncoder()
  const locais: Uint8Array[] = []
  const central: Uint8Array[] = []
  let deslocamento = 0

  for (const a of arquivos) {
    const nome = utf8.encode(a.nome)
    const bruto = typeof a.conteudo === 'string' ? utf8.encode(a.conteudo) : a.conteudo
    const comprimido = deflateSync(bruto) // sem cabeçalho zlib, como o ZIP pede
    const crc = crc32(bruto)

    const local = cabecalho(30, [
      [0, 0x04034b50, 4],
      [4, 20, 2], // versão necessária
      [6, 0x0800, 2], // nomes em UTF-8
      [8, 8, 2], // deflate
      [10, hora, 2],
      [12, data, 2],
      [14, crc, 4],
      [18, comprimido.length, 4],
      [22, bruto.length, 4],
      [26, nome.length, 2]
    ])
    locais.push(local, nome, comprimido)

    const cab = cabecalho(46, [
      [0, 0x02014b50, 4],
      [4, 20, 2], // versão que criou
      [6, 20, 2],
      [8, 0x0800, 2],
      [10, 8, 2],
      [12, hora, 2],
      [14, data, 2],
      [16, crc, 4],
      [20, comprimido.length, 4],
      [24, bruto.length, 4],
      [28, nome.length, 2],
      [42, deslocamento, 4]
    ])
    central.push(cab, nome)

    deslocamento += local.length + nome.length + comprimido.length
  }

  const fim = cabecalho(22, [
    [0, 0x06054b50, 4],
    [8, arquivos.length, 2],
    [10, arquivos.length, 2],
    [12, central.reduce((s, b) => s + b.length, 0), 4],
    [16, deslocamento, 4]
  ])
  return juntar([...locais, ...central, fim])
}
