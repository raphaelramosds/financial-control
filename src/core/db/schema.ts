import { sql } from 'drizzle-orm'
import { integer, primaryKey, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
// caminho relativo: o drizzle-kit não conhece os atalhos do tsconfig
import { CATEGORIAS_GASTO, NATUREZAS, TIPOS_EXTRATO } from '../../shared/extratos'

// Valores monetários: INTEGER em centavos. Meses: TEXT 'YYYY-MM'.

export const banco = sqliteTable('banco', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nome: text('nome').notNull(),
  ativo: integer('ativo', { mode: 'boolean' }).notNull().default(true),
  /** Cor '#rrggbb' escolhida pelo usuário; null = automática (cor da marca ou derivada do nome). */
  cor: text('cor')
})

export const categoria = sqliteTable('categoria', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nome: text('nome').notNull(),
  tipo: text('tipo', { enum: ['assinatura', 'a_vista', 'a_prazo', 'outro'] }).notNull()
})

export const economia = sqliteTable('economia', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  bancoId: integer('banco_id')
    .notNull()
    .references(() => banco.id, { onDelete: 'restrict' }),
  /** Onde o dinheiro é guardado: numa caixinha do banco ou na própria conta bancária. */
  destino: text('destino', { enum: ['caixinha', 'conta'] }).notNull().default('caixinha'),
  nome: text('nome').notNull(),
  percentualCdi: real('percentual_cdi'),
  observacoes: text('observacoes').notNull().default(''),
  /** Soma o maior gasto mensal com transporte por aplicativo ao valor da economia. */
  incluirTransporte: integer('incluir_transporte', { mode: 'boolean' }).notNull().default(false),
  /** Valor fixo somado às contas vinculadas (conta_fixa.economia_destino_id); null = 0. */
  valorFixo: integer('valor_fixo')
})

export const contaFixa = sqliteTable('conta_fixa', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  descricao: text('descricao').notNull(),
  categoriaId: integer('categoria_id')
    .notNull()
    .references(() => categoria.id, { onDelete: 'restrict' }),
  /** Valor mensal; nas contas a prazo, o valor total (dividido em `parcelas`). */
  valor: integer('valor').notNull(),
  economiaDestinoId: integer('economia_destino_id').references(() => economia.id, { onDelete: 'set null' }),
  /** A prazo: número de parcelas e mês da primeira. Pontual: só o mês em que é cobrada. */
  parcelas: integer('parcelas'),
  mesInicio: text('mes_inicio'),
  /** Dia do mês em que a conta vence (1 a 31); null = não informado. */
  diaVencimento: integer('dia_vencimento')
})

/** Contas marcadas como pagas, mês a mês. Sem registro = não paga. */
export const contaPaga = sqliteTable(
  'conta_paga',
  {
    contaId: integer('conta_id')
      .notNull()
      .references(() => contaFixa.id, { onDelete: 'cascade' }),
    mes: text('mes').notNull()
  },
  (t) => [primaryKey({ columns: [t.contaId, t.mes] })]
)

export const receitaFixa = sqliteTable('receita_fixa', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  descricao: text('descricao').notNull(),
  valor: integer('valor').notNull()
})

export const transporteMes = sqliteTable(
  'transporte_mes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    mes: text('mes').notNull(),
    app: text('app').notNull(),
    valor: integer('valor').notNull()
  },
  (t) => [uniqueIndex('transporte_mes_app_idx').on(t.mes, t.app)]
)

export const saldoBancario = sqliteTable(
  'saldo_bancario',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    bancoId: integer('banco_id')
      .notNull()
      .references(() => banco.id, { onDelete: 'cascade' }),
    mes: text('mes').notNull(),
    saldo: integer('saldo').notNull()
  },
  (t) => [uniqueIndex('saldo_banco_mes_idx').on(t.bancoId, t.mes)]
)

export const config = sqliteTable('config', {
  chave: text('chave').primaryKey(),
  valor: text('valor').notNull(),
  atualizadoEm: text('atualizado_em').notNull().default(sql`(datetime('now'))`)
})

/** Extrato importado do banco: a fatura do cartão ou o mês da conta bancária. */
export const extrato = sqliteTable(
  'extrato',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tipo: text('tipo', { enum: TIPOS_EXTRATO }).notNull(),
    /** O banco, pelo formato do arquivo (ex.: 'Nubank'). */
    emissor: text('emissor').notNull(),
    /** Fatura: mês do vencimento. Conta: mês dos lançamentos. */
    mes: text('mes').notNull(),
    /** Data 'YYYY-MM-DD', só nas faturas. */
    vencimento: text('vencimento')
  },
  (t) => [uniqueIndex('extrato_tipo_emissor_mes_idx').on(t.tipo, t.emissor, t.mes)]
)

export const lancamentoExtrato = sqliteTable('lancamento_extrato', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  extratoId: integer('extrato_id')
    .notNull()
    .references(() => extrato.id, { onDelete: 'cascade' }),
  data: text('data').notNull(),
  descricao: text('descricao').notNull(),
  /** Positivo no que sai; negativo nos descontos, estornos, pagamentos da fatura e entradas. */
  valor: integer('valor').notNull(),
  parcela: integer('parcela'),
  parcelas: integer('parcelas'),
  natureza: text('natureza', { enum: NATUREZAS }).notNull(),
  /** Escolhida só para este lançamento (Pix). As demais vêm de categoria_estabelecimento ou do nome. */
  categoria: text('categoria', { enum: CATEGORIAS_GASTO })
})

/** Categoria que a pessoa escolheu para um estabelecimento; vale para os extratos passados e futuros. */
export const categoriaEstabelecimento = sqliteTable('categoria_estabelecimento', {
  /** Ver chaveEstabelecimento(). */
  estabelecimento: text('estabelecimento').primaryKey(),
  categoria: text('categoria', { enum: CATEGORIAS_GASTO }).notNull()
})
