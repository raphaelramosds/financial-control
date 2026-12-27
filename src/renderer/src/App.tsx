import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ChartColumn, House, LogOut, Settings, Wallet, type LucideIcon } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { ConflitoDialog, SincronizarDados, useSincronizar } from './components/google-drive'
import { AbrirMenu, Carregando } from './components/page'
import { api, web } from './lib/api'
import { useEntrar, useSessaoGoogle } from './lib/google'
import { cn } from './lib/utils'
import { ConfiguracoesPage } from './pages/configuracoes'
import { BancoPage } from './pages/banco'
import { ContaPage } from './pages/conta'
import { ContasPage, ControleContasPage } from './pages/contas'
import { EconomiaPage } from './pages/economia'
import { EconomiasPage, QuemPagaPage } from './pages/economias'
import { EntrarPage } from './pages/entrar'
import { InicioPage } from './pages/inicio'
import { ReceitaPage, ReceitasPage } from './pages/receitas'
import { RelatoriosPage, SaldosPage, TransportePage } from './pages/relatorios'

interface ItemNav {
  to: string
  label: string
  icon: LucideIcon
  /** Começo do endereço das telas que pertencem ao item. */
  telas: string[]
}

const PRINCIPAIS: ItemNav[] = [
  { to: '/inicio', label: 'Início', icon: House, telas: ['/inicio', '/contas', '/receitas'] },
  { to: '/economias', label: 'Economias', icon: Wallet, telas: ['/economias', '/bancos'] }
]
const OUTROS: ItemNav[] = [
  { to: '/relatorios', label: 'Relatórios', icon: ChartColumn, telas: ['/relatorios'] },
  { to: '/configuracoes', label: 'Configurações', icon: Settings, telas: ['/configuracoes'] }
]

const classeItem = 'flex h-12 w-full cursor-pointer items-center gap-3 rounded-campo px-4 text-left text-base hover:bg-slate-100'

function LinkNav({ to, label, icon: Icon, telas }: ItemNav) {
  const { pathname } = useLocation()
  const ativo = telas.some((t) => pathname.startsWith(t))
  return (
    <Link to={to} aria-current={ativo ? 'page' : undefined} className={cn(classeItem, ativo && 'bg-tint font-semibold text-primary hover:bg-tint')}>
      <Icon className={cn('h-6 w-6', !ativo && 'text-muted')} />
      {label}
    </Link>
  )
}

/** Conteúdo do menu: na barra lateral ou, no celular, na gaveta. */
function ConteudoMenu({ titulo, sincronizacao }: { titulo: ReactNode; sincronizacao: ReactNode }) {
  return (
    <div className="flex h-full flex-col overflow-y-auto px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="flex min-h-23 shrink-0 items-center px-3 text-lg font-bold">{titulo}</div>
      <nav className="flex flex-1 flex-col gap-2">
        {PRINCIPAIS.map((i) => (
          <LinkNav key={i.to} {...i} />
        ))}
        <div className="mt-auto pt-6" />
        {OUTROS.map((i) => (
          <LinkNav key={i.to} {...i} />
        ))}
      </nav>
      <div className="mt-3 shrink-0 space-y-3 border-t border-border pt-4">
        {sincronizacao}
        {!web && (
          <button type="button" onClick={() => void api.app.sair()} className={classeItem}>
            <LogOut className="h-6 w-6 text-muted" />
            Sair da aplicação
          </button>
        )}
      </div>
    </div>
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

function Shell() {
  const rolagem = useRolagem()
  const [menuAberto, setMenuAberto] = useState(false)
  const { pathname } = useLocation()
  useEffect(() => setMenuAberto(false), [pathname])
  // ficam aqui, e não no menu, para continuarem se a gaveta do celular for fechada no meio
  const entrar = useEntrar()
  const sincronizar = useSincronizar()
  const sincronizacao = <SincronizarDados entrar={entrar} sincronizar={sincronizar} />
  return (
    <AbrirMenu.Provider value={() => setMenuAberto(true)}>
      {/* --altura-visivel e --topo-visivel (versão web) descontam o teclado, para o rodapé dos formulários ficar à vista */}
      <div className="fixed inset-x-0 top-[var(--topo-visivel,0px)] flex h-[var(--altura-visivel,100dvh)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
        <aside className="no-print hidden w-72 shrink-0 border-r border-border bg-surface desk:block">
          <ConteudoMenu titulo="Controle Financeiro" sincronizacao={sincronizacao} />
        </aside>
        <main {...rolagem} className="min-w-0 flex-1 overflow-y-auto">
          <Routes>
            <Route path="/inicio" element={<InicioPage />} />
            <Route path="/contas" element={<ContasPage />} />
            <Route path="/contas/controle" element={<ControleContasPage />} />
            <Route path="/contas/:id" element={<ContaPage />} />
            <Route path="/receitas" element={<ReceitasPage />} />
            <Route path="/receitas/:id" element={<ReceitaPage />} />
            <Route path="/economias" element={<EconomiasPage />} />
            <Route path="/economias/conta/:id" element={<QuemPagaPage />} />
            <Route path="/economias/:id" element={<EconomiaPage />} />
            <Route path="/bancos/:id" element={<BancoPage />} />
            <Route path="/relatorios" element={<RelatoriosPage />} />
            <Route path="/relatorios/transporte" element={<TransportePage />} />
            <Route path="/relatorios/saldos" element={<SaldosPage />} />
            <Route path="/configuracoes" element={<ConfiguracoesPage />} />
            <Route path="*" element={<Navigate to="/inicio" replace />} />
          </Routes>
        </main>
      </div>
      <DialogPrimitive.Root open={menuAberto} onOpenChange={setMenuAberto}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-30 bg-foreground/45 desk:hidden" />
          <DialogPrimitive.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-30 w-[min(74vw,20rem)] bg-surface pt-[env(safe-area-inset-top)] outline-none desk:hidden">
            <ConteudoMenu titulo={<DialogPrimitive.Title>Controle Financeiro</DialogPrimitive.Title>} sincronizacao={sincronizacao} />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <ConflitoDialog sincronizar={sincronizar} />
    </AbrirMenu.Provider>
  )
}

export function App() {
  const { data: sessao } = useSessaoGoogle()
  if (!sessao) return <Carregando />
  if (sessao.configurado && !sessao.email && !sessao.visitante) return <EntrarPage />
  return <Shell />
}
