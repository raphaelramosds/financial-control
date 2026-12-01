/** Cores dos bancos. A cor salva pelo usuário tem prioridade; sem ela, usa-se a cor automática. */

export const COR_REGEX = /^#[0-9a-fA-F]{6}$/

/** Cores de marca dos bancos mais comuns (casadas pelo nome, sem acentos e sem diferenciar maiúsculas). */
const CORES_MARCA: [RegExp, string][] = [
  [/nubank|\bnu\b/, '#820ad1'],
  [/mercado ?pago/, '#00b1ea'],
  [/caixa/, '#005ca9'],
  [/banco do brasil|\bbb\b/, '#f9dd16'],
  [/itau/, '#ec7000'],
  [/bradesco/, '#cc092f'],
  [/santander/, '#ec0000'],
  [/\binter\b/, '#ff7a00'],
  [/\bc6\b/, '#242424'],
  [/picpay/, '#21c25e'],
  [/btg/, '#0b2c5f'],
  [/sicredi/, '#3fa110'],
  [/sicoob/, '#003641']
]

/** Cores sugeridas no formulário do banco. */
export const CORES_SUGERIDAS = ['#820ad1', '#00b1ea', '#005ca9', '#f9dd16', '#ec7000', '#cc092f', '#21c25e', '#0b2c5f', '#5f6368', '#f538a0']

/** Cores automáticas para bancos sem cor de marca (nenhuma igual às cores de marca, para não confundir). */
export const CORES_AUTOMATICAS = ['#12b5cb', '#f538a0', '#5f6368', '#a142f4', '#00897b', '#3949ab', '#8d6e63', '#c0ca33']

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()

/** Cor automática: a da marca, se o nome for de um banco conhecido; senão uma cor estável derivada do nome. */
export function corAutomaticaBanco(nome: string): string {
  const n = normalizar(nome)
  for (const [re, cor] of CORES_MARCA) if (re.test(n)) return cor
  let h = 0
  for (const ch of n) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CORES_AUTOMATICAS[h % CORES_AUTOMATICAS.length]
}

export function corDoBanco(banco: { nome: string; cor: string | null }): string {
  return banco.cor && COR_REGEX.test(banco.cor) ? banco.cor : corAutomaticaBanco(banco.nome)
}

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
