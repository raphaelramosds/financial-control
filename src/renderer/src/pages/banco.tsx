import { zodResolver } from '@hookform/resolvers/zod'
import { CircleCheck, CircleDollarSign, Landmark, Palette } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Navigate, useParams } from 'react-router-dom'
import { corAutomaticaBanco, CORES_SUGERIDAS } from '@shared/cores'
import type { Cents } from '@shared/money'
import { mesAtual, mesLabel } from '@shared/month'
import { bancoInput, type BancoInput } from '@shared/schemas'
import type { Banco, SaldoBancario } from '@shared/types'
import { Carregando, classeFormulario, LegendaObrigatorio, Page, RodapeFormulario } from '@renderer/components/page'
import { Campos, Field, Input, Interruptor, LinhaCampo } from '@renderer/components/ui'
import { MoneyInput } from '@renderer/components/ui/money-input'
import { api, useAcao, useBancos, useSaldos } from '@renderer/lib/api'
import { useVoltar } from '@renderer/lib/navegacao'
import { cn, TOQUE } from '@renderer/lib/utils'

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
      className={cn('h-7 w-7 pointer-coarse:h-9 pointer-coarse:w-9 cursor-pointer rounded-full border border-foreground/25 ring-offset-2 ring-offset-surface transition', selecionada ? 'ring-2 ring-foreground' : 'hover:scale-110')}
      style={{ background: cor }}
    />
  )
  return (
    <LinhaCampo
      label="Cor"
      icone={Palette}
      compacto
      error={erro}
      dica={
        <div className="space-y-3">
          <p className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-sm ring-1 ring-foreground/25" style={{ background: atual }} />
            {valor === null ? 'Cor automática (marca do banco ou derivada do nome).' : `Cor escolhida: ${valor}`}
          </p>
          {/* Cores predefinidas e, logo depois, a cor personalizada, numa linha só quando cabem. */}
          <div className="flex flex-wrap items-center gap-2 pointer-coarse:gap-3">
            {CORES_SUGERIDAS.map((cor) => amostra(cor, valor?.toLowerCase() === cor, cor, () => onChange(cor)))}
            <label className="relative h-7 w-7 pointer-coarse:h-9 pointer-coarse:w-9 cursor-pointer overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" title="Outra cor">
              <input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={atual} onChange={(e) => onChange(e.target.value)} aria-label="Outra cor" />
            </label>
          </div>
        </div>
      }
    >
      <button
        type="button"
        onClick={() => onChange(null)}
        aria-pressed={valor === null}
        className={cn('flex h-9 pointer-coarse:h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm', valor === null ? 'bg-primary font-semibold text-primary-foreground' : 'bg-elevado hover:bg-contorno/50')}
      >
        <span className="h-3.5 w-3.5 rounded-full ring-1 ring-primary-foreground" style={{ background: automatica }} />
        Automática
      </button>
    </LinhaCampo>
  )
}

function Formulario({ registro, saldos }: { registro: Banco | null; saldos: SaldoBancario[] }) {
  const voltar = useVoltar('/economias')
  const mes = mesAtual()
  const lancado = saldos.find((s) => s.bancoId === registro?.id && s.mes === mes)?.saldo ?? null
  const [saldo, setSaldo] = useState<Cents | null>(lancado)
  const form = useForm<BancoInput>({
    resolver: zodResolver(bancoInput) as never,
    defaultValues: { nome: registro?.nome ?? '', ativo: registro?.ativo ?? true, cor: registro?.cor ?? null }
  })
  const { errors } = form.formState
  const salvar = useAcao(async (v: BancoInput) => {
    const banco = registro ? await api.bancos.update(registro.id, v) : await api.bancos.create(v)
    // esvaziar um saldo já lançado o zera, como na tela de saldos por mês
    if (saldo !== lancado) await api.saldos.upsert({ bancoId: banco.id, mes, saldo: saldo ?? 0 })
    voltar()
  }, 'Banco salvo.')
  const remover = useAcao(async (id: number) => {
    await api.bancos.remove(id)
    voltar()
  }, 'Banco excluído.')
  return (
    <Page
      title={registro ? 'Editar banco' : 'Novo banco'}
      pai="/economias"
      rodape={
        <RodapeFormulario
          form="form-banco"
          salvando={salvar.isPending}
          excluir={
            registro
              ? {
                  rotulo: 'Excluir banco',
                  excluindo: remover.isPending,
                  onClick: () => window.confirm(`Excluir "${registro.nome}"? Todos os saldos lançados deste banco também serão apagados.`) && remover.mutate([registro.id])
                }
              : undefined
          }
        />
      }
    >
      <form id="form-banco" noValidate className={classeFormulario} onSubmit={form.handleSubmit((v) => salvar.mutate([v]))}>
        <LegendaObrigatorio />
        <Campos>
          <Field label="Nome" icone={Landmark} obrigatorio error={errors.nome?.message}>
            <Input autoFocus={!TOQUE && !registro} placeholder="Ex.: Conta principal" {...form.register('nome')} />
          </Field>
          <Field label={`Saldo no fim ${registro ? `de ${mesLabel(mes).replace('/', ' ')}` : 'do mês'}`} icone={CircleDollarSign} dica="Opcional.">
            <MoneyInput allowNegative value={saldo} onChange={setSaldo} />
          </Field>
        </Campos>
        <Campos>
          <Controller
            control={form.control}
            name="cor"
            render={({ field }) => <SeletorCor valor={field.value ?? null} nome={form.watch('nome') ?? ''} onChange={field.onChange} erro={errors.cor?.message} />}
          />
          <Interruptor label="Banco ativo" icone={CircleCheck} dica="Aparece nos saldos por mês e na escolha do banco das economias." {...form.register('ativo')} />
        </Campos>
      </form>
    </Page>
  )
}

/** Novo banco (id "novo") ou edição. */
export function BancoPage() {
  const { id } = useParams()
  const { data: bancos } = useBancos()
  const { data: saldos } = useSaldos()
  if (!bancos || !saldos) return <Carregando />
  const registro = bancos.find((b) => String(b.id) === id) ?? null
  if (!registro && id !== 'novo') return <Navigate to="/economias" replace />
  return <Formulario key={id} registro={registro} saldos={saldos} />
}
