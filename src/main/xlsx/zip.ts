import { deflateRawSync } from 'node:zlib'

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

export function criarZip(arquivos: { nome: string; conteudo: string | Uint8Array }[], quando = new Date()): Buffer {
  const { hora, data } = dataDos(quando)
  const locais: Buffer[] = []
  const central: Buffer[] = []
  let deslocamento = 0

  for (const a of arquivos) {
    const nome = Buffer.from(a.nome, 'utf8')
    const bruto = typeof a.conteudo === 'string' ? Buffer.from(a.conteudo, 'utf8') : Buffer.from(a.conteudo)
    const comprimido = deflateRawSync(bruto)
    const crc = crc32(bruto)

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4) // versão necessária
    local.writeUInt16LE(0x0800, 6) // nomes em UTF-8
    local.writeUInt16LE(8, 8) // deflate
    local.writeUInt16LE(hora, 10)
    local.writeUInt16LE(data, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(comprimido.length, 18)
    local.writeUInt32LE(bruto.length, 22)
    local.writeUInt16LE(nome.length, 26)
    local.writeUInt16LE(0, 28)
    locais.push(local, nome, comprimido)

    const cab = Buffer.alloc(46)
    cab.writeUInt32LE(0x02014b50, 0)
    cab.writeUInt16LE(20, 4) // versão que criou
    cab.writeUInt16LE(20, 6)
    cab.writeUInt16LE(0x0800, 8)
    cab.writeUInt16LE(8, 10)
    cab.writeUInt16LE(hora, 12)
    cab.writeUInt16LE(data, 14)
    cab.writeUInt32LE(crc, 16)
    cab.writeUInt32LE(comprimido.length, 20)
    cab.writeUInt32LE(bruto.length, 24)
    cab.writeUInt16LE(nome.length, 28)
    cab.writeUInt32LE(deslocamento, 42)
    central.push(cab, nome)

    deslocamento += local.length + nome.length + comprimido.length
  }

  const tamanhoCentral = central.reduce((s, b) => s + b.length, 0)
  const fim = Buffer.alloc(22)
  fim.writeUInt32LE(0x06054b50, 0)
  fim.writeUInt16LE(arquivos.length, 8)
  fim.writeUInt16LE(arquivos.length, 10)
  fim.writeUInt32LE(tamanhoCentral, 12)
  fim.writeUInt32LE(deslocamento, 16)
  return Buffer.concat([...locais, ...central, fim])
}
