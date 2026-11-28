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
import type { Banco, Economia, Categoria } from '@shared/types'
import { cn } from '@renderer/lib/utils'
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
export function ContaFixaDialog(props: FormDialogProps<ContaFixaInput> & { categorias: Categoria[]; economias: Economia[] }) {
  const { open, onOpenChange, inicial, editando, salvando, onSalvar, onExcluir, excluindo, categorias, economias } = props
  const form = useFormDialog(contaFixaInput, inicial, open)
  const { errors } = form.formState
  const categoriaId = form.watch('categoriaId')
  const ehAVista = categorias.find((c) => c.id === Number(categoriaId))?.tipo === 'a_vista'
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editando ? 'Editar conta fixa' : 'Nova conta fixa'}
      footer={<Rodape form="form-conta" salvando={salvando} onCancelar={() => onOpenChange(false)} onExcluir={editando ? onExcluir : undefined} excluindo={excluindo} />}
    >
      <form id="form-conta" className="space-y-4" onSubmit={form.handleSubmit((v) => onSalvar(v as ContaFixaInput))}>
        <Field label="Descrição" error={errors.descricao?.message}>
          <Input autoFocus {...form.register('descricao')} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Categoria" error={errors.categoriaId?.message}>
            <Select {...form.register('categoriaId', { valueAsNumber: true })}>
              {categorias.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nome}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Valor" error={errors.valor?.message}>
            <Controller control={form.control} name="valor" render={({ field }) => <MoneyInput value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} />} />
          </Field>
        </div>
        {ehAVista && (
          <Field label="Pagar pela economia" error={errors.economiaDestinoId?.message}>
            <Controller
              control={form.control}
              name="economiaDestinoId"
              render={({ field }) => (
                <Select value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : null)}>
                  <option value="">— Nenhuma —</option>
                  {economias
                    .filter((c) => c.regraCalculo === 'contas_a_vista')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                </Select>
              )}
            />
            <span className="text-xs text-muted">Contas vinculadas somam no valor da economia "Contas à vista".</span>
          </Field>
        )}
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
      <form id="form-receita" className="grid grid-cols-2 gap-4" onSubmit={form.handleSubmit((v) => onSalvar(v as ReceitaFixaInput))}>
        <Field label="Descrição" error={errors.descricao?.message}>
          <Input autoFocus {...form.register('descricao')} />
        </Field>
        <Field label="Valor" error={errors.valor?.message}>
          <Controller control={form.control} name="valor" render={({ field }) => <MoneyInput value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} />} />
        </Field>
      </form>
    </Dialog>
  )
}

// ---- Economia -----------------------------------------------------------------
export function EconomiaDialog(props: FormDialogProps<EconomiaInput> & { bancos: Banco[] }) {
  const { open, onOpenChange, inicial, editando, salvando, onSalvar, onExcluir, excluindo, bancos } = props
  const form = useFormDialog(economiaInput, inicial, open)
  const { errors } = form.formState
  const tipoValor = form.watch('tipoValor')
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={editando ? 'Editar economia' : 'Nova economia'}
      footer={<Rodape form="form-economia" salvando={salvando} onCancelar={() => onOpenChange(false)} onExcluir={editando ? onExcluir : undefined} excluindo={excluindo} />}
    >
      <form id="form-economia" className="space-y-4" onSubmit={form.handleSubmit((v) => onSalvar(v as EconomiaInput))}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Nome" error={errors.nome?.message}>
            <Input autoFocus {...form.register('nome')} />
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
        <div className="grid grid-cols-2 gap-4">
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
        <div className="grid grid-cols-2 gap-4">
          <Field label="Tipo de valor">
            <Select {...form.register('tipoValor')}>
              <option value="fixo">Valor fixo</option>
              <option value="calculado">Calculado automaticamente</option>
            </Select>
          </Field>
          {tipoValor === 'fixo' ? (
            <Field label="Guardar por mês" error={errors.valorFixo?.message}>
              <Controller control={form.control} name="valorFixo" render={({ field }) => <MoneyInput value={field.value ?? null} onChange={field.onChange} />} />
            </Field>
          ) : (
            <Field label="Regra de cálculo" error={errors.regraCalculo?.message}>
              <Controller
                control={form.control}
                name="regraCalculo"
                render={({ field }) => (
                  <Select value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value || null)}>
                    <option value="">— Escolha —</option>
                    <option value="fatura_cartao">Fatura cartão</option>
                    <option value="contas_a_vista">Contas à vista</option>
                  </Select>
                )}
              />
            </Field>
          )}
        </div>
        {tipoValor === 'calculado' && (
          <div className="space-y-1 rounded-md bg-slate-50 px-3 py-2 text-xs text-muted">
            <p>
              <strong>Fatura cartão</strong>: assinaturas + maior gasto mensal com transporte.
            </p>
            <p>
              <strong>Contas à vista</strong>: soma das contas fixas "À vista" vinculadas a esta economia.
            </p>
          </div>
        )}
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
      className={cn('h-7 w-7 cursor-pointer rounded-full ring-offset-2 transition', selecionada ? 'ring-2 ring-slate-700' : 'hover:scale-110')}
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
        className={cn('flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs', valor === null ? 'bg-slate-700 text-white' : 'bg-slate-100 hover:bg-slate-200')}
      >
        <span className="h-3.5 w-3.5 rounded-full" style={{ background: automatica }} />
        Automática
      </button>
      {/* Cores predefinidas e, logo depois, a cor personalizada, todas numa linha só. */}
      <div className="flex items-center gap-2">
        {CORES_SUGERIDAS.map((cor) => amostra(cor, valor?.toLowerCase() === cor, cor, () => onChange(cor)))}
        <label className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" title="Outra cor">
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
          <Input autoFocus {...form.register('nome')} />
        </Field>
        <Controller
          control={form.control}
          name="cor"
          render={({ field }) => <SeletorCor valor={field.value ?? null} nome={form.watch('nome') ?? ''} onChange={field.onChange} erro={errors.cor?.message} />}
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-primary" {...form.register('ativo')} />
          Ativo (aparece na grade de saldos e na escolha do banco das economias)
        </label>
      </form>
    </Dialog>
  )
}
