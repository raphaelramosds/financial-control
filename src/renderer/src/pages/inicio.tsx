import { ArrowDownLeft, ArrowUpRight, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatBRL, type Cents } from '@shared/money'
import { Carregando, Page } from '@renderer/components/page'
import { Card, Destaque } from '@renderer/components/ui'
import { useConfig, useResumoOrcamento } from '@renderer/lib/api'
import { plural } from '@renderer/lib/contas'

function Atalho({ para, icone: Icone, corIcone, rotulo, valor }: { para: string; icone: LucideIcon; corIcone: string; rotulo: string; valor: Cents }) {
  return (
    <Link to={para} className="@container min-w-0 rounded-2xl border border-border bg-surface p-4 pt-3.5 hover:bg-slate-50">
      <Icone className={`h-6 w-6 ${corIcone}`} aria-hidden />
      <p className="mt-6 text-base">{rotulo}</p>
      <p className="mt-0.5 break-words text-base font-bold @[8rem]:text-xl">{formatBRL(valor)}</p>
    </Link>
  )
}

export function InicioPage() {
  const { data: r } = useResumoOrcamento()
  const { data: config } = useConfig()
  return (
    <Page title="Início">
      {!r || !config ? (
        <Carregando />
      ) : (
        <div className="space-y-6 @2xl:space-y-4">
          <div className="grid grid-cols-1 gap-4 @2xl:grid-cols-2">
            <Card className="p-5">
              <Destaque rotulo="Reserva de emergência" valor={formatBRL(r.metaReserva)} detalhe={`Meta: ${plural(config.multiplicadorReserva, 'mês', 'meses')} de contas mensais`} />
            </Card>
            <Card className="p-5">
              <Destaque rotulo="Quanto sobra?" valor={formatBRL(r.quantoSobra)} positivo={r.quantoSobra >= 0} detalhe="Receitas − contas − dinheiro guardado" />
            </Card>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Atalho para="/contas" icone={ArrowUpRight} corIcone="text-negative" rotulo="Contas" valor={r.totalContasFixas} />
            <Atalho para="/receitas" icone={ArrowDownLeft} corIcone="text-positive" rotulo="Receitas" valor={r.totalReceitasFixas} />
          </div>
        </div>
      )}
    </Page>
  )
}
