import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

/** Volta à tela anterior ou, se o app foi aberto direto nesta, vai para `pai`. */
export function useVoltar(pai: string): () => void {
  const navegar = useNavigate()
  return useCallback(() => {
    const { idx } = (window.history.state ?? {}) as { idx?: number }
    if (idx) void navegar(-1)
    else void navegar(pai, { replace: true })
  }, [navegar, pai])
}
