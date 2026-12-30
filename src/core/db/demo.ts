import type Database from 'better-sqlite3'

// Sem outros imports: scripts/gerar-demo.mjs carrega este arquivo direto no Node.

const MESES_DE_HISTORICO = 14
const MESES_DE_FATURA = 6
export const SEMENTE_PADRAO = 2026

type Linha = Record<string, string | number | null>

/** Mês 'YYYY-MM', `qtd` meses antes de `hoje`. */
function mesesAtrasDe(hoje: Date, qtd: number): string {
  const d = new Date(hoje.getFullYear(), hoje.getMonth() - qtd, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/**
 * Preenche um banco recém-criado, já com as migrações, com dados fictícios. São os do tour guiado e os de
 * resources/demo.db. A mesma semente gera sempre os mesmos valores; os meses acompanham a data de hoje.
 */
export function preencherDemo(sqlite: Database.Database, semente = SEMENTE_PADRAO): void {
  const hoje = new Date()

  // aleatoriedade reproduzível (mulberry32)
  let estado = semente
  function aleatorio() {
    estado = (estado + 0x6d2b79f5) | 0
    let t = estado
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  /** Valor aleatório em centavos entre min e max reais. */
  const reais = (min: number, max: number) => Math.round((min + aleatorio() * (max - min)) * 100)
  /** Arredonda centavos para múltiplos de `passo` reais (valores "redondos", como aportes). */
  const redondo = (cents: number, passo: number) => Math.round(cents / (passo * 100)) * passo * 100

  const inserir = (tabela: string, linha: Linha): number => {
    const colunas = Object.keys(linha)
    const r = sqlite.prepare(`INSERT INTO ${tabela} (${colunas.join(', ')}) VALUES (${colunas.map(() => '?').join(', ')})`).run(...Object.values(linha))
    return Number(r.lastInsertRowid)
  }

  sqlite.transaction(() => {
    // categorias padrão (as mesmas que o app cria, no lugar das que já existirem)
    sqlite.exec('DELETE FROM categoria')
    const assinatura = inserir('categoria', { nome: 'Assinatura', tipo: 'assinatura' })
    const aVista = inserir('categoria', { nome: 'À vista', tipo: 'a_vista' })
    const aPrazo = inserir('categoria', { nome: 'A prazo', tipo: 'a_prazo' })

    // bancos (cor null = automática: cor da marca)
    const bancos = Object.fromEntries(
      ['Nubank', 'Mercado Pago', 'Caixa Econômica', 'Banco do Brasil', 'Inter'].map((nome) => [nome, inserir('banco', { nome, ativo: 1, cor: null })])
    )

    // economias (destino padrão: caixinha)
    const cx = (banco: string, nome: string, extra: Linha) =>
      inserir('economia', { banco_id: bancos[banco], nome, percentual_cdi: 100, observacoes: '', incluir_transporte: 0, valor_fixo: null, ...extra })
    const faturaCartao = cx('Mercado Pago', 'Fatura cartão', { incluir_transporte: 1, percentual_cdi: 120, observacoes: 'Separar o valor da fatura assim que o salário cair.' })
    const contasAVista = cx('Mercado Pago', 'Contas à vista', { percentual_cdi: 120, destino: 'conta' })
    cx('Nubank', 'Reserva de emergência', { valor_fixo: redondo(reais(400, 900), 50), observacoes: 'Meta: 6 meses de custo fixo.' })
    cx('Nubank', 'Viagem', { valor_fixo: redondo(reais(150, 400), 50), observacoes: 'Férias de julho.' })
    cx('Inter', 'IPTU', { valor_fixo: redondo(reais(120, 250), 10), percentual_cdi: 105 })
    cx('Nubank', 'Aposentadoria', { valor_fixo: redondo(reais(200, 600), 50) })
    cx('Caixa Econômica', 'Manutenção do carro', { valor_fixo: 0, observacoes: 'Começar a guardar no próximo semestre.' })

    // contas fixas (a economia indicada paga a conta e soma o valor dela)
    const contas: [string, number, number, number?][] = [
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
    for (const [descricao, valor, parcelas, mesesAtras, economia] of [
      ['Notebook', 420000, 12, 4, faturaCartao],
      ['Geladeira', 298000, 10, 1, null]
    ] as const) {
      const mes_inicio = mesesAtrasDe(hoje, mesesAtras)
      inserir('conta_fixa', { descricao, categoria_id: aPrazo, valor, economia_destino_id: economia, parcelas, mes_inicio, dia_vencimento: 10 })
    }

    // receitas fixas
    inserir('receita_fixa', { descricao: 'Salário', valor: redondo(reais(5200, 8500), 10) })
    inserir('receita_fixa', { descricao: 'Freelance', valor: redondo(reais(600, 1500), 50) })
    inserir('receita_fixa', { descricao: 'Vale-alimentação', valor: redondo(reais(500, 900), 10) })

    // do mais antigo até o mês anterior ao atual
    const meses = Array.from({ length: MESES_DE_HISTORICO }, (_, i) => mesesAtrasDe(hoje, MESES_DE_HISTORICO - i))

    // transporte por aplicativo (alguns meses sem um dos apps)
    for (const mes of meses) {
      const uber = aleatorio() < 0.15 ? 0 : reais(30, 260)
      const noventaENove = aleatorio() < 0.1 ? 0 : reais(60, 420)
      inserir('transporte_mes', { mes, app: 'Uber', valor: uber })
      inserir('transporte_mes', { mes, app: '99', valor: noventaENove })
    }

    // saldos de fechamento: passeio aleatório por banco, com tendência de leve alta
    const saldoInicial = { Nubank: reais(6000, 12000), 'Mercado Pago': reais(300, 1500), 'Caixa Econômica': reais(1000, 6000), 'Banco do Brasil': reais(0, 800), Inter: reais(500, 3000) }
    const saldo: Record<string, number> = { ...saldoInicial }
    for (const mes of meses) {
      for (const [nome, id] of Object.entries(bancos)) {
        const variacao = (aleatorio() - 0.42) * Math.max(60000, saldo[nome] * 0.12)
        saldo[nome] = Math.max(0, Math.round(saldo[nome] + variacao))
        inserir('saldo_bancario', { banco_id: id, mes, saldo: saldo[nome] })
      }
    }

    inserir('config', { chave: 'multiplicadorReserva', valor: JSON.stringify(6) })

    // faturas do cartão, até a do mês atual; as categorias saem do nome do estabelecimento
    for (let atras = MESES_DE_FATURA - 1; atras >= 0; atras--) {
      const mes = mesesAtrasDe(hoje, atras)
      const compras = mesesAtrasDe(hoje, atras + 1)
      const extrato_id = inserir('extrato', { tipo: 'cartao', emissor: 'Nubank', mes, vencimento: `${mes}-10` })
      const lancar = (dia: number, descricao: string, valor: number, extra: Linha = {}) =>
        inserir('lancamento_extrato', { extrato_id, data: `${compras}-${String(dia).padStart(2, '0')}`, descricao, valor, natureza: 'gasto', ...extra })
      lancar(10, 'Pagamento recebido', -reais(1200, 2200), { natureza: 'transferencia' })
      for (const dia of [4, 12, 19, 26]) lancar(dia, 'Supermercado Bom Preço', reais(90, 260))
      for (const dia of [7, 21]) lancar(dia, 'Restaurante Sabor da Casa', reais(35, 110))
      for (const dia of [3, 9, 16, 24]) lancar(dia, 'Uber', reais(12, 45))
      for (const dia of [6, 18]) lancar(dia, '99 App', reais(10, 40))
      lancar(5, 'Netflix', 4490)
      lancar(8, 'Spotify', 2390)
      lancar(14, 'Farmácia Central', reais(25, 140))
      lancar(20, 'Papelaria Estrela', reais(20, 90))
      // o app não conhece estes nomes: ficam na lista "a categorizar"
      lancar(22, 'Estúdio Aurora', reais(60, 180))
      lancar(27, 'JR Serviços', reais(40, 120))
      for (const [descricao, valor, parcelas, primeira] of [
        ['Magazine Luiza', 18990, 10, 4],
        ['Decathlon', 8950, 6, 2]
      ] as const) {
        const parcela = primeira - atras + 1
        if (parcela >= 1) lancar(15, descricao, valor, { parcela, parcelas })
      }
    }
  })()
}
