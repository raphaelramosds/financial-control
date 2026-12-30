import { useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { formatBRL } from '@shared/money'
import { mesAtual, mesLabel } from '@shared/month'
import { ehPontual } from '@shared/parcelas'
import type { Banco, ContaFixa, EconomiaComValor, SaldoBancario } from '@shared/types'
import { DetalheSobra } from '@renderer/components/detalhe-sobra'
import { AcoesFormulario, BotaoNovo, Carregando, Page } from '@renderer/components/page'
import { classeLinha, classeLista, ConteudoLinha, Destaque, EmptyState, Linha, Lista, Select } from '@renderer/components/ui'
import { animarEntrada } from '@renderer/lib/animacao'
import { api, useAcao, useBancos, useContasFixas, useResumoOrcamento, useSaldos } from '@renderer/lib/api'
import { cobradaNoMes, DESTINO_LABEL, detalhes, plural, porVencimento, quitada, repeticao, valorMensal, vencimentoLabel } from '@renderer/lib/contas'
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
    <div>
      {economias.length === 0 ? (
        <EmptyState>Nenhuma economia cadastrada. Crie uma para cada objetivo, como &quot;Viagem&quot;, ou para separar o dinheiro das contas, como &quot;Saúde&quot; para o plano e a academia.</EmptyState>
      ) : (
        <table className="w-full text-left max-sm:text-sm">
          <thead className="border-b border-border text-xs text-muted sm:text-sm">
            <tr className="*:px-2 *:py-2 *:font-semibold sm:*:px-4 sm:*:py-3">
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
          <tbody className={classeLista}>
            {economias.map((e) => (
              // o ::after do link estende o clique para a linha toda
              <tr key={e.id} className="relative *:px-2 *:py-2 sm:*:px-4 sm:*:py-3 hover:bg-elevado/50">
                <th scope="row" className="break-words font-normal">
                  <Link to={`/economias/${e.id}`} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-primary">
                    {e.nome}
                  </Link>
                  <span className="mt-0.5 block text-xs text-muted sm:text-sm @2xl:hidden">{detalhes(e.bancoNome, DESTINO_LABEL[e.destino])}</span>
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
    </div>
  )
}

/** Um banco, com o saldo e as economias guardadas nele. */
function BancoCard({ banco, economias, contas, saldos }: { banco: Banco; economias: EconomiaComValor[]; contas: ContaFixa[]; saldos: SaldoBancario[] }) {
  return (
    <div>
      <div className="flex min-h-13 items-center gap-3 border-b border-border py-2 pl-2 sm:min-h-16 sm:pl-4">
        <div className="min-w-0 flex-1">
          <h2 className="break-words font-bold max-sm:text-sm">
            {banco.nome}
            {!banco.ativo && <span className="font-normal text-muted"> (inativo)</span>}
          </h2>
          <p className="text-xs text-muted sm:text-sm">{saldoLabel(banco.id, saldos)}</p>
        </div>
        <Link to={`/bancos/${banco.id}`} aria-label={`Editar ${banco.nome}`} className="flex h-11 items-center px-2 text-sm sm:px-4 font-medium text-primary hover:underline">
          Editar
        </Link>
      </div>
      <ul className={classeLista}>
        {economias.length === 0 && <li className="px-2 py-4 text-sm text-muted sm:px-4">Nenhuma economia neste banco.</li>}
        {economias.map((e) => (
          <Linha key={e.id} para={`/economias/${e.id}`} titulo={e.nome} detalhe={detalhes(DESTINO_LABEL[e.destino], oQuePaga(e, contas))} valor={formatBRL(e.valor)} />
        ))}
      </ul>
    </div>
  )
}

/** Lista de seleção da conta bancária a ver. Fica no cabeçalho, ao lado do "+"; no celular, numa linha abaixo. */
function EscolhaBanco({ bancos, escolhido, onEscolher }: { bancos: Banco[]; escolhido: Banco | undefined; onEscolher: (id: string) => void }) {
  return (
    <div className="order-last w-full @2xl:order-none @2xl:w-64">
      <Select aria-label="Conta" className="h-11" value={escolhido?.id ?? ''} onChange={(e) => onEscolher(e.target.value)}>
        <option value="">Todas as contas</option>
        {bancos.map((b) => (
          <option key={b.id} value={b.id}>
            {b.ativo ? b.nome : `${b.nome} (inativo)`}
          </option>
        ))}
      </Select>
    </div>
  )
}

/** Ao filtrar por conta bancária, o conteúdo entra pela direita ou pela esquerda, conforme a posição da escolha na lista. */
function useTransicaoFiltro(filtro: string | null, posicao: number) {
  const ref = useRef<HTMLDivElement>(null)
  const anterior = useRef({ filtro, posicao })
  useLayoutEffect(() => {
    const antes = anterior.current
    anterior.current = { filtro, posicao }
    if (antes.filtro !== filtro) return animarEntrada([ref.current], posicao > antes.posicao ? 24 : -24)
    // a posição muda também quando os dados chegam, sem que nada tenha sido escolhido
  }, [filtro, posicao])
  return ref
}

export function EconomiasPage() {
  // na URL, para a escolha continuar ao abrir uma economia e voltar
  const [busca, setBusca] = useSearchParams()
  const { data: resumo } = useResumoOrcamento()
  const { data: bancos } = useBancos()
  const { data: contas } = useContasFixas()
  const { data: saldos } = useSaldos()
  const [sobraAberta, setSobraAberta] = useState(false)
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
  // "Todas as contas" é a primeira opção (-1)
  const conteudo = useTransicaoFiltro(busca.get('banco'), escolhido ? ordenados.indexOf(escolhido) : -1)
  return (
    <Page
      title="Economias"
      pai="/inicio"
      acao={
        <>
          {ordenados.length > 1 && <EscolhaBanco bancos={ordenados} escolhido={escolhido} onEscolher={(id) => setBusca(id ? { banco: id } : {}, { replace: true })} />}
          <BotaoNovo nome="Nova economia" para="/economias/nova" />
        </>
      }
    >
      {!resumo || !bancos || !contas || !saldos ? (
        <Carregando />
      ) : (
        <div ref={conteudo} className="space-y-5">
          <div data-tour="total-economias">
            <Destaque
              rotulo={escolhido ? `Guardar por mês · ${escolhido.nome}` : 'Guardar por mês'}
              valor={formatBRL(escolhido ? doBanco(escolhido.id).reduce((s, e) => s + e.valor, 0) : resumo.totalAportes)}
              detalhe={
                <>
                  Economia é o dinheiro que você separa todo mês para um objetivo ou para pagar contas. Quanto sobra para guardar:{' '}
                  <button
                    type="button"
                    title="Ver como se chega a este valor"
                    onClick={() => setSobraAberta(true)}
                    className={cn(
                      'relative cursor-pointer whitespace-nowrap font-bold tabular underline underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-3 focus-visible:outline-2 focus-visible:outline-offset-2',
                      resumo.quantoSobra < 0 ? 'text-negative' : 'text-positive'
                    )}
                  >
                    {formatBRL(resumo.quantoSobra)}
                  </button>
                </>
              }
            />
          </div>
          {escolhido ? (
            <BancoCard banco={escolhido} economias={doBanco(escolhido.id)} contas={contas} saldos={saldos} />
          ) : (
            <TabelaEconomias economias={economias} contas={contas} />
          )}
          {(!escolhido || bancos.length === 1) && semEconomia.length > 0 && (
            <section>
              <h2 className="mb-2 font-bold">Contas sem economia</h2>
              <Lista>
                {semEconomia.map((c) => (
                  <Linha key={c.id} para={`/economias/conta/${c.id}`} titulo={c.descricao} detalhe={detalhes(vencimentoLabel(c, mes), ehPontual(c) && repeticao(c, mes), 'Escolher economia')} valor={formatBRL(valorMensal(c, mes))} />
                ))}
              </Lista>
            </section>
          )}
        </div>
      )}
      <DetalheSobra aberto={sobraAberta} onFechar={() => setSobraAberta(false)} />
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
      acoesFormulario={<AcoesFormulario onSalvar={() => salvar.mutate([])} salvando={salvar.isPending} />}
    >
      <div className="space-y-4">
        <Destaque rotulo={conta.descricao} valor={formatBRL(valorMensal(conta, mesAtual()))} />
        <Lista>
          {opcoes.map((o) => (
            <li key={o.id ?? 0}>
              <label className={cn(classeLinha, 'cursor-pointer hover:bg-elevado/50')}>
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
