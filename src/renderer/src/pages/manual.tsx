import { ArrowDownLeft, ArrowUpRight, CloudUpload, FileText, House, Rocket, Wallet, type LucideIcon } from 'lucide-react'
import { CORES, IconeCor, type Cor } from '@renderer/components/indicadores'
import { Page } from '@renderer/components/page'
import { Button, Card } from '@renderer/components/ui'
import { TOURS, type PassoTour } from '@renderer/lib/tours'

const TOPICOS: { titulo: string; icone: LucideIcon; cor: Cor; tour: PassoTour[] }[] = [
  { titulo: 'Primeiros passos', icone: Rocket, cor: 'verde', tour: TOURS.comecar },
  { titulo: 'Início', icone: House, cor: 'verde', tour: TOURS.inicio },
  { titulo: 'Contas', icone: ArrowUpRight, cor: 'azul', tour: TOURS.contas },
  { titulo: 'Receitas', icone: ArrowDownLeft, cor: 'verde', tour: TOURS.receitas },
  { titulo: 'Economias', icone: Wallet, cor: 'azul', tour: TOURS.economias },
  { titulo: 'Fatura do cartão', icone: FileText, cor: 'amarelo', tour: TOURS.fatura },
  { titulo: 'Seus dados', icone: CloudUpload, cor: 'cinza', tour: TOURS.dados }
]

/** Os tours guiados de cada parte do app. Abre em Ajuda, nos três pontos do menu, e em /manual, também para quem ainda não entrou. */
export function ManualPage({ onTour }: { onTour: (passos: PassoTour[]) => void }) {
  return (
    <Page title="Manual de uso" pai="/inicio">
      <Card>
        <ul className="divide-y divide-border">
          {TOPICOS.map((t) => (
            <li key={t.titulo} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <IconeCor icone={t.icone} className={CORES[t.cor].cheio} />
              <h2 className="min-w-0 flex-1 font-semibold">{t.titulo}</h2>
              <Button className="shrink-0" aria-label={`Vamos lá! ${t.titulo}`} onClick={() => onTour(t.tour)}>
                Vamos lá!
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  )
}
