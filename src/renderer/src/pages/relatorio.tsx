import { useEffect, type ReactNode } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { formatBRL } from '@shared/money'
import { mesLabel } from '@shared/month'
import type { Dashboard, TipoRelatorio } from '@shared/types'
import { ChartEvolucaoSaldo } from '@renderer/components/charts'
import { DashboardView, DESTINO_LABEL } from '@renderer/components/dashboard-view'
import { Card, CardHeader, Table, Td, Th } from '@renderer/components/ui'
import { useBancos, useCategorias, useDashboard, useSaldos } from '@renderer/lib/api'

const TITULOS: Record<TipoRelatorio, string> = {
  dashboard: 'Resumo financeiro',
  orcamento: 'Orçamento mensal',
  saldos: 'Saldos bancários'
}

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: number; forte?: boolean }) {
  return (
    <tr className={forte ? 'font-semibold' : undefined}>
      <Td>{rotulo}</Td>
      <Td className="text-right tabular">{formatBRL(valor)}</Td>
    </tr>
  )
}

function Orcamento({ d }: { d: Dashboard }) {
  const { data: categorias = [] } = useCategorias()
  const cat = new Map(categorias.map((c) => [c.id, c.nome]))
  const o = d.orcamento
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Card className="break-inside-avoid">
          <CardHeader title="Resumo" />
          <Table>
            <tbody>
              <Linha rotulo="Receitas fixas" valor={o.totalReceitasFixas} />
              <Linha rotulo="Contas fixas" valor={o.totalContasFixas} />
              <Linha rotulo="Salário líquido" valor={o.salarioLiquido} forte />
              <Linha rotulo="Meta reserva de emergência" valor={o.metaReserva} />
              <Linha rotulo="Economias por mês" valor={o.totalAportes} />
              <Linha rotulo="Quanto sobra" valor={o.quantoSobra} forte />
            </tbody>
          </Table>
        </Card>
        <Card className="break-inside-avoid">
          <CardHeader title="Receitas fixas" />
          <Table>
            <tbody>
              {d.receitasFixas.map((r) => (
                <Linha key={r.id} rotulo={r.descricao} valor={r.valor} />
              ))}
              <Linha rotulo="Total" valor={o.totalReceitasFixas} forte />
            </tbody>
          </Table>
        </Card>
      </div>
      <Card className="break-inside-avoid">
        <CardHeader title="Contas fixas" />
        <Table>
          <thead>
            <tr>
              <Th>Descrição</Th>
              <Th>Categoria</Th>
              <Th className="text-right">Valor</Th>
            </tr>
          </thead>
          <tbody>
            {d.contasFixas.map((c) => (
              <tr key={c.id}>
                <Td>{c.descricao}</Td>
                <Td>{cat.get(c.categoriaId)}</Td>
                <Td className="text-right tabular">{formatBRL(c.valor)}</Td>
              </tr>
            ))}
            <tr className="font-semibold">
              <Td colSpan={2}>Total</Td>
              <Td className="text-right tabular">{formatBRL(o.totalContasFixas)}</Td>
            </tr>
          </tbody>
        </Table>
      </Card>
      <Card className="break-inside-avoid">
        <CardHeader title="Economias mensais" />
        <Table>
          <thead>
            <tr>
              <Th>Banco</Th>
              <Th>Economia</Th>
              <Th>Guardar em</Th>
              <Th className="text-right">% CDI</Th>
              <Th className="text-right">Valor</Th>
            </tr>
          </thead>
          <tbody>
            {o.economias.map((c) => (
              <tr key={c.id}>
                <Td>{c.bancoNome}</Td>
                <Td>
                  {c.nome}
                  {c.observacoes && <div className="text-xs text-muted">{c.observacoes}</div>}
                </Td>
                <Td>{DESTINO_LABEL[c.destino]}</Td>
                <Td className="text-right tabular">{c.percentualCdi ?? '—'}</Td>
                <Td className="text-right tabular">{formatBRL(c.valor)}</Td>
              </tr>
            ))}
            <tr className="font-semibold">
              <Td colSpan={4}>Total</Td>
              <Td className="text-right tabular">{formatBRL(o.totalAportes)}</Td>
            </tr>
          </tbody>
        </Table>
      </Card>
      {d.transportePorMes.length > 0 && (
        <Card className="break-inside-avoid">
          <CardHeader title="Transporte por aplicativo" />
          <Table>
            <thead>
              <tr>
                <Th>Mês</Th>
                {d.apps.map((a) => (
                  <Th key={a} className="text-right">
                    {a}
                  </Th>
                ))}
                <Th className="text-right">Total</Th>
              </tr>
            </thead>
            <tbody>
              {d.transportePorMes.map((m) => (
                <tr key={m.mes}>
                  <Td>{mesLabel(m.mes)}</Td>
                  {d.apps.map((a) => (
                    <Td key={a} className="text-right tabular">
                      {formatBRL(m.porApp[a] ?? 0)}
                    </Td>
                  ))}
                  <Td className="text-right font-semibold tabular">{formatBRL(m.total)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Card>
      )}
    </div>
  )
}

function Saldos({ d }: { d: Dashboard }) {
  const { data: bancos = [] } = useBancos()
  const { data: saldos = [] } = useSaldos()
  const meses = d.saldos.historico.map((h) => h.mes)
  const linhas = bancos.filter((b) => saldos.some((s) => s.bancoId === b.id))
  return (
    <div className="space-y-4">
      <Card className="break-inside-avoid">
        <CardHeader title="Saldo de fechamento por mês" />
        <Table className="text-xs">
          <thead>
            <tr>
              <Th>Banco</Th>
              {meses.map((m) => (
                <Th key={m} className="text-right">
                  {mesLabel(m)}
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((b) => (
              <tr key={b.id}>
                <Td>{b.nome}</Td>
                {meses.map((m) => (
                  <Td key={m} className="text-right tabular">
                    {formatBRL(saldos.find((s) => s.bancoId === b.id && s.mes === m)?.saldo ?? 0)}
                  </Td>
                ))}
              </tr>
            ))}
            <tr className="font-semibold">
              <Td>Total</Td>
              {d.saldos.historico.map((h) => (
                <Td key={h.mes} className="text-right tabular">
                  {formatBRL(h.total)}
                </Td>
              ))}
            </tr>
          </tbody>
        </Table>
      </Card>
      <Card className="break-inside-avoid">
        <CardHeader title="Evolução do saldo total" />
        <div className="p-4">
          <ChartEvolucaoSaldo historico={d.saldos.historico} animar={false} />
        </div>
      </Card>
    </div>
  )
}

/** Página renderizada na janela oculta que gera o PDF. Avisa o main quando terminou de renderizar. */
export function RelatorioPage() {
  const { tipo = 'dashboard' } = useParams<{ tipo: TipoRelatorio }>()
  const [busca] = useSearchParams()
  const { data } = useDashboard({ de: busca.get('de'), ate: busca.get('ate') })
  const { isSuccess: bancosOk } = useBancos()
  const { isSuccess: saldosOk } = useSaldos()
  const { isSuccess: categoriasOk } = useCategorias()
  const pronto = !!data && bancosOk && saldosOk && categoriasOk

  useEffect(() => {
    document.body.style.background = '#ffffff'
  }, [])

  useEffect(() => {
    if (!pronto) return
    // espera dois frames para o Recharts medir o container e desenhar
    requestAnimationFrame(() => requestAnimationFrame(() => (window.__relatorioPronto = true)))
  }, [pronto])

  let conteudo: ReactNode = null
  if (pronto) {
    if (tipo === 'orcamento') conteudo = <Orcamento d={data} />
    else if (tipo === 'saldos') conteudo = <Saldos d={data} />
    else conteudo = <DashboardView d={data} animar={false} />
  }

  return (
    <div className="mx-auto w-[1040px] bg-white p-6">
      <header className="mb-5 flex items-end justify-between border-b border-border pb-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Controle Financeiro</p>
          <h1 className="text-xl font-semibold">{TITULOS[tipo]}</h1>
        </div>
        <p className="text-xs text-muted">
          Gerado em {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          {data && (data.periodo.de || data.periodo.ate) && ` · Período: ${data.periodo.de ? mesLabel(data.periodo.de) : 'início'} a ${data.periodo.ate ? mesLabel(data.periodo.ate) : 'hoje'}`}
          {data?.saldos.mesAtual && ` · Saldos até ${mesLabel(data.saldos.mesAtual)}`}
        </p>
      </header>
      {conteudo}
    </div>
  )
}
