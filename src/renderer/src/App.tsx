import { Landmark, LayoutDashboard, Settings, Wallet } from 'lucide-react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { cn } from './lib/utils'
import { ConfiguracoesPage } from './pages/configuracoes'
import { ContasBancariasPage } from './pages/contas-bancarias'
import { DashboardPage } from './pages/dashboard'
import { OrcamentoPage } from './pages/orcamento'
import { RelatorioPage } from './pages/relatorio'

const NAV = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/orcamento', label: 'Orçamento mensal', icon: Wallet },
  { to: '/contas-bancarias', label: 'Contas bancárias', icon: Landmark },
  { to: '/configuracoes', label: 'Configurações', icon: Settings }
]

function Shell() {
  return (
    <div className="flex h-full">
      <aside className="no-print flex w-60 shrink-0 flex-col border-r border-border bg-surface">
        <div className="px-5 py-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Controle</p>
          <p className="text-lg font-semibold leading-tight">Financeiro</p>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100',
                  isActive && 'bg-primary/10 text-primary hover:bg-primary/10'
                )
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto">
        <Routes>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/orcamento" element={<OrcamentoPage />} />
          <Route path="/contas-bancarias" element={<ContasBancariasPage />} />
          <Route path="/configuracoes" element={<ConfiguracoesPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  )
}

export function App() {
  return (
    <Routes>
      {/* Rota usada pela janela oculta que gera os PDFs, sem a barra lateral. */}
      <Route path="/relatorio/:tipo" element={<RelatorioPage />} />
      <Route path="*" element={<Shell />} />
    </Routes>
  )
}
