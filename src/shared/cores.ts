/** Cores dos bancos e dos gráficos de despesas. Nos bancos, a cor salva pelo usuário tem prioridade; sem ela, usa-se a cor automática. */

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

export const VERMELHO = '#d93025'
/** Tons das despesas nos gráficos empilhados, do mais escuro ao mais claro. */
export const TONS_DESPESA = ['#7f0d0d', '#ad1c15', '#d93025', '#ef7b70', '#f6aea9', '#fad2cf']

/** Tom da série `i` de `n`: com poucas séries, pula tons para que elas se distingam bem; com séries demais, os tons se repetem. */
export function tomDespesa(i: number, n: number): string {
  const total = TONS_DESPESA.length
  if (n === 1) return VERMELHO
  return TONS_DESPESA[n >= total ? i % total : Math.round((i * (total - 2)) / (n - 1))]
}

/** Tom de cada aplicativo de transporte. Depende da lista completa de apps, então não muda com o filtro de período. */
export const corDoApp = (app: string, apps: string[]): string => tomDespesa(apps.length - 1 - apps.indexOf(app), apps.length)
