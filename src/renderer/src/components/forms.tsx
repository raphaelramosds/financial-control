import { zodResolver } from '@hookform/resolvers/zod'
import { Trash2 } from 'lucide-react'
import { corAutomaticaBanco, CORES_SUGERIDAS } from '@shared/cores'
import { useEffect } from 'react'
import { Controller, useForm, type DefaultValues, type FieldValues, type Resolver } from 'react-hook-form'
import type { z } from 'zod'
import {
  bancoInput,
  economiaInput,
  contaFixaInput,
  receitaFixaInput,
  type BancoInput,
  type EconomiaInput,
  type ContaFixaInput,
  type ReceitaFixaInput
} from '@shared/schemas'
import { formatBRL, type Cents } from '@shared/money'
import { MES_REGEX, mesAtual, mesLabel } from '@shared/month'
import { andamentoParcelas, parcelasPorMes, valorNoMes, valorParcela } from '@shared/parcelas'
import type { Banco, Economia, Categoria, ContaFixa } from '@shared/types'
import { cn, TOQUE } from '@renderer/lib/utils'
import { Button, Dialog, Field, Input, Select, Textarea } from './ui'
import { MoneyInput } from './ui/money-input'

interface FormDialogProps<T> {
  open: boolean
  onOpenChange: (open: boolean) => void
  inicial: T
  editando: boolean
  salvando: boolean
  onSalvar: (valores: T) => void
  /** Quando informado (edição), mostra o botão "Excluir" no rodapé. */
  onExcluir?: () => void
  excluindo?: boolean
}

function useFormDialog<S extends z.ZodType<FieldValues, FieldValues>>(schema: S, inicial: z.input<S>, open: boolean) {
  const form = useForm<z.input<S>>({
    resolver: zodResolver(schema as never) as unknown as Resolver<z.input<S>>,
    defaultValues: inicial as DefaultValues<z.input<S>>
  })
  // Recarrega os valores sempre que o diálogo abre (novo registro ou edição).
  useEffect(() => {
    if (open) form.reset(inicial as z.input<S>)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  return form
}

function Rodape({
  salvando,
  onCancelar,
  form,
  onExcluir,
  excluindo
}: {
  salvando: boolean
  onCancelar: () => void
  form: string
  onExcluir?: () => void
  excluindo?: boolean
}) {
  return (
    <>
      {onExcluir && (
        <Button variant="outline" className="mr-auto text-negative hover:bg-red-50" onClick={onExcluir} disabled={excluindo || salvando}>
          <Trash2 className="h-4 w-4" />
          {excluindo ? 'Excluindo…' : 'Excluir'}
        </Button>
      )}
      <Button variant="outline" onClick={onCancelar}>
        Cancelar
      </Button>
      <Button type="submit" form={form} disabled={salvando}>
        {salvando ? 'Salvando…' : 'Salvar'}
      </Button>
    </>
  )
}

// ---- Conta fixa ---------------------------------------------------------------
/** "12x de R$ 100,00 · última em dez/2026", ou null enquanto os campos não estão completos. */
function resumoParcelas(valor: Cents | undefined, parcelas: number | null, mesInicio: string | null): string | null {
  if (valor === undefined || !parcelas || !Number.isInteger(parcelas) || parcelas < 1 || parcelas > 480 || !mesInicio || !MES_REGEX.test(mesInicio)) return null
  const meses = parcelasPorMes([{ id: 0, descricao: '', categoriaId: 0, economiaDestinoId: null, valor, parcelas, mesInicio }])
  return `${parcelas}x de ${formatBRL(valorParcela(valor, parcelas))} · última em ${mesLabel(meses[meses.length - 1].mes)}`
}

export function ContaFixaDialog(props: FormDialogProps<ContaFixaInput> & { categorias: Categoria[]; economias: Economia[] }) {
  const { open, onOpenChange, inicial, editando, salvando, onSalvar, onExcluir, excluindo, categorias, economias } = props
  const form = useFormDialog(contaFixaInput, inicial, open)
  const { errors } = form.formState
  const tipoDe = (id: number) => categorias.find((c) => c.id === id)?.tipo
  const aPrazo = tipoDe(form.watch('categoriaId')) === 'a_prazo'
  const resumo = aPrazo ? resumoParcelas(form.watch('valor'), form.watch('parcelas') ?? null, form.watch('mesInicio') ?? null) : null
  /** Os campos de parcelamento só existem na categoria "A prazo". */
  const aoTrocarCategoria = (id: number) => {
    const prazo = tipoDe(id) === 'a_prazo'
    form.setValue('parcelas', prazo ? (form.getValues('parcelas') ?? null) : null)
    form.setValue('mesInicio', prazo ? (form.getValues('mesInicio') ?? mesAtual()) : null)
    form.clearErrors(['parcelas', 'mesInicio'])
  }
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editando ? 'Editar conta fixa' : 'Nova conta fixa'}
      footer={<Rodape form="form-conta" salvando={salvando} onCancelar={() => onOpenChange(false)} onExcluir={editando ? onExcluir : undefined} excluindo={excluindo} />}
    >
      <form id="form-conta" className="space-y-4" onSubmit={form.handleSubmit((v) => onSalvar(v as ContaFixaInput))}>
        <Field label="Descrição" error={errors.descricao?.message}>
          <Input autoFocus={!TOQUE} {...form.register('descricao')} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Categoria" error={errors.categoriaId?.message}>
            <Select {...form.register('categoriaId', { valueAsNumber: true, onChange: (e) => aoTrocarCategoria(Number(e.target.value)) })}>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={aPrazo ? 'Valor total' : 'Valor'} error={errors.valor?.message}>
            <Controller control={form.control} name="valor" render={({ field }) => <MoneyInput value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} />} />
          </Field>
        </div>
        {aPrazo && (
          <div className="space-y-1.5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Número de parcelas" error={errors.parcelas?.message}>
                <Controller
                  control={form.control}
                  name="parcelas"
                  render={({ field }) => (
                    <Input
                      type="number"
                      min={1}
                      max={480}
                      step={1}
                      value={field.value ?? ''}
                      onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))}
                    />
                  )}
                />
              </Field>
              <Field label="Mês em que começou" error={errors.mesInicio?.message}>
                <Controller
                  control={form.control}
                  name="mesInicio"
                  render={({ field }) => <Input type="month" placeholder="AAAA-MM" value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value)} />}
                />
              </Field>
            </div>
            {resumo && <p className="text-xs text-muted">{resumo}</p>}
          </div>
        )}
        <Field label="Pagar pela economia" error={errors.economiaDestinoId?.message}>
            <Controller
              control={form.control}
              name="economiaDestinoId"
              render={({ field }) => (
                <Select value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">— Nenhuma —</option>
                  {economias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </Select>
              )}
            />
          <span className="text-xs text-muted">
            {aPrazo
              ? 'A parcela do mês soma no valor da economia escolhida; sem economia, é descontada direto de "Quanto sobra?".'
              : 'A conta soma no valor da economia escolhida.'}
          </span>
        </Field>
      </form>
    </Dialog>
  )
}

// ---- Receita fixa -------------------------------------------------------------
export function ReceitaFixaDialog(props: FormDialogProps<ReceitaFixaInput>) {
  const { open, onOpenChange, inicial, editando, salvando, onSalvar, onExcluir, excluindo } = props
  const form = useFormDialog(receitaFixaInput, inicial, open)
  const { errors } = form.formState
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editando ? 'Editar receita fixa' : 'Nova receita fixa'}
      footer={<Rodape form="form-receita" salvando={salvando} onCancelar={() => onOpenChange(false)} onExcluir={editando ? onExcluir : undefined} excluindo={excluindo} />}
    >
      <form id="form-receita" className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={form.handleSubmit((v) => onSalvar(v as ReceitaFixaInput))}>
        <Field label="Descrição" error={errors.descricao?.message}>
          <Input autoFocus={!TOQUE} {...form.register('descricao')} />
        </Field>
        <Field label="Valor" error={errors.valor?.message}>
          <Controller control={form.control} name="valor" render={({ field }) => <MoneyInput value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} />} />
        </Field>
      </form>
    </Dialog>
  )
}

// ---- Economia -----------------------------------------------------------------
/** Caixa de seleção das contas fixas (e do transporte) que compõem a economia. */
function SeletorContas({
  contas,
  categorias,
  economias,
  economiaId,
  maiorGastoTransporte,
  selecionadas,
  onChange,
  incluirTransporte,
  onIncluirTransporte
}: {
  contas: ContaFixa[]
  categorias: Categoria[]
  economias: Economia[]
  /** Economia em edição (null = nova). */
  economiaId: number | null
  maiorGastoTransporte: Cents
  selecionadas: number[]
  onChange: (ids: number[]) => void
  incluirTransporte: boolean
  onIncluirTransporte: (incluir: boolean) => void
}) {
  const nomeCategoria = new Map(categorias.map((c) => [c.id, c.nome]))
  const nomeEconomia = new Map(economias.map((e) => [e.id, e.nome]))
  const marcadas = new Set(selecionadas)
  const mes = mesAtual()
  const alternar = (id: number) => onChange(marcadas.has(id) ? selecionadas.filter((x) => x !== id) : [...selecionadas, id])
  const linha = 'flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50'
  return (
    <div className="space-y-1.5 text-sm">
      <span className="font-medium">Contas incluídas</span>
      <div className="divide-y divide-slate-100 rounded-md border border-slate-200 sm:max-h-60 sm:overflow-y-auto">
        {contas.length === 0 && <p className="px-3 py-2 text-xs text-muted">Nenhuma conta fixa cadastrada.</p>}
        {contas.map((c) => {
          // conta paga por outra economia: marcá-la aqui a transfere para esta
          const outra = c.economiaDestinoId !== null && c.economiaDestinoId !== economiaId ? nomeEconomia.get(c.economiaDestinoId) : undefined
          const parcela = andamentoParcelas(c, mes, mesLabel)
          return (
            <label key={c.id} className={linha}>
              <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={marcadas.has(c.id)} onChange={() => alternar(c.id)} />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{c.descricao}</span>
                <span className="block truncate text-xs text-muted">
                  {nomeCategoria.get(c.categoriaId)}
                  {parcela && ` · ${parcela}`}
                  {outra && !marcadas.has(c.id) && ` · em "${outra}"`}
                </span>
              </span>
              <span className="tabular text-muted">{formatBRL(valorNoMes(c, mes))}</span>
            </label>
          )
        })}
        <label className={linha}>
          <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={incluirTransporte} onChange={(e) => onIncluirTransporte(e.target.checked)} />
          <span className="min-w-0 flex-1">
            <span className="block truncate">Transporte por aplicativo</span>
            <span className="block truncate text-xs text-muted">Maior gasto mensal</span>
          </span>
          <span className="tabular text-muted">{formatBRL(maiorGastoTransporte)}</span>
        </label>
      </div>
      <span className="text-xs text-muted">Cada conta é paga por uma economia só: marcar uma conta que está em outra economia a transfere para esta.</span>
    </div>
  )
}

export function EconomiaDialog(
  props: FormDialogProps<EconomiaInput> & {
    bancos: Banco[]
    contas: ContaFixa[]
    categorias: Categoria[]
    economias: Economia[]
    /** Economia em edição (null = nova). */
    economiaId: number | null
    maiorGastoTransporte: Cents
  }
) {
  const { open, onOpenChange, inicial, editando, salvando, onSalvar, onExcluir, excluindo, bancos, contas, categorias, economias, economiaId, maiorGastoTransporte } =
    props
  const form = useFormDialog(economiaInput, inicial, open)
  const { errors } = form.formState
  const contaIds = form.watch('contaIds') ?? []
  const incluirTransporte = form.watch('incluirTransporte') ?? false
  const valorFixo = form.watch('valorFixo') ?? 0
  const total =
    contas.filter((c) => contaIds.includes(c.id)).reduce((a, c) => a + valorNoMes(c, mesAtual()), 0) + (incluirTransporte ? maiorGastoTransporte : 0) + valorFixo
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editando ? 'Editar economia' : 'Nova economia'}
      footer={<Rodape form="form-economia" salvando={salvando} onCancelar={() => onOpenChange(false)} onExcluir={editando ? onExcluir : undefined} excluindo={excluindo} />}
    >
      <form id="form-economia" className="space-y-4" onSubmit={form.handleSubmit((v) => onSalvar(v as EconomiaInput))}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Nome" error={errors.nome?.message}>
            <Input autoFocus={!TOQUE} {...form.register('nome')} />
          </Field>
          <Field label="Banco" error={errors.bancoId?.message}>
            <Select {...form.register('bancoId', { valueAsNumber: true })}>
              {bancos
                .filter((b) => b.ativo || b.id === inicial.bancoId)
                .map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
            </Select>
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Guardar em" error={errors.destino?.message}>
            <Select {...form.register('destino')}>
              <option value="caixinha">Caixinha</option>
              <option value="conta">Conta bancária</option>
            </Select>
          </Field>
          <Field label="% do CDI" error={errors.percentualCdi?.message}>
            <Controller
              control={form.control}
              name="percentualCdi"
              render={({ field }) => (
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={field.value ?? ''}
                  onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))}
                />
              )}
            />
          </Field>
        </div>
        <SeletorContas
          contas={contas}
          categorias={categorias}
          economias={economias}
          economiaId={economiaId}
          maiorGastoTransporte={maiorGastoTransporte}
          selecionadas={contaIds}
          onChange={(ids) => form.setValue('contaIds', ids, { shouldDirty: true })}
          incluirTransporte={incluirTransporte}
          onIncluirTransporte={(incluir) => form.setValue('incluirTransporte', incluir, { shouldDirty: true })}
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Valor fixo por mês (opcional)" error={errors.valorFixo?.message}>
            <Controller control={form.control} name="valorFixo" render={({ field }) => <MoneyInput value={field.value ?? null} onChange={field.onChange} />} />
          </Field>
          <div className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium">Guardar por mês</span>
            <span className="flex h-9 items-center text-base font-semibold tabular">{formatBRL(total)}</span>
          </div>
        </div>
        <Field label="Observações" error={errors.observacoes?.message}>
          <Textarea rows={3} {...form.register('observacoes')} />
        </Field>
      </form>
    </Dialog>
  )
}

// ---- Banco --------------------------------------------------------------------
/** Escolha da cor do banco: automática (marca/nome), uma das sugeridas ou qualquer cor. */
function SeletorCor({ valor, nome, onChange, erro }: { valor: string | null; nome: string; onChange: (cor: string | null) => void; erro?: string }) {
  const automatica = corAutomaticaBanco(nome)
  const atual = valor ?? automatica
  const amostra = (cor: string, selecionada: boolean, rotulo: string, aoClicar: () => void) => (
    <button
      key={rotulo}
      type="button"
      title={rotulo}
      aria-label={rotulo}
      aria-pressed={selecionada}
      onClick={aoClicar}
      className={cn('h-7 w-7 pointer-coarse:h-9 pointer-coarse:w-9 cursor-pointer rounded-full ring-offset-2 transition', selecionada ? 'ring-2 ring-slate-700' : 'hover:scale-110')}
      style={{ background: cor }}
    />
  )
  return (
    <div className="space-y-2 text-sm">
      <span className="font-medium">Cor</span>
      <button
        type="button"
        onClick={() => onChange(null)}
        aria-pressed={valor === null}
        className={cn('flex h-7 pointer-coarse:h-11 pointer-coarse:px-4 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs', valor === null ? 'bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200')}
      >
        <span className="h-3.5 w-3.5 rounded-full" style={{ background: automatica }} />
        Automática
      </button>
      {/* Cores predefinidas e, logo depois, a cor personalizada, numa linha só quando cabem. */}
      <div className="flex flex-wrap items-center gap-2 pointer-coarse:gap-3">
        {CORES_SUGERIDAS.map((cor) => amostra(cor, valor?.toLowerCase() === cor, cor, () => onChange(cor)))}
        <label className="relative h-7 w-7 pointer-coarse:h-9 pointer-coarse:w-9 cursor-pointer overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" title="Outra cor">
          <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={atual} onChange={(e) => onChange(e.target.value)} aria-label="Outra cor" />
        </label>
      </div>
      <p className="flex items-center gap-2 text-xs text-muted">
        <span className="h-3 w-3 rounded-sm" style={{ background: atual }} />
        {valor === null ? 'Cor automática (marca do banco ou derivada do nome).' : `Cor escolhida: ${valor}`}
      </p>
      {erro && <span className="text-xs text-negative">{erro}</span>}
    </div>
  )
}

export function BancoDialog(props: FormDialogProps<BancoInput>) {
  const { open, onOpenChange, inicial, editando, salvando, onSalvar, onExcluir, excluindo } = props
  const form = useFormDialog(bancoInput, inicial, open)
  const { errors } = form.formState
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editando ? 'Editar banco' : 'Novo banco'}
      footer={<Rodape form="form-banco" salvando={salvando} onCancelar={() => onOpenChange(false)} onExcluir={editando ? onExcluir : undefined} excluindo={excluindo} />}
    >
      <form id="form-banco" className="space-y-4" onSubmit={form.handleSubmit((v) => onSalvar(v as BancoInput))}>
        <Field label="Nome" error={errors.nome?.message}>
          <Input autoFocus={!TOQUE} {...form.register('nome')} />
        </Field>
        <Controller
          control={form.control}
          name="cor"
          render={({ field }) => <SeletorCor valor={field.value ?? null} nome={form.watch('nome') ?? ''} onChange={field.onChange} erro={errors.cor?.message} />}
        />
        <label className="flex items-center gap-2 text-sm pointer-coarse:min-h-11">
          <input type="checkbox" className="h-4 w-4 accent-primary" {...form.register('ativo')} />
          Ativo (aparece na grade de saldos e na escolha do banco das economias)
        </label>
      </form>
    </Dialog>
  )
}
