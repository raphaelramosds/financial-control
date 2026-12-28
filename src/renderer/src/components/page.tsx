import { ArrowLeft, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useVoltar } from '@renderer/lib/navegacao'
import { Button } from './ui'

function BotaoVoltar({ pai }: { pai: string }) {
  const voltar = useVoltar(pai)
  return (
    <Button variant="outline" size="icon" className="ml-2 shrink-0 border-foreground text-foreground" aria-label="Voltar" onClick={voltar}>
      <ArrowLeft className="h-6 w-6" />
    </Button>
  )
}

/** Botão "+" do topo das listas. O nome aparece ao passar o mouse e para os leitores de tela. */
export function BotaoNovo({ nome, para, disabled }: { nome: string; para: string; disabled?: boolean }) {
  const icone = <Plus className="h-6 w-6" aria-hidden />
  if (disabled) {
    return (
      <Button size="icon" className="shrink-0" aria-label={nome} disabled>
        {icone}
      </Button>
    )
  }
  return (
    <Button asChild size="icon" className="shrink-0">
      <Link to={para} aria-label={nome} title={nome}>
        {icone}
      </Link>
    </Button>
  )
}

/**
 * Estrutura de uma tela: título com o botão de voltar à direita
 * (com `pai`, a tela de cima), conteúdo e botões no rodapé, sempre à vista. É um @container: com largura de sobra
 * (tablet, notebook, monitor), as telas põem cartões lado a lado.
 */
export function Page({ title, pai, acao, rodape, children }: { title: string; pai?: string; acao?: ReactNode; rodape?: ReactNode; children: ReactNode }) {
  return (
    <div className="@container mx-auto flex min-h-full max-w-7xl flex-col px-5 desk:px-8">
      <header className="flex min-h-18 shrink-0 items-center gap-1 py-3">
        <h1 className="min-w-0 flex-1 break-words text-lg font-bold">{title}</h1>
        {acao}
        {pai && <BotaoVoltar pai={pai} />}
      </header>
      <div className="flex-1 pb-6">{children}</div>
      {rodape && (
        <div className="no-print sticky bottom-0 flex shrink-0 flex-col gap-3 bg-background pt-3 @2xl:flex-row-reverse pb-3 sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] [@media(height<30rem)]:static">
          {rodape}
        </div>
      )}
    </div>
  )
}

/** Espaço entre os cartões de um formulário. */
export const classeFormulario = 'space-y-4'
/** Valor em dinheiro do campo principal. */
export const VALOR_DESTAQUE = 'text-xl font-bold @md:text-2xl'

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

/** Legenda do asterisco, no começo do formulário. */
export function LegendaObrigatorio() {
  return (
    <p className={"text-sm text-muted"} aria-hidden>
      <span className="text-negative">*</span> Campo obrigatório
    </p>
  )
}

export function Carregando() {
  return <p className="py-16 text-center text-sm text-muted">Carregando…</p>
}
