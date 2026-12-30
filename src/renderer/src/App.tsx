import { QueryClientProvider, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { classeDock, classeIconeDock, classeItemMais, Dock } from './components/dock'
import { ConflitoDialog, EnvioDialog, SincronizarDados, useSincronizar } from './components/google-drive'
import { Carregando } from './components/page'
import { useToast } from './components/toast'
import { Tour } from './components/tour'
import { animarEntrada } from './lib/animacao'
import { api, criarClienteDemo, web } from './lib/api'
import { CONCLUA_LOGIN, useEntrar, useSessaoGoogle } from './lib/google'
import { AJUDA, DO_MAIS, PRINCIPAIS, telaAtual, type ItemNav } from './lib/telas'
import type { PassoTour } from './lib/tours'
import { ConfiguracoesPage } from './pages/configuracoes'
import { BancoPage } from './pages/banco'
import { ContaPage } from './pages/conta'
import { ContasPage } from './pages/contas'
import { EconomiaPage } from './pages/economia'
import { EconomiasPage, QuemPagaPage } from './pages/economias'
import { EntrarPage } from './pages/entrar'
import { ExtratosPage } from './pages/extratos'
import { InicioPage } from './pages/inicio'
import { ManualPage } from './pages/manual'
import { ReceitaPage, ReceitasPage } from './pages/receitas'
import { SaldosPage } from './pages/lancamentos'

/** Telas com cores próprias (ver styles.css). */
const PALETAS = ['contas', 'receitas']

interface TourAberto {
  passos: PassoTour[]
  /** Cache com os dados fictícios. */
  client: QueryClient
}

function LinkNav({ to, label, icon: Icon }: ItemNav) {
  const ativo = telaAtual(useLocation().pathname)?.to === to
  return (
    <Link to={to} aria-label={label} title={label} aria-current={ativo ? 'page' : undefined} className={classeDock}>
      <Icon className={classeIconeDock} aria-hidden />
    </Link>
  )
}

/** Telas novas abrem no topo; ao voltar, a lista reaparece onde estava. */
function useRolagem() {
  const ref = useRef<HTMLElement>(null)
  const posicoes = useRef(new Map<string, number>())
  const { key } = useLocation()
  const tipo = useNavigationType()
  useLayoutEffect(() => {
    if (tipo !== 'REPLACE') ref.current?.scrollTo(0, tipo === 'POP' ? (posicoes.current.get(key) ?? 0) : 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return { ref, onScroll: () => void posicoes.current.set(key, ref.current?.scrollTop ?? 0) }
}

/**
 * Animação da tela que entra: vem da direita ao abrir um item ou formulário, da esquerda ao voltar e só aparece aos poucos
 * nas telas do menu. Mudar algo na mesma tela não a anima; o mês em Contas tem a própria animação.
 */
function useTransicao() {
  const ref = useRef<HTMLDivElement>(null)
  const anterior = useRef<{ pathname: string; idx: number } | null>(null)
  const { pathname, key } = useLocation()
  useLayoutEffect(() => {
    const { idx = 0 } = (window.history.state ?? {}) as { idx?: number }
    const antes = anterior.current
    anterior.current = { pathname, idx }
    if (!antes || antes.pathname === pathname) return
    const doMenu = telaAtual(pathname)?.to === pathname
    const desvio = idx < antes.idx ? -24 : idx > antes.idx && !doMenu ? 24 : 0
    return animarEntrada([ref.current], desvio)
  }, [pathname, key])
  return ref
}

function Shell({ tour, onTour }: { tour: TourAberto | null; onTour: (passos: PassoTour[] | null) => void }) {
  const client = useQueryClient()
  const rolagem = useRolagem()
  const transicao = useTransicao()
  const { pathname } = useLocation()
  const entrar = useEntrar()
  const sincronizar = useSincronizar()
  const { data: sessao } = useSessaoGoogle()
  const fecharTour = useCallback(() => onTour(null), [onTour])
  return (
    <>
      {/* --altura-visivel e --topo-visivel (versão web) descontam o teclado, para o topo dos formulários e o campo em uso ficarem à vista */}
      <div inert={!!tour} data-paleta={PALETAS.find((p) => pathname.startsWith(`/${p}`))} className="fixed inset-x-0 top-[var(--topo-visivel,0px)] flex h-[var(--altura-visivel,100dvh)] flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
        <main {...rolagem} className="min-h-0 flex-1 scroll-pt-20 overflow-x-hidden overflow-y-auto pb-[calc(4.75rem+env(safe-area-inset-bottom))] sm:[scrollbar-gutter:stable]">
          <div ref={transicao} className="flex min-h-full flex-col">
            {/* no tour, as telas mostram os dados fictícios; a key as remonta, para trocarem de cache */}
            <QueryClientProvider key={tour ? 'demo' : 'dados'} client={tour?.client ?? client}>
              <Routes>
                <Route path="/inicio" element={<InicioPage />} />
                <Route path="/contas" element={<ContasPage />} />
                <Route path="/contas/:id" element={<ContaPage />} />
                <Route path="/receitas" element={<ReceitasPage />} />
                <Route path="/receitas/:id" element={<ReceitaPage />} />
                <Route path="/economias" element={<EconomiasPage />} />
                <Route path="/economias/conta/:id" element={<QuemPagaPage />} />
                <Route path="/economias/:id" element={<EconomiaPage />} />
                <Route path="/bancos/:id" element={<BancoPage />} />
                <Route path="/fatura" element={<ExtratosPage />} />
                <Route path="/saldos" element={<SaldosPage />} />
                <Route path="/configuracoes" element={<ConfiguracoesPage />} />
                <Route path={AJUDA.to} element={<ManualPage onTour={onTour} />} />
                <Route path="*" element={<Navigate to="/inicio" replace />} />
              </Routes>
            </QueryClientProvider>
          </div>
        </main>
        <Dock
          aviso={entrar.isPending ? CONCLUA_LOGIN : sincronizar.enviando ? 'Salvando no Google Drive…' : undefined}
          pendente={!!(sessao?.email && sessao.alteracoesPendentes && !sincronizar.enviando)}
          maisAtual={DO_MAIS.some((i) => telaAtual(pathname) === i)}
          telas={PRINCIPAIS.filter((i) => !i.foraDoMenu).map((i) => (
            <LinkNav key={i.to} {...i} />
          ))}
          mais={
            <>
              <SincronizarDados entrar={entrar} sincronizar={sincronizar} />
              {DO_MAIS.map((i) => (
                <Link key={i.to} to={i.to} aria-current={telaAtual(pathname) === i ? 'page' : undefined} className={classeItemMais}>
                  <i.icon className="h-5 w-5 shrink-0" aria-hidden />
                  {i.label}
                </Link>
              ))}
              {!web && (
                <button type="button" onClick={() => void api.app.sair()} className={classeItemMais}>
                  <LogOut className="h-5 w-5 shrink-0" aria-hidden />
                  Sair da aplicação
                </button>
              )}
            </>
          }
        />
      </div>
      <EnvioDialog sincronizar={sincronizar} />
      <ConflitoDialog sincronizar={sincronizar} />
      {tour && <Tour passos={tour.passos} onFechar={fecharTour} />}
    </>
  )
}

export function App() {
  const { data: sessao } = useSessaoGoogle()
  const { pathname } = useLocation()
  const toast = useToast()
  const [tour, setTour] = useState<TourAberto | null>(null)
  const onTour = useCallback(
    (passos: PassoTour[] | null) => {
      if (!passos) return setTour(null)
      criarClienteDemo().then(
        (client) => setTour({ passos, client }),
        (e: unknown) => toast.erro(e instanceof Error ? e.message : String(e))
      )
    },
    [toast]
  )
  if (!sessao) return <Carregando />
  if (sessao.configurado && !sessao.email && !sessao.visitante) {
    // o manual abre também antes de entrar; o tour escolhido nele começa depois do login
    return pathname === AJUDA.to && !tour ? (
      <main className="h-dvh overflow-y-auto">
        <ManualPage onTour={onTour} />
      </main>
    ) : (
      <EntrarPage />
    )
  }
  return <Shell tour={tour} onTour={onTour} />
}
