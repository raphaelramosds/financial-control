import { ArrowLeft, FileSpreadsheet, Menu } from 'lucide-react'
import { createContext, useContext, type ReactNode } from 'react'
import type { PeriodoInput } from '@shared/schemas'
import { api, useAcao } from '@renderer/lib/api'
import { useVoltar } from '@renderer/lib/navegacao'
import { Button } from './ui'

/** Abre o menu do celular (no desktop ele fica sempre à vista). */
export const AbrirMenu = createContext<() => void>(() => {})

function BotaoVoltar({ pai }: { pai: string }) {
  const voltar = useVoltar(pai)
  return (
    <Button variant="outline" size="icon" className="ml-2 shrink-0 border-foreground text-foreground" aria-label="Voltar" onClick={voltar}>
      <ArrowLeft className="h-6 w-6" />
    </Button>
  )
}

/**
 * Estrutura de uma tela: título com o botão de menu à esquerda (no celular) e o de voltar à direita
 * (com `pai`, a tela de cima), conteúdo e botões no rodapé, sempre à vista. É um @container: com largura de sobra
 * (tablet, notebook, monitor), as telas põem cartões e campos lado a lado.
 */
export function Page({ title, pai, acao, rodape, children }: { title: string; pai?: string; acao?: ReactNode; rodape?: ReactNode; children: ReactNode }) {
  const abrirMenu = useContext(AbrirMenu)
  return (
    <div className="@container mx-auto flex min-h-full max-w-7xl flex-col px-5 desk:px-8">
      <header className="flex min-h-23 shrink-0 items-center gap-1 py-3">
        <Button variant="ghost" size="icon" className="shrink-0 desk:hidden" aria-label="Abrir menu" aria-expanded={false} onClick={abrirMenu}>
          <Menu className="h-6 w-6" />
        </Button>
        <h1 className="min-w-0 flex-1 break-words text-lg font-bold">{title}</h1>
        {acao}
        {pai && <BotaoVoltar pai={pai} />}
      </header>
      <div className="flex-1 pb-6">{children}</div>
      {rodape && (
        <div className="no-print sticky bottom-0 flex shrink-0 flex-col gap-3 bg-background pt-3 @2xl:flex-row-reverse pb-[max(1.5rem,env(safe-area-inset-bottom))] [@media(height<30rem)]:static">
          {rodape}
        </div>
      )}
    </div>
  )
}

/** Campos de um formulário: em duas colunas quando a tela é larga. */
export const classeFormulario = 'grid grid-cols-1 items-start gap-6 *:min-w-0 @2xl:grid-cols-2'
/** Ocupa as duas colunas do formulário. */
export const LINHA_INTEIRA = 'col-span-full'

/** Rodapé dos formulários: "Salvar" e, na edição, "Excluir". */
export function RodapeFormulario({ form, salvando, excluir }: { form: string; salvando: boolean; excluir?: { rotulo: string; excluindo: boolean; onClick: () => void } }) {
  return (
    <>
      <Button type="submit" size="grande" form={form} disabled={salvando || excluir?.excluindo}>
        {salvando ? 'Salvando…' : 'Salvar'}
      </Button>
      {excluir && (
        <Button size="grande" variant="excluir" onClick={excluir.onClick} disabled={salvando || excluir.excluindo}>
          {excluir.excluindo ? 'Excluindo…' : excluir.rotulo}
        </Button>
      )}
    </>
  )
}

/** Campos pouco usados de um formulário, recolhidos; `aberto` os mostra quando um deles tem erro. */
export function MaisOpcoes({ aberto, children }: { aberto: boolean; children: ReactNode }) {
  return (
    <details className={LINHA_INTEIRA} open={aberto || undefined}>
      <summary className="w-fit cursor-pointer py-1 text-sm font-semibold text-primary">Mais opções</summary>
      <div className={`mt-4 ${classeFormulario}`}>{children}</div>
    </details>
  )
}

/** Exporta a planilha do Excel com as abas Dashboard, Orçamento e Contas bancárias. */
export function BotaoXlsx({ periodo }: { periodo?: PeriodoInput }) {
  const exportar = useAcao(async () => api.relatorio.exportarXlsx(periodo))
  return (
    <Button variant="tint" className="h-12 max-sm:w-full" disabled={exportar.isPending} onClick={() => exportar.mutate([])}>
      <FileSpreadsheet className="h-4 w-4" />
      {exportar.isPending ? 'Gerando planilha…' : 'Exportar planilha'}
    </Button>
  )
}

export function Carregando() {
  return <p className="py-16 text-center text-sm text-muted">Carregando…</p>
}
