import { z } from 'zod'
import { COR_REGEX } from './cores'
import { CATEGORIAS_GASTO } from './extratos'
import { MES_REGEX } from './month'

const id = z.number({ error: 'Escolha uma opção' }).int().positive('Escolha uma opção')
const cents = z.number({ error: 'Informe um valor válido' }).int()
const centsPositivo = cents.min(0, 'O valor não pode ser negativo')
const texto = (campo: string) => z.string().trim().min(1, `Preencha o campo ${campo}`).max(200, `${campo}: máximo de 200 caracteres`)
const mes = z.string().regex(MES_REGEX, 'Mês inválido (use AAAA-MM)')

export const TIPOS_CATEGORIA = ['assinatura', 'a_vista', 'a_prazo', 'outro'] as const
export const DESTINOS_ECONOMIA = ['caixinha', 'conta'] as const

export const bancoInput = z.object({
  nome: texto('Nome'),
  ativo: z.boolean().default(true),
  /** null = cor automática */
  cor: z.string().regex(COR_REGEX, 'Cor inválida').nullable().default(null)
})

export const categoriaInput = z.object({
  nome: texto('Nome'),
  tipo: z.enum(TIPOS_CATEGORIA)
})

export const contaFixaInput = z
  .object({
    descricao: texto('Descrição'),
    categoriaId: id,
    /** Valor mensal; nas contas a prazo, o valor total (dividido em `parcelas`). */
    valor: centsPositivo,
    economiaDestinoId: id.nullable().default(null),
    /** Número de parcelas: obrigatório na categoria "A prazo" e null nas demais. */
    parcelas: z
      .number({ error: 'Informe o número de parcelas' })
      .int('Use um número inteiro')
      .min(1, 'Mínimo de 1 parcela')
      .max(480, 'Máximo de 480 parcelas')
      .nullable()
      .default(null),
    /** Mês da primeira parcela ou, sem parcelas, o único mês em que a conta pontual é cobrada. */
    mesInicio: mes.nullable().default(null),
    /** Obrigatório no formulário; null só nas contas gravadas antes de o campo existir. */
    diaVencimento: z.number({ error: 'Informe um dia de 1 a 31' }).int('Informe um dia de 1 a 31').min(1, 'Informe um dia de 1 a 31').max(31, 'Informe um dia de 1 a 31').nullable().default(null)
  })
  .superRefine((c, ctx) => {
    if (c.mesInicio !== null && c.parcelas === null && c.diaVencimento === null) ctx.addIssue({ code: 'custom', path: ['diaVencimento'], message: 'Informe a data do vencimento' })
    if (c.parcelas !== null && c.mesInicio === null) ctx.addIssue({ code: 'custom', path: ['mesInicio'], message: 'Informe o mês em que começou' })
  })

/** Marca (ou desmarca) uma conta como paga num mês. */
export const contaPagaInput = z.object({
  contaId: id,
  mes,
  paga: z.boolean()
})

export const receitaFixaInput = z.object({
  descricao: texto('Descrição'),
  valor: centsPositivo
})

export const transporteInput = z.object({
  mes,
  app: texto('Aplicativo'),
  valor: centsPositivo
})

/**
 * Valor da economia = Σ contas fixas incluídas + maior gasto mensal com transporte (se marcado)
 * + valor fixo. As contas incluídas são gravadas em conta_fixa.economia_destino_id.
 */
export const economiaInput = z.object({
  bancoId: id,
  /** Guardar numa caixinha do banco ou na própria conta bancária. */
  destino: z.enum(DESTINOS_ECONOMIA).default('caixinha'),
  nome: texto('Nome'),
  percentualCdi: z.number().min(0).max(1000).nullable().default(null),
  observacoes: z.string().max(2000).default(''),
  /** Contas fixas que compõem a economia (cada conta pertence a uma economia só). */
  contaIds: z.array(id).default([]),
  incluirTransporte: z.boolean().default(false),
  valorFixo: centsPositivo.nullable().default(null)
})

export const saldoInput = z.object({
  bancoId: id,
  mes,
  saldo: cents
})

/** Extrato como baixado do banco; o PDF chega aqui já convertido em texto. O nome do arquivo da fatura do Nubank traz a data de vencimento. */
export const importarExtratoInput = z.object({
  arquivo: z.string().min(1).max(300),
  conteudo: z.string().max(5_000_000, 'O arquivo é grande demais para ser um extrato')
})

export const categorizarInput = z.object({
  lancamentoId: id,
  categoria: z.enum(CATEGORIAS_GASTO, { error: 'Escolha uma categoria' })
})

export const configInput = z.object({
  multiplicadorReserva: z.number().int().min(1).max(60)
})

export type BancoInput = z.input<typeof bancoInput>
export type CategoriaInput = z.input<typeof categoriaInput>
export type ContaFixaInput = z.input<typeof contaFixaInput>
export type ContaPagaInput = z.input<typeof contaPagaInput>
export type ReceitaFixaInput = z.input<typeof receitaFixaInput>
export type TransporteInput = z.input<typeof transporteInput>
export type EconomiaInput = z.input<typeof economiaInput>
export type SaldoInput = z.input<typeof saldoInput>
export type ImportarExtratoInput = z.input<typeof importarExtratoInput>
export type CategorizarInput = z.input<typeof categorizarInput>
export type ConfigInput = z.input<typeof configInput>
export type TipoCategoria = (typeof TIPOS_CATEGORIA)[number]
export type DestinoEconomia = (typeof DESTINOS_ECONOMIA)[number]

/** Filtro de período do dashboard: meses inicial e final (inclusive), ambos opcionais. */
export const periodoInput = z
  .object({
    de: mes.nullable().optional(),
    ate: mes.nullable().optional()
  })
  .transform((p) => (p.de && p.ate && p.de > p.ate ? { de: p.ate, ate: p.de } : p))

export type PeriodoInput = z.input<typeof periodoInput>

export { id as idSchema, mes as mesSchema }
