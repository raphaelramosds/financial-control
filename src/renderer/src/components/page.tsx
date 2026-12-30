import { ArrowLeft, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useVoltar } from '@renderer/lib/navegacao'
import { telaAtual } from '@renderer/lib/telas'
import { cn } from '@renderer/lib/utils'
import { Button } from './ui'

function BotaoVoltar({ pai, pequeno }: { pai: string; pequeno: boolean }) {
  const voltar = useVoltar(pai)
  return (
    <Button variant="outline" size={pequeno ? 'mini' : 'icon'} className={cn('shrink-0', pequeno && 'w-9 px-0')} aria-label="Voltar" onClick={voltar}>
      <ArrowLeft className={pequeno ? 'h-5 w-5' : 'h-6 w-6'} />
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
 * (com `pai`, a tela de cima) e o conteúdo. Nos formulários, o topo tem também os botões (`acoesFormulario`) e fica
 * sempre à vista. É um @container: com largura de sobra (tablet, notebook, monitor), as telas põem cartões lado a lado.
 */
export function Page({ title, pai, acao, acoesFormulario, children }: { title: string; pai?: string; acao?: ReactNode; acoesFormulario?: ReactNode; children: ReactNode }) {
  const Icone = telaAtual(useLocation().pathname)?.icon
  return (
    <div className="mx-auto flex min-h-full max-w-7xl flex-col px-2 py-2 sm:px-5 sm:pt-3 sm:pb-3 desk:px-8">
      <div className="@container flex flex-1 flex-col rounded-2xl bg-surface px-3 sm:px-5">
        <header
          className={cn(
            'flex shrink-0 items-center gap-2.5',
            acoesFormulario ? 'sticky top-0 z-10 min-h-14 bg-surface py-2 sm:min-h-16' : 'min-h-18 flex-wrap py-3 sm:min-h-20'
          )}
        >
          {Icone && <Icone className={cn('h-6 w-6 shrink-0', acoesFormulario && 'max-sm:hidden')} aria-hidden />}
          <h1 className="min-w-0 flex-1 break-words text-xl font-bold @md:text-2xl">{title}</h1>
          {acao}
          {acoesFormulario && <div className="no-print flex shrink-0 items-center gap-2.5">{acoesFormulario}</div>}
          {pai && <BotaoVoltar pai={pai} pequeno={!!acoesFormulario} />}
        </header>
        <div className="flex-1 pb-6">{children}</div>
      </div>
    </div>
  )
}

/** Espaço entre os cartões de um formulário. */
export const classeFormulario = 'space-y-4'
/** Valor em dinheiro do campo principal. */
export const VALOR_DESTAQUE = 'text-xl font-bold @md:text-2xl'

/** Lixeira preenchida; as da biblioteca de ícones são só o contorno. */
function IconeExcluir({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M9 2a1 1 0 0 0-1 1v1H4a1 1 0 0 0 0 2h16a1 1 0 1 0 0-2h-4V3a1 1 0 0 0-1-1Z" />
      <path fillRule="evenodd" d="M5 7.5h14V20a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2ZM9.25 11v7.5h1.5V11Zm4 0v7.5h1.5V11Z" />
    </svg>
  )
}

/**
 * Botões dos formulários, pequenos, no topo da tela ou da janela: "Salvar" e, na edição, "Excluir", só o ícone.
 * Com `form`, "Salvar" envia o formulário com esse id; sem ele, chama `onSalvar`.
 */
export function AcoesFormulario({
  form,
  onSalvar,
  salvando,
  excluir
}: {
  form?: string
  onSalvar?: () => void
  salvando: boolean
  excluir?: { rotulo: string; excluindo: boolean; onClick: () => void }
}) {
  const ocupado = salvando || excluir?.excluindo
  return (
    <>
      {excluir && (
        <Button size="mini" variant="ghost" className="w-9 px-0 text-foreground in-data-[tema=claro]:text-contorno" onClick={excluir.onClick} disabled={ocupado} aria-label={excluir.rotulo} title={excluir.rotulo}>
          <IconeExcluir className="h-6 w-6" />
        </Button>
      )}
      <Button type={form ? 'submit' : 'button'} size="mini" form={form} onClick={onSalvar} disabled={ocupado}>
        {salvando ? 'Salvando…' : 'Salvar'}
      </Button>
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
