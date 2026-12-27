// Gera os ícones do app a partir de build/icon.svg usando o Chromium do Electron.
// Uso: pnpm icon
//   build/icon.png      1024x1024 (electron-builder)
//   build/icon.ico      16..256 px (instalador e executável Windows)
//   resources/icon.png  512x512 (ícone da janela)
//   src/web/public/     ícones do app instalado pela web
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const raiz = path.join(__dirname, '..')
const svg = fs.readFileSync(path.join(raiz, 'build', 'icon.svg'), 'utf8')
const TAMANHOS_ICO = [16, 24, 32, 48, 64, 128, 256]

/** Monta um .ico com as imagens em PNG (formato aceito desde o Windows Vista). */
function montarIco(pngs) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2) // tipo: ícone
  header.writeUInt16LE(pngs.length, 4)
  const entradas = []
  let offset = 6 + 16 * pngs.length
  for (const { tamanho, dados } of pngs) {
    const e = Buffer.alloc(16)
    e.writeUInt8(tamanho >= 256 ? 0 : tamanho, 0)
    e.writeUInt8(tamanho >= 256 ? 0 : tamanho, 1)
    e.writeUInt8(0, 2) // paleta
    e.writeUInt8(0, 3)
    e.writeUInt16LE(1, 4) // planos
    e.writeUInt16LE(32, 6) // bits por pixel
    e.writeUInt32LE(dados.length, 8)
    e.writeUInt32LE(offset, 12)
    offset += dados.length
    entradas.push(e)
  }
  return Buffer.concat([header, ...entradas, ...pngs.map((p) => p.dados)])
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } })
  await win.loadURL('data:text/html,<html><body></body></html>')
  const renderizar = (tamanho, fonte = svg) =>
    win.webContents.executeJavaScript(`new Promise((ok, erro) => {
      const img = new Image()
      img.onload = () => {
        const c = document.createElement('canvas')
        c.width = c.height = ${tamanho}
        const ctx = c.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(img, 0, 0, ${tamanho}, ${tamanho})
        ok(c.toDataURL('image/png').split(',')[1])
      }
      img.onerror = erro
      img.src = 'data:image/svg+xml;base64,${Buffer.from(fonte).toString('base64')}'
    })`)
  const png = async (tamanho, fonte) => Buffer.from(await renderizar(tamanho, fonte), 'base64')

  fs.mkdirSync(path.join(raiz, 'resources'), { recursive: true })
  fs.writeFileSync(path.join(raiz, 'build', 'icon.png'), await png(1024))
  fs.writeFileSync(path.join(raiz, 'resources', 'icon.png'), await png(512))
  const pngs = []
  for (const tamanho of TAMANHOS_ICO) pngs.push({ tamanho, dados: await png(tamanho) })
  fs.writeFileSync(path.join(raiz, 'build', 'icon.ico'), montarIco(pngs))

  // o Android e o iPhone recortam o ícone do seu jeito: para eles, o fundo vai até a borda
  const inteiro = svg.replaceAll('rx="232"', 'rx="0"')
  const web = path.join(raiz, 'src', 'web', 'public')
  fs.writeFileSync(path.join(web, 'icone-192.png'), await png(192))
  fs.writeFileSync(path.join(web, 'icone-512.png'), await png(512))
  fs.writeFileSync(path.join(web, 'icone-mascara-512.png'), await png(512, inteiro))
  fs.writeFileSync(path.join(web, 'icone-apple.png'), await png(180, inteiro))
  console.log('Ícones gerados em build/, resources/ e src/web/public/')
  app.exit(0)
})
