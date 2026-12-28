import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { formatBRL, type Cents } from '@shared/money'
import { mesAtual } from '@shared/month'
import { valorNoMes } from '@shared/parcelas'
import { economiaInput, type DestinoEconomia, type EconomiaInput } from '@shared/schemas'
import type { Banco, ContaFixa, EconomiaComValor } from '@shared/types'
import { Carregando, classeFormulario, LegendaObrigatorio, LINHA_INTEIRA, Page, RodapeFormulario } from '@renderer/components/page'
import { Button, CaixaMarcacao, classeLinha, ConteudoLinha, Destaque, EmptyState, Field, Input, Linha, Lista, Segmentado, Select, Textarea } from '@renderer/components/ui'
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
      title={nome ? `Contas pagas por ${nome}` : 'Contas que esta economia paga'}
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
                <CaixaMarcacao checked={marcadas.has(c.id)} onChange={() => alternar(c.id)} />
              </ConteudoLinha>
            </label>
          </li>
        ))}
      </Lista>
    </Page>
  )
}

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
    <Field label="Nome" obrigatorio error={errors.nome?.message}>
      <Input autoFocus={!TOQUE && !registro} placeholder="Ex.: Saúde ou Viagem" {...form.register('nome')} />
    </Field>
  )
  const campoAporte = (rotulo: string) => (
    <Field label={rotulo} dica="Sem contar as contas que ela paga: o valor delas já é somado." error={errors.valorFixo?.message}>
      <Controller control={form.control} name="valorFixo" render={({ field }) => <MoneyInput value={field.value ?? null} onChange={field.onChange} />} />
    </Field>
  )
  const campoCdi = (
    <Field label="% do CDI" error={errors.percentualCdi?.message}>
      <Controller
        control={form.control}
        name="percentualCdi"
        render={({ field }) => (
          <Input type="number" inputMode="decimal" min={0} step="any" value={field.value ?? ''} onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))} />
        )}
      />
    </Field>
  )
  const campoTransporte = (
    <label className={cn(LINHA_INTEIRA, 'flex min-h-11 cursor-pointer items-start gap-3')}>
      <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-primary" {...form.register('incluirTransporte')} />
      <span>
        Guardar também para Uber, 99 e outros apps de transporte
        <span className="block text-sm text-muted">
          {maiorGastoTransporte > 0
            ? `Separa ${formatBRL(maiorGastoTransporte)} por mês, o valor do mês em que você mais gastou, para o próximo já estar coberto.`
            : 'Separa o valor do mês em que você mais gastou, para o próximo já estar coberto. Você ainda não lançou gastos: use o cartão "Maior gasto com transporte", no Início.'}
        </span>
      </span>
    </label>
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
        {!registro && (
          <p className={cn(LINHA_INTEIRA, 'text-muted')}>
            Economia é o dinheiro que você separa todo mês para um objetivo, como uma viagem, ou para pagar contas, como &quot;Saúde&quot; para o plano e a academia.
          </p>
        )}
        <LegendaObrigatorio />
        {registro ? (
          <>
            <div className={LINHA_INTEIRA}>
              <Destaque
                rotulo="Guardar por mês"
                valor={formatBRL(totalContas + transporte + (valorFixo ?? 0))}
                detalhe={`${formatBRL(totalContas)} em contas${incluirTransporte ? ` + ${formatBRL(transporte)} de transporte` : ''} + ${formatBRL(valorFixo ?? 0)} de valor extra`}
              />
            </div>
            {campoNome}
            <Field label="Onde guardar" obrigatorio dica={DESTINO_DICA[destino]} error={errors.bancoId?.message}>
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
            {campoAporte('Valor extra por mês')}
            {campoCdi}
            {campoTransporte}
            <section className={LINHA_INTEIRA}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <h2 className="font-bold">Contas que esta economia paga</h2>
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
            <Field label="Banco" obrigatorio error={errors.bancoId?.message}>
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
              obrigatorio
              dica={DESTINO_DICA[destino]}
              valor={destino}
              opcoes={[
                { valor: 'caixinha', rotulo: DESTINO_LABEL.caixinha },
                { valor: 'conta', rotulo: DESTINO_LABEL.conta }
              ]}
              onChange={(v) => form.setValue('destino', v)}
            />
            {campoAporte('Valor para guardar por mês')}
            <Field label="Contas que esta economia paga" dica="Ex.: plano de saúde e academia. O valor delas entra no total a guardar por mês.">
              <button type="button" onClick={vincular} className={cn('h-12 w-full cursor-pointer truncate rounded-campo border border-border bg-surface px-4 text-left text-base', pagas.length === 0 && 'text-muted')}>
                {pagas.length === 0 ? 'Escolher contas' : detalhes(plural(pagas.length, 'conta', 'contas'), formatBRL(totalContas))}
              </button>
            </Field>
            {campoCdi}
            {campoTransporte}
          </>
        )}
        <Field label="Observações" className={LINHA_INTEIRA} error={errors.observacoes?.message}>
          <Textarea rows={3} {...form.register('observacoes')} />
        </Field>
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
