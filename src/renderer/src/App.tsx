import { ArrowDownLeft, ArrowUpRight, House, LogOut, Settings, Wallet, type LucideIcon } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { classeDock, classeIconeDock, Dock } from './components/dock'
import { ConflitoDialog, SincronizarDados, useSincronizar } from './components/google-drive'
import { Carregando } from './components/page'
import { api, web } from './lib/api'
import { CONCLUA_LOGIN, useEntrar, useSessaoGoogle } from './lib/google'
import { ConfiguracoesPage } from './pages/configuracoes'
import { BancoPage } from './pages/banco'
import { ContaPage } from './pages/conta'
import { ContasPage } from './pages/contas'
import { EconomiaPage } from './pages/economia'
import { EconomiasPage, QuemPagaPage } from './pages/economias'
import { EntrarPage } from './pages/entrar'
import { InicioPage } from './pages/inicio'
import { ReceitaPage, ReceitasPage } from './pages/receitas'
import { SaldosPage, TransportePage } from './pages/lancamentos'

interface ItemNav {
  to: string
  label: string
  icon: LucideIcon
  /** Começo do endereço das telas que pertencem ao item. */
  telas: string[]
}

const PRINCIPAIS: ItemNav[] = [
  { to: '/inicio', label: 'Início', icon: House, telas: ['/inicio', '/transporte', '/saldos'] },
  { to: '/contas', label: 'Contas', icon: ArrowUpRight, telas: ['/contas'] },
  { to: '/receitas', label: 'Receitas', icon: ArrowDownLeft, telas: ['/receitas'] },
  { to: '/economias', label: 'Economias', icon: Wallet, telas: ['/economias', '/bancos'] }
]
const CONFIGURACOES: ItemNav = { to: '/configuracoes', label: 'Configurações', icon: Settings, telas: ['/configuracoes'] }

/** Telas com cores próprias (ver styles.css). */
const PALETAS = ['contas', 'receitas']

function LinkNav({ to, label, icon: Icon, telas }: ItemNav) {
  const { pathname } = useLocation()
  const ativo = telas.some((t) => pathname.startsWith(t))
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

function Shell() {
  const rolagem = useRolagem()
  const { pathname } = useLocation()
  const entrar = useEntrar()
  const sincronizar = useSincronizar()
  return (
    <>
      {/* --altura-visivel e --topo-visivel (versão web) descontam o teclado, para o rodapé dos formulários ficar à vista */}
      <div data-paleta={PALETAS.find((p) => pathname.startsWith(`/${p}`))} className="fixed inset-x-0 top-[var(--topo-visivel,0px)] flex h-[var(--altura-visivel,100dvh)] flex-col pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pt-[env(safe-area-inset-top)]">
        <Dock
          aviso={entrar.isPending ? CONCLUA_LOGIN : undefined}
          telas={PRINCIPAIS.map((i) => (
            <LinkNav key={i.to} {...i} />
          ))}
          acoes={
            <>
              <SincronizarDados entrar={entrar} sincronizar={sincronizar} />
              <LinkNav {...CONFIGURACOES} />
              {!web && (
                <button type="button" onClick={() => void api.app.sair()} aria-label="Sair da aplicação" title="Sair da aplicação" className={classeDock}>
                  <LogOut className={classeIconeDock} aria-hidden />
                  Sair
                </button>
              )}
            </>
          }
        />
        <main {...rolagem} className="min-h-0 flex-1 overflow-y-auto">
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
            <Route path="/transporte" element={<TransportePage />} />
            <Route path="/saldos" element={<SaldosPage />} />
            <Route path="/configuracoes" element={<ConfiguracoesPage />} />
            <Route path="*" element={<Navigate to="/inicio" replace />} />
          </Routes>
        </main>
      </div>
      <ConflitoDialog sincronizar={sincronizar} />
    </>
  )
}

export function App() {
  const { data: sessao } = useSessaoGoogle()
  if (!sessao) return <Carregando />
  if (sessao.configurado && !sessao.email && !sessao.visitante) return <EntrarPage />
  return <Shell />
}
