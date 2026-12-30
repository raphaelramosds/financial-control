import { ArrowDownLeft, ArrowUpRight, CloudUpload, FileText, House, Play, Rocket, Wallet, type LucideIcon } from 'lucide-react'
import { IconeCor } from '@renderer/components/indicadores'
import { Page } from '@renderer/components/page'
import { Button, Card } from '@renderer/components/ui'
import { TOURS, type PassoTour } from '@renderer/lib/tours'
import { CLIQUE } from '@renderer/lib/utils'

const TOPICOS: { titulo: string; icone: LucideIcon; tour: PassoTour[] }[] = [
  { titulo: 'Primeiros passos', icone: Rocket, tour: TOURS.comecar },
  { titulo: 'Início', icone: House, tour: TOURS.inicio },
  { titulo: 'Contas', icone: ArrowUpRight, tour: TOURS.contas },
  { titulo: 'Receitas', icone: ArrowDownLeft, tour: TOURS.receitas },
  { titulo: 'Economias', icone: Wallet, tour: TOURS.economias },
  { titulo: 'Fatura do cartão', icone: FileText, tour: TOURS.fatura },
  { titulo: 'Seus dados', icone: CloudUpload, tour: TOURS.dados }
]

/** Os tours guiados de cada parte do app. Abre em Ajuda, nos três pontos do menu, e em /manual, também para quem ainda não entrou. */
export function ManualPage({ onTour }: { onTour: (passos: PassoTour[]) => void }) {
  return (
    <Page title="Manual de uso" pai="/inicio">
      <p className="-mt-2 mb-4 text-sm text-muted">
        {CLIQUE} num tópico para começar o tour: o app mostra cada parte da tela e explica para que serve. Use Próximo para avançar e Pular para voltar a esta lista. Os dados que aparecem são fictícios; os seus não mudam.
      </p>
      <Card>
        <ul className="divide-y divide-border">
          {TOPICOS.map((t) => (
            <li key={t.titulo} className="relative flex items-center gap-3 px-4 py-3 hover:bg-elevado/50 sm:px-5">
              <IconeCor icone={t.icone} className="bg-muted" />
              <h2 className="min-w-0 flex-1 font-semibold">{t.titulo}</h2>
              {/* o after cobre a linha: clicar em qualquer ponto dela inicia o tour */}
              <Button variant="outline" size="icon" className="shrink-0 rounded-full after:absolute after:inset-0" aria-label={`Iniciar tour: ${t.titulo}`} title="Iniciar tour" onClick={() => onTour(t.tour)}>
                <Play className="h-5 w-5 translate-x-px fill-current" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      </Card>
    </Page>
  )
}
