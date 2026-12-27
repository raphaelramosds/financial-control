import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { formatBRL } from '@shared/money'
import { mesAtual, mesLabel } from '@shared/month'
import type { Banco, ContaFixa, EconomiaComValor, SaldoBancario } from '@shared/types'
import { Carregando, Page } from '@renderer/components/page'
import { Button, Card, classeLinha, ConteudoLinha, Destaque, EmptyState, Linha, Lista } from '@renderer/components/ui'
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

function BancoCard({ banco, economias, contas, saldos }: { banco: Banco; economias: EconomiaComValor[]; contas: ContaFixa[]; saldos: SaldoBancario[] }) {
  const mes = mesAtual()
  const oQuePaga = (e: EconomiaComValor) => {
    const n = contas.filter((c) => c.economiaDestinoId === e.id && cobradaNoMes(c, mes)).length
    const partes = detalhes(n > 0 && `Paga ${plural(n, 'conta', 'contas')}`, e.incluirTransporte && 'Transporte')
    return partes || 'Só guardar'
  }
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
          <Linha key={e.id} para={`/economias/${e.id}`} titulo={e.nome} detalhe={detalhes(DESTINO_LABEL[e.destino], oQuePaga(e))} valor={formatBRL(e.valor)} />
        ))}
      </ul>
    </Card>
  )
}

export function EconomiasPage() {
  const { data: resumo } = useResumoOrcamento()
  const { data: bancos } = useBancos()
  const { data: contas } = useContasFixas()
  const { data: saldos } = useSaldos()
  const mes = mesAtual()
  const semEconomia = porVencimento((contas ?? []).filter((c) => c.economiaDestinoId === null && !quitada(c, mes)))
  const podeCriar = bancos?.some((b) => b.ativo) ?? false
  return (
    <Page
      title="Economias"
      rodape={
        <div className="grid grid-cols-2 gap-3 @2xl:flex">
          <Button asChild size="grande" variant={podeCriar ? 'tint' : 'default'} className="px-2">
            <Link to="/bancos/novo">Novo banco</Link>
          </Button>
          {podeCriar ? (
            <Button asChild size="grande" className="px-2">
              <Link to="/economias/nova">Nova economia</Link>
            </Button>
          ) : (
            <Button size="grande" variant="tint" className="px-2" disabled>
              Nova economia
            </Button>
          )}
        </div>
      }
    >
      {!resumo || !bancos || !contas || !saldos ? (
        <Carregando />
      ) : (
        <div className="space-y-5">
          <Destaque rotulo="Guardar por mês" valor={formatBRL(resumo.totalAportes)} />
          {bancos.length === 0 && (
            <Card>
              <EmptyState>Cadastre um banco para criar economias.</EmptyState>
            </Card>
          )}
          {/* os inativos ficam por último */}
          <div className="grid grid-cols-1 items-start gap-5 @3xl:grid-cols-2">
            {[...bancos]
              .sort((a, b) => Number(b.ativo) - Number(a.ativo))
              .map((b) => (
                <BancoCard key={b.id} banco={b} economias={resumo.economias.filter((e) => e.bancoId === b.id)} contas={contas} saldos={saldos} />
              ))}
          </div>
          {semEconomia.length > 0 && (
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
