import { ArrowLeft, FileSpreadsheet, Menu } from 'lucide-react'
import { createContext, useContext, type ReactNode } from 'react'
import type { PeriodoInput } from '@shared/schemas'
import { api, useAcao } from '@renderer/lib/api'
import { useVoltar } from '@renderer/lib/navegacao'
import { cn } from '@renderer/lib/utils'
import { Button } from './ui'

/** Abre o menu do celular (no desktop ele fica sempre à vista). */
export const AbrirMenu = createContext<() => void>(() => {})

function BotaoVoltar({ pai }: { pai: string }) {
  const voltar = useVoltar(pai)
  return (
    <Button variant="ghost" size="icon" aria-label="Voltar" onClick={voltar}>
      <ArrowLeft className="h-6 w-6" />
    </Button>
  )
}

/**
 * Estrutura de uma tela: título com o botão de menu (telas principais) ou de voltar (com `pai`, a
 * tela de cima), conteúdo e botões no rodapé, sempre à vista.
 */
export function Page({ title, pai, acao, rodape, larga, children }: { title: string; pai?: string; acao?: ReactNode; rodape?: ReactNode; larga?: boolean; children: ReactNode }) {
  const abrirMenu = useContext(AbrirMenu)
  return (
    <div className={cn('mx-auto flex min-h-full flex-col px-5', larga ? 'max-w-6xl' : 'max-w-xl')}>
      <header className="flex min-h-23 shrink-0 items-center gap-1 py-3">
        {pai ? (
          <BotaoVoltar pai={pai} />
        ) : (
          <Button variant="ghost" size="icon" className="desk:hidden" aria-label="Abrir menu" onClick={abrirMenu}>
            <Menu className="h-6 w-6" />
          </Button>
        )}
        <h1 className="min-w-0 flex-1 break-words text-lg font-bold">{title}</h1>
        {acao}
      </header>
      <div className="flex-1 pb-6">{children}</div>
      {rodape && (
        <div className="no-print sticky bottom-0 flex shrink-0 flex-col gap-3 bg-background pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] [@media(height<30rem)]:static">
          {rodape}
        </div>
      )}
    </div>
  )
}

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
    <details open={aberto || undefined}>
      <summary className="w-fit cursor-pointer py-1 text-sm font-semibold text-primary">Mais opções</summary>
      <div className="mt-4 space-y-6">{children}</div>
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
