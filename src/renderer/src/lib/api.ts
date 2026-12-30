import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { DadosDemo } from '@shared/types'
import { useToast } from '@renderer/components/toast'

export const api = window.api
/** Recursos da versão web; undefined no desktop. */
export const web = window.web
/** Onde os dados ficam, para os textos: "este computador", "deste navegador". */
export const APARELHO = web ? 'navegador' : 'computador'

/** Chaves de query. Como os dados são pequenos, toda mutação invalida tudo. */
export const q = {
  bancos: ['bancos'],
  categorias: ['categorias'],
  contasFixas: ['contasFixas'],
  contasPagas: ['contasPagas'],
  receitasFixas: ['receitasFixas'],
  extratos: ['extratos'],
  saldos: ['saldos'],
  config: ['config'],
  resumoOrcamento: ['resumo', 'orcamento'],
  resumoSaldos: ['resumo', 'saldos'],
  dashboard: ['resumo', 'dashboard']
} as const satisfies Record<keyof DadosDemo, readonly string[]>

/** Cache à parte, já preenchido com os dados fictícios: as telas dentro dele não leem os da pessoa. */
export async function criarClienteDemo(): Promise<QueryClient> {
  const dados = await api.demo.dados()
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, gcTime: Infinity, refetchOnWindowFocus: false, retry: false } } })
  for (const nome of Object.keys(q) as (keyof DadosDemo)[]) client.setQueryData(q[nome], dados[nome])
  return client
}

export const useBancos = () => useQuery({ queryKey: q.bancos, queryFn: () => api.bancos.list() })
export const useCategorias = () => useQuery({ queryKey: q.categorias, queryFn: () => api.categorias.list() })
export const useContasFixas = () => useQuery({ queryKey: q.contasFixas, queryFn: () => api.contasFixas.list() })
export const useContasPagas = () => useQuery({ queryKey: q.contasPagas, queryFn: () => api.contasPagas.list() })
export const useReceitasFixas = () => useQuery({ queryKey: q.receitasFixas, queryFn: () => api.receitasFixas.list() })
export const useExtratos = () => useQuery({ queryKey: q.extratos, queryFn: () => api.extratos.list() })
export const useSaldos = () => useQuery({ queryKey: q.saldos, queryFn: () => api.saldos.list() })
export const useConfig = () => useQuery({ queryKey: q.config, queryFn: () => api.config.get() })
export const useResumoOrcamento = () => useQuery({ queryKey: q.resumoOrcamento, queryFn: () => api.resumo.orcamento() })
export const useResumoSaldos = () => useQuery({ queryKey: q.resumoSaldos, queryFn: () => api.resumo.saldos() })
export const useDashboard = () => useQuery({ queryKey: q.dashboard, queryFn: () => api.resumo.dashboard() })

/** Mutação que mostra toast de erro/sucesso e invalida todas as queries ao terminar. */
export function useAcao<A extends unknown[], R>(fn: (...args: A) => Promise<R>, mensagemSucesso?: string) {
  const client = useQueryClient()
  const toast = useToast()
  return useMutation({
    mutationFn: (args: A) => fn(...args),
    onSuccess: () => {
      if (mensagemSucesso) toast.sucesso(mensagemSucesso)
    },
    onError: (e) => toast.erro(e instanceof Error ? e.message : String(e)),
    onSettled: () => client.invalidateQueries()
  })
}
