import { zodResolver } from '@hookform/resolvers/zod'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { formatBRL, type Cents } from '@shared/money'
import { mesAtual } from '@shared/month'
import { valorNoMes } from '@shared/parcelas'
import { economiaInput, type DestinoEconomia, type EconomiaInput } from '@shared/schemas'
import type { Banco, ContaFixa, EconomiaComValor } from '@shared/types'
import { Carregando, classeFormulario, LINHA_INTEIRA, MaisOpcoes, Page, RodapeFormulario } from '@renderer/components/page'
import { Button, classeLinha, ConteudoLinha, Destaque, EmptyState, Field, Input, Linha, Lista, Segmentado, Select, Textarea } from '@renderer/components/ui'
import { MoneyInput } from '@renderer/components/ui/money-input'
import { api, useAcao, useBancos, useContasFixas, useResumoOrcamento } from '@renderer/lib/api'
import { DESTINO_LABEL, detalhes, diaLabel, plural, porVencimento, quitada, repeticao, valorMensal } from '@renderer/lib/contas'
import { useVoltar } from '@renderer/lib/navegacao'
import { cn, TOQUE } from '@renderer/lib/utils'

/** Escolha das contas pagas pela economia. */
function VincularContas({
  nome,
  pai,
  contas,
  economias,
  economiaId,
  iniciais,
  salvando,
  onSalvar
}: {
  nome: string
  pai: string
  contas: ContaFixa[]
  economias: EconomiaComValor[]
  economiaId: number | null
  iniciais: number[]
  salvando: boolean
  onSalvar: (ids: number[]) => void
}) {
  const [marcadas, setMarcadas] = useState(() => new Set(iniciais))
  const mes = mesAtual()
  const nomeEconomia = new Map(economias.map((e) => [e.id, e.nome]))
  const visiveis = porVencimento(contas.filter((c) => !quitada(c, mes) || iniciais.includes(c.id)))
  const situacao = (c: ContaFixa) => {
    if (marcadas.has(c.id) || (economiaId !== null && c.economiaDestinoId === economiaId)) return repeticao(c, mes)
    return c.economiaDestinoId === null ? 'Sem economia' : `Hoje paga por ${nomeEconomia.get(c.economiaDestinoId) ?? 'outra economia'}`
  }
  const alternar = (id: number) =>
    setMarcadas((m) => {
      const nova = new Set(m)
      if (!nova.delete(id)) nova.add(id)
      return nova
    })
  return (
    <Page
      title={nome ? `Contas pagas por ${nome}` : 'Contas pagas'}
      pai={pai}
      rodape={
        <Button size="grande" disabled={salvando} onClick={() => onSalvar([...marcadas])}>
          {salvando ? 'Salvando…' : economiaId === null ? 'Confirmar' : 'Salvar'}
        </Button>
      }
    >
      <Lista>
        {visiveis.length === 0 && <EmptyState>Nenhuma conta cadastrada.</EmptyState>}
        {visiveis.map((c) => (
          <li key={c.id}>
            <label className={cn(classeLinha, 'cursor-pointer hover:bg-slate-50')}>
              <ConteudoLinha titulo={c.descricao} detalhe={detalhes(formatBRL(valorMensal(c, mes)), situacao(c))}>
                <span className="relative h-6 w-6 shrink-0">
                  <input
                    type="checkbox"
                    checked={marcadas.has(c.id)}
                    onChange={() => alternar(c.id)}
                    className="peer absolute inset-0 cursor-pointer appearance-none rounded-md border-[1.5px] border-muted checked:border-primary checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  />
                  <Check className="pointer-events-none absolute inset-1 hidden h-4 w-4 text-white peer-checked:block" strokeWidth={3} aria-hidden />
                </span>
              </ConteudoLinha>
            </label>
          </li>
        ))}
      </Lista>
    </Page>
  )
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
  const navegar = useNavigate()
  const endereco = `/economias/${registro?.id ?? 'nova'}`
  const voltarDoVinculo = useVoltar(endereco)
  // a escolha das contas é outra tela, mas no mesmo endereço, para o que já foi preenchido não se perder
  const vinculando = useSearchParams()[0].has('contas')
  const vincular = () => void navegar(`${endereco}?contas`)
  const form = useForm<EconomiaInput>({
    resolver: zodResolver(economiaInput) as never,
    defaultValues: registro
      ? dadosDe(registro)
      : { bancoId: bancos.find((b) => b.ativo)?.id ?? 0, destino: 'caixinha', nome: '', percentualCdi: 100, observacoes: '', contaIds: [], incluirTransporte: false, valorFixo: null }
  })
  const { errors } = form.formState
  const { nome, bancoId, destino = 'caixinha', contaIds = [], incluirTransporte, valorFixo } = form.watch()
  const salvar = useAcao(async (v: EconomiaInput) => {
    if (registro) await api.economias.update(registro.id, v)
    else await api.economias.create(v)
    voltar()
  }, 'Economia salva.')
  /** Grava só as contas: as outras alterações do formulário continuam esperando o "Salvar" dele. */
  const salvarContas = useAcao(async (e: EconomiaComValor, ids: number[]) => {
    await api.economias.update(e.id, { ...dadosDe(e), contaIds: ids })
    form.setValue('contaIds', ids)
    voltarDoVinculo()
  }, 'Contas salvas.')
  const remover = useAcao(async (id: number) => {
    await api.economias.remove(id)
    voltar()
  }, 'Economia excluída.')

  if (vinculando) {
    return (
      <VincularContas
        nome={nome}
        pai={endereco}
        contas={contas}
        economias={economias}
        economiaId={registro?.id ?? null}
        iniciais={contaIds}
        salvando={salvarContas.isPending}
        onSalvar={(ids) => {
          if (registro) return salvarContas.mutate([registro, ids])
          form.setValue('contaIds', ids)
          voltarDoVinculo()
        }}
      />
    )
  }

  const mes = mesAtual()
  const pagas = porVencimento(contas.filter((c) => contaIds.includes(c.id)))
  const totalContas = pagas.reduce((s, c) => s + valorNoMes(c, mes), 0)
  const transporte = incluirTransporte ? maiorGastoTransporte : 0
  const bancosDisponiveis = bancos.filter((b) => b.ativo || b.id === registro?.bancoId)
  const campoNome = (
    <Field label="Nome" error={errors.nome?.message}>
      <Input autoFocus={!TOQUE && !registro} placeholder="Ex.: Viagem" {...form.register('nome')} />
    </Field>
  )
  const campoAporte = (rotulo: string) => (
    <Field label={rotulo} error={errors.valorFixo?.message}>
      <Controller control={form.control} name="valorFixo" render={({ field }) => <MoneyInput value={field.value ?? null} onChange={field.onChange} />} />
    </Field>
  )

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
          <>
            <div className={LINHA_INTEIRA}>
              <Destaque
                rotulo="Guardar por mês"
                valor={formatBRL(totalContas + transporte + (valorFixo ?? 0))}
                detalhe={`${formatBRL(totalContas)} em contas${incluirTransporte ? ` + ${formatBRL(transporte)} de transporte` : ''} + ${formatBRL(valorFixo ?? 0)} de aporte extra`}
              />
            </div>
            <Field label="Onde guardar" error={errors.bancoId?.message}>
              <Select
                value={`${destino}:${bancoId}`}
                onChange={(e) => {
                  const [d, b] = e.target.value.split(':')
                  form.setValue('destino', d as DestinoEconomia)
                  form.setValue('bancoId', Number(b))
                }}
              >
                {bancosDisponiveis.flatMap((b) => [
                  <option key={`caixinha:${b.id}`} value={`caixinha:${b.id}`}>{`Caixinha · ${b.nome}`}</option>,
                  <option key={`conta:${b.id}`} value={`conta:${b.id}`}>{`Na conta · ${b.nome}`}</option>
                ])}
              </Select>
            </Field>
            {campoAporte('Aporte extra por mês')}
            <section className={LINHA_INTEIRA}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="font-bold">Contas pagas</h2>
                <Button variant="tint" onClick={vincular}>
                  Vincular
                </Button>
              </div>
              <Lista>
                {pagas.length === 0 && <EmptyState>Nenhuma conta vinculada.</EmptyState>}
                {pagas.map((c) => (
                  <Linha key={c.id} titulo={c.descricao} detalhe={detalhes(diaLabel(c), repeticao(c, mes))} valor={formatBRL(valorNoMes(c, mes))} />
                ))}
              </Lista>
            </section>
          </>
        ) : (
          <>
            {campoNome}
            <Field label="Banco" error={errors.bancoId?.message}>
              <Select {...form.register('bancoId', { valueAsNumber: true })}>
                {bancosDisponiveis.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.nome}
                  </option>
                ))}
              </Select>
            </Field>
            <Segmentado
              rotulo="Onde guardar"
              valor={destino}
              opcoes={[
                { valor: 'caixinha', rotulo: DESTINO_LABEL.caixinha },
                { valor: 'conta', rotulo: DESTINO_LABEL.conta }
              ]}
              onChange={(v) => form.setValue('destino', v)}
            />
            {campoAporte('Aporte por mês')}
            <Field label="Contas pagas">
              <button type="button" onClick={vincular} className={cn('h-12 w-full cursor-pointer truncate rounded-campo border border-border bg-surface px-4 text-left text-base', pagas.length === 0 && 'text-muted')}>
                {pagas.length === 0 ? 'Nenhuma conta vinculada' : detalhes(plural(pagas.length, 'conta', 'contas'), formatBRL(totalContas))}
              </button>
            </Field>
          </>
        )}
        <MaisOpcoes aberto={!!((registro && errors.nome) || errors.percentualCdi || errors.observacoes)}>
          {registro && campoNome}
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-primary" {...form.register('incluirTransporte')} />
            <span>
              Somar o transporte por aplicativo
              <span className="block text-sm text-muted">Maior gasto mensal: {formatBRL(maiorGastoTransporte)}</span>
            </span>
          </label>
          <Field label="% do CDI" error={errors.percentualCdi?.message}>
            <Controller
              control={form.control}
              name="percentualCdi"
              render={({ field }) => (
                <Input type="number" inputMode="decimal" min={0} step="any" value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))} />
              )}
            />
          </Field>
          <Field label="Observações" error={errors.observacoes?.message}>
            <Textarea rows={3} {...form.register('observacoes')} />
          </Field>
        </MaisOpcoes>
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
  if (!registro && (id !== 'nova' || !bancos.some((b) => b.ativo))) return <Navigate to="/economias" replace />
  return <Formulario key={id} registro={registro} bancos={bancos} contas={contas} economias={resumo.economias} maiorGastoTransporte={resumo.maiorGastoTransporte} />
}
