import { CalendarX, Check, ChevronLeft, ChevronRight, Clock, TriangleAlert } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { formatBRL } from '@shared/money'
import { MES_REGEX, mesAnterior, mesAtual, mesLabel, proximoMes, type Mes } from '@shared/month'
import { situacaoConta, valorNoMes } from '@shared/parcelas'
import type { ContaFixa } from '@shared/types'
import { BotaoNovo, Carregando, Page } from '@renderer/components/page'
import { Button, classeLinha, ConteudoLinha, Destaque, EmptyState, Lista } from '@renderer/components/ui'
import { animarEntrada } from '@renderer/lib/animacao'
import { api, useAcao, useContasFixas, useContasPagas } from '@renderer/lib/api'
import { cobradaNoMes, detalhes, porVencimento, repeticao, vencimentoLabel } from '@renderer/lib/contas'
import { CLIQUE, cn } from '@renderer/lib/utils'

const maiuscula = (s: string): string => s[0].toUpperCase() + s.slice(1)
const nomeCurto = (mes: Mes): string => maiuscula(mesLabel(mes).slice(0, 3))

function SeletorMes({ mes, onChange }: { mes: Mes; onChange: (mes: Mes) => void }) {
  const [antes, depois] = [mesAnterior(mes), proximoMes(mes)]
  const atual = mesAtual()
  const classe = 'px-2 text-base font-normal text-muted'
  return (
    <div data-tour="mes" className="flex flex-col gap-2 @2xl:flex-row @2xl:items-center @2xl:gap-3">
      <div className="flex items-center justify-between @2xl:justify-start @2xl:gap-3">
        <Button variant="ghost" className={classe} aria-label={`Mês anterior: ${mesLabel(antes)}`} onClick={() => onChange(antes)}>
          <ChevronLeft className="h-6 w-6 text-foreground" /> {nomeCurto(antes)}
        </Button>
        <span className="flex h-10 items-center rounded-campo border border-border bg-surface px-4 font-semibold" aria-live="polite">
          {maiuscula(mesLabel(mes).replace('/', ' '))}
        </span>
        <Button variant="ghost" className={classe} aria-label={`Próximo mês: ${mesLabel(depois)}`} onClick={() => onChange(depois)}>
          {nomeCurto(depois)} <ChevronRight className="h-6 w-6 text-foreground" />
        </Button>
      </div>
      {mes !== atual && (
        <Button variant="outline" size="sm" className="self-center" onClick={() => onChange(atual)}>
          Mês atual
        </Button>
      )}
    </div>
  )
}

/** O círculo de cada situação. */
const SITUACAO = {
  paga: { icone: Check, cor: 'bg-positive/20 text-positive', rotulo: 'Paga' },
  a_vencer: { icone: Clock, cor: 'bg-muted/20 text-muted', rotulo: 'A vencer' },
  vence_em_breve: { icone: TriangleAlert, cor: 'bg-alerta/20 text-alerta', rotulo: 'Vence em até dois dias' },
  vencida: { icone: CalendarX, cor: 'bg-negative/20 text-negative', rotulo: 'Vencida e não paga' }
}

/** Conta do mês: o círculo mostra a situação e, ao clicar, marca ou desmarca como paga; o resto da linha abre a conta. */
function LinhaConta({ conta, mes, paga, onMarcar }: { conta: ContaFixa; mes: Mes; paga: boolean; onMarcar: (paga: boolean) => void }) {
  const { icone: Icone, cor, rotulo } = SITUACAO[situacaoConta(conta, mes, paga)]
  return (
    <li className="flex items-stretch hover:bg-elevado/50">
      <label className="relative flex cursor-pointer items-center pl-4 pr-3 max-sm:px-2" title={`${rotulo}. ${paga ? 'Marcar como não paga' : 'Marcar como paga'}`}>
        <input type="checkbox" className="peer sr-only" checked={paga} onChange={(e) => onMarcar(e.target.checked)} aria-label={`${conta.descricao}: paga`} />
        <span
          className={cn(
            'flex h-7 w-7 shrink-0 items-center sm:h-9 sm:w-9 justify-center rounded-full peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary',
            cor
          )}
          aria-hidden
        >
          <Icone className="h-4 w-4 sm:h-5 sm:w-5" />
        </span>
      </label>
      <Link to={`/contas/${conta.id}`} className={cn(classeLinha, 'min-w-0 flex-1 pl-1 max-sm:pl-1 focus-visible:bg-elevado focus-visible:outline-none')}>
        <ConteudoLinha titulo={conta.descricao} detalhe={detalhes(vencimentoLabel(conta, mes), repeticao(conta, mes))}>
          <span className={cn('shrink-0 text-sm font-semibold tabular sm:text-base', paga && 'text-muted')}>{formatBRL(valorNoMes(conta, mes))}</span>
          <ChevronRight className="-mr-1 h-5 w-5 shrink-0 text-muted sm:h-6 sm:w-6" aria-hidden />
        </ConteudoLinha>
      </Link>
    </li>
  )
}

/** Ao trocar o mês, o total e a lista entram pela direita (mês seguinte) ou pela esquerda (anterior); a escolha do mês fica parada. */
function useTransicaoMes(mes: Mes) {
  const total = useRef<HTMLDivElement>(null)
  const lista = useRef<HTMLDivElement>(null)
  const anterior = useRef(mes)
  useLayoutEffect(() => {
    const antes = anterior.current
    anterior.current = mes
    if (antes !== mes) return animarEntrada([total.current, lista.current], mes > antes ? 24 : -24)
  }, [mes])
  return { total, lista }
}

/** Contas a pagar em cada mês. É também o cadastro: cada conta abre para editar ou excluir. */
export function ContasPage() {
  const { data } = useContasFixas()
  const { data: pagas } = useContasPagas()
  const [params, setParams] = useSearchParams()
  const pedido = params.get('mes')
  const mes = pedido && MES_REGEX.test(pedido) ? pedido : mesAtual()
  const transicao = useTransicaoMes(mes)
  const contas = porVencimento((data ?? []).filter((c) => cobradaNoMes(c, mes)))
  const idsPagos = new Set((pagas ?? []).filter((p) => p.mes === mes).map((p) => p.contaId))
  const somar = (lista: ContaFixa[]) => lista.reduce((s, c) => s + valorNoMes(c, mes), 0)
  const total = somar(contas)
  const pago = somar(contas.filter((c) => idsPagos.has(c.id)))
  const todasPagas = contas.length > 0 && contas.every((c) => idsPagos.has(c.id))
  const marcar = useAcao((contaId: number, paga: boolean) => api.contasPagas.marcar({ contaId, mes, paga }))
  return (
    <Page
      title="Contas"
      pai="/inicio"
      acao={<BotaoNovo nome="Nova conta" para="/contas/nova" />}
    >
      {/* em telas largas, o total fica à esquerda, como em Receitas, e a escolha do mês à direita, na mesma linha */}
      <div className="mb-4 flex flex-col gap-4 @3xl:flex-row-reverse @3xl:items-center @3xl:justify-between">
        <SeletorMes mes={mes} onChange={(m) => setParams({ mes: m }, { replace: true })} />
        {data && pagas && (
          <div ref={transicao.total}>
            <Destaque
              rotulo="Total do mês"
              valor={formatBRL(total)}
              detalhe={contas.length === 0 ? undefined : todasPagas ? 'Todas as contas estão pagas' : `Pago: ${formatBRL(pago)} · Falta pagar: ${formatBRL(total - pago)}`}
            />
          </div>
        )}
      </div>
      {!data || !pagas ? (
        <Carregando />
      ) : (
        <div ref={transicao.lista} data-tour="contas">
          <Lista>
            {contas.length === 0 && <EmptyState>{data.length === 0 ? `Nenhuma conta cadastrada. ${CLIQUE} em "+" para criar a primeira.` : 'Nenhuma conta neste mês.'}</EmptyState>}
            {contas.map((c) => (
              <LinhaConta key={c.id} conta={c} mes={mes} paga={idsPagos.has(c.id)} onMarcar={(paga) => marcar.mutate([c.id, paga])} />
            ))}
          </Lista>
        </div>
      )}
    </Page>
  )
}
