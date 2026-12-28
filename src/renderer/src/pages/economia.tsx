import { zodResolver } from '@hookform/resolvers/zod'
import { Car, ChevronDown, CircleDollarSign, Landmark, PencilLine, Percent, PiggyBank, Receipt, StickyNote } from 'lucide-react'
import { useId, useState } from 'react'
import { z } from 'zod'
import { Controller, useForm } from 'react-hook-form'
import { Navigate, useParams } from 'react-router-dom'
import { formatBRL, type Cents } from '@shared/money'
import { mesAtual } from '@shared/month'
import { valorNoMes } from '@shared/parcelas'
import { bancoInput, economiaInput, type DestinoEconomia, type EconomiaInput } from '@shared/schemas'
import type { Banco, ContaFixa, EconomiaComValor } from '@shared/types'
import { Carregando, classeFormulario, LegendaObrigatorio, Page, RodapeFormulario, VALOR_DESTAQUE } from '@renderer/components/page'
import { CaixaMarcacao, Campos, classeLinha, ConteudoLinha, Destaque, EmptyState, Field, Input, Interruptor, Segmentado, Select, Textarea } from '@renderer/components/ui'
import { MoneyInput } from '@renderer/components/ui/money-input'
import { api, useAcao, useBancos, useContasFixas, useResumoOrcamento } from '@renderer/lib/api'
import { DESTINO_LABEL, detalhes, diaLabel, plural, porVencimento, quitada, repeticao, valorMensal } from '@renderer/lib/contas'
import { useVoltar } from '@renderer/lib/navegacao'
import { cn, TOQUE } from '@renderer/lib/utils'

/** Contas pagas pela economia: o resumo e, ao clicar, a lista para marcar, ali mesmo. */
function ContasPagas({ contas, economias, economiaId, marcadas, onChange }: { contas: ContaFixa[]; economias: EconomiaComValor[]; economiaId: number | null; marcadas: number[]; onChange: (ids: number[]) => void }) {
  const [aberta, setAberta] = useState(false)
  const lista = useId()
  const mes = mesAtual()
  const nomeEconomia = new Map(economias.map((e) => [e.id, e.nome]))
  const pagas = porVencimento(contas.filter((c) => marcadas.includes(c.id)))
  const visiveis = porVencimento(contas.filter((c) => !quitada(c, mes) || marcadas.includes(c.id) || (economiaId !== null && c.economiaDestinoId === economiaId)))
  const situacao = (c: ContaFixa) => {
    if (c.economiaDestinoId === null || c.economiaDestinoId === economiaId) return detalhes(diaLabel(c), repeticao(c, mes))
    const atual = nomeEconomia.get(c.economiaDestinoId) ?? 'outra economia'
    return marcadas.includes(c.id) ? `Deixa de ser paga por ${atual}` : `Hoje paga por ${atual}`
  }
  return (
    <div>
      <Field label="Contas que ela paga" icone={Receipt} dica={pagas.length > 0 ? pagas.map((c) => c.descricao).join(', ') : 'Ex.: plano de saúde e academia. O valor delas entra no total a guardar por mês.'}>
        <button
          type="button"
          aria-expanded={aberta}
          aria-controls={lista}
          onClick={() => setAberta(!aberta)}
          className={cn('flex min-h-11 w-full cursor-pointer items-center justify-end gap-1 text-right font-medium outline-none', pagas.length === 0 && 'text-primary')}
        >
          {pagas.length === 0 ? 'Escolher contas' : detalhes(plural(pagas.length, 'conta', 'contas'), formatBRL(pagas.reduce((t, c) => t + valorNoMes(c, mes), 0)))}
          <ChevronDown className={cn('-mr-1 h-5 w-5 shrink-0 text-muted transition-transform', aberta && 'rotate-180')} aria-hidden />
        </button>
      </Field>
      <ul id={lista} hidden={!aberta} aria-label="Contas que ela paga" className="divide-y divide-border border-t border-border">
        {visiveis.length === 0 && (
          <li>
            <EmptyState>Nenhuma conta cadastrada.</EmptyState>
          </li>
        )}
        {visiveis.map((c) => (
          <li key={c.id}>
            {/* no computador, o nome fica alinhado aos dos campos */}
            <label className={cn(classeLinha, 'min-h-16 cursor-pointer py-2 hover:bg-elevado/50 max-sm:px-4 sm:px-5')}>
              <span className="grid w-10 shrink-0 place-items-center">
                <CaixaMarcacao checked={marcadas.includes(c.id)} onChange={(e) => onChange(e.target.checked ? [...marcadas, c.id] : marcadas.filter((id) => id !== c.id))} />
              </span>
              <ConteudoLinha titulo={c.descricao} detalhe={situacao(c)}>
                <span className="shrink-0 font-semibold tabular max-sm:text-sm">{formatBRL(valorMensal(c, mes))}</span>
              </ConteudoLinha>
            </label>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** O formulário aceita um banco que ainda não existe: `novoBanco` é o nome dele, ou null quando se usa `bancoId`. */
const economiaForm = economiaInput.extend({ bancoId: z.number(), novoBanco: bancoInput.shape.nome.nullable() })
type EconomiaForm = z.input<typeof economiaForm>
const NOVO_BANCO = 'novo'

/** O que muda entre os dois lugares onde o dinheiro pode ficar. */
const DESTINO_DICA: Record<DestinoEconomia, string> = {
  caixinha: 'Separado do saldo, numa caixinha ou cofrinho do banco.',
  conta: 'Junto com o saldo da conta, sem separar no banco.'
}

const dadosDe = (e: EconomiaComValor): EconomiaInput => ({
  bancoId: e.bancoId,
  destino: e.destino,
  nome: e.nome,
  percentualCdi: e.percentualCdi,
  observacoes: e.observacoes,
  contaIds: e.contaIds,
  incluirTransporte: e.incluirTransporte,
  valorFixo: e.valorFixo
})

function Formulario({
  registro,
  bancos,
  contas,
  economias,
  maiorGastoTransporte
}: {
  registro: EconomiaComValor | null
  bancos: Banco[]
  contas: ContaFixa[]
  economias: EconomiaComValor[]
  maiorGastoTransporte: Cents
}) {
  const voltar = useVoltar('/economias')
  const bancoInicial = bancos.find((b) => b.ativo)
  const form = useForm<EconomiaForm>({
    resolver: zodResolver(economiaForm) as never,
    defaultValues: registro
      ? { ...dadosDe(registro), novoBanco: null }
      : { bancoId: bancoInicial?.id ?? 0, novoBanco: bancoInicial ? null : '', destino: 'caixinha', nome: '', percentualCdi: 100, observacoes: '', contaIds: [], incluirTransporte: false, valorFixo: null }
  })
  const { errors } = form.formState
  const { destino = 'caixinha', contaIds = [], incluirTransporte, valorFixo, bancoId, novoBanco } = form.watch()
  const salvar = useAcao(async ({ novoBanco, ...v }: EconomiaForm) => {
    if (novoBanco !== null) {
      v.bancoId = (await api.bancos.create({ nome: novoBanco })).id
      // se a economia não for salva, a próxima tentativa usa o banco já criado
      form.setValue('bancoId', v.bancoId)
      form.setValue('novoBanco', null)
    }
    if (registro) await api.economias.update(registro.id, v)
    else await api.economias.create(v)
    voltar()
  }, 'Economia salva.')
  const remover = useAcao(async (id: number) => {
    await api.economias.remove(id)
    voltar()
  }, 'Economia excluída.')

  const mes = mesAtual()
  const totalContas = contas.filter((c) => contaIds.includes(c.id)).reduce((s, c) => s + valorNoMes(c, mes), 0)
  const transporte = incluirTransporte ? maiorGastoTransporte : 0
  const bancosDisponiveis = bancos.filter((b) => b.ativo || b.id === registro?.bancoId)
  return (
    <Page
      title={registro ? registro.nome : 'Nova economia'}
      pai="/economias"
      rodape={
        <RodapeFormulario
          form="form-economia"
          salvando={salvar.isPending}
          excluir={
            registro
              ? { rotulo: 'Excluir economia', excluindo: remover.isPending, onClick: () => window.confirm(`Excluir a economia "${registro.nome}"? As contas pagas por ela ficam sem economia.`) && remover.mutate([registro.id]) }
              : undefined
          }
        />
      }
    >
      <form id="form-economia" noValidate className={classeFormulario} onSubmit={form.handleSubmit((v) => salvar.mutate([v]))}>
        {registro ? (
          <Destaque
            rotulo="Guardar por mês"
            valor={formatBRL(totalContas + transporte + (valorFixo ?? 0))}
            detalhe={`${formatBRL(totalContas)} em contas${incluirTransporte ? ` + ${formatBRL(transporte)} de transporte` : ''} + ${formatBRL(valorFixo ?? 0)} de valor extra`}
          />
        ) : (
          <p className="text-muted">
            Economia é o dinheiro que você separa todo mês para um objetivo, como uma viagem, ou para pagar contas, como &quot;Saúde&quot; para o plano e a academia.
          </p>
        )}
        <LegendaObrigatorio />
        <Campos>
          <Field label="Nome" icone={PencilLine} obrigatorio error={errors.nome?.message}>
            <Input autoFocus={!TOQUE && !registro} placeholder="Ex.: Saúde ou Viagem" {...form.register('nome')} />
          </Field>
          <Field
            label={registro ? 'Valor extra por mês' : 'Valor para guardar por mês'}
            icone={CircleDollarSign}
            destaque
            dica="Sem contar as contas que ela paga: o valor delas já é somado."
            error={errors.valorFixo?.message}
          >
            <Controller control={form.control} name="valorFixo" render={({ field }) => <MoneyInput className={VALOR_DESTAQUE} value={field.value ?? null} onChange={field.onChange} />} />
          </Field>
        </Campos>
        <Campos>
          {bancosDisponiveis.length > 0 && (
            <Field label="Banco" icone={Landmark} obrigatorio error={errors.bancoId?.message}>
              <Select
                value={novoBanco === null ? bancoId : NOVO_BANCO}
                onChange={(e) => {
                  const novo = e.target.value === NOVO_BANCO
                  form.setValue('novoBanco', novo ? '' : null)
                  form.clearErrors('novoBanco')
                  if (!novo) form.setValue('bancoId', Number(e.target.value))
                }}
              >
                {bancosDisponiveis.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
                <option value={NOVO_BANCO}>Novo banco</option>
              </Select>
            </Field>
          )}
          {novoBanco !== null && (
            <Field
              label={bancosDisponiveis.length > 0 ? 'Nome do banco' : 'Banco'}
              icone={Landmark}
              obrigatorio
              dica="Será cadastrado ao salvar a economia. A cor e o saldo podem ser ajustados depois."
              error={errors.novoBanco?.message}
            >
              <Input autoFocus={bancosDisponiveis.length > 0} placeholder="Ex.: Nubank" {...form.register('novoBanco')} />
            </Field>
          )}
          <Segmentado
            rotulo="Onde guardar"
            icone={PiggyBank}
            obrigatorio
            dica={DESTINO_DICA[destino]}
            valor={destino}
            opcoes={[
              { valor: 'caixinha', rotulo: DESTINO_LABEL.caixinha },
              { valor: 'conta', rotulo: DESTINO_LABEL.conta }
            ]}
            onChange={(v) => form.setValue('destino', v)}
          />
          <Field label="% do CDI" icone={Percent} error={errors.percentualCdi?.message}>
            <Controller
              control={form.control}
              name="percentualCdi"
              render={({ field }) => (
                <Input type="number" inputMode="decimal" min={0} step="any" value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))} />
              )}
            />
          </Field>
        </Campos>
        <Campos>
          <ContasPagas contas={contas} economias={economias} economiaId={registro?.id ?? null} marcadas={contaIds} onChange={(ids) => form.setValue('contaIds', ids)} />
          <Interruptor
            label="Guardar também para Uber, 99 e outros apps de transporte"
            icone={Car}
            dica={
              maiorGastoTransporte > 0
                ? `Separa ${formatBRL(maiorGastoTransporte)} por mês, o valor do mês em que você mais gastou, para o próximo já estar coberto.`
                : 'Separa o valor do mês em que você mais gastou, para o próximo já estar coberto. Você ainda não lançou gastos: use o cartão "Maior gasto com transporte", no Início.'
            }
            {...form.register('incluirTransporte')}
          />
          <Field label="Observações" icone={StickyNote} empilhado error={errors.observacoes?.message}>
            <Textarea rows={2} placeholder="Escreva aqui, se quiser" {...form.register('observacoes')} />
          </Field>
        </Campos>
      </form>
    </Page>
  )
}

/** Nova economia (id "nova") ou edição. */
export function EconomiaPage() {
  const { id } = useParams()
  const { data: resumo } = useResumoOrcamento()
  const { data: bancos } = useBancos()
  const { data: contas } = useContasFixas()
  if (!resumo || !bancos || !contas) return <Carregando />
  const registro = resumo.economias.find((e) => String(e.id) === id) ?? null
  if (!registro && id !== 'nova') return <Navigate to="/economias" replace />
  return <Formulario key={id} registro={registro} bancos={bancos} contas={contas} economias={resumo.economias} maiorGastoTransporte={resumo.maiorGastoTransporte} />
}
