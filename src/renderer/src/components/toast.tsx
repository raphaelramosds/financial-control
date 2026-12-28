import { CheckCircle2, XCircle } from 'lucide-react'
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { cn } from '@renderer/lib/utils'

interface Toast {
  id: number
  tipo: 'sucesso' | 'erro'
  mensagem: string
}

interface ToastApi {
  sucesso: (mensagem: string) => void
  erro: (mensagem: string) => void
}

const Ctx = createContext<ToastApi | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const add = useCallback((tipo: Toast['tipo'], mensagem: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, tipo, mensagem }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tipo === 'erro' ? 6000 : 3000)
  }, [])
  const [api] = useState<ToastApi>(() => ({
    sucesso: (m) => add('sucesso', m),
    erro: (m) => add('erro', m)
  }))

  return (
    <Ctx.Provider value={api}>
      {children}
      <div className="no-print pointer-events-none fixed inset-x-4 top-[calc(5.25rem+env(safe-area-inset-top))] z-[60] flex flex-col gap-2 sm:left-auto sm:w-80 desk:bottom-24 desk:top-auto" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex items-start gap-2 rounded-campo border bg-surface px-4 py-3 text-sm shadow-lg',
              t.tipo === 'erro' ? 'border-negative/30' : 'border-positive/30'
            )}
          >
            {t.tipo === 'erro' ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-negative" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-positive" />
            )}
            <span>{t.mensagem}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useToast fora do ToastProvider')
  return ctx
}
