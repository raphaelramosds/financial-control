import { z } from 'zod'
import { COR_REGEX } from './cores'
import { MES_REGEX } from './month'

const id = z.number({ error: 'Escolha uma opção' }).int().positive('Escolha uma opção')
const cents = z.number({ error: 'Informe um valor válido' }).int()
const centsPositivo = cents.min(0, 'O valor não pode ser negativo')
const texto = (campo: string) => z.string().trim().min(1, `Preencha o campo ${campo}`).max(200, `${campo}: máximo de 200 caracteres`)
const mes = z.string().regex(MES_REGEX, 'Mês inválido (use AAAA-MM)')

export const TIPOS_CATEGORIA = ['assinatura', 'a_vista', 'outro'] as const
export const REGRAS_CALCULO = ['fatura_cartao', 'contas_a_vista'] as const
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

export const contaFixaInput = z.object({
  descricao: texto('Descrição'),
  categoriaId: id,
  valor: centsPositivo,
  economiaDestinoId: id.nullable().default(null)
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

export const economiaInput = z
  .object({
    bancoId: id,
    /** Guardar numa caixinha do banco ou na própria conta bancária. */
    destino: z.enum(DESTINOS_ECONOMIA).default('caixinha'),
    nome: texto('Nome'),
    percentualCdi: z.number().min(0).max(1000).nullable().default(null),
    observacoes: z.string().max(2000).default(''),
    tipoValor: z.enum(['fixo', 'calculado']),
    regraCalculo: z.enum(REGRAS_CALCULO).nullable().default(null),
    valorFixo: centsPositivo.nullable().default(null)
  })
  .superRefine((c, ctx) => {
    if (c.tipoValor === 'fixo' && c.valorFixo === null) {
      ctx.addIssue({ code: 'custom', path: ['valorFixo'], message: 'Informe o valor' })
    }
    if (c.tipoValor === 'calculado' && c.regraCalculo === null) {
      ctx.addIssue({ code: 'custom', path: ['regraCalculo'], message: 'Escolha a regra de cálculo' })
    }
  })

export const saldoInput = z.object({
  bancoId: id,
  mes,
  saldo: cents
})

export const configInput = z.object({
  multiplicadorReserva: z.number().int().min(1).max(60)
})

export type BancoInput = z.input<typeof bancoInput>
export type CategoriaInput = z.input<typeof categoriaInput>
export type ContaFixaInput = z.input<typeof contaFixaInput>
export type ReceitaFixaInput = z.input<typeof receitaFixaInput>
export type TransporteInput = z.input<typeof transporteInput>
export type EconomiaInput = z.input<typeof economiaInput>
export type SaldoInput = z.input<typeof saldoInput>
export type ConfigInput = z.input<typeof configInput>
export type TipoCategoria = (typeof TIPOS_CATEGORIA)[number]
export type RegraCalculo = (typeof REGRAS_CALCULO)[number]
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
