import { ChevronDown, FolderOpen, Landmark, LayoutDashboard, LogOut, Settings, Wallet, type LucideIcon } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { SincronizarDados } from './components/google-drive'
import { Carregando } from './components/page'
import { api, web } from './lib/api'
import { useSessaoGoogle } from './lib/google'
import { cn } from './lib/utils'
import { ConfiguracoesPage } from './pages/configuracoes'
import { ContasBancariasPage } from './pages/contas-bancarias'
import { DashboardPage } from './pages/dashboard'
import { EntrarPage } from './pages/entrar'
import { OrcamentoPage } from './pages/orcamento'

interface ItemNav {
  to: string
  label: string
  icon: LucideIcon
}

const CADASTROS: ItemNav[] = [
  { to: '/orcamento', label: 'Orçamento mensal', icon: Wallet },
  { to: '/contas-bancarias', label: 'Contas bancárias', icon: Landmark }
]

const classeItem = 'flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100'

function LinkNav({ to, label, icon: Icon, sub = false }: ItemNav & { sub?: boolean }) {
  return (
    <NavLink to={to} className={({ isActive }) => cn(classeItem, sub && 'pl-9', isActive && 'bg-primary/10 text-primary hover:bg-primary/10')}>
      <Icon className="h-4 w-4" />
      {label}
    </NavLink>
  )
}

/** Grupo "Cadastros": fica aberto nas páginas dele e fecha ao navegar para outro item. */
function GrupoCadastros() {
  const { pathname } = useLocation()
  const ativo = CADASTROS.some((i) => pathname.startsWith(i.to))
  const [aberto, setAberto] = useState(ativo)
  useEffect(() => setAberto(ativo), [pathname, ativo])
  const expandido = aberto
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        aria-expanded={expandido}
        onClick={() => setAberto(!expandido)}
        className={cn(classeItem, 'w-full text-left', ativo && 'text-primary')}
      >
        <FolderOpen className="h-4 w-4" />
        <span className="flex-1">Cadastros</span>
        <ChevronDown className={cn('h-4 w-4 transition-transform', !expandido && '-rotate-90')} />
      </button>
      {expandido && CADASTROS.map((item) => <LinkNav key={item.to} {...item} sub />)}
    </div>
  )
}

/** Navegação do celular: tudo a um toque, sem o grupo "Cadastros". */
function BarraInferior() {
  const itens: ItemNav[] = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/orcamento', label: 'Orçamento', icon: Wallet },
    { to: '/contas-bancarias', label: 'Contas', icon: Landmark },
    { to: '/configuracoes', label: 'Configurações', icon: Settings }
  ]
  return (
    <nav className="no-print grid shrink-0 grid-cols-4 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] desk:hidden">
      {itens.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} className={({ isActive }) => cn('flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-600', isActive && 'text-primary')}>
          <Icon className="h-5 w-5" />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

function Shell() {
  return (
    <div className="flex h-dvh flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)] desk:flex-row">
      <aside className="no-print hidden w-60 shrink-0 flex-col border-r border-border bg-surface desk:flex">
        <div className="px-5 py-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Controle</p>
          <p className="text-lg font-semibold leading-tight">Financeiro</p>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          <LinkNav to="/dashboard" label="Dashboard" icon={LayoutDashboard} />
          <GrupoCadastros />
          <LinkNav to="/configuracoes" label="Configurações" icon={Settings} />
        </nav>
        <div className="mt-auto" />
        <SincronizarDados />
        {!web && (
          <div className="border-t border-border px-3 py-3">
            <button type="button" onClick={() => void api.app.sair()} className={cn(classeItem, 'w-full text-left text-slate-500 hover:text-slate-700')}>
              <LogOut className="h-4 w-4" />
              Sair da aplicação
            </button>
          </div>
        )}
      </aside>
      <SincronizarDados noTopo />
      <main className="min-h-0 min-w-0 flex-1 overflow-y-auto">
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/orcamento" element={<OrcamentoPage />} />
          <Route path="/contas-bancarias" element={<ContasBancariasPage />} />
          <Route path="/configuracoes" element={<ConfiguracoesPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
      <BarraInferior />
    </div>
  )
}

export function App() {
  const { data: sessao } = useSessaoGoogle()
  if (!sessao) return <Carregando />
  if (sessao.configurado && !sessao.email && !sessao.visitante) return <EntrarPage />
  return (
    <Routes>
      <Route path="*" element={<Shell />} />
    </Routes>
  )
}
