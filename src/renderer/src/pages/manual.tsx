import { ArrowDownLeft, ArrowUpRight, ChevronRight, CloudUpload, FileText, House, Rocket, Wallet, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CORES, IconeCor, type Cor } from '@renderer/components/indicadores'
import { Page } from '@renderer/components/page'
import { Card } from '@renderer/components/ui'
import { web } from '@renderer/lib/api'
import { CLIQUE, cn } from '@renderer/lib/utils'
import { SITUACAO } from './contas'

interface Topico {
  id: string
  titulo: string
  icone: LucideIcon
  cor: Cor
  resumo: string
  /** Tela a que o tópico se refere. */
  tela?: string
  passos: ReactNode[]
  extra?: ReactNode
}

/** Os ícones de cada conta e o que querem dizer, os mesmos da tela Contas. */
function Situacoes() {
  return (
    <ul className="grid gap-2 border-t border-border px-4 py-4 text-sm @2xl:grid-cols-2 sm:px-5">
      {Object.values(SITUACAO).map(({ icone: Icone, cor, rotulo }) => (
        <li key={rotulo} className="flex items-center gap-3">
          <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full', cor)} aria-hidden>
            <Icone className="h-4 w-4" />
          </span>
          {rotulo}
        </li>
      ))}
    </ul>
  )
}

const TOPICOS: Topico[] = [
  {
    id: 'comecar',
    titulo: 'Primeiros passos',
    icone: Rocket,
    cor: 'verde',
    resumo: 'Quatro cadastros e o Início já mostra quanto sobra no mês.',
    passos: [
      <>Em <b>Receitas</b>, cadastre o que entra todo mês, como o salário.</>,
      <>Em <b>Contas</b>, cadastre o que você paga.</>,
      <>Em <b>Economias</b>, separe o dinheiro das contas e dos seus objetivos.</>,
      <>Em <b>Fatura do cartão</b>, importe a fatura para ver para onde foi o dinheiro.</>
    ]
  },
  {
    id: 'inicio',
    titulo: 'Início',
    icone: House,
    cor: 'verde',
    resumo: 'O resumo do mês. Os cartões com seta abrem o detalhe.',
    tela: '/inicio',
    passos: [
      <><b>Quanto sobra?</b> são as receitas, menos as economias e as contas que nenhuma economia paga. {CLIQUE} para ver o cálculo.</>,
      <><b>Evolução do saldo bancário</b> compara os dois últimos meses. {CLIQUE} para lançar o saldo de cada banco no fim do mês.</>,
      <><b>Quanto guardar por mês?</b> abre as <b>Economias</b>.</>,
      <><b>Reserva de emergência</b> é o que pagaria suas contas por alguns meses. Mude quantos em <b>Configurações</b>.</>
    ]
  },
  {
    id: 'contas',
    titulo: 'Contas',
    icone: ArrowUpRight,
    cor: 'azul',
    resumo: 'O que há para pagar em cada mês.',
    tela: '/contas',
    passos: [
      <>{CLIQUE} em <b>+</b> para cadastrar. A conta pode se repetir <b>todo mês</b>, ser <b>parcelada</b> ou <b>pontual</b>, cobrada uma vez só.</>,
      <>{CLIQUE} no círculo da conta para marcar como paga.</>,
      <>{CLIQUE} na conta para editar ou, na lixeira, excluir.</>,
      <>Use as setas ao lado do mês para ver os outros.</>
    ],
    extra: <Situacoes />
  },
  {
    id: 'receitas',
    titulo: 'Receitas',
    icone: ArrowDownLeft,
    cor: 'verde',
    resumo: 'O que entra todo mês, como salário e renda extra.',
    tela: '/receitas',
    passos: [<>{CLIQUE} em <b>+</b> para cadastrar e na receita para editar ou excluir.</>]
  },
  {
    id: 'economias',
    titulo: 'Economias',
    icone: Wallet,
    cor: 'azul',
    resumo: 'O dinheiro que você separa todo mês, para um objetivo ou para pagar contas.',
    tela: '/economias',
    passos: [
      <>{CLIQUE} em <b>+</b> para cadastrar. Escolha o banco ou crie um ali mesmo, em <b>+ Novo Banco</b>.</>,
      <>Em <b>Contas que ela paga</b>, marque as contas: o valor delas é somado ao que você vai guardar. Só aparecem as que nenhuma outra economia paga.</>,
      <>Em <b>Valor extra por mês</b>, informe o que quer guardar além das contas.</>,
      <>Para passar uma conta de uma economia para outra, desmarque-a na atual, salve e marque-a na outra.</>
    ]
  },
  {
    id: 'fatura',
    titulo: 'Fatura do cartão',
    icone: FileText,
    cor: 'amarelo',
    resumo: 'Para onde foi o dinheiro do cartão. Por enquanto, só do Nubank.',
    tela: '/fatura',
    passos: [
      <>No aplicativo do Nubank, baixe a fatura em <b>CSV</b>. Não mude o nome do arquivo: o mês da fatura vem dele.</>,
      <>{CLIQUE} em <b>Importar</b> e escolha um ou mais arquivos. Importar de novo o mesmo mês substitui os lançamentos, sem duplicar.</>,
      <>Em <b>Falta categorizar</b>, escolha a categoria do que não foi identificado. Ela vale para o estabelecimento nos próximos meses, menos nos Pix.</>,
      <>{CLIQUE} numa coluna do gráfico para abrir outro mês e numa categoria para ver, buscar ou corrigir os lançamentos.</>,
      <>Em <b>Parcelas a pagar</b>, veja o que falta e até quando. Para apagar o mês, use <b>Excluir fatura</b>, no fim da tela.</>
    ]
  },
  {
    id: 'dados',
    titulo: 'Seus dados',
    icone: CloudUpload,
    cor: 'cinza',
    resumo: web ? 'Ficam só neste navegador: limpar os dados do site apaga tudo. Guarde uma cópia.' : 'Guarde uma cópia de vez em quando.',
    tela: '/configuracoes',
    passos: [
      <><b>Google Drive:</b> entre com o Google, nos três pontos do menu, e {CLIQUE.toLowerCase()} em <b>Salvar no Drive</b>. Um ponto amarelo avisa quando falta salvar.</>,
      <><b>Outro aparelho:</b> entre com a mesma conta e use <b>Configurações → Recuperar dados (Google Drive)</b>.</>,
      <><b>Backup em arquivo:</b> faça ou restaure em <b>Configurações → Backup</b>.</>
    ]
  }
]

const abrirTopico = (id: string): void => {
  const topico = document.getElementById(id)
  topico?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  topico?.focus({ preventScroll: true })
}

/** Como usar cada tela. Abre em Ajuda, nos três pontos do menu, e em /manual, também para quem ainda não entrou. */
export function ManualPage() {
  return (
    <Page title="Manual de uso" pai="/inicio">
      <nav aria-label="Tópicos" className="mb-4 flex flex-wrap gap-2">
        {TOPICOS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => abrirTopico(t.id)}
            className="min-h-11 cursor-pointer rounded-campo border border-border px-4 text-sm transition-colors hover:bg-elevado/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t.titulo}
          </button>
        ))}
      </nav>
      <div className="space-y-4">
        {TOPICOS.map((t) => (
          <Card key={t.id} id={t.id} tabIndex={-1} role="region" aria-label={t.titulo} className="scroll-mt-4 outline-none">
            <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-4 sm:px-5">
              <IconeCor icone={t.icone} className={CORES[t.cor].cheio} />
              <div className="min-w-0 flex-1">
                <h2 className="text-base font-bold">{t.titulo}</h2>
                <p className="text-sm text-muted">{t.resumo}</p>
              </div>
              {t.tela && (
                <Link to={t.tela} aria-label={`Abrir ${t.tela === '/configuracoes' ? 'Configurações' : t.titulo}`} className="flex min-h-11 items-center gap-1 text-sm font-medium text-primary hover:underline">
                  Abrir <ChevronRight className="h-4 w-4" aria-hidden />
                </Link>
              )}
            </div>
            <ol className="space-y-3 px-4 py-4 text-sm sm:px-5 sm:text-base">
              {t.passos.map((passo, i) => (
                <li key={i} className="flex gap-3">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-elevado text-xs font-bold tabular" aria-hidden>
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">{passo}</span>
                </li>
              ))}
            </ol>
            {t.extra}
          </Card>
        ))}
      </div>
    </Page>
  )
}
