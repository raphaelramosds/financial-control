import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { formatBRL } from '@shared/money'
import { MES_REGEX, mesAnterior, mesAtual, mesLabel, proximoMes, type Mes } from '@shared/month'
import { ehAPrazo, valorNoMes } from '@shared/parcelas'
import type { ContaFixa } from '@shared/types'
import { Carregando, Page } from '@renderer/components/page'
import { Button, Destaque, EmptyState, Linha, Lista } from '@renderer/components/ui'
import { useContasFixas } from '@renderer/lib/api'
import { cobradaNoMes, detalhes, diaLabel, plural, porVencimento, quitada, repeticao, valorMensal } from '@renderer/lib/contas'
import { CLIQUE } from '@renderer/lib/utils'

const maiuscula = (s: string): string => s[0].toUpperCase() + s.slice(1)
const nomeCurto = (mes: Mes): string => maiuscula(mesLabel(mes).slice(0, 3))

function SeletorMes({ mes, onChange }: { mes: Mes; onChange: (mes: Mes) => void }) {
  const [antes, depois] = [mesAnterior(mes), proximoMes(mes)]
  const classe = 'px-2 text-base font-normal text-muted'
  return (
    <div className="mb-4 flex items-center justify-between @2xl:justify-start @2xl:gap-3">
      <Button variant="ghost" className={classe} aria-label={`Mês anterior: ${mesLabel(antes)}`} onClick={() => onChange(antes)}>
        <ChevronLeft className="h-6 w-6 text-foreground" /> {nomeCurto(antes)}
      </Button>
      <span className="flex h-10 items-center rounded-campo bg-tint px-4 font-semibold text-primary" aria-live="polite">
        {maiuscula(mesLabel(mes).replace('/', ' '))}
      </span>
      <Button variant="ghost" className={classe} aria-label={`Próximo mês: ${mesLabel(depois)}`} onClick={() => onChange(depois)}>
        {nomeCurto(depois)} <ChevronRight className="h-6 w-6 text-foreground" />
      </Button>
    </div>
  )
}

/** Contas a pagar em cada mês. */
export function ContasPage() {
  const { data } = useContasFixas()
  const [params, setParams] = useSearchParams()
  const pedido = params.get('mes')
  const mes = pedido && MES_REGEX.test(pedido) ? pedido : mesAtual()
  const contas = porVencimento((data ?? []).filter((c) => cobradaNoMes(c, mes)))
  return (
    <Page
      title="Contas"
      pai="/inicio"
      acao={
        <Button asChild variant="tint">
          <Link to="/contas/controle">Controle</Link>
        </Button>
      }
    >
      <SeletorMes mes={mes} onChange={(m) => setParams({ mes: m }, { replace: true })} />
      {!data ? (
        <Carregando />
      ) : (
        <div className="space-y-4">
          <Destaque rotulo="Total a pagar no mês" valor={formatBRL(contas.reduce((s, c) => s + valorNoMes(c, mes), 0))} />
          <Lista>
            {contas.length === 0 && <EmptyState>{data.length === 0 ? `Nenhuma conta cadastrada. ${CLIQUE} em "Controle" para criar a primeira.` : 'Nenhuma conta neste mês.'}</EmptyState>}
            {contas.map((c) => (
              <Linha key={c.id} titulo={c.descricao} detalhe={detalhes(diaLabel(c), repeticao(c, mes))} valor={formatBRL(valorNoMes(c, mes))} />
            ))}
          </Lista>
        </div>
      )}
    </Page>
  )
}

function Grupo({ titulo, contas, detalhe }: { titulo: string; contas: ContaFixa[]; detalhe: (c: ContaFixa) => string }) {
  if (contas.length === 0) return null
  return (
    <section>
      <h2 className="mb-2 font-bold">{titulo}</h2>
      <Lista>
        {contas.map((c) => (
          <Linha key={c.id} para={`/contas/${c.id}`} titulo={c.descricao} detalhe={detalhe(c)} valor={formatBRL(valorMensal(c, mesAtual()))} />
        ))}
      </Lista>
    </section>
  )
}

/** Cadastro das contas. */
export function ControleContasPage() {
  const { data } = useContasFixas()
  const mes = mesAtual()
  const contas = porVencimento(data ?? [])
  const foraDoPrazo = (c: ContaFixa) => (cobradaNoMes(c, mes) ? null : repeticao(c, mes))
  // as quitadas ficam por último
  const parceladas = contas.filter(ehAPrazo).sort((a, b) => Number(quitada(a, mes)) - Number(quitada(b, mes)))
  return (
    <Page
      title="Controle de contas"
      pai="/contas"
      rodape={
        <Button asChild size="grande">
          <Link to="/contas/nova">
            <Plus className="h-5 w-5" /> Nova conta
          </Link>
        </Button>
      }
    >
      {!data ? (
        <Carregando />
      ) : contas.length === 0 ? (
        <EmptyState>Nenhuma conta cadastrada.</EmptyState>
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 *:only:col-span-full @3xl:grid-cols-2">
          <Grupo titulo="Todo mês" contas={contas.filter((c) => !ehAPrazo(c))} detalhe={(c) => diaLabel(c) ?? 'Sem dia de vencimento'} />
          <Grupo titulo="Parceladas" contas={parceladas} detalhe={(c) => detalhes(diaLabel(c), plural(c.parcelas ?? 0, 'parcela', 'parcelas'), foraDoPrazo(c))} />
        </div>
      )}
    </Page>
  )
}
