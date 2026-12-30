import { ZodError } from 'zod'
import type { Api } from '@shared/types'
import type { Contexto } from './contexto'
import { dadosDemo } from './demo'
import { ErroNegocio } from './repositories'

type GrupoDeDados = 'bancos' | 'categorias' | 'contasFixas' | 'contasPagas' | 'receitasFixas' | 'economias' | 'transporte' | 'extratos' | 'saldos' | 'config' | 'resumo' | 'demo'

/** Os grupos da Api que só leem e gravam no banco, iguais no desktop e na web. As respostas são síncronas. */
export type ApiDeDados = {
  [G in GrupoDeDados]: {
    [M in keyof Api[G]]: Api[G][M] extends (...args: infer A) => Promise<infer R> ? (...args: A) => R : never
  }
}

export function criarApiDeDados(ctx: Contexto): ApiDeDados {
  // Sempre lê ctx.repos/ctx.resumo na hora da chamada (o banco pode ter sido reaberto).
  const crud = <K extends 'bancos' | 'categorias' | 'contasFixas' | 'receitasFixas' | 'economias'>(k: K): ApiDeDados[K] =>
    ({
      list: () => ctx.repos[k].list(),
      create: (input: never) => ctx.repos[k].create(input),
      update: (id: number, input: never) => ctx.repos[k].update(id, input),
      remove: (id: number) => ctx.repos[k].remove(id)
    }) as unknown as ApiDeDados[K]
  return {
    bancos: crud('bancos'),
    categorias: crud('categorias'),
    contasFixas: crud('contasFixas'),
    contasPagas: {
      list: () => ctx.repos.contasPagas.list(),
      marcar: (input) => ctx.repos.contasPagas.marcar(input)
    },
    receitasFixas: crud('receitasFixas'),
    economias: crud('economias'),
    transporte: {
      list: () => ctx.repos.transporte.list(),
      upsert: (input) => ctx.repos.transporte.upsert(input),
      removeMes: (mes) => ctx.repos.transporte.removeMes(mes)
    },
    extratos: {
      list: () => ctx.repos.extratos.list(),
      importar: (input) => ctx.repos.extratos.importar(input),
      categorizar: (input) => ctx.repos.extratos.categorizar(input),
      remove: (id) => ctx.repos.extratos.remove(id)
    },
    saldos: {
      list: () => ctx.repos.saldos.list(),
      upsert: (input) => ctx.repos.saldos.upsert(input),
      removeMes: (mes) => ctx.repos.saldos.removeMes(mes)
    },
    config: {
      get: () => ctx.repos.config.get(),
      set: (input) => ctx.repos.config.set(input)
    },
    resumo: {
      orcamento: () => ctx.resumo.orcamento(),
      saldos: () => ctx.resumo.saldos(),
      dashboard: (periodo) => ctx.resumo.dashboard(periodo)
    },
    demo: { dados: dadosDemo }
  }
}

/** Mensagem pronta para o usuário; erros inesperados vão para o console. */
export function mensagemDeErro(e: unknown): string {
  if (e instanceof ZodError) return e.issues[0]?.message ?? 'Dados inválidos.'
  if (e instanceof ErroNegocio) return e.message
  console.error(e)
  return 'Ocorreu um erro inesperado. Tente novamente.'
}
