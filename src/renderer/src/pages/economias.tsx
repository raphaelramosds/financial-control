import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { formatBRL } from '@shared/money'
import { mesAtual, mesLabel } from '@shared/month'
import type { Banco, ContaFixa, EconomiaComValor, SaldoBancario } from '@shared/types'
import { Carregando, Page } from '@renderer/components/page'
import { Button, Card, classeLinha, ConteudoLinha, Destaque, EmptyState, Field, Linha, Lista, Select } from '@renderer/components/ui'
import { api, useAcao, useBancos, useContasFixas, useResumoOrcamento, useSaldos } from '@renderer/lib/api'
import { cobradaNoMes, DESTINO_LABEL, detalhes, diaLabel, plural, porVencimento, quitada, valorMensal } from '@renderer/lib/contas'
import { useVoltar } from '@renderer/lib/navegacao'
import { cn } from '@renderer/lib/utils'

/** "Saldo em dez: R$ 1.850,00", com o lançamento mais recente do banco (e o ano, se não for o atual). */
function saldoLabel(bancoId: number, saldos: SaldoBancario[]): string {
  const ultimo = saldos.filter((s) => s.bancoId === bancoId).sort((a, b) => a.mes.localeCompare(b.mes)).at(-1)
  if (!ultimo) return 'Nenhum saldo lançado'
  const mes = mesLabel(ultimo.mes)
  return `Saldo em ${ultimo.mes.slice(0, 4) === mesAtual().slice(0, 4) ? mes.slice(0, 3) : mes}: ${formatBRL(ultimo.saldo)}`
}

/** "Paga 2 contas · Transporte" ou "Só guardar". */
function oQuePaga(e: EconomiaComValor, contas: ContaFixa[]): string {
  const n = contas.filter((c) => c.economiaDestinoId === e.id && cobradaNoMes(c, mesAtual())).length
  return detalhes(n > 0 && `Paga ${plural(n, 'conta', 'contas')}`, e.incluirTransporte && 'Transporte') || 'Só guardar'
}

/** Economias de todos os bancos. No celular, o banco e o destino vão abaixo do nome, no lugar das colunas. */
function TabelaEconomias({ economias, contas }: { economias: EconomiaComValor[]; contas: ContaFixa[] }) {
  const larga = 'hidden @2xl:table-cell'
  return (
    <Card>
      {economias.length === 0 ? (
        <EmptyState>Nenhuma economia cadastrada. Crie uma para cada objetivo, como &quot;Viagem&quot;, ou para separar o dinheiro das contas, como &quot;Saúde&quot; para o plano e a academia.</EmptyState>
      ) : (
        <table className="w-full text-left">
          <thead className="bg-tint text-sm">
            <tr className="*:px-4 *:py-3 *:font-semibold">
              <th scope="col">Economia</th>
              <th scope="col" className={larga}>
                Conta
              </th>
              <th scope="col" className={larga}>
                Onde guardar
              </th>
              <th scope="col" className={larga}>
                O que paga
              </th>
              <th scope="col" className="text-right">
                Por mês
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {economias.map((e) => (
              // o ::after do link estende o clique para a linha toda
              <tr key={e.id} className="relative *:px-4 *:py-3 hover:bg-slate-50">
                <th scope="row" className="break-words font-normal">
                  <Link to={`/economias/${e.id}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary">
                    {e.nome}
                  </Link>
                  <span className="mt-0.5 block text-sm text-muted @2xl:hidden">{detalhes(e.bancoNome, DESTINO_LABEL[e.destino])}</span>
                </th>
                <td className={larga}>{e.bancoNome}</td>
                <td className={cn(larga, 'text-muted')}>{DESTINO_LABEL[e.destino]}</td>
                <td className={cn(larga, 'text-muted')}>{oQuePaga(e, contas)}</td>
                <td className="whitespace-nowrap text-right font-semibold tabular">{formatBRL(e.valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  )
}

/** Um banco, com o saldo e as economias guardadas nele. */
function BancoCard({ banco, economias, contas, saldos }: { banco: Banco; economias: EconomiaComValor[]; contas: ContaFixa[]; saldos: SaldoBancario[] }) {
  return (
    <Card>
      <div className="flex min-h-16 items-center gap-3 bg-tint py-2 pl-4">
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-bold">
            {banco.nome}
            {!banco.ativo && <span className="font-normal text-muted"> (inativo)</span>}
          </h2>
          <p className="text-sm text-muted">{saldoLabel(banco.id, saldos)}</p>
        </div>
        <Link to={`/bancos/${banco.id}`} aria-label={`Editar ${banco.nome}`} className="flex h-11 items-center px-4 text-sm font-medium text-primary hover:underline">
          Editar
        </Link>
      </div>
      <ul className="divide-y divide-border">
        {economias.length === 0 && <li className="px-4 py-4 text-sm text-muted">Nenhuma economia neste banco.</li>}
        {economias.map((e) => (
          <Linha key={e.id} para={`/economias/${e.id}`} titulo={e.nome} detalhe={detalhes(DESTINO_LABEL[e.destino], oQuePaga(e, contas))} valor={formatBRL(e.valor)} />
        ))}
      </ul>
    </Card>
  )
}

/** Lista de seleção da conta bancária a ver. */
function EscolhaBanco({ bancos, escolhido, onEscolher }: { bancos: Banco[]; escolhido: Banco | undefined; onEscolher: (id: string) => void }) {
  return (
    <Field label="Conta" className="min-w-0 flex-1 @2xl:max-w-md">
      <Select value={escolhido?.id ?? ''} onChange={(e) => onEscolher(e.target.value)}>
        <option value="">Todas as contas</option>
        {bancos.map((b) => (
          <option key={b.id} value={b.id}>
            {b.ativo ? b.nome : `${b.nome} (inativo)`}
          </option>
        ))}
      </Select>
    </Field>
  )
}

export function EconomiasPage() {
  // na URL, para a escolha continuar ao abrir uma economia e voltar
  const [busca, setBusca] = useSearchParams()
  const { data: resumo } = useResumoOrcamento()
  const { data: bancos } = useBancos()
  const { data: contas } = useContasFixas()
  const { data: saldos } = useSaldos()
  const mes = mesAtual()
  const semEconomia = porVencimento((contas ?? []).filter((c) => c.economiaDestinoId === null && !quitada(c, mes)))
  // da economia de maior valor para a de menor, dentro de cada banco e entre eles
  const economias = [...(resumo?.economias ?? [])].sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome))
  const doBanco = (id: number) => economias.filter((e) => e.bancoId === id)
  const maiorValor = (b: Banco) => doBanco(b.id)[0]?.valor ?? -1
  // os inativos ficam por último
  const ordenados = [...(bancos ?? [])].sort((a, b) => Number(b.ativo) - Number(a.ativo) || maiorValor(b) - maiorValor(a))
  // com um banco só não há o que escolher
  const escolhido = ordenados.length === 1 ? ordenados[0] : ordenados.find((b) => String(b.id) === busca.get('banco'))
  const podeCriar = bancos?.some((b) => b.ativo) ?? false
  // no celular o texto encurta para "Nova" e, nas telas muito estreitas, fica só o ícone, para o título caber
  const novaEconomia = (
    <>
      <Plus className="h-5 w-5" />
      <span className="@max-xs:sr-only">
        Nova<span className="@max-sm:sr-only"> economia</span>
      </span>
    </>
  )
  return (
    <Page
      title="Economias"
      pai="/inicio"
      acao={
        podeCriar ? (
          <Button asChild>
            <Link to="/economias/nova">{novaEconomia}</Link>
          </Button>
        ) : (
          <Button disabled>{novaEconomia}</Button>
        )
      }
    >
      {!resumo || !bancos || !contas || !saldos ? (
        <Carregando />
      ) : (
        <div className="space-y-5">
          <div className="flex items-end gap-3">
            {bancos.length > 1 && (
              <EscolhaBanco bancos={ordenados} escolhido={escolhido} onEscolher={(id) => setBusca(id ? { banco: id } : {}, { replace: true })} />
            )}
            <Button asChild variant={podeCriar ? 'tint' : 'default'} className="h-12 shrink-0">
              <Link to="/bancos/novo">Novo banco</Link>
            </Button>
          </div>
          <Destaque
            rotulo={escolhido ? `Guardar por mês · ${escolhido.nome}` : 'Guardar por mês'}
            valor={formatBRL(escolhido ? doBanco(escolhido.id).reduce((s, e) => s + e.valor, 0) : resumo.totalAportes)}
            detalhe="Economia é o dinheiro que você separa todo mês para um objetivo ou para pagar contas."
          />
          {bancos.length === 0 && (
            <Card>
              <EmptyState>Cadastre um banco para criar economias.</EmptyState>
            </Card>
          )}
          {escolhido ? (
            <BancoCard banco={escolhido} economias={doBanco(escolhido.id)} contas={contas} saldos={saldos} />
          ) : (
            bancos.length > 0 && <TabelaEconomias economias={economias} contas={contas} />
          )}
          {(!escolhido || bancos.length === 1) && semEconomia.length > 0 && (
            <section>
              <h2 className="mb-2 font-bold">Contas sem economia</h2>
              <Lista>
                {semEconomia.map((c) => (
                  <Linha key={c.id} para={`/economias/conta/${c.id}`} titulo={c.descricao} detalhe={detalhes(diaLabel(c), 'Escolher economia')} valor={formatBRL(valorMensal(c, mes))} />
                ))}
              </Lista>
            </section>
          )}
        </div>
      )}
    </Page>
  )
}

function EscolhaEconomia({ conta, economias }: { conta: ContaFixa; economias: EconomiaComValor[] }) {
  const voltar = useVoltar('/economias')
  const [escolhida, setEscolhida] = useState(conta.economiaDestinoId)
  const salvar = useAcao(async () => {
    await api.contasFixas.update(conta.id, { ...conta, economiaDestinoId: escolhida })
    voltar()
  }, 'Conta salva.')
  const opcoes = [{ id: null, nome: 'Nenhuma', detalhe: 'Paga por fora' }, ...economias.map((e) => ({ id: e.id, nome: e.nome, detalhe: detalhes(DESTINO_LABEL[e.destino], e.bancoNome) }))]
  return (
    <Page
      title="Quem paga esta conta?"
      pai="/economias"
      rodape={
        <Button size="grande" onClick={() => salvar.mutate([])} disabled={salvar.isPending}>
          {salvar.isPending ? 'Salvando…' : 'Salvar'}
        </Button>
      }
    >
      <div className="space-y-4">
        <Destaque rotulo={conta.descricao} valor={formatBRL(valorMensal(conta, mesAtual()))} />
        <Lista>
          {opcoes.map((o) => (
            <li key={o.id ?? 0}>
              <label className={cn(classeLinha, 'cursor-pointer hover:bg-slate-50')}>
                <ConteudoLinha titulo={o.nome} detalhe={o.detalhe}>
                  <input
                    type="radio"
                    name="economia"
                    checked={escolhida === o.id}
                    onChange={() => setEscolhida(o.id)}
                    className="grid h-6 w-6 shrink-0 cursor-pointer appearance-none place-items-center rounded-full border-[1.5px] border-muted before:h-2.5 before:w-2.5 before:rounded-full checked:border-primary checked:before:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  />
                </ConteudoLinha>
              </label>
            </li>
          ))}
        </Lista>
      </div>
    </Page>
  )
}

/** Escolhe a economia que paga uma conta. */
export function QuemPagaPage() {
  const { id } = useParams()
  const { data: contas } = useContasFixas()
  const { data: resumo } = useResumoOrcamento()
  if (!contas || !resumo) return <Carregando />
  const conta = contas.find((c) => String(c.id) === id)
  if (!conta) return <Navigate to="/economias" replace />
  return <EscolhaEconomia key={id} conta={conta} economias={resumo.economias} />
}
