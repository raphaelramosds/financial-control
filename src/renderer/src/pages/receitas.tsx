import { zodResolver } from '@hookform/resolvers/zod'
import { CircleDollarSign, PencilLine, Plus } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form'
import { Link, Navigate, useParams } from 'react-router-dom'
import { formatBRL } from '@shared/money'
import { receitaFixaInput, type ReceitaFixaInput } from '@shared/schemas'
import type { ReceitaFixa } from '@shared/types'
import { Carregando, classeFormulario, LegendaObrigatorio, Page, RodapeFormulario, VALOR_DESTAQUE } from '@renderer/components/page'
import { Button, Campos, Destaque, EmptyState, Field, Input, Linha, Lista } from '@renderer/components/ui'
import { MoneyInput } from '@renderer/components/ui/money-input'
import { api, useAcao, useReceitasFixas } from '@renderer/lib/api'
import { useVoltar } from '@renderer/lib/navegacao'
import { TOQUE } from '@renderer/lib/utils'

export function ReceitasPage() {
  const { data: receitas } = useReceitasFixas()
  return (
    <Page
      title="Receitas"
      pai="/inicio"
      acao={
        <Button asChild>
          <Link to="/receitas/nova">
            {/* só o ícone nas telas muito estreitas, para o título caber */}
            <Plus className="h-5 w-5" /> <span className="@max-xs:sr-only">Nova receita</span>
          </Link>
        </Button>
      }
    >
      {!receitas ? (
        <Carregando />
      ) : (
        <div className="space-y-4">
          <Destaque rotulo="Total por mês" valor={formatBRL(receitas.reduce((s, r) => s + r.valor, 0))} />
          <Lista>
            {receitas.length === 0 && <EmptyState>Nenhuma receita cadastrada.</EmptyState>}
            {receitas.map((r) => (
              <Linha key={r.id} para={`/receitas/${r.id}`} titulo={r.descricao} detalhe="Todo mês" valor={formatBRL(r.valor)} />
            ))}
          </Lista>
        </div>
      )}
    </Page>
  )
}

function Formulario({ registro }: { registro: ReceitaFixa | null }) {
  const voltar = useVoltar('/receitas')
  const form = useForm<ReceitaFixaInput>({
    resolver: zodResolver(receitaFixaInput),
    defaultValues: { descricao: registro?.descricao ?? '', valor: registro?.valor }
  })
  const { errors } = form.formState
  const salvar = useAcao(async (v: ReceitaFixaInput) => {
    if (registro) await api.receitasFixas.update(registro.id, v)
    else await api.receitasFixas.create(v)
    voltar()
  }, 'Receita salva.')
  const remover = useAcao(async (id: number) => {
    await api.receitasFixas.remove(id)
    voltar()
  }, 'Receita excluída.')
  return (
    <Page
      title={registro ? 'Editar receita' : 'Nova receita'}
      pai="/receitas"
      rodape={
        <RodapeFormulario
          form="form-receita"
          salvando={salvar.isPending}
          excluir={registro ? { rotulo: 'Excluir receita', excluindo: remover.isPending, onClick: () => window.confirm(`Excluir "${registro.descricao}"?`) && remover.mutate([registro.id]) } : undefined}
        />
      }
    >
      <form id="form-receita" noValidate className={classeFormulario} onSubmit={form.handleSubmit((v) => salvar.mutate([v]))}>
        <LegendaObrigatorio />
        <Campos>
          <Field label="Descrição" icone={PencilLine} obrigatorio error={errors.descricao?.message}>
            <Input autoFocus={!TOQUE && !registro} placeholder="Ex.: Salário" {...form.register('descricao')} />
          </Field>
          <Field label="Valor por mês" icone={CircleDollarSign} destaque obrigatorio error={errors.valor?.message}>
            <Controller control={form.control} name="valor" render={({ field }) => <MoneyInput className={VALOR_DESTAQUE} value={field.value ?? null} onChange={(v) => field.onChange(v ?? undefined)} />} />
          </Field>
        </Campos>
      </form>
    </Page>
  )
}

/** Nova receita (id "nova") ou edição. */
export function ReceitaPage() {
  const { id } = useParams()
  const { data: receitas } = useReceitasFixas()
  if (!receitas) return <Carregando />
  const registro = receitas.find((r) => String(r.id) === id) ?? null
  if (!registro && id !== 'nova') return <Navigate to="/receitas" replace />
  return <Formulario key={id} registro={registro} />
}
