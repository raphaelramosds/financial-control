import { DashboardView } from '@renderer/components/dashboard-view'
import { BotaoPdf, Carregando, Page } from '@renderer/components/page'
import { useDashboard } from '@renderer/lib/api'

export function DashboardPage() {
  const { data } = useDashboard()
  return (
    <Page title="Dashboard" description="Visão geral do orçamento e dos saldos bancários" actions={<BotaoPdf tipo="dashboard" />}>
      {data ? <DashboardView d={data} /> : <Carregando />}
    </Page>
  )
}
