import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { SessaoGoogle } from '@shared/types'
import { api, useAcao, web } from './api'

const CHAVE = ['google', 'sessao']

/** Conta Google conectada. É lida do computador, então funciona sem internet. */
export const useSessaoGoogle = () => useQuery({ queryKey: CHAVE, queryFn: () => api.google.sessao() })

/** Troca de sessão. Descarta os dados em cache, porque cada conta (e o visitante) tem o seu banco. */
function useTrocarSessao(trocar: () => Promise<SessaoGoogle>) {
  const client = useQueryClient()
  return useAcao(async () => {
    const sessao = await trocar()
    await client.resetQueries({ predicate: (q) => q.queryKey[0] !== CHAVE[0] })
    client.setQueryData(CHAVE, sessao)
  })
}

export const CONCLUA_LOGIN = web ? 'Conclua o login na janela do Google' : 'Conclua o login no navegador'

/** Login pelo navegador. */
export const useEntrar = () => useTrocarSessao(() => api.google.entrar())
export const useEntrarComoVisitante = () => useTrocarSessao(() => api.google.entrarComoVisitante())

export const dataHora = (iso: string): string => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
