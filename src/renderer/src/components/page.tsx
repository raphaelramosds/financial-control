import { ArrowLeft, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useVoltar } from '@renderer/lib/navegacao'
import { telaAtual } from '@renderer/lib/telas'
import { Button } from './ui'

function BotaoVoltar({ pai }: { pai: string }) {
  const voltar = useVoltar(pai)
  return (
    <Button variant="outline" size="icon" className="shrink-0" aria-label="Voltar" onClick={voltar}>
      <ArrowLeft className="h-6 w-6" />
    </Button>
  )
}

/** Botão "+" do topo das listas; fora do celular, "+ Cadastrar". O nome aparece ao passar o mouse e para os leitores de tela. */
export function BotaoNovo({ nome, para }: { nome: string; para: string }) {
  return (
    <Button asChild size="icon" className="shrink-0 sm:w-auto sm:px-4">
      <Link to={para} aria-label={`Cadastrar ${nome.toLowerCase()}`} title={nome}>
        <Plus className="h-6 w-6" aria-hidden />
        <span className="max-sm:hidden">Cadastrar</span>
      </Link>
    </Button>
  )
}

/**
 * Estrutura de uma tela, toda num container só: topo com o ícone do menu, o título e o botão de voltar à direita
 * (com `pai`, a tela de cima), conteúdo e botões no rodapé, sempre à vista. É um @container: com largura de sobra
 * (tablet, notebook, monitor), as telas põem cartões lado a lado.
 */
export function Page({ title, pai, acao, rodape, children }: { title: string; pai?: string; acao?: ReactNode; rodape?: ReactNode; children: ReactNode }) {
  const Icone = telaAtual(useLocation().pathname)?.icon
  return (
    <div className="mx-auto flex min-h-full max-w-7xl flex-col px-2 py-2 sm:px-5 sm:pt-3 sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] desk:px-8">
      <div className="@container flex flex-1 flex-col rounded-2xl bg-surface px-3 sm:px-5">
        <header className="flex min-h-18 shrink-0 flex-wrap items-center gap-2.5 py-3 sm:min-h-20">
          {Icone && <Icone className="h-6 w-6 shrink-0" aria-hidden />}
          <h1 className="min-w-0 flex-1 break-words text-xl font-bold @md:text-2xl">{title}</h1>
          {acao}
          {pai && <BotaoVoltar pai={pai} />}
        </header>
        <div className="flex-1 pb-6">{children}</div>
        {rodape && (
          <div className="no-print sticky bottom-0 flex shrink-0 flex-col gap-3 bg-surface pt-3 pb-3 @2xl:flex-row-reverse sm:pb-5 [@media(height<30rem)]:static">
            {rodape}
          </div>
        )}
      </div>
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
