import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PeriodoInput } from '@shared/schemas'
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
  receitasFixas: ['receitasFixas'],
  economias: ['economias'],
  transporte: ['transporte'],
  saldos: ['saldos'],
  config: ['config'],
  resumoOrcamento: ['resumo', 'orcamento'],
  resumoSaldos: ['resumo', 'saldos'],
  dashboard: ['resumo', 'dashboard']
} as const

export const useBancos = () => useQuery({ queryKey: q.bancos, queryFn: () => api.bancos.list() })
export const useCategorias = () => useQuery({ queryKey: q.categorias, queryFn: () => api.categorias.list() })
export const useContasFixas = () => useQuery({ queryKey: q.contasFixas, queryFn: () => api.contasFixas.list() })
export const useReceitasFixas = () => useQuery({ queryKey: q.receitasFixas, queryFn: () => api.receitasFixas.list() })
export const useEconomias = () => useQuery({ queryKey: q.economias, queryFn: () => api.economias.list() })
export const useTransporte = () => useQuery({ queryKey: q.transporte, queryFn: () => api.transporte.list() })
export const useSaldos = () => useQuery({ queryKey: q.saldos, queryFn: () => api.saldos.list() })
export const useConfig = () => useQuery({ queryKey: q.config, queryFn: () => api.config.get() })
export const useResumoOrcamento = () => useQuery({ queryKey: q.resumoOrcamento, queryFn: () => api.resumo.orcamento() })
export const useResumoSaldos = () => useQuery({ queryKey: q.resumoSaldos, queryFn: () => api.resumo.saldos() })
/** Dashboard por período; ao trocar o filtro, mantém os dados anteriores na tela até os novos chegarem. */
export const useDashboard = (periodo: PeriodoInput = {}) =>
  useQuery({
    queryKey: [...q.dashboard, periodo.de ?? null, periodo.ate ?? null],
    queryFn: () => api.resumo.dashboard(periodo),
    placeholderData: keepPreviousData
  })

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
