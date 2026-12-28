import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarDays, CircleDollarSign, ListOrdered, PencilLine, PiggyBank, Repeat, Shapes } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { Navigate, useParams } from 'react-router-dom'
import { z } from 'zod'
import { formatBRL } from '@shared/money'
import { mesLabel } from '@shared/month'
import { ehAPrazo, ehPontual, parcelasPorMes, totalDasParcelas, valorParcela } from '@shared/parcelas'
import { contaFixaInput, type ContaFixaInput } from '@shared/schemas'
import type { Categoria, ContaFixa, Economia } from '@shared/types'
import { Carregando, classeFormulario, LegendaObrigatorio, Page, RodapeFormulario, VALOR_DESTAQUE } from '@renderer/components/page'
import { Campos, Field, Input, Segmentado, Select } from '@renderer/components/ui'
import { MoneyInput } from '@renderer/components/ui/money-input'
import { api, useAcao, useCategorias, useContasFixas, useEconomias } from '@renderer/lib/api'
import { useVoltar } from '@renderer/lib/navegacao'
import { TOQUE } from '@renderer/lib/utils'

const { descricao, valor, categoriaId, economiaDestinoId, parcelas, diaVencimento } = contaFixaInput.shape
const DATA_REGEX = /^2\d{3}-(0[1-9]|1[0-2])-\d{2}$/

const REPETICOES = ['mensal', 'parcelada', 'pontual'] as const
type Repeticao = (typeof REPETICOES)[number]
const EXEMPLO: Record<Repeticao, string> = { mensal: 'Ex.: Internet', parcelada: 'Ex.: Geladeira', pontual: 'Ex.: IPVA' }

/** O formulário pede o valor da parcela e a data (do primeiro vencimento ou da conta pontual); o banco guarda o total, o mês e o dia. */
const formSchema = z
  .object({ descricao, valor, categoriaId, economiaDestinoId, parcelas, diaVencimento, repeticao: z.enum(REPETICOES), data: z.string() })
  .superRefine((v, ctx) => {
    if (v.repeticao === 'mensal') {
      if (v.diaVencimento === null) ctx.addIssue({ code: 'custom', path: ['diaVencimento'], message: 'Informe o dia do vencimento' })
      return
    }
    const parcelada = v.repeticao === 'parcelada'
    if (parcelada && v.parcelas === null) ctx.addIssue({ code: 'custom', path: ['parcelas'], message: 'Informe o número de parcelas' })
    if (!DATA_REGEX.test(v.data)) ctx.addIssue({ code: 'custom', path: ['data'], message: parcelada ? 'Informe a data do primeiro vencimento' : 'Informe a data do vencimento' })
  })

type Valores = z.input<typeof formSchema>

function valoresIniciais(c: ContaFixa | null, categorias: Categoria[]): Valores {
  const padrao = (categorias.find((x) => x.tipo === 'a_vista') ?? categorias.find((x) => x.tipo !== 'a_prazo'))?.id ?? 0
  if (!c) {
    return { descricao: '', valor: undefined as unknown as number, categoriaId: padrao, economiaDestinoId: null, parcelas: null, diaVencimento: null, repeticao: 'mensal', data: '' }
  }
  const prazo = ehAPrazo(c)
  return {
    descricao: c.descricao,
    valor: prazo ? valorParcela(c.valor, c.parcelas) : c.valor,
    categoriaId: prazo ? padrao : c.categoriaId,
    economiaDestinoId: c.economiaDestinoId,
    parcelas: c.parcelas,
    diaVencimento: c.diaVencimento,
    repeticao: prazo ? 'parcelada' : ehPontual(c) ? 'pontual' : 'mensal',
    data: c.mesInicio !== null && c.diaVencimento !== null ? `${c.mesInicio}-${String(c.diaVencimento).padStart(2, '0')}` : ''
  }
}

function paraGravar(v: Valores, registro: ContaFixa | null, categorias: Categoria[]): ContaFixaInput {
  const comum = { descricao: v.descricao, economiaDestinoId: v.economiaDestinoId }
  if (v.repeticao === 'mensal') return { ...comum, categoriaId: v.categoriaId, valor: v.valor, parcelas: null, mesInicio: null, diaVencimento: v.diaVencimento }
  const vencimento = { mesInicio: v.data.slice(0, 7), diaVencimento: Number(v.data.slice(8)) }
  if (v.repeticao === 'pontual' || !v.parcelas) return { ...comum, ...vencimento, categoriaId: v.categoriaId, valor: v.valor, parcelas: null }
  return {
    ...comum,
    ...vencimento,
    categoriaId: categorias.find((c) => c.tipo === 'a_prazo')?.id ?? 0,
    valor: totalDasParcelas(v.valor, v.parcelas, registro),
    parcelas: v.parcelas
  }
}

/** "Total de R$ 2.029,90 · última em jul/2027", ou null enquanto os campos não estão completos. */
function resumoParcelas(v: Valores, registro: ContaFixa | null): string | null {
  const mesInicio = DATA_REGEX.test(v.data) ? v.data.slice(0, 7) : v.data === '' ? registro?.mesInicio : null
  if (v.repeticao !== 'parcelada' || v.valor == null || !mesInicio || !parcelas.safeParse(v.parcelas).success || !v.parcelas) return null
  const total = totalDasParcelas(v.valor, v.parcelas, registro)
  const ultima = parcelasPorMes([{ id: 0, descricao: '', categoriaId: 0, economiaDestinoId: null, diaVencimento: null, valor: total, parcelas: v.parcelas, mesInicio }]).at(-1)!
  return `Total de ${formatBRL(total)} · última em ${mesLabel(ultima.mes)}`
}

function Formulario({ registro, categorias, economias }: { registro: ContaFixa | null; categorias: Categoria[]; economias: Economia[] }) {
  const voltar = useVoltar('/contas')
  const form = useForm<Valores, unknown, Valores>({ resolver: zodResolver(formSchema) as never, defaultValues: valoresIniciais(registro, categorias) })
  const { errors } = form.formState
  const atual = form.watch()
  const { repeticao } = atual
  const parcelada = repeticao === 'parcelada'
  const resumo = resumoParcelas(atual, registro)
  const salvar = useAcao(async (v: Valores) => {
    const dados = paraGravar(v, registro, categorias)
    if (registro) await api.contasFixas.update(registro.id, dados)
    else await api.contasFixas.create(dados)
    voltar()
  }, 'Conta salva.')
  const remover = useAcao(async (id: number) => {
    await api.contasFixas.remove(id)
    voltar()
  }, 'Conta excluída.')
  const inteiro = (texto: string) => (texto === '' ? null : Number(texto))

  return (
    <Page
      title={registro ? 'Editar conta' : 'Nova conta'}
      pai="/contas"
      rodape={
        <RodapeFormulario
          form="form-conta"
          salvando={salvar.isPending}
          excluir={registro ? { rotulo: 'Excluir conta', excluindo: remover.isPending, onClick: () => window.confirm(`Excluir "${registro.descricao}"? A conta sai de todos os meses.`) && remover.mutate([registro.id]) } : undefined}
        />
      }
    >
      <form id="form-conta" noValidate className={classeFormulario} onSubmit={form.handleSubmit((v) => salvar.mutate([v]))}>
        <LegendaObrigatorio />
        <Campos>
          <Field label="Descrição" icone={PencilLine} obrigatorio error={errors.descricao?.message}>
            <Input autoFocus={!TOQUE && !registro} placeholder={EXEMPLO[repeticao]} {...form.register('descricao')} />
          </Field>
          <Field label={parcelada ? 'Valor da parcela' : 'Valor'} icone={CircleDollarSign} destaque obrigatorio error={errors.valor?.message}>
            <Controller control={form.control} name="valor" render={({ field }) => <MoneyInput className={VALOR_DESTAQUE} value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} />} />
          </Field>
        </Campos>
        <Campos>
          <Segmentado
            rotulo="Repetição"
            icone={Repeat}
            obrigatorio
            valor={repeticao}
            opcoes={[
              { valor: 'mensal', rotulo: 'Todo mês' },
              { valor: 'parcelada', rotulo: 'Parcelada' },
              { valor: 'pontual', rotulo: 'Pontual' }
            ]}
            onChange={(v) => {
              form.setValue('repeticao', v)
              form.clearErrors()
            }}
          />
          {parcelada ? (
            <>
              <Field
                label="Primeiro vencimento"
                icone={CalendarDays}
                obrigatorio
                dica={registro?.mesInicio && registro.diaVencimento === null && !atual.data && `Começa em ${mesLabel(registro.mesInicio)}. Informe a data completa.`}
                error={errors.data?.message}
              >
                <Input type="date" className="w-auto" min="2000-01-01" max="2999-12-31" {...form.register('data')} />
              </Field>
              <Field label="Número de parcelas" icone={ListOrdered} obrigatorio dica={resumo} error={errors.parcelas?.message}>
                <Controller
                  control={form.control}
                  name="parcelas"
                  render={({ field }) => <Input type="number" inputMode="numeric" min={1} max={480} placeholder="Ex.: 10" value={field.value ?? ''} onChange={(e) => field.onChange(inteiro(e.target.value))} />}
                />
              </Field>
            </>
          ) : (
            <>
              {repeticao === 'pontual' ? (
                <Field
                  label="Data do vencimento"
                  icone={CalendarDays}
                  obrigatorio
                  dica={DATA_REGEX.test(atual.data) ? `A conta aparece só em ${mesLabel(atual.data.slice(0, 7))}.` : 'A conta aparece só no mês desta data.'}
                  error={errors.data?.message}
                >
                  <Input type="date" className="w-auto" min="2000-01-01" max="2999-12-31" {...form.register('data')} />
                </Field>
              ) : (
                <Field label="Dia do vencimento" icone={CalendarDays} obrigatorio error={errors.diaVencimento?.message}>
                  <Controller
                    control={form.control}
                    name="diaVencimento"
                    render={({ field }) => <Input type="number" inputMode="numeric" min={1} max={31} placeholder="Ex.: 10" value={field.value ?? ''} onChange={(e) => field.onChange(inteiro(e.target.value))} />}
                  />
                </Field>
              )}
              <Field label="Categoria" icone={Shapes} obrigatorio error={errors.categoriaId?.message}>
                <Select {...form.register('categoriaId', { valueAsNumber: true })}>
                  {categorias
                    .filter((c) => c.tipo !== 'a_prazo')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                </Select>
              </Field>
            </>
          )}
          {registro && (
            <Field label="Paga pela economia" icone={PiggyBank} error={errors.economiaDestinoId?.message}>
              <Controller
                control={form.control}
                name="economiaDestinoId"
                render={({ field }) => (
                  <Select value={field.value ?? ''} onChange={(e) => field.onChange(inteiro(e.target.value))}>
                    <option value="">Nenhuma</option>
                    {economias.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.nome}
                      </option>
                    ))}
                  </Select>
                )}
              />
            </Field>
          )}
        </Campos>
      </form>
    </Page>
  )
}

/** Nova conta (id "nova") ou edição. */
export function ContaPage() {
  const { id } = useParams()
  const { data: contas } = useContasFixas()
  const { data: categorias } = useCategorias()
  const { data: economias } = useEconomias()
  if (!contas || !categorias || !economias) return <Carregando />
  const registro = contas.find((c) => String(c.id) === id) ?? null
  if (!registro && id !== 'nova') return <Navigate to="/contas" replace />
  return <Formulario key={id} registro={registro} categorias={categorias} economias={economias} />
}
