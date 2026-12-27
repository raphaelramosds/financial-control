// Gera resources/demo.db: um banco do Controle Financeiro com dados fictícios, só para demonstração.
// Uso: pnpm demo                (semente padrão; sempre gera os mesmos dados)
//      pnpm demo -- --semente 7 (outra variação)
// Para abrir no app: Configurações → Restaurar backup… → resources/demo.db
import Database from 'better-sqlite3'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..')
const pastaMigracoes = join(raiz, 'src/core/db/migrations')
const destino = join(raiz, 'resources/demo.db')
const MESES_DE_HISTORICO = 14

// ---- aleatoriedade reproduzível (mulberry32) ---------------------------------------
const argSemente = process.argv.indexOf('--semente')
let estado = argSemente > 0 ? Number(process.argv[argSemente + 1]) : 2026
if (!Number.isFinite(estado)) throw new Error('Semente inválida')
function aleatorio() {
  estado = (estado + 0x6d2b79f5) | 0
  let t = estado
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
/** Valor aleatório em centavos entre min e max reais. */
const reais = (min, max) => Math.round((min + aleatorio() * (max - min)) * 100)
/** Arredonda centavos para múltiplos de `passo` reais (valores "redondos", como aportes). */
const redondo = (cents, passo) => Math.round(cents / (passo * 100)) * passo * 100

// ---- meses: do mais antigo até o mês anterior ao atual -----------------------------
function ultimosMeses(qtd) {
  const hoje = new Date()
  const meses = []
  for (let i = qtd; i >= 1; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1)
    meses.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return meses
}

// ---- mesmo processo de migração do app (src/core/db/index.ts) ----------------------
function aplicarMigracoes(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS _migracoes (tag TEXT PRIMARY KEY, aplicada_em TEXT NOT NULL DEFAULT (datetime('now')))`)
  const { entries } = JSON.parse(readFileSync(join(pastaMigracoes, 'meta/_journal.json'), 'utf8'))
  for (const { tag } of [...entries].sort((a, b) => a.idx - b.idx)) {
    const sql = readFileSync(join(pastaMigracoes, `${tag}.sql`), 'utf8')
    db.transaction(() => {
      for (const stmt of sql.split('--> statement-breakpoint')) if (stmt.trim()) db.exec(stmt)
      db.prepare('INSERT INTO _migracoes (tag) VALUES (?)').run(tag)
    })()
  }
}

// ---- geração -------------------------------------------------------------------------
if (existsSync(destino)) rmSync(destino)
const db = new Database(destino)
db.pragma('foreign_keys = ON')
aplicarMigracoes(db)

const inserir = (tabela, linha) => {
  const colunas = Object.keys(linha)
  const r = db.prepare(`INSERT INTO ${tabela} (${colunas.join(', ')}) VALUES (${colunas.map(() => '?').join(', ')})`).run(...Object.values(linha))
  return Number(r.lastInsertRowid)
}

db.transaction(() => {
  // categorias padrão (as mesmas que o app cria)
  const assinatura = inserir('categoria', { nome: 'Assinatura', tipo: 'assinatura' })
  const aVista = inserir('categoria', { nome: 'À vista', tipo: 'a_vista' })
  const aPrazo = inserir('categoria', { nome: 'A prazo', tipo: 'a_prazo' })

  // bancos (cor null = automática: cor da marca)
  const bancos = Object.fromEntries(
    ['Nubank', 'Mercado Pago', 'Caixa Econômica', 'Banco do Brasil', 'Inter'].map((nome) => [nome, inserir('banco', { nome, ativo: 1, cor: null })])
  )

  // economias (destino padrão: caixinha)
  const cx = (banco, nome, extra) =>
    inserir('economia', { banco_id: bancos[banco], nome, percentual_cdi: 100, observacoes: '', incluir_transporte: 0, valor_fixo: null, ...extra })
  const faturaCartao = cx('Mercado Pago', 'Fatura cartão', { incluir_transporte: 1, percentual_cdi: 120, observacoes: 'Separar o valor da fatura assim que o salário cair.' })
  const contasAVista = cx('Mercado Pago', 'Contas à vista', { percentual_cdi: 120, destino: 'conta' })
  cx('Nubank', 'Reserva de emergência', { valor_fixo: redondo(reais(400, 900), 50), observacoes: 'Meta: 6 meses de custo fixo.' })
  cx('Nubank', 'Viagem', { valor_fixo: redondo(reais(150, 400), 50), observacoes: 'Férias de julho.' })
  cx('Inter', 'IPTU', { valor_fixo: redondo(reais(120, 250), 10), percentual_cdi: 105 })
  cx('Nubank', 'Aposentadoria', { valor_fixo: redondo(reais(200, 600), 50) })
  cx('Caixa Econômica', 'Manutenção do carro', { valor_fixo: 0, observacoes: 'Começar a guardar no próximo semestre.' })

  // contas fixas (a economia indicada paga a conta e soma o valor dela)
  const contas = [
    ['Streaming de vídeo', assinatura, reais(25, 55), faturaCartao],
    ['Streaming de música', assinatura, reais(12, 25), faturaCartao],
    ['Armazenamento em nuvem', assinatura, reais(5, 15), faturaCartao],
    ['Plano de celular', assinatura, reais(40, 90), faturaCartao],
    ['Academia', assinatura, reais(80, 150), faturaCartao],
    ['Aluguel', aVista, reais(1100, 1900), contasAVista],
    ['Condomínio', aVista, reais(300, 600), contasAVista],
    ['Energia elétrica', aVista, reais(120, 260), contasAVista],
    ['Internet', aVista, reais(90, 130), contasAVista],
    ['Plano de saúde', aVista, reais(250, 550)]
  ]
  for (const [i, [descricao, categoria, valor, economia]] of contas.entries()) {
    inserir('conta_fixa', { descricao, categoria_id: categoria, valor, economia_destino_id: economia ?? null, dia_vencimento: ((i * 7) % 28) + 1 })
  }

  // contas a prazo: valor total, número de parcelas e mês da primeira
  const hoje = new Date()
  for (const [descricao, valor, parcelas, mesesAtras, economia] of [
    ['Notebook', 420000, 12, 4, faturaCartao],
    ['Geladeira', 298000, 10, 1, null]
  ]) {
    const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - mesesAtras, 1)
    const mes_inicio = `${inicio.getFullYear()}-${String(inicio.getMonth() + 1).padStart(2, '0')}`
    inserir('conta_fixa', { descricao, categoria_id: aPrazo, valor, economia_destino_id: economia, parcelas, mes_inicio, dia_vencimento: 10 })
  }

  // receitas fixas
  inserir('receita_fixa', { descricao: 'Salário', valor: redondo(reais(5200, 8500), 10) })
  inserir('receita_fixa', { descricao: 'Freelance', valor: redondo(reais(600, 1500), 50) })
  inserir('receita_fixa', { descricao: 'Vale-alimentação', valor: redondo(reais(500, 900), 10) })

  const meses = ultimosMeses(MESES_DE_HISTORICO)

  // transporte por aplicativo (alguns meses sem um dos apps)
  for (const mes of meses) {
    const uber = aleatorio() < 0.15 ? 0 : reais(30, 260)
    const noventaENove = aleatorio() < 0.1 ? 0 : reais(60, 420)
    inserir('transporte_mes', { mes, app: 'Uber', valor: uber })
    inserir('transporte_mes', { mes, app: '99', valor: noventaENove })
  }

  // saldos de fechamento: passeio aleatório por banco, com tendência de leve alta
  const saldoInicial = { Nubank: reais(6000, 12000), 'Mercado Pago': reais(300, 1500), 'Caixa Econômica': reais(1000, 6000), 'Banco do Brasil': reais(0, 800), Inter: reais(500, 3000) }
  const saldo = { ...saldoInicial }
  for (const mes of meses) {
    for (const [nome, id] of Object.entries(bancos)) {
      const variacao = (aleatorio() - 0.42) * Math.max(60000, saldo[nome] * 0.12)
      saldo[nome] = Math.max(0, Math.round(saldo[nome] + variacao))
      inserir('saldo_bancario', { banco_id: id, mes, saldo: saldo[nome] })
    }
  }

  inserir('config', { chave: 'multiplicadorReserva', valor: JSON.stringify(6) })
})()

db.exec('VACUUM')
const total = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n
console.log(
  `resources/demo.db gerado (semente ${argSemente > 0 ? process.argv[argSemente + 1] : 2026}): ` +
    ['banco', 'economia', 'conta_fixa', 'receita_fixa', 'transporte_mes', 'saldo_bancario'].map((t) => `${t}=${total(t)}`).join(', ')
)
db.close()
